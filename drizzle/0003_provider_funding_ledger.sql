-- Separate SmartVarfy admin funding account ledger.
-- Credits and debits are recorded against the specific provider's funding account.
-- This ledger is independent of customer wallets and never triggers a money transfer by itself.
CREATE TABLE IF NOT EXISTS provider_funding_ledger (
  id bigserial PRIMARY KEY,
  provider text NOT NULL CHECK (provider IN ('hubbu', 'megadata4u')),
  entry_type text NOT NULL CHECK (entry_type IN ('credit', 'debit')),
  amount_kobo integer NOT NULL CHECK (amount_kobo > 0),
  reference text NOT NULL UNIQUE,
  external_reference text NOT NULL UNIQUE,
  note text NOT NULL,
  created_by integer NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT provider_funding_provider_by_type CHECK (provider IN ('hubbu', 'megadata4u'))
);
CREATE INDEX IF NOT EXISTS provider_funding_ledger_provider_created_idx
  ON provider_funding_ledger(provider, created_at DESC);
CREATE INDEX IF NOT EXISTS provider_funding_ledger_type_idx
  ON provider_funding_ledger(entry_type, created_at DESC);
