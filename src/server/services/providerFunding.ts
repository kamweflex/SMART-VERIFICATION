import { sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { generateReference } from '../crypto.ts';

export type FundingProvider = 'hubbu' | 'megadata4u';

export class ProviderFundingError extends Error {
  constructor(message: 'INSUFFICIENT_PROVIDER_FUNDING' | 'FUNDING_RESERVATION_CONFLICT' | 'FUNDING_RESERVATION_NOT_FOUND') {
    super(message);
    this.name = 'ProviderFundingError';
  }
}

/**
 * Reserve funds before an external provider call. A global transaction lock serializes
 * funding-account decisions across both providers and prevents concurrent overspending.
 */
export async function reserveProviderFunding(input: {
  provider: FundingProvider;
  purchaseReference: string;
  amountKobo: number;
  note: string;
}): Promise<void> {
  if (!Number.isSafeInteger(input.amountKobo) || input.amountKobo <= 0) {
    throw new Error('INVALID_PROVIDER_FUNDING_AMOUNT');
  }

  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(71420931)`);
    const existing = await tx.execute(sql`
      SELECT provider, amount_kobo, status
      FROM provider_funding_reservations
      WHERE purchase_reference = ${input.purchaseReference}
      FOR UPDATE
    `);
    const prior = existing.rows[0] as { provider: string; amount_kobo: number; status: string } | undefined;
    if (prior) {
      if (prior.provider === input.provider && Number(prior.amount_kobo) === input.amountKobo && prior.status === 'reserved') return;
      throw new ProviderFundingError('FUNDING_RESERVATION_CONFLICT');
    }

    const balance = await tx.execute(sql`
      SELECT
        COALESCE((SELECT SUM(amount_kobo) FROM provider_funding_ledger WHERE provider = ${input.provider} AND entry_type = 'credit'), 0)
        - COALESCE((SELECT SUM(amount_kobo) FROM provider_funding_ledger WHERE provider = ${input.provider} AND entry_type = 'debit'), 0)
        - COALESCE((SELECT SUM(amount_kobo) FROM provider_funding_reservations WHERE provider = ${input.provider} AND status = 'reserved'), 0)
        AS available_kobo
    `);
    if (Number(balance.rows[0]?.available_kobo ?? 0) < input.amountKobo) {
      throw new ProviderFundingError('INSUFFICIENT_PROVIDER_FUNDING');
    }

    await tx.execute(sql`
      INSERT INTO provider_funding_reservations
        (provider, purchase_reference, amount_kobo, status, note)
      VALUES (${input.provider}, ${input.purchaseReference}, ${input.amountKobo}, 'reserved', ${input.note})
    `);
  });
}

/** Commit an existing reservation to the immutable funding ledger exactly once. */
export async function settleProviderFunding(input: {
  purchaseReference: string;
  actorUserId: number;
  note: string;
}): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(71420931)`);
    const result = await tx.execute(sql`
      SELECT id, provider, amount_kobo, status, ledger_reference
      FROM provider_funding_reservations
      WHERE purchase_reference = ${input.purchaseReference}
      FOR UPDATE
    `);
    const reservation = result.rows[0] as {
      id: number; provider: FundingProvider; amount_kobo: number; status: string; ledger_reference: string | null;
    } | undefined;
    if (!reservation) throw new ProviderFundingError('FUNDING_RESERVATION_NOT_FOUND');
    if (reservation.status === 'settled') return;
    if (reservation.status !== 'reserved') throw new ProviderFundingError('FUNDING_RESERVATION_CONFLICT');

    const ledgerReference = generateReference('WAL');
    await tx.execute(sql`
      INSERT INTO provider_funding_ledger
        (provider, entry_type, amount_kobo, reference, external_reference, note, created_by)
      VALUES (
        ${reservation.provider}, 'debit', ${Number(reservation.amount_kobo)},
        ${ledgerReference}, ${input.purchaseReference}, ${input.note}, ${input.actorUserId}
      )
    `);
    await tx.execute(sql`
      UPDATE provider_funding_reservations
      SET status = 'settled', ledger_reference = ${ledgerReference}, updated_at = now()
      WHERE id = ${reservation.id} AND status = 'reserved'
    `);
  });
}

/** Release only a reservation whose provider result is explicitly confirmed failed. */
export async function releaseProviderFunding(purchaseReference: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(71420931)`);
    const result = await tx.execute(sql`
      SELECT id, status FROM provider_funding_reservations
      WHERE purchase_reference = ${purchaseReference}
      FOR UPDATE
    `);
    const reservation = result.rows[0] as { id: number; status: string } | undefined;
    if (!reservation) throw new ProviderFundingError('FUNDING_RESERVATION_NOT_FOUND');
    if (reservation.status === 'released') return;
    if (reservation.status !== 'reserved') throw new ProviderFundingError('FUNDING_RESERVATION_CONFLICT');
    await tx.execute(sql`
      UPDATE provider_funding_reservations
      SET status = 'released', updated_at = now()
      WHERE id = ${reservation.id} AND status = 'reserved'
    `);
  });
}
