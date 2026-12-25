import { Router } from 'express';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import { requireAdmin, type AuthRequest } from '../auth.ts';
import { generateReference } from '../crypto.ts';

const router = Router();
const providerSchema = z.enum(['hubbu', 'megadata4u']);
const entrySchema = z.object({
  provider: providerSchema,
  entryType: z.enum(['credit', 'debit']),
  amountNaira: z.coerce.number().finite().positive().max(100_000_000),
  reference: z.string().trim().min(8).max(120).optional(),
  externalReference: z.string().trim().max(160).optional(),
  note: z.string().trim().min(4).max(500),
}).strict();

function parseProvider(value: unknown): 'hubbu' | 'megadata4u' | null {
  const parsed = providerSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

// This ledger records verified money movements only. It never triggers provider payments.
router.get('/summary', requireAdmin('api_config:manage'), async (_req, res) => {
  try {
    const result = await db.execute(sql`
      SELECT provider,
        COALESCE(SUM(amount_kobo) FILTER (WHERE entry_type = 'credit'), 0)::bigint AS total_credits_kobo,
        COALESCE(SUM(amount_kobo) FILTER (WHERE entry_type = 'debit'), 0)::bigint AS total_debits_kobo,
        (COALESCE(SUM(amount_kobo) FILTER (WHERE entry_type = 'credit'), 0) -
         COALESCE(SUM(amount_kobo) FILTER (WHERE entry_type = 'debit'), 0))::bigint AS ledger_balance_kobo
      FROM provider_funding_ledger
      GROUP BY provider
    `);
    const entries = await db.execute(sql`
      SELECT id, provider, entry_type, amount_kobo, reference, external_reference, note, created_at
      FROM provider_funding_ledger
      ORDER BY created_at DESC, id DESC
      LIMIT 100
    `);
    res.json({
      balances: result.rows,
      entries: entries.rows,
      notice: 'Ledger balances are accounting records, not live provider balances or funds held by SmartVarfy.',
    });
  } catch (error) {
    console.error('Provider funding summary failed:', error instanceof Error ? error.message : 'unknown');
    res.status(503).json({ error: 'Provider funding ledger is not ready. Apply the provider-funding SQL migration first.' });
  }
});

// Append-only record of an already completed deposit/payment. This route does not move money.
router.post('/entries', requireAdmin('api_config:manage'), async (req, res) => {
  const authReq = req as AuthRequest;
  const parsed = entrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid funding ledger entry.' });
    return;
  }
  if (!authReq.authUser?.id) {
    res.status(401).json({ error: 'Authenticated administrator required.' });
    return;
  }

  const amountKobo = Math.round(parsed.data.amountNaira * 100);
  if (!Number.isSafeInteger(amountKobo) || amountKobo < 1 || amountKobo > 10_000_000_000) {
    res.status(400).json({ error: 'Amount is outside the supported range.' });
    return;
  }

  const reference = parsed.data.reference || generateReference('PFL');
  const externalReference = parsed.data.externalReference?.trim() || null;
  const note = parsed.data.note.trim();

  try {
    const inserted = await db.execute(sql`
      INSERT INTO provider_funding_ledger
        (provider, entry_type, amount_kobo, reference, external_reference, note, created_by)
      VALUES
        (${parsed.data.provider}, ${parsed.data.entryType}, ${amountKobo}, ${reference},
         ${externalReference}, ${note}, ${authReq.authUser.id})
      ON CONFLICT (reference) DO NOTHING
      RETURNING id, provider, entry_type, amount_kobo, reference, external_reference, note, created_at
    `);
    if (inserted.rows.length === 0) {
      res.status(409).json({ error: 'That ledger reference has already been recorded. Use a unique reference for each movement.' });
      return;
    }
    res.status(201).json({
      entry: inserted.rows[0],
      notice: 'Recorded for accounting only. No money was transferred by this request.',
    });
  } catch (error) {
    console.error('Provider funding ledger write failed:', error instanceof Error ? error.message : 'unknown');
    res.status(503).json({ error: 'Unable to record this entry. Confirm the migration is applied and retry with the same reference only after checking the ledger.' });
  }
});

export default router;
