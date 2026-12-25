-- Purchase-level reservations for the separate admin funding account.
-- Reservations reduce available funds before calling a provider; settlement/release is idempotent.
CREATE TABLE IF NOT EXISTS provider_funding_reservations (
  id bigserial PRIMARY KEY,
  provider text NOT NULL CHECK (provider IN ('hubbu', 'megadata4u')),
  purchase_reference text NOT NULL UNIQUE,
  amount_kobo integer NOT NULL CHECK (amount_kobo > 0),
  status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'settled', 'released')),
  ledger_reference text UNIQUE,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT provider_funding_reservation_ledger_reference_by_status CHECK (
    (status = 'settled' AND ledger_reference IS NOT NULL) OR
    (status IN ('reserved', 'released') AND ledger_reference IS NULL)
  )
);
CREATE INDEX IF NOT EXISTS provider_funding_reservations_status_idx
  ON provider_funding_reservations(status, created_at);
CREATE INDEX IF NOT EXISTS provider_funding_reservations_provider_status_idx
  ON provider_funding_reservations(provider, status);
