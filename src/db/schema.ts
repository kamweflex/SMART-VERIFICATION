import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Roles & Permissions
export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description').notNull(),
  isSystem: boolean('is_system').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const permissions = pgTable('permissions', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description').notNull(),
});

export const rolePermissions = pgTable(
  'role_permissions',
  {
    id: serial('id').primaryKey(),
    roleId: integer('role_id')
      .references(() => roles.id, { onDelete: 'cascade' })
      .notNull(),
    permissionId: integer('permission_id')
      .references(() => permissions.id, { onDelete: 'cascade' })
      .notNull(),
  },
  (t) => [uniqueIndex('role_permissions_unique_idx').on(t.roleId, t.permissionId)],
);

// 2. Users (Customers & Admin base records)
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    email: text('email').notNull().unique(),
    phone: text('phone').notNull().default(''),
    fullName: text('full_name').notNull(),
    companyName: text('company_name').notNull().default(''),
    profilePictureDataUrl: text('profile_picture_data_url'),
    passwordHash: text('password_hash').notNull(),
    accountRole: text('account_role').notNull().default('customer'), // 'customer' | 'admin'
    accountStatus: text('account_status').notNull().default('active'), // 'active' | 'suspended'
    emailVerified: boolean('email_verified').notNull().default(false),
    phoneVerified: boolean('phone_verified').notNull().default(false),
    verificationCodeHash: text('verification_code_hash'),
    verificationCodeExpiresAt: timestamp('verification_code_expires_at'),
    resetTokenHash: text('reset_token_hash'),
    resetTokenExpiresAt: timestamp('reset_token_expires_at'),
    transactionPinHash: text('transaction_pin_hash'),
    lastLoginAt: timestamp('last_login_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('users_email_idx').on(t.email), index('users_status_idx').on(t.accountStatus)],
);

// 3. Admins
export const admins = pgTable('admins', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  roleId: integer('role_id')
    .references(() => roles.id)
    .notNull(),
  department: text('department').notNull().default('Platform Operations'),
  isActive: boolean('is_active').notNull().default(true),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 4. Sessions (opaque hashed session tokens for both Web and Capacitor Android)
export const sessions = pgTable(
  'sessions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    userAgent: text('user_agent').notNull().default(''),
    ipAddress: text('ip_address').notNull().default(''),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('sessions_user_idx').on(t.userId), index('sessions_expires_idx').on(t.expiresAt)],
);

// 5. Wallets (amounts stored in integer kobo: ₦1 = 100 kobo)
export const wallets = pgTable('wallets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  currency: text('currency').notNull().default('NGN'),
  balanceKobo: integer('balance_kobo').notNull().default(0),
  totalFundedKobo: integer('total_funded_kobo').notNull().default(0),
  totalSpentKobo: integer('total_spent_kobo').notNull().default(0),
  version: integer('version').notNull().default(1),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 6. Wallet Transactions
export const walletTransactions = pgTable(
  'wallet_transactions',
  {
    id: serial('id').primaryKey(),
    walletId: integer('wallet_id')
      .references(() => wallets.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    reference: text('reference').notNull().unique(),
    idempotencyKey: text('idempotency_key').unique(),
    type: text('type').notNull(), // 'credit' | 'debit' | 'refund'
    category: text('category').notNull(), // 'funding' | 'verification' | 'refund' | 'adjustment'
    amountKobo: integer('amount_kobo').notNull(),
    balanceBeforeKobo: integer('balance_before_kobo').notNull(),
    balanceAfterKobo: integer('balance_after_kobo').notNull(),
    status: text('status').notNull().default('completed'), // 'pending' | 'completed' | 'failed' | 'reversed'
    description: text('description').notNull(),
    metadataJson: jsonb('metadata_json'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    index('wallet_tx_user_idx').on(t.userId),
    index('wallet_tx_created_idx').on(t.createdAt),
    index('wallet_tx_category_idx').on(t.category),
  ],
);

// 7. Verification Services (dynamic catalog synced to centralized API adapter)
export const verificationServices = pgTable('verification_services', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(), // 'NIN' | 'BVN' | 'CAC' | 'MODIFICATION'
  description: text('description').notNull(),
  providerOperation: text('provider_operation').notNull(),
  baseCostKobo: integer('base_cost_kobo').notNull().default(10000),
  priceKobo: integer('price_kobo').notNull().default(15000),
  marginPercent: integer('margin_percent').notNull().default(50),
  isEnabled: boolean('is_enabled').notNull().default(true),
  isRefundable: boolean('is_refundable').notNull().default(true),
  supportsStatusCheck: boolean('supports_status_check').notNull().default(true),
  inputFieldsJson: jsonb('input_fields_json').notNull(),
  authorizedFieldsJson: jsonb('authorized_fields_json').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 8. Verification Requests (NEVER stores raw NIN or BVN)
export const verificationRequests = pgTable(
  'verification_requests',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    serviceId: integer('service_id')
      .references(() => verificationServices.id)
      .notNull(),
    reference: text('reference').notNull().unique(),
    idempotencyKey: text('idempotency_key').unique(),
    walletTransactionId: integer('wallet_transaction_id').references(() => walletTransactions.id),
    maskedIdentifier: text('masked_identifier').notNull(), // e.g. *******4821
    identifierHash: text('identifier_hash').notNull(), // HMAC-SHA256 for duplicate checks without raw storage
    consentAccepted: boolean('consent_accepted').notNull(),
    consentPurpose: text('consent_purpose').notNull(),
    consentTimestamp: timestamp('consent_timestamp').notNull(),
    slipType: text('slip_type'),
    verificationMethod: text('verification_method'),
    isRefundable: boolean('is_refundable').notNull().default(true),
    status: text('status').notNull().default('pending'), // 'pending' | 'processing' | 'succeeded' | 'failed' | 'needs_reconciliation'
    environment: text('environment').notNull().default('mock'), // 'mock' | 'sandbox' | 'live'
    amountChargedKobo: integer('amount_charged_kobo').notNull(),
    providerReference: text('provider_reference'),
    providerStatus: text('provider_status'),
    errorCode: text('error_code'),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    completedAt: timestamp('completed_at'),
  },
  (t) => [
    index('verif_req_user_idx').on(t.userId),
    index('verif_req_status_idx').on(t.status),
    index('verif_req_created_idx').on(t.createdAt),
    index('verif_req_hash_idx').on(t.identifierHash),
  ],
);

// 9. Verification Results (encrypted minimal authorized fields with retention expiry)
export const verificationResults = pgTable('verification_results', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id')
    .references(() => verificationRequests.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  summaryStatus: text('summary_status').notNull(),
  authorizedDataEncrypted: text('authorized_data_encrypted').notNull(),
  retentionExpiresAt: timestamp('retention_expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 10. Payment Transactions (wallet funding records verified by server webhook)
export const paymentTransactions = pgTable(
  'payment_transactions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    walletId: integer('wallet_id')
      .references(() => wallets.id, { onDelete: 'cascade' })
      .notNull(),
    reference: text('reference').notNull().unique(),
    gateway: text('gateway').notNull(), // 'paystack' | 'sandbox'
    gatewayReference: text('gateway_reference'),
    amountKobo: integer('amount_kobo').notNull(),
    currency: text('currency').notNull().default('NGN'),
    status: text('status').notNull().default('initialized'), // 'initialized' | 'pending' | 'verified' | 'failed'
    webhookVerified: boolean('webhook_verified').notNull().default(false),
    webhookEventId: text('webhook_event_id').unique(),
    rawStatusRedacted: text('raw_status_redacted'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    verifiedAt: timestamp('verified_at'),
  },
  (t) => [index('pay_tx_user_idx').on(t.userId), index('pay_tx_status_idx').on(t.status)],
);

// 11. Notifications
export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    type: text('type').notNull().default('info'), // 'info' | 'success' | 'warning' | 'error'
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('notif_user_idx').on(t.userId)],
);

// 12. API Configurations (secrets AES-256-GCM encrypted; never returned raw)
export const apiConfigurations = pgTable('api_configurations', {
  id: serial('id').primaryKey(),
  providerName: text('provider_name').notNull().default('Hubbu'),
  baseUrl: text('base_url').notNull().default(''),
  environment: text('environment').notNull().default('mock'), // 'mock' | 'sandbox' | 'live'
  apiKeyEncrypted: text('api_key_encrypted'),
  apiKeyLast4: text('api_key_last4'),
  authHeaderType: text('auth_header_type').notNull().default('bearer'), // 'bearer' | 'x-api-key' | 'api-key' | 'custom'
  authHeaderName: text('auth_header_name').notNull().default('Authorization'),
  endpointMappingsJson: jsonb('endpoint_mappings_json').notNull().default({}),
  timeoutMs: integer('timeout_ms').notNull().default(15000),
  maxRetries: integer('max_retries').notNull().default(1),
  paymentGatewayProvider: text('payment_gateway_provider').notNull().default('paystack'),
  paystackSecretKeyEncrypted: text('paystack_secret_key_encrypted'),
  paystackSecretKeyLast4: text('paystack_secret_key_last4'),
  paymentWebhookSecretEncrypted: text('payment_webhook_secret_encrypted'),
  isEnabled: boolean('is_enabled').notNull().default(true),
  lastHealthStatus: text('last_health_status').notNull().default('mock_mode'),
  lastHealthMessage: text('last_health_message').notNull().default('Running in mock testing mode until your Hubbu API URL, key, and endpoint paths are saved.'),
  lastHealthCheckedAt: timestamp('last_health_checked_at'),
  updatedByAdminId: integer('updated_by_admin_id').references(() => admins.id),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 13. API Request Logs (redacted)
export const apiRequestLogs = pgTable(
  'api_request_logs',
  {
    id: serial('id').primaryKey(),
    requestId: integer('request_id').references(() => verificationRequests.id, { onDelete: 'set null' }),
    serviceCode: text('service_code').notNull(),
    endpointPath: text('endpoint_path').notNull(),
    httpMethod: text('http_method').notNull(),
    httpStatus: integer('http_status'),
    durationMs: integer('duration_ms').notNull().default(0),
    environment: text('environment').notNull().default('mock'),
    requestRedacted: text('request_redacted').notNull().default('{}'),
    responseRedacted: text('response_redacted').notNull().default('{}'),
    errorCode: text('error_code'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('api_logs_created_idx').on(t.createdAt), index('api_logs_service_idx').on(t.serviceCode)],
);

// 14. Audit Logs
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorUserId: integer('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    actorRole: text('actor_role').notNull().default('system'),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id').notNull().default(''),
    detailsRedacted: text('details_redacted').notNull().default('{}'),
    ipAddress: text('ip_address').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('audit_logs_created_idx').on(t.createdAt)],
);

// 15. Customer Developer API Keys (for resellers & developers integrating into this platform's /api/v1/*)
export const customerApiKeys = pgTable(
  'customer_api_keys',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    keyPrefix: text('key_prefix').notNull(), // e.g. nt_live_a1b2c3
    keyHash: text('key_hash').notNull().unique(), // SHA-256 hash; raw key never stored
    isActive: boolean('is_active').notNull().default(true),
    lastUsedAt: timestamp('last_used_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('customer_api_keys_user_idx').on(t.userId)],
);
// 16. Paystack Dedicated Virtual Accounts (one reusable NGN account per customer)
export const dedicatedVirtualAccounts = pgTable(
  'dedicated_virtual_accounts',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull().unique(),
    provider: text('provider').notNull().default('paystack'),
    customerCode: text('customer_code'),
    providerAccountId: text('provider_account_id'),
    accountName: text('account_name'),
    accountNumber: text('account_number').unique(),
    bankName: text('bank_name'),
    bankSlug: text('bank_slug'),
    currency: text('currency').notNull().default('NGN'),
    status: text('status').notNull().default('not_requested'), // not_requested | pending | active | failed | suspended
    assignmentReference: text('assignment_reference'),
    failureReason: text('failure_reason'),
    assignedAt: timestamp('assigned_at'),
    lastWebhookEventId: text('last_webhook_event_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('dva_user_status_idx').on(t.userId, t.status),
    index('dva_customer_code_idx').on(t.customerCode),
    index('dva_status_idx').on(t.status),
  ],
);
