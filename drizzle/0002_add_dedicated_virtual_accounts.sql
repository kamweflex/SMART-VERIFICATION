CREATE TABLE IF NOT EXISTS dedicated_virtual_accounts (
  id serial PRIMARY KEY,
  user_id integer NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'paystack',
  customer_code text,
  provider_account_id text,
  account_name text,
  account_number text UNIQUE,
  bank_name text,
  bank_slug text,
  currency text NOT NULL DEFAULT 'NGN',
  status text NOT NULL DEFAULT 'not_requested',
  assignment_reference text,
  failure_reason text,
  assigned_at timestamp,
  last_webhook_event_id text,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dva_user_status_idx ON dedicated_virtual_accounts(user_id, status);
CREATE INDEX IF NOT EXISTS dva_customer_code_idx ON dedicated_virtual_accounts(customer_code);
CREATE INDEX IF NOT EXISTS dva_status_idx ON dedicated_virtual_accounts(status);
