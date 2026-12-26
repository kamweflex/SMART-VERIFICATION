import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  apiConfigurations,
  permissions,
  rolePermissions,
  roles,
  verificationServices,
} from './schema.ts';

export const DEFAULT_PERMISSIONS = [
  { code: 'overview:read', description: 'View administrator analytics overview' },
  { code: 'customers:manage', description: 'View, search, suspend, and activate customers' },
  { code: 'verifications:read', description: 'Inspect verification requests and redacted provider statuses' },
  { code: 'pricing:manage', description: 'Manage service pricing, margins, and enablement' },
  { code: 'api_config:manage', description: 'Configure verification provider credentials and health checks' },
  { code: 'finance:manage', description: 'Inspect wallet ledger, payments, refunds, and export CSV reports' },
  { code: 'audit:read', description: 'Read platform audit logs and redacted API request logs' },
  { code: 'admins:manage', description: 'Add, edit, audit, and assign permissions to other administrators' },
];

export const DEFAULT_ROLES = [
  { name: 'Super Admin', description: 'Full platform configuration, finance, and security access', isSystem: true },
  { name: 'Compliance Officer', description: 'Read verifications, customers, and audit logs', isSystem: true },
  { name: 'Finance Manager', description: 'Manage pricing, wallets, payments, and financial exports', isSystem: true },
];

export const DEFAULT_SERVICES = [
  {
    code: 'nin_verify',
    name: 'NIN Verification',
    category: 'NIN',
    description: 'Validate an 11-digit National Identification Number and retrieve authorized identity confirmation status.',
    providerOperation: 'nin.verify',
    baseCostKobo: 12000,
    priceKobo: 20000,
    marginPercent: 67,
    isEnabled: true,
    supportsStatusCheck: true,
    sortOrder: 1,
    inputFieldsJson: [
      {
        name: 'nin',
        label: 'National Identification Number (NIN)',
        type: 'text',
        placeholder: '11-digit NIN',
        required: true,
        pattern: '^\\d{11}$',
        sensitive: true,
        helpText: 'Must be exactly 11 numeric digits. Masked and never stored raw.',
      },
    ],
    authorizedFieldsJson: ['fullName', 'dateOfBirth', 'gender', 'verificationStatus', 'maskedId'],
  },
  {
    code: 'nin_info_match',
    name: 'NIN Information Verification',
    category: 'NIN',
    description: 'Cross-check a submitted NIN against customer-provided full name and date of birth for onboarding KYC.',
    providerOperation: 'nin.info_match',
    baseCostKobo: 15000,
    priceKobo: 25000,
    marginPercent: 67,
    isEnabled: true,
    supportsStatusCheck: true,
    sortOrder: 2,
    inputFieldsJson: [
      {
        name: 'nin',
        label: 'National Identification Number (NIN)',
        type: 'text',
        placeholder: '11-digit NIN',
        required: true,
        pattern: '^\\d{11}$',
        sensitive: true,
        helpText: 'Masked immediately after processing.',
      },
      {
        name: 'fullName',
        label: 'Expected Full Name',
        type: 'text',
        placeholder: 'e.g. Adebayo Okafor',
        required: true,
        sensitive: false,
      },
      {
        name: 'dateOfBirth',
        label: 'Date of Birth',
        type: 'date',
        placeholder: 'YYYY-MM-DD',
        required: true,
        sensitive: false,
      },
    ],
    authorizedFieldsJson: ['fullNameMatch', 'dobMatch', 'verificationStatus', 'maskedId'],
  },
  {
    code: 'bvn_verify',
    name: 'BVN Verification',
    category: 'BVN',
    description: 'Verify an 11-digit Bank Verification Number for account opening, lending, and compliance workflows.',
    providerOperation: 'bvn.verify',
    baseCostKobo: 12000,
    priceKobo: 20000,
    marginPercent: 67,
    isEnabled: true,
    supportsStatusCheck: true,
    sortOrder: 3,
    inputFieldsJson: [
      {
        name: 'bvn',
        label: 'Bank Verification Number (BVN)',
        type: 'text',
        placeholder: '11-digit BVN',
        required: true,
        pattern: '^\\d{11}$',
        sensitive: true,
        helpText: 'Must be exactly 11 numeric digits. Masked and never stored raw.',
      },
    ],
    authorizedFieldsJson: ['fullName', 'dateOfBirth', 'phoneMasked', 'enrollmentBank', 'verificationStatus', 'maskedId'],
  },
  {
    code: 'bvn_info_match',
    name: 'BVN Information Verification',
    category: 'BVN',
    description: 'Confirm whether customer-supplied full name, date of birth, and phone match the linked BVN record.',
    providerOperation: 'bvn.info_match',
    baseCostKobo: 16000,
    priceKobo: 30000,
    marginPercent: 88,
    isEnabled: true,
    supportsStatusCheck: true,
    sortOrder: 4,
    inputFieldsJson: [
      {
        name: 'bvn',
        label: 'Bank Verification Number (BVN)',
        type: 'text',
        placeholder: '11-digit BVN',
        required: true,
        pattern: '^\\d{11}$',
        sensitive: true,
        helpText: 'Masked immediately after processing.',
      },
      {
        name: 'fullName',
        label: 'Expected Full Name',
        type: 'text',
        placeholder: 'e.g. Chidinma Bello',
        required: true,
        sensitive: false,
      },
      {
        name: 'dateOfBirth',
        label: 'Date of Birth',
        type: 'date',
        placeholder: 'YYYY-MM-DD',
        required: true,
        sensitive: false,
      },
    ],
    authorizedFieldsJson: ['fullNameMatch', 'dobMatch', 'verificationStatus', 'maskedId'],
  },
  {
    code: 'cac_verify',
    name: 'CAC Business Verification',
    category: 'CAC',
    description: 'Verify Corporate Affairs Commission (CAC) registration status, company details, and directors for business KYC.',
    providerOperation: 'cac.verify',
    baseCostKobo: 25000,
    priceKobo: 40000,
    marginPercent: 60,
    isEnabled: true,
    supportsStatusCheck: true,
    sortOrder: 5,
    inputFieldsJson: [
      {
        name: 'rcNumber',
        label: 'CAC RC / BN Number',
        type: 'text',
        placeholder: 'e.g. RC1234567 or BN1234567',
        required: true,
        sensitive: false,
        helpText: 'Enter the registered company RC, BN, or IT number.',
      },
    ],
    authorizedFieldsJson: ['companyName', 'rcNumber', 'registrationStatus', 'companyType', 'verificationStatus'],
  },
  {
    code: 'nin_modification',
    name: 'NIN Modification Request',
    category: 'MODIFICATION',
    description: 'Submit an authorized NIN record correction or data update request routed through your connected provider workflow.',
    providerOperation: 'nin.modification',
    baseCostKobo: 300000,
    priceKobo: 450000,
    marginPercent: 50,
    isEnabled: true,
    supportsStatusCheck: true,
    sortOrder: 6,
    inputFieldsJson: [
      {
        name: 'nin',
        label: 'National Identification Number (NIN)',
        type: 'text',
        placeholder: '11-digit NIN',
        required: true,
        pattern: '^\\d{11}$',
        sensitive: true,
      },
      {
        name: 'modificationField',
        label: 'Field to Update (Name / DOB / Phone / Address)',
        type: 'text',
        placeholder: 'e.g. Phone Number Update',
        required: true,
        sensitive: false,
      },
      {
        name: 'newValue',
        label: 'Requested Updated Value',
        type: 'text',
        placeholder: 'Provide the corrected value',
        required: true,
        sensitive: false,
      },
    ],
    authorizedFieldsJson: ['requestStatus', 'modificationField', 'trackingNote', 'maskedId'],
  },
  {
    code: 'bvn_modification',
    name: 'BVN Modification Request',
    category: 'MODIFICATION',
    description: 'Submit an authorized BVN correction request (such as name, phone, or date of birth update) for tracking.',
    providerOperation: 'bvn.modification',
    baseCostKobo: 300000,
    priceKobo: 450000,
    marginPercent: 50,
    isEnabled: true,
    supportsStatusCheck: true,
    sortOrder: 7,
    inputFieldsJson: [
      {
        name: 'bvn',
        label: 'Bank Verification Number (BVN)',
        type: 'text',
        placeholder: '11-digit BVN',
        required: true,
        pattern: '^\\d{11}$',
        sensitive: true,
      },
      {
        name: 'modificationField',
        label: 'Field to Update (Name / DOB / Phone)',
        type: 'text',
        placeholder: 'e.g. Date of Birth Correction',
        required: true,
        sensitive: false,
      },
      {
        name: 'newValue',
        label: 'Requested Updated Value',
        type: 'text',
        placeholder: 'Provide the corrected value',
        required: true,
        sensitive: false,
      },
    ],
    authorizedFieldsJson: ['requestStatus', 'modificationField', 'trackingNote', 'maskedId'],
  },
  {
    code: 'nin_validation',
    name: 'NIN Validation',
    category: 'NIN',
    description: 'Validate and resolve NIN status issues including No Record Found, SIM, vNIN, Bank, Modification, or Photographic Error checks.',
    providerOperation: 'nin.validation',
    baseCostKobo: 75000,
    priceKobo: 99900,
    marginPercent: 33,
    isEnabled: true,
    isRefundable: true,
    supportsStatusCheck: true,
    sortOrder: 8,
    inputFieldsJson: [
      {
        name: 'nin',
        label: 'NIN Number',
        type: 'text',
        placeholder: 'Enter 11-digit NIN',
        required: true,
        pattern: '^\\d{11}$',
        sensitive: true,
      },
      {
        name: 'validationType',
        label: 'Validation Type',
        type: 'text',
        placeholder: 'e.g. No Record Found',
        required: true,
        sensitive: false,
      },
    ],
    authorizedFieldsJson: ['validationType', 'requestStatus', 'maskedId', 'trackingNote'],
  },
  {
    code: 'nin_personalisation',
    name: 'NIN Personalisation',
    category: 'MODIFICATION',
    description: 'Submit a NIN Personalisation request using a Tracking ID. Non-refundable once submitted, including failed or rejected requests.',
    providerOperation: 'nin.personalisation',
    baseCostKobo: 18000,
    priceKobo: 23000,
    marginPercent: 28,
    isEnabled: true,
    isRefundable: false,
    supportsStatusCheck: true,
    sortOrder: 9,
    inputFieldsJson: [
      {
        name: 'trackingId',
        label: 'Tracking ID',
        type: 'text',
        placeholder: 'Enter Tracking ID',
        required: true,
        sensitive: true,
      },
    ],
    authorizedFieldsJson: ['requestStatus', 'trackingNote', 'maskedId'],
  },
  {
    code: 'ipe_clearance',
    name: 'IPE Clearance',
    category: 'NIN',
    description: 'Submit Identity Processing Engine (IPE) clearance using your Tracking ID. Fees are non-refundable if the request fails or is rejected.',
    providerOperation: 'ipe.clearance',
    baseCostKobo: 38000,
    priceKobo: 49900,
    marginPercent: 31,
    isEnabled: true,
    isRefundable: false,
    supportsStatusCheck: true,
    sortOrder: 10,
    inputFieldsJson: [
      {
        name: 'trackingId',
        label: 'Tracking ID',
        type: 'text',
        placeholder: 'Enter Tracking ID',
        required: true,
        sensitive: true,
      },
    ],
    authorizedFieldsJson: ['requestStatus', 'trackingNote', 'maskedId'],
  },
  {
    code: 'bvn_retrieval',
    name: 'BVN Retrieve',
    category: 'BVN',
    description: 'Retrieve a Bank Verification Number using authorized phone number or identity details through the connected provider.',
    providerOperation: 'bvn.retrieval',
    baseCostKobo: 35000,
    priceKobo: 50000,
    marginPercent: 43,
    isEnabled: true,
    isRefundable: true,
    supportsStatusCheck: true,
    sortOrder: 11,
    inputFieldsJson: [
      {
        name: 'phone',
        label: 'Registered Phone Number',
        type: 'tel',
        placeholder: 'e.g. 08030000000',
        required: true,
        sensitive: true,
      },
      {
        name: 'fullName',
        label: 'Account Holder Full Name',
        type: 'text',
        placeholder: 'Full name linked to BVN',
        required: true,
        sensitive: false,
      },
    ],
    authorizedFieldsJson: ['fullName', 'maskedId', 'verificationStatus', 'enrollmentBank'],
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureSystemSeeded(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }
  seedPromise = (async () => {
    try {
      for (const perm of DEFAULT_PERMISSIONS) {
        await db.insert(permissions).values(perm).onConflictDoNothing({ target: permissions.code });
      }
      for (const role of DEFAULT_ROLES) {
        await db.insert(roles).values(role).onConflictDoNothing({ target: roles.name });
      }

      const allRoles = await db.select().from(roles);
      const allPerms = await db.select().from(permissions);
      const roleMap = new Map(allRoles.map((r) => [r.name, r.id]));
      const permMap = new Map(allPerms.map((p) => [p.code, p.id]));

      const assignments: Array<[string, string[]]> = [
        ['Super Admin', DEFAULT_PERMISSIONS.map((p) => p.code)],
        ['Compliance Officer', ['overview:read', 'customers:manage', 'verifications:read', 'audit:read']],
        ['Finance Manager', ['overview:read', 'pricing:manage', 'finance:manage']],
      ];

      for (const [roleName, codes] of assignments) {
        const roleId = roleMap.get(roleName);
        if (!roleId) continue;
        for (const code of codes) {
          const permissionId = permMap.get(code);
          if (!permissionId) continue;
          await db
            .insert(rolePermissions)
            .values({ roleId, permissionId })
            .onConflictDoNothing();
        }
      }

      for (const svc of DEFAULT_SERVICES) {
        await db
          .insert(verificationServices)
          .values(svc)
          .onConflictDoNothing({ target: verificationServices.code });
      }

      // Explicitly enable BVN Verification for SmartVarfy customers. Existing
      // production rows are not changed by onConflictDoNothing above, so make
      // the requested service activation effective for already-seeded databases.
      // This does not alter pricing, provider credentials, or other BVN services.
      await db
        .update(verificationServices)
        .set({ isEnabled: true, updatedAt: new Date() })
        .where(eq(verificationServices.code, 'bvn_verify'));

      // Safely retire the removed generic placeholder slot if present
      await db
        .update(verificationServices)
        .set({ isEnabled: false })
        .where(eq(verificationServices.code, 'provider_other_adapter'));

      const existingConfig = await db.select({ id: apiConfigurations.id, providerName: apiConfigurations.providerName }).from(apiConfigurations).limit(1);
      if (existingConfig.length === 0) {
        const envBaseUrl = process.env['API_BASE_URL'] ?? '';
        const envEnvironment = process.env['API_ENVIRONMENT'] || 'mock';
        await db.insert(apiConfigurations).values({
          providerName: 'Hubbu',
          baseUrl: envBaseUrl,
          environment: envEnvironment === 'live' || envEnvironment === 'sandbox' ? envEnvironment : 'mock',
          paymentGatewayProvider: 'paystack',
          timeoutMs: Number(process.env['API_TIMEOUT_MS'] || 15000),
          maxRetries: 1,
          isEnabled: true,
          lastHealthStatus: envBaseUrl ? 'not_tested' : 'mock_mode',
          lastHealthMessage: envBaseUrl
            ? 'Hubbu API base URL loaded from environment. Run a health check after entering your API key and endpoint paths.'
            : 'Mock testing mode active. Enter your Hubbu API credentials in Admin Console → API Management to go live.',
        });
      } else if (existingConfig[0].providerName === 'Unconfigured Provider') {
        await db
          .update(apiConfigurations)
          .set({ providerName: 'Hubbu', paymentGatewayProvider: 'paystack' })
          .where(eq(apiConfigurations.id, existingConfig[0].id));
      }
    } catch (error) {
      seedPromise = null;
      console.error('System seed check failed:', error instanceof Error ? error.message : 'unknown error');
      throw error;
    }
  })();
  return seedPromise;
}

export async function getSuperAdminRoleId(): Promise<number> {
  await ensureSystemSeeded();
  const [role] = await db.select().from(roles).where(eq(roles.name, 'Super Admin')).limit(1);
  if (!role) {
    throw new Error('Super Admin role missing from database.');
  }
  return role.id;
}
