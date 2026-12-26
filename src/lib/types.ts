export interface AdminInfo {
  adminId: number;
  roleName: string;
  department: string;
  permissions: string[];
}

export interface UserProfile {
  id: number;
  email: string;
  phone: string;
  fullName: string;
  companyName: string;
  profilePictureDataUrl?: string | null;
  accountRole: 'customer' | 'admin' | string;
  accountStatus: 'active' | 'suspended' | string;
  emailVerified: boolean;
  phoneVerified: boolean;
  hasTransactionPin?: boolean;
  lastLoginAt?: string | null;
  admin?: AdminInfo;
}

export interface WalletSummary {
  id?: number;
  currency: string;
  balanceKobo: number;
  totalFundedKobo: number;
  totalSpentKobo: number;
}

export interface InputFieldDef {
  name: string;
  label: string;
  type: string;
  placeholder?: string;
  required?: boolean;
  pattern?: string;
  sensitive?: boolean;
  helpText?: string;
}

export interface VerificationServiceItem {
  id: number;
  code: string;
  name: string;
  category: 'NIN' | 'BVN' | 'OTHER' | string;
  description: string;
  baseCostKobo?: number;
  priceKobo: number;
  marginPercent?: number;
  isEnabled: boolean;
  isRefundable?: boolean;
  isProviderReady?: boolean;
  inputFieldsJson: InputFieldDef[];
  authorizedFieldsJson: string[];
  sortOrder: number;
}

export interface VerificationHistoryItem {
  id: number;
  reference: string;
  serviceName: string;
  serviceCode?: string;
  serviceCategory: string;
  maskedIdentifier: string;
  consentPurpose?: string;
  slipType?: string | null;
  verificationMethod?: string | null;
  isRefundable?: boolean;
  retentionExpiresAt?: string | null;
  hasResult?: boolean;
  status: 'pending' | 'processing' | 'succeeded' | 'failed' | 'needs_reconciliation' | string;
  environment: 'mock' | 'sandbox' | 'live' | string;
  amountChargedKobo: number;
  providerStatus: string | null;
  errorMessage?: string | null;
  customerEmail?: string;
  customerName?: string;
  errorCode?: string | null;
  createdAt: string;
  completedAt?: string | null;
}

export interface ReceiptData {
  reference: string;
  serviceName: string;
  serviceCategory: string;
  maskedIdentifier: string;
  consentPurpose: string;
  slipType?: string | null;
  verificationMethod?: string | null;
  isRefundable?: boolean;
  status: string;
  environment: string;
  isMockResult: boolean;
  amountChargedKobo: number;
  providerReference: string | null;
  providerStatus: string | null;
  errorMessage: string | null;
  authorizedData: Record<string, unknown> | null;
  hasDownloadableSlip?: boolean;
  hasProviderPdf?: boolean;
  providerSlipSource?: 'stored' | 'url' | 'live_endpoint' | 'none' | string;
  decryptionUnavailable?: boolean;
  photoDataUrl?: string | null;
  slipPreviewUrl?: string | null;
  slipDownloadUrl?: string | null;
  /** Explicit SmartVarfy-generated fallback; never represented as an original provider/NIMC PDF. */
  smartVarfySlipDownloadUrl?: string | null;
  receiptDownloadUrl?: string | null;
  slipExpired?: boolean;
  retentionExpiresAt: string | null;
  createdAt: string;
  completedAt: string | null;
  customerName: string;
  customerEmail: string;
}

export interface WalletTransactionItem {
  id: number;
  reference: string;
  customerEmail?: string;
  type: 'credit' | 'debit' | 'refund' | string;
  category: string;
  amountKobo: number;
  balanceBeforeKobo?: number;
  balanceAfterKobo?: number;
  status: string;
  description: string;
  createdAt: string;
}

export interface PaymentTransactionItem {
  id: number;
  reference: string;
  customerEmail?: string;
  gateway: string;
  gatewayReference?: string | null;
  amountKobo: number;
  currency?: string;
  status: string;
  webhookVerified: boolean;
  createdAt: string;
  verifiedAt?: string | null;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error' | string;
  isRead: boolean;
  createdAt: string;
}

export interface CustomerSummaryRow {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  companyName: string;
  accountRole?: 'customer' | 'admin' | string;
  accountStatus: string;
  emailVerified: boolean;
  balanceKobo: number;
  totalSpentKobo: number;
  createdAt: string;
}

export interface EndpointMappingEntry {
  path: string;
  method?: 'POST' | 'GET';
  fieldMap?: Record<string, string>;
}

export interface ApiConfigSummary {
  providerName: string;
  baseUrl: string;
  environment: 'mock' | 'sandbox' | 'live';
  configuredEnvironment: 'mock' | 'sandbox' | 'live';
  hasApiKey: boolean;
  apiKeyMasked: string;
  apiKeyNeedsResave?: boolean;
  encryptionKeyConfigured?: boolean;
  keySource: string;
  authHeaderType: 'bearer' | 'x-api-key' | 'api-key' | 'custom';
  authHeaderName: string;
  endpointMappings: Record<string, EndpointMappingEntry>;
  timeoutMs: number;
  maxRetries: number;
  paymentGatewayProvider: 'paystack';
  hasPaystackKey: boolean;
  paystackKeyMasked: string;
  paystackKeyNeedsResave?: boolean;
  paystackKeySource?: string;
  paystackMode: 'live_configured' | 'sandbox_test';
  paystackWebhookUrl: string;
  isEnabled: boolean;
  lastHealthStatus: string;
  lastHealthMessage: string;
  lastHealthCheckedAt: string | null;
}

export interface CustomerApiKeyRow {
  id: number;
  name: string;
  keyPrefix: string;
  isActive: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface AuditLogRow {
  id: number;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  detailsRedacted: string;
  ipAddress: string;
  createdAt: string;
}

export interface ApiRequestLogRow {
  id: number;
  serviceCode: string;
  endpointPath: string;
  httpMethod: string;
  httpStatus: number | null;
  durationMs: number;
  environment: string;
  requestRedacted: string;
  responseRedacted: string;
  errorCode: string | null;
  createdAt: string;
}
