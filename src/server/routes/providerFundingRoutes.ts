import { Router } from 'express';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import { requireAdmin, type AuthRequest } from '../auth.ts';
import { generateReference } from '../crypto.ts';

const router = Router();
const providerSchema = z.enum(['hubbu', 'megadata4u']);
const entrySchema = z.object({
  entryType: z.enum(['credit', 'debit']),
  provider: providerSchema.optional(),
  amountNaira: z.coerce.number().finite().positive().max(20_000_000),
  reference: z.string().trim().min(8).max(120).optional(),
  externalReference: z.string().trim().min(4).max(160),
  note: z.string().trim().min(4).max(500),
}).strict();

router.get('/summary', requireAdmin('api_config:manage'), async (_req, res) => {
  try {
    const totals = await db.execute(sql`
      SELECT
        COALESCE(SUM(amount_kobo) FILTER (WHERE entry_type = 'credit'), 0)::bigint AS total_credits_kobo,
        COALESCE(SUM(amount_kobo) FILTER (WHERE entry_type = 'debit'), 0)::bigint AS total_debits_kobo,
        (COALESCE(SUM(amount_kobo) FILTER (WHERE entry_type = 'credit'), 0) -
         COALESCE(SUM(amount_kobo) FILTER (WHERE entry_type = 'debit'), 0))::bigint AS ledger_balance_kobo
      FROM provider_funding_ledger
    `);
    const available = await db.execute(sql`
      SELECT
        COALESCE((SELECT SUM(amount_kobo) FROM provider_funding_ledger WHERE entry_type = 'credit'), 0)
        - COALESCE((SELECT SUM(amount_kobo) FROM provider_funding_ledger WHERE entry_type = 'debit'), 0)
        - COALESCE((SELECT SUM(amount_kobo) FROM provider_funding_reservations WHERE status = 'reserved'), 0)
        AS balance_kobo
    `);
    const reservations = await db.execute(sql`
      SELECT provider, purchase_reference, amount_kobo, status, note, created_at, updated_at
      FROM provider_funding_reservations
      WHERE status = 'reserved'
      ORDER BY created_at DESC LIMIT 100
    `);
    const byProvider = await db.execute(sql`
      SELECT provider,
        COALESCE(SUM(amount_kobo) FILTER (WHERE entry_type = 'debit'), 0)::bigint AS total_debits_kobo
      FROM provider_funding_ledger WHERE entry_type = 'debit'
      GROUP BY provider
    `);
    const entries = await db.execute(sql`
      SELECT id, provider, entry_type, amount_kobo, reference, external_reference, note, created_at
      FROM provider_funding_ledger ORDER BY created_at DESC, id DESC LIMIT 100
    `);
    res.json({
      account: {
        ...(totals.rows[0] || { total_credits_kobo: 0, total_debits_kobo: 0, ledger_balance_kobo: 0 }),
        balance_kobo: available.rows[0]?.balance_kobo ?? 0,
      },
      providerSpending: byProvider.rows,
      entries: entries.rows,
      reservations: reservations.rows,
      notice: 'Separate admin funding ledger. Available balance excludes funds reserved for in-flight provider purchases; this account does not itself transfer money or expose provider credentials.',
    });
  } catch (error) {
    console.error('Admin funding account summary failed:', error instanceof Error ? error.message : 'unknown');
    res.status(503).json({ error: 'Admin funding account is not ready. Apply drizzle/0003_provider_funding_ledger.sql and drizzle/0004_provider_funding_reservations.sql first.' });
  }
});

router.post('/entries', requireAdmin('api_config:manage'), async (req, res) => {
  const authReq = req as AuthRequest;
  const parsed = entrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid funding entry.' });
    return;
  }
  if (!authReq.authUser?.id) {
    res.status(401).json({ error: 'Authenticated administrator required.' });
    return;
  }
  if (parsed.data.entryType === 'debit' && !parsed.data.provider) {
    res.status(400).json({ error: 'Choose the provider for a confirmed provider payment.' });
    return;
  }
  if (parsed.data.entryType === 'credit' && parsed.data.provider) {
    res.status(400).json({ error: 'Deposits belong to the central admin funding account, not a provider sub-account.' });
    return;
  }
  const amountKobo = Math.round(parsed.data.amountNaira * 100);
  if (!Number.isSafeInteger(amountKobo) || amountKobo < 1 || amountKobo > 2_000_000_000) {
    res.status(400).json({ error: 'Amount is outside the supported range.' });
    return;
  }
  const reference = parsed.data.reference || generateReference('WAL');
  const externalReference = parsed.data.externalReference.trim();
  const note = parsed.data.note.trim();

  try {
    // Keep the balance non-negative and prevent concurrent debits from overspending.
    const inserted = await db.transaction(async (tx) => {
      if (parsed.data.entryType === 'debit') {
        const locked = await tx.execute(sql`SELECT pg_advisory_xact_lock(71420931)`);
        const balance = await tx.execute(sql`
          SELECT
            COALESCE((SELECT SUM(amount_kobo) FROM provider_funding_ledger WHERE entry_type = 'credit'), 0) -
            COALESCE((SELECT SUM(amount_kobo) FROM provider_funding_ledger WHERE entry_type = 'debit'), 0) -
            COALESCE((SELECT SUM(amount_kobo) FROM provider_funding_reservations WHERE status = 'reserved'), 0) AS balance_kobo
        `);
        const current = Number(balance.rows[0]?.balance_kobo ?? 0);
        if (current < amountKobo) throw new Error('INSUFFICIENT_ADMIN_FUNDING_BALANCE');
      }
      const result = await tx.execute(sql`
        INSERT INTO provider_funding_ledger
          (provider, entry_type, amount_kobo, reference, external_reference, note, created_by)
        VALUES
          (${parsed.data.provider || null}, ${parsed.data.entryType}, ${amountKobo},
           ${reference}, ${externalReference}, ${note}, ${authReq.authUser!.id})
        ON CONFLICT DO NOTHING
        RETURNING id, provider, entry_type, amount_kobo, reference, external_reference, note, created_at
      `);
      return result.rows[0] || null;
    });
    if (!inserted) {
      res.status(409).json({ error: 'That internal or external transaction reference has already been recorded; duplicate funding entries are blocked.' });
      return;
    }
    res.status(201).json({
      entry: inserted,
      notice: parsed.data.entryType === 'credit'
        ? 'Confirmed deposit recorded. No deposit was processed by this request.'
        : 'Confirmed provider payment recorded. No payment was sent by this request.',
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'INSUFFICIENT_ADMIN_FUNDING_BALANCE') {
      res.status(409).json({ error: 'Insufficient admin funding account balance for this debit.' });
      return;
    }
    console.error('Admin funding account entry failed:', error instanceof Error ? error.message : 'unknown');
    res.status(503).json({ error: 'Unable to record the entry. Check migration status and the external transaction before retrying.' });
  }
});

export default router;
