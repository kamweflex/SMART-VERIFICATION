import crypto from 'crypto';
import { Router } from 'express';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  apiRequestLogs,
  notifications,
  dedicatedVirtualAccounts,
  paymentTransactions,
  users,
  verificationRequests,
  verificationResults,
  verificationServices,
  wallets,
  walletTransactions,
} from '../../db/schema.ts';
import { ensureSystemSeeded } from '../../db/seed.ts';
import { requireAuth, type AuthRequest } from '../auth.ts';
import { createNotification, writeApiRequestLog, writeAuditLog } from '../audit.ts';
import { decryptSecret, encryptSecret, generateReference, hmacIdentifier, isPersistentEncryptionKeyConfigured, maskIdentifier, verifyPassword } from '../crypto.ts';
import {
  getPaystackConfig,
  initializePaystackTransaction,
  verifyPaystackTransaction,
  getPaystackDvaProviders,
  assignPaystackDedicatedAccount,
} from '../paymentAdapter.ts';
import { createRateLimiter } from '../rateLimit.ts';
import {
  checkProviderTransactionStatus,
  executeVerificationRequest,
  extractSafeProviderFields,
  fetchAllowlistedPdfFromUrl,
  fetchLiveProviderSlipPdf,
  getActiveProviderConfig,
  isSelfReferentialProviderHost,
} from '../verificationAdapter.ts';
import {
  buildSafeFilename,
  decodeBase64Pdf,
  generateVerificationPdf,
} from '../slipGenerator.ts';

const router = Router();

const verifyLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  message: 'Verification request rate limit reached. Please pause briefly.',
});

// Public catalog of services (powers both landing page pricing and customer services view)
router.get('/services', async (_req, res) => {
  try {
    await ensureSystemSeeded();
    const services = await db
      .select({
        id: verificationServices.id,
        code: verificationServices.code,
        name: verificationServices.name,
        category: verificationServices.category,
        description: verificationServices.description,
        priceKobo: verificationServices.priceKobo,
        isEnabled: verificationServices.isEnabled,
        isRefundable: verificationServices.isRefundable,
        providerOperation: verificationServices.providerOperation,
        inputFieldsJson: verificationServices.inputFieldsJson,
        authorizedFieldsJson: verificationServices.authorizedFieldsJson,
        sortOrder: verificationServices.sortOrder,
      })
      .from(verificationServices)
      .where(eq(verificationServices.isEnabled, true))
      .orderBy(asc(verificationServices.sortOrder));

    const provider = await getActiveProviderConfig();
    const publicServices = services.map(({ providerOperation, code, ...rest }) => {
      const hubbuDefaultOperations = new Set([
        'nin.verify',
        'bvn.verify',
        'ipe.clearance',
        'bvn.retrieval',
        'nin.modification',
        'nin.personalisation',
        'nin.personalization',
        'bvn.modification',
      ]);
      const hubbuDefaultReady =
        provider.providerName.trim().toLowerCase() === 'hubbu' &&
        hubbuDefaultOperations.has(providerOperation);
      const hasLiveCredentials =
        provider.environment === 'mock' || (!provider.keyMissingInLiveMode && Boolean(provider.apiKey));
      return {
        ...rest,
        isProviderReady:
          provider.environment === 'mock' ||
          (hasLiveCredentials &&
            (hubbuDefaultReady ||
              Boolean(provider.endpointMappings[providerOperation]?.path?.trim().startsWith('/')))),
      };
    });
    res.json({
      services: publicServices,
      environment: provider.environment,
      isMockMode: provider.environment === 'mock',
      providerName: provider.providerName,
    });
  } catch (error) {
    console.error('Public services fetch failed:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load verification services.' });
  }
});

// Customer Dashboard Overview
router.get('/customer/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSystemSeeded();
    const userId = req.authUser!.id;

    const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);

    const [stats] = await db
      .select({
        total: sql<number>`count(*)::int`,
        succeeded: sql<number>`count(*) filter (where ${verificationRequests.status} = 'succeeded')::int`,
        failed: sql<number>`count(*) filter (where ${verificationRequests.status} = 'failed')::int`,
        pending: sql<number>`count(*) filter (where ${verificationRequests.status} in ('pending','processing','needs_reconciliation'))::int`,
      })
      .from(verificationRequests)
      .where(eq(verificationRequests.userId, userId));

    const recentVerifications = await db
      .select({
        id: verificationRequests.id,
        reference: verificationRequests.reference,
        serviceName: verificationServices.name,
        serviceCode: verificationServices.code,
        serviceCategory: verificationServices.category,
        maskedIdentifier: verificationRequests.maskedIdentifier,
        slipType: verificationRequests.slipType,
        verificationMethod: verificationRequests.verificationMethod,
        isRefundable: verificationRequests.isRefundable,
        status: verificationRequests.status,
        environment: verificationRequests.environment,
        amountChargedKobo: verificationRequests.amountChargedKobo,
        providerStatus: verificationRequests.providerStatus,
        retentionExpiresAt: verificationResults.retentionExpiresAt,
        hasResult: sql<boolean>`${verificationResults.id} is not null`,
        createdAt: verificationRequests.createdAt,
      })
      .from(verificationRequests)
      .innerJoin(verificationServices, eq(verificationRequests.serviceId, verificationServices.id))
      .leftJoin(verificationResults, eq(verificationRequests.id, verificationResults.requestId))
      .where(eq(verificationRequests.userId, userId))
      .orderBy(desc(verificationRequests.createdAt))
      .limit(10);

    const recentTransactions = await db
      .select({
        id: walletTransactions.id,
        reference: walletTransactions.reference,
        type: walletTransactions.type,
        category: walletTransactions.category,
        amountKobo: walletTransactions.amountKobo,
        status: walletTransactions.status,
        description: walletTransactions.description,
        createdAt: walletTransactions.createdAt,
      })
      .from(walletTransactions)
      .where(eq(walletTransactions.userId, userId))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(6);

    const userNotifications = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(8);

    const provider = await getActiveProviderConfig();

    res.json({
      wallet: wallet || { currency: 'NGN', balanceKobo: 0, totalFundedKobo: 0, totalSpentKobo: 0 },
      stats: stats || { total: 0, succeeded: 0, failed: 0, pending: 0 },
      recentVerifications,
      recentTransactions,
      notifications: userNotifications,
      environment: provider.environment,
      isMockMode: provider.environment === 'mock',
    });
  } catch (error) {
    console.error('Customer dashboard error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load dashboard summary.' });
  }
});

// Submit Verification Request (Transaction-safe wallet debit + PIN check + Idempotency + Redacted logs + Refund policy)
const SLIP_PRICE_MAP_KOBO: Record<string, number> = {
  regular: 15000,
  standard: 15000,
  premium: 15000,
  vnin: 16000,
};

const submitVerificationSchema = z.object({
  serviceCode: z.string().trim().min(2).max(80),
  fields: z.record(z.string(), z.string()),
  consentAccepted: z.literal(true, {
    message: 'Please confirm that you have obtained authorization from the data owner.',
  }),
  consentPurpose: z.string().trim().min(2).max(200).optional().default('Data owner authorization confirmed'),
  slipType: z.enum(['regular', 'standard', 'premium', 'vnin']).optional(),
  verificationMethod: z.enum(['nin', 'phone', 'tracking_id', 'demographic', 'bvn', 'rc', 'validation']).optional(),
  nonRefundableAccepted: z.boolean().optional().default(false),
  transactionPin: z.string().trim().optional().default(''),
  idempotencyKey: z.string().trim().min(8).max(120),
});

router.post('/customer/verifications', requireAuth, verifyLimiter, async (req: AuthRequest, res) => {
  let confirmedSuccess: {
    requestId: number; userId: number; reference: string; providerReference: string | null;
    providerStatus: string; authorizedData: Record<string, string | boolean>;
    environment: string; isMockResult: boolean; chargeKobo: number;
  } | null = null;
  try {
    await ensureSystemSeeded();
    const parsed = submitVerificationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid verification request.' });
      return;
    }

    const userId = req.authUser!.id;
    const {
      serviceCode,
      fields,
      consentPurpose,
      slipType,
      verificationMethod,
      nonRefundableAccepted,
      transactionPin,
      idempotencyKey,
    } = parsed.data;

    // 0. Enforce 4-digit Transaction PIN verification
    const [userRow] = await db
      .select({ transactionPinHash: users.transactionPinHash })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!userRow?.transactionPinHash) {
      res.status(403).json({
        code: 'PIN_NOT_SET',
        error: 'Set up your 4-digit Transaction PIN in Account & Profile → Change PIN before submitting requests.',
      });
      return;
    }
    if (!/^\d{4}$/.test(transactionPin) || !(await verifyPassword(transactionPin, userRow.transactionPinHash))) {
      res.status(403).json({
        code: 'INVALID_PIN',
        error: 'Incorrect 4-digit Transaction PIN. Please check your PIN and try again.',
      });
      return;
    }

    // 1. Idempotency check: prevent duplicate charge or duplicate lookup
    const [existingReq] = await db
      .select({
        id: verificationRequests.id,
        reference: verificationRequests.reference,
        status: verificationRequests.status,
      })
      .from(verificationRequests)
      .where(and(eq(verificationRequests.userId, userId), eq(verificationRequests.idempotencyKey, idempotencyKey)))
      .limit(1);

    if (existingReq) {
      res.status(200).json({
        duplicate: true,
        reference: existingReq.reference,
        status: existingReq.status,
        message: 'Existing request returned safely. Your wallet was not charged twice.',
      });
      return;
    }

    // 2. Load enabled service
    const [service] = await db
      .select()
      .from(verificationServices)
      .where(and(eq(verificationServices.code, serviceCode), eq(verificationServices.isEnabled, true)))
      .limit(1);

    if (!service) {
      res.status(404).json({ error: 'Selected verification service is currently unavailable.' });
      return;
    }

    // 2b. Require explicit non-refundable acknowledgement for non-refundable services
    if (!service.isRefundable && !nonRefundableAccepted) {
      res.status(400).json({
        error: `Please confirm that you understand ${service.name} fees are non-refundable before submitting.`,
      });
      return;
    }

    // 3. Validate input fields (method-aware for NIN Verification)
    const cleanedFields: Record<string, string> = {};
    for (const [k, v] of Object.entries(fields)) {
      cleanedFields[k] = String(v ?? '').trim();
    }

    if (service.code === 'nin_verify') {
      if (!verificationMethod) {
        res.status(400).json({ error: 'Select a NIN verification method.' });
        return;
      }
      if (!slipType) {
        res.status(400).json({ error: 'Select a NIN slip type.' });
        return;
      }
      if (verificationMethod === 'nin' && !/^\d{11}$/.test(cleanedFields['nin'] || '')) {
        res.status(400).json({ error: 'Enter a valid 11-digit NIN.' });
        return;
      }
      if (verificationMethod === 'phone' && !/^\d{10,14}$/.test(cleanedFields['phone'] || '')) {
        res.status(400).json({ error: 'Enter a valid phone number.' });
        return;
      }
      if (verificationMethod === 'tracking_id' && (cleanedFields['trackingId'] || '').length < 6) {
        res.status(400).json({ error: 'Enter a valid Tracking ID.' });
        return;
      }
      if (
        verificationMethod === 'demographic' &&
        (!(cleanedFields['firstName'] || '') || !(cleanedFields['lastName'] || '') || !(cleanedFields['dateOfBirth'] || '') || !['MALE', 'FEMALE'].includes((cleanedFields['gender'] || '').toUpperCase()))
      ) {
        res.status(400).json({ error: 'Enter first name, last name, date of birth, and gender for demographic verification.' });
        return;
      }
      if (verificationMethod === 'demographic' && slipType !== 'premium') {
        res.status(400).json({ error: 'Hubbu supports demographic NIN verification with Premium slip only.' });
        return;
      }
    } else {
      const inputSchema = Array.isArray(service.inputFieldsJson)
        ? (service.inputFieldsJson as Array<{ name: string; label: string; required?: boolean; pattern?: string }>)
        : [];
      for (const fieldDef of inputSchema) {
        const val = (cleanedFields[fieldDef.name] || '').trim();
        if (fieldDef.required && !val) {
          res.status(400).json({ error: `${fieldDef.label} is required.` });
          return;
        }
        if (val && fieldDef.pattern) {
          const regex = new RegExp(fieldDef.pattern);
          if (!regex.test(val)) {
            res.status(400).json({ error: `${fieldDef.label} format is invalid.` });
            return;
          }
        }
      }
    }
    const rawIdentifier =
      cleanedFields['nin'] ||
      cleanedFields['bvn'] ||
      cleanedFields['trackingId'] ||
      cleanedFields['phone'] ||
      cleanedFields['rcNumber'] ||
      `${cleanedFields['firstName'] || ''}${cleanedFields['lastName'] || ''}`.trim() ||
      cleanedFields['identifier'] ||
      '';
    if (!rawIdentifier) {
      res.status(400).json({ error: 'Required identity details are missing.' });
      return;
    }

    if (service.code === 'bvn_verify') {
      if (!/^\d{11}$/.test(cleanedFields['bvn'] || '')) {
        res.status(400).json({ error: 'Enter a valid 11-digit BVN.' });
        return;
      }
      if (!slipType || !['standard', 'premium'].includes(slipType)) {
        res.status(400).json({ error: 'Select a BVN Standard or Premium slip.' });
        return;
      }
    }

    // Determine authoritative server-side price (slip-aware for nin_verify)
    const chargeKobo =
      service.code === 'nin_verify' && slipType && SLIP_PRICE_MAP_KOBO[slipType] !== undefined
        ? SLIP_PRICE_MAP_KOBO[slipType]
        : service.priceKobo;

    const maskedId = service.category === 'CAC' ? rawIdentifier.toUpperCase() : maskIdentifier(rawIdentifier);
    const idHash = hmacIdentifier(`${service.code}:${rawIdentifier}`);
    const requestRef = generateReference('VER');
    const provider = await getActiveProviderConfig();

    // 4. Check current funds, then reserve the idempotency key without charging.
    // The wallet is debited only after the provider confirms success.
    const [walletBeforeProvider] = await db
      .select({ id: wallets.id, balanceKobo: wallets.balanceKobo })
      .from(wallets)
      .where(eq(wallets.userId, userId))
      .limit(1);

    if (!walletBeforeProvider) {
      res.status(404).json({ error: 'Wallet not found for your account.' });
      return;
    }
    if (walletBeforeProvider.balanceKobo < chargeKobo) {
      res.status(402).json({
        error: `Insufficient wallet balance. This service requires ₦${(chargeKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}, and your balance is ₦${(walletBeforeProvider.balanceKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}.`,
      });
      return;
    }

    const [verReq] = await db
      .insert(verificationRequests)
      .values({
        userId,
        serviceId: service.id,
        reference: requestRef,
        idempotencyKey,
        walletTransactionId: null,
        maskedIdentifier: maskedId,
        identifierHash: idHash,
        consentAccepted: true,
        consentPurpose,
        consentTimestamp: new Date(),
        slipType: slipType || null,
        verificationMethod: verificationMethod || null,
        isRefundable: service.isRefundable,
        status: 'processing',
        environment: provider.environment,
        amountChargedKobo: 0,
      })
      .onConflictDoNothing({ target: verificationRequests.idempotencyKey })
      .returning();

    if (!verReq) {
      const [duplicateReq] = await db
        .select({
          reference: verificationRequests.reference,
          status: verificationRequests.status,
        })
        .from(verificationRequests)
        .where(and(eq(verificationRequests.userId, userId), eq(verificationRequests.idempotencyKey, idempotencyKey)))
        .limit(1);
      if (duplicateReq) {
        res.status(200).json({
          duplicate: true,
          reference: duplicateReq.reference,
          status: duplicateReq.status,
          message: 'This request is already being processed or has already completed. Your wallet will only be charged once after confirmed success.',
        });
        return;
      }
      res.status(409).json({ error: 'A request with this idempotency key is already being processed. Check your history before retrying.' });
      return;
    }

    // 5. Execute request through the SINGLE centralized API adapter
    const adapterResult = await executeVerificationRequest({
      serviceCode: service.code,
      providerOperation: service.providerOperation,
      reference: verReq.reference,
      fields: cleanedFields,
      slipType,
      verificationMethod,
    });

    if (adapterResult.outcome === 'succeeded' && adapterResult.authorizedData) {
      confirmedSuccess = {
        requestId: verReq.id, userId, reference: verReq.reference,
        providerReference: adapterResult.providerReference, providerStatus: adapterResult.providerStatus,
        authorizedData: adapterResult.authorizedData, environment: adapterResult.environment,
        isMockResult: adapterResult.isMockResult, chargeKobo,
      };
    }

    // Write redacted API request log (never stores raw NIN/BVN or secrets)
    await writeApiRequestLog({
      requestId: verReq.id,
      serviceCode: service.code,
      endpointPath: adapterResult.endpointPath,
      httpMethod: 'POST',
      httpStatus: adapterResult.httpStatus,
      durationMs: adapterResult.durationMs,
      environment: adapterResult.environment,
      requestData: { reference: verReq.reference, maskedIdentifier: maskedId, operation: service.providerOperation },
      responseData: adapterResult.rawRedactedForLog,
      errorCode: adapterResult.errorCode || null,
    });

    // 6. Persist final state based strictly on provider response
    if (adapterResult.outcome === 'succeeded' && adapterResult.authorizedData) {
      const retentionExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30-day NDPC retention policy
      // Persist confirmed provider data first; wallet settlement can then be retried locally.
      const encryptedSettlementData = encryptSecret(JSON.stringify({
        ...adapterResult.authorizedData,
        __settlementAmountKobo: chargeKobo,
      }));
      await db.transaction(async (tx) => {
        await tx.insert(verificationResults).values({
          requestId: verReq.id, userId,
          summaryStatus: adapterResult.isMockResult ? 'VERIFIED_MOCK' : 'VERIFIED',
          authorizedDataEncrypted: encryptedSettlementData, retentionExpiresAt,
        }).onConflictDoNothing({ target: verificationResults.requestId });
        await tx.update(verificationRequests).set({
          status: 'needs_reconciliation', providerReference: adapterResult.providerReference,
          providerStatus: 'VERIFIED_AWAITING_SETTLEMENT', errorCode: 'WALLET_SETTLEMENT_PENDING',
          errorMessage: 'The provider confirmed this verification. Wallet settlement is pending and can be safely retried without repeating the provider request.',
        }).where(eq(verificationRequests.id, verReq.id));
      });

      const chargeResult = await db.transaction(async (tx) => {
        const requestLock = await tx.execute(
          sql`SELECT status, wallet_transaction_id FROM verification_requests WHERE id = ${verReq.id} FOR UPDATE`,
        );
        const lockedRequest = requestLock.rows[0] as { status: string; wallet_transaction_id: number | null } | undefined;
        if (lockedRequest?.status === 'succeeded' && lockedRequest.wallet_transaction_id) {
          return { ok: true as const, balanceAfter: 0, alreadySettled: true };
        }
        if (!lockedRequest || lockedRequest.status !== 'needs_reconciliation') {
          return { ok: false as const, balanceKobo: 0 };
        }
        const locked = await tx.execute(
          sql`SELECT id, balance_kobo, total_spent_kobo FROM wallets WHERE user_id = ${userId} FOR UPDATE`,
        );
        const walletRow = locked.rows[0] as { id: number; balance_kobo: number; total_spent_kobo: number } | undefined;
        if (!walletRow || walletRow.balance_kobo < chargeKobo) {
          return {
            ok: false as const,
            balanceKobo: walletRow?.balance_kobo ?? 0,
          };
        }

        const balanceBefore = walletRow.balance_kobo;
        const balanceAfter = balanceBefore - chargeKobo;
        await tx
          .update(wallets)
          .set({
            balanceKobo: balanceAfter,
            totalSpentKobo: walletRow.total_spent_kobo + chargeKobo,
            version: sql`${wallets.version} + 1`,
            updatedAt: new Date(),
          })
          .where(eq(wallets.id, walletRow.id));

        const [walletTx] = await tx
          .insert(walletTransactions)
          .values({
            walletId: walletRow.id,
            userId,
            reference: generateReference('WAL'),
            idempotencyKey: `debit:${idempotencyKey}`,
            type: 'debit',
            category: 'verification',
            amountKobo: chargeKobo,
            balanceBeforeKobo: balanceBefore,
            balanceAfterKobo: balanceAfter,
            status: 'completed',
            description: `${service.name}${slipType ? ` - ${slipType.toUpperCase()} Slip` : ''} (${maskedId})`,
            metadataJson: { verificationReference: verReq.reference, serviceCode: service.code, slipType: slipType || null },
          })
          .returning({ id: walletTransactions.id });

        await tx
          .update(verificationRequests)
          .set({
            walletTransactionId: walletTx.id,
            status: 'succeeded',
            amountChargedKobo: chargeKobo,
            providerReference: adapterResult.providerReference,
            providerStatus: adapterResult.providerStatus,
            errorCode: null,
            errorMessage: null,
            completedAt: new Date(),
          })
          .where(eq(verificationRequests.id, verReq.id));

        return { ok: true as const, balanceAfter };
      });

      if (!chargeResult.ok) {
        await db
          .update(verificationRequests)
          .set({
            status: 'needs_reconciliation',
            providerReference: adapterResult.providerReference,
            providerStatus: 'VERIFIED_AWAITING_SETTLEMENT',
            errorCode: 'INSUFFICIENT_WALLET_AFTER_VERIFICATION',
            errorMessage: 'The provider completed the verification, but the wallet balance changed before settlement. No wallet charge was made. Add funds, then check this request status to complete settlement.',
          })
          .where(eq(verificationRequests.id, verReq.id));

        res.status(402).json({
          reference: verReq.reference,
          status: 'needs_reconciliation',
          charged: false,
          error: 'Verification succeeded, but your available wallet balance changed before payment could be collected. Add funds and use Check Status to settle this completed verification without repeating it.',
        });
        return;
      }

      await writeAuditLog({
        actorUserId: userId,
        actorRole: 'customer',
        action: 'verification.succeeded',
        resourceType: 'verification_request',
        resourceId: verReq.reference,
        details: { serviceCode: service.code, environment: adapterResult.environment },
        req,
      });

      res.status(200).json({
        reference: verReq.reference,
        serviceName: service.name,
        serviceCategory: service.category,
        maskedIdentifier: maskedId,
        slipType: slipType || null,
        status: 'succeeded',
        environment: adapterResult.environment,
        isMockResult: adapterResult.isMockResult,
        providerStatus: adapterResult.providerStatus,
        amountChargedKobo: chargeKobo,
        authorizedData: adapterResult.authorizedData,
        slipDownloadUrl: `/api/customer/verifications/${encodeURIComponent(verReq.reference)}/slip`,
        receiptDownloadUrl: `/api/customer/verifications/${encodeURIComponent(verReq.reference)}/slip?format=receipt`,
        createdAt: verReq.createdAt,
        completedAt: new Date().toISOString(),
      });
      return;
    }

    if (adapterResult.outcome === 'needs_reconciliation') {
      // Do NOT auto-refund or retry when provider outcome is unknown after timeout!
      await db
        .update(verificationRequests)
        .set({
          status: 'needs_reconciliation',
          providerReference: adapterResult.providerReference,
          providerStatus: adapterResult.providerStatus,
          errorCode: adapterResult.errorCode,
          errorMessage: adapterResult.errorMessage,
        })
        .where(eq(verificationRequests.id, verReq.id));

      res.status(202).json({
        reference: verReq.reference,
        serviceName: service.name,
        maskedIdentifier: maskedId,
        status: 'needs_reconciliation',
        environment: adapterResult.environment,
        isMockResult: adapterResult.isMockResult,
        providerStatus: adapterResult.providerStatus,
        errorMessage: adapterResult.errorMessage,
        amountChargedKobo: 0,
        charged: false,
      });
      return;
    }

    // Confirmed provider failure: no wallet debit has been made, so no refund is necessary.
    await db
      .update(verificationRequests)
      .set({
        status: 'failed',
        providerReference: adapterResult.providerReference,
        providerStatus: adapterResult.providerStatus,
        errorCode: adapterResult.errorCode,
        errorMessage: adapterResult.errorMessage,
        completedAt: new Date(),
      })
      .where(eq(verificationRequests.id, verReq.id));

    res.status(422).json({
      reference: verReq.reference,
      status: 'failed',
      charged: false,
      refunded: false,
      environment: adapterResult.environment,
      isMockResult: adapterResult.isMockResult,
      providerStatus: adapterResult.providerStatus,
      errorCode: adapterResult.errorCode,
      error: adapterResult.errorMessage || 'Verification failed. Your wallet was not charged.',
    });
  } catch (error) {
    if (confirmedSuccess) {
      try {
        const recoveryExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        const recoveryEncrypted = encryptSecret(JSON.stringify({
          ...confirmedSuccess.authorizedData,
          __settlementAmountKobo: confirmedSuccess.chargeKobo,
        }));
        const recoveryState = await db.transaction(async (tx) => {
          const rows = await tx.execute(sql`SELECT status, wallet_transaction_id FROM verification_requests WHERE id = ${confirmedSuccess!.requestId} FOR UPDATE`);
          const current = rows.rows[0] as { status: string; wallet_transaction_id: number | null } | undefined;
          if (current?.status === 'succeeded' && current.wallet_transaction_id) return 'succeeded';
          await tx.insert(verificationResults).values({
            requestId: confirmedSuccess!.requestId, userId: confirmedSuccess!.userId,
            summaryStatus: confirmedSuccess!.isMockResult ? 'VERIFIED_MOCK' : 'VERIFIED',
            authorizedDataEncrypted: recoveryEncrypted, retentionExpiresAt: recoveryExpiry,
          }).onConflictDoNothing({ target: verificationResults.requestId });
          await tx.update(verificationRequests).set({
            status: 'needs_reconciliation', providerReference: confirmedSuccess!.providerReference,
            providerStatus: 'VERIFIED_AWAITING_SETTLEMENT', errorCode: 'WALLET_SETTLEMENT_PENDING',
            errorMessage: 'Provider success was confirmed. Wallet settlement is pending; use Check Status to safely complete it without repeating verification.',
          }).where(eq(verificationRequests.id, confirmedSuccess!.requestId));
          return 'pending';
        });
        if (recoveryState === 'succeeded') {
          res.status(200).json({ reference: confirmedSuccess.reference, status: 'succeeded', charged: true, message: 'Verification and wallet settlement were already completed.' });
          return;
        }
        res.status(202).json({ reference: confirmedSuccess.reference, status: 'needs_reconciliation', charged: false, message: 'The provider confirmed your verification. Wallet settlement is pending; use Check Status to complete payment safely. The provider will not be called again.' });
        return;
      } catch (recoveryError) {
        console.error('Verification success recovery persistence error:', recoveryError instanceof Error ? recoveryError.message : 'unknown');
      }
    }
    console.error('Verification submit error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to complete verification request. Please check your history before retrying.' });
  }
});

// List customer's own verification history
router.get('/customer/verifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const rows = await db
      .select({
        id: verificationRequests.id,
        reference: verificationRequests.reference,
        serviceName: verificationServices.name,
        serviceCode: verificationServices.code,
        serviceCategory: verificationServices.category,
        maskedIdentifier: verificationRequests.maskedIdentifier,
        consentPurpose: verificationRequests.consentPurpose,
        slipType: verificationRequests.slipType,
        verificationMethod: verificationRequests.verificationMethod,
        isRefundable: verificationRequests.isRefundable,
        status: verificationRequests.status,
        environment: verificationRequests.environment,
        amountChargedKobo: verificationRequests.amountChargedKobo,
        providerStatus: verificationRequests.providerStatus,
        errorMessage: verificationRequests.errorMessage,
        retentionExpiresAt: verificationResults.retentionExpiresAt,
        hasResult: sql<boolean>`${verificationResults.id} is not null`,
        createdAt: verificationRequests.createdAt,
        completedAt: verificationRequests.completedAt,
      })
      .from(verificationRequests)
      .innerJoin(verificationServices, eq(verificationRequests.serviceId, verificationServices.id))
      .leftJoin(verificationResults, eq(verificationRequests.id, verificationResults.requestId))
      .where(eq(verificationRequests.userId, userId))
      .orderBy(desc(verificationRequests.createdAt))
      .limit(100);

    res.json({ verifications: rows });
  } catch (error) {
    console.error('Fetch verifications error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load verification history.' });
  }
});

function buildSafePhotoDataUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 32 || trimmed.length > 2_000_000) return null;
  if (/^data:image\/(jpeg|jpg|png);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  const clean = trimmed.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/=]+$/.test(clean)) return null;
  if (clean.startsWith('/9j/')) return `data:image/jpeg;base64,${clean}`;
  if (clean.startsWith('iVBOR')) return `data:image/png;base64,${clean}`;
  return null;
}

async function resolveAuthorizedDataForRow(params: {
  requestId: number;
  userId: number;
  encryptedData: string | null;
  environment: string;
}): Promise<{ authorizedData: Record<string, unknown> | null; decryptionUnavailable: boolean }> {
  let decryptedObj: Record<string, unknown> | null = null;
  if (params.encryptedData) {
    const decrypted = decryptSecret(params.encryptedData);
    if (decrypted) {
      try {
        const parsed = JSON.parse(decrypted);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          decryptedObj = parsed as Record<string, unknown>;
        }
      } catch {
        // Fall through to check request log if available
      }
    }
  }

  const hasPdfAlready = Boolean(decodeBase64Pdf(decryptedObj?.['pdfBase64'] || decryptedObj?.['slipBase64']));
  const hasRichFields =
    Boolean(decryptedObj) &&
    hasPdfAlready &&
    (Boolean(decryptedObj?.['fullName']) || Boolean(decryptedObj?.['surname']) || Boolean(decryptedObj?.['slipUrl']));

  // For live/sandbox records where encryption rotated OR an earlier parser only saved a placeholder
  // (e.g. {"verificationStatus":"PROVIDER_RESPONSE_RECEIVED"} without pdfBase64 / user_data),
  // safely recover & merge the provider response strictly scoped to this owner-verified requestId.
  if (params.environment !== 'mock' && !hasRichFields) {
    const [logRow] = await db
      .select({ responseRedacted: apiRequestLogs.responseRedacted })
      .from(apiRequestLogs)
      .where(and(eq(apiRequestLogs.requestId, params.requestId), inArray(apiRequestLogs.httpStatus, [200, 201])))
      .orderBy(desc(apiRequestLogs.id))
      .limit(1);

    if (logRow?.responseRedacted) {
      try {
        const parsedLog = JSON.parse(logRow.responseRedacted) as Record<string, unknown>;
        const recovered = extractSafeProviderFields(parsedLog);
        const recoveredHasUsefulData =
          Object.keys(recovered).some((k) => k !== 'verificationStatus') ||
          Boolean(recovered['pdfBase64']) ||
          Boolean(recovered['slipUrl']);

        if (recoveredHasUsefulData) {
          const merged: Record<string, unknown> = { ...(decryptedObj || {}) };
          for (const [k, v] of Object.entries(recovered)) {
            if (k === 'verificationStatus' && v === 'PROVIDER_RESPONSE_RECEIVED') continue;
            const existing = merged[k];
            if (existing === undefined || existing === null || existing === '') {
              merged[k] = v;
            }
          }
          // Replace legacy placeholder status when richer provider fields are recovered
          if (merged['verificationStatus'] === 'PROVIDER_RESPONSE_RECEIVED' && Object.keys(merged).length > 1) {
            delete merged['verificationStatus'];
          }

          // Self-heal the encrypted verification_results row if a permanent ENCRYPTION_KEY is configured
          const permanentEncKey = isPersistentEncryptionKeyConfigured();
          if (permanentEncKey && !hasPdfAlready && Boolean(decodeBase64Pdf(merged['pdfBase64'] || merged['slipBase64']))) {
            await db
              .update(verificationResults)
              .set({ authorizedDataEncrypted: encryptSecret(JSON.stringify(merged)) })
              .where(and(eq(verificationResults.requestId, params.requestId), eq(verificationResults.userId, params.userId)))
              .catch(() => undefined);
          }

          const publicMerged = { ...merged };
          delete publicMerged['__settlementAmountKobo'];
          return { authorizedData: publicMerged, decryptionUnavailable: false };
        }
      } catch {
        // Ignore parse failures and return decryptedObj if we had one
      }
    }
  }

  if (decryptedObj) {
    const publicData = { ...decryptedObj };
    delete publicData['__settlementAmountKobo'];
    return { authorizedData: publicData, decryptionUnavailable: false };
  }

  return {
    authorizedData: null,
    decryptionUnavailable: Boolean(params.encryptedData),
  };
}

// Fetch single verification receipt (strictly owner-scoped)
router.get('/customer/verifications/:reference', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const reference = req.params.reference;

    const rows = await db
      .select({
        id: verificationRequests.id,
        reference: verificationRequests.reference,
        serviceName: verificationServices.name,
        serviceCategory: verificationServices.category,
        maskedIdentifier: verificationRequests.maskedIdentifier,
        consentPurpose: verificationRequests.consentPurpose,
        slipType: verificationRequests.slipType,
        verificationMethod: verificationRequests.verificationMethod,
        isRefundable: verificationRequests.isRefundable,
        status: verificationRequests.status,
        environment: verificationRequests.environment,
        amountChargedKobo: verificationRequests.amountChargedKobo,
        providerReference: verificationRequests.providerReference,
        providerStatus: verificationRequests.providerStatus,
        errorCode: verificationRequests.errorCode,
        errorMessage: verificationRequests.errorMessage,
        createdAt: verificationRequests.createdAt,
        completedAt: verificationRequests.completedAt,
        encryptedData: verificationResults.authorizedDataEncrypted,
        retentionExpiresAt: verificationResults.retentionExpiresAt,
      })
      .from(verificationRequests)
      .innerJoin(verificationServices, eq(verificationRequests.serviceId, verificationServices.id))
      .leftJoin(verificationResults, eq(verificationRequests.id, verificationResults.requestId))
      .where(and(eq(verificationRequests.reference, reference), eq(verificationRequests.userId, userId)))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: 'Verification record not found.' });
      return;
    }

    const row = rows[0];
    const resolved = row.status === 'succeeded'
      ? await resolveAuthorizedDataForRow({
          requestId: row.id,
          userId,
          encryptedData: row.encryptedData,
          environment: row.environment,
        })
      : { authorizedData: null, decryptionUnavailable: false };

    let authorizedData: Record<string, unknown> | null = null;
    let hasStoredPdf = false;
    let hasSlipUrl = false;
    let photoDataUrl: string | null = null;

    if (resolved.authorizedData) {
      const parsed = resolved.authorizedData;
      hasStoredPdf = Boolean(decodeBase64Pdf(parsed['pdfBase64'] || parsed['slipBase64']));
      hasSlipUrl = typeof parsed['slipUrl'] === 'string' && parsed['slipUrl'].startsWith('https://');
      photoDataUrl = buildSafePhotoDataUrl(parsed['photoBase64']);

      const displayCopy: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (
          k === 'pdfBase64' ||
          k === 'slipBase64' ||
          k === 'photoBase64' ||
          k === 'slipUrl' ||
          k === 'pdfUrl' ||
          k === 'download_url'
        ) {
          continue;
        }
        displayCopy[k] = v;
      }
      authorizedData = displayCopy;
    }

    const isLive = row.environment !== 'mock';
    const provider = isLive ? await getActiveProviderConfig() : null;
    const hasLiveEndpoint = Boolean(
      provider &&
        provider.environment !== 'mock' &&
        provider.isEnabled &&
        provider.apiKey &&
        !isSelfReferentialProviderHost(provider.baseUrl) &&
        (provider.endpointMappings['slips.download']?.path?.trim().startsWith('/') ||
          provider.providerName.trim().toLowerCase() === 'hubbu'),
    );
    const providerSlipSource: 'stored' | 'url' | 'live_endpoint' | 'none' = hasStoredPdf
      ? 'stored'
      : hasSlipUrl
        ? 'url'
        : hasLiveEndpoint
          ? 'live_endpoint'
          : 'none';
    const hasProviderPdf = providerSlipSource !== 'none';

    const slipExpired =
      row.status === 'succeeded' &&
      Boolean(row.retentionExpiresAt && new Date(row.retentionExpiresAt).getTime() < Date.now());
    const encodedRef = encodeURIComponent(row.reference);
    const sourceQuery = isLive ? '&source=provider' : '';

    res.json({
      receipt: {
        reference: row.reference,
        serviceName: row.serviceName,
        serviceCategory: row.serviceCategory,
        maskedIdentifier: row.maskedIdentifier,
        consentPurpose: row.consentPurpose,
        slipType: row.slipType,
        verificationMethod: row.verificationMethod,
        isRefundable: row.isRefundable,
        status: row.status,
        environment: row.environment,
        isMockResult: row.environment === 'mock',
        amountChargedKobo: row.amountChargedKobo,
        providerReference: row.providerReference,
        providerStatus: row.providerStatus,
        errorMessage: row.errorMessage,
        authorizedData,
        decryptionUnavailable: resolved.decryptionUnavailable,
        hasDownloadableSlip: row.status === 'succeeded' && !slipExpired,
        hasProviderPdf,
        providerSlipSource,
        photoDataUrl,
        slipPreviewUrl:
          row.status === 'succeeded' && !slipExpired
            ? `/api/customer/verifications/${encodedRef}/slip?inline=1${sourceQuery}`
            : null,
        // Keep the official provider PDF separate from the clearly labelled SmartVarfy-generated record.
        slipDownloadUrl:
          row.status === 'succeeded' && !slipExpired
            ? `/api/customer/verifications/${encodedRef}/slip${isLive ? '?source=provider' : ''}`
            : null,
        smartVarfySlipDownloadUrl:
          row.status === 'succeeded' && !slipExpired
            ? `/api/customer/verifications/${encodedRef}/slip?source=generated`
            : null,
        receiptDownloadUrl: `/api/customer/verifications/${encodedRef}/slip?format=receipt`,
        slipExpired,
        retentionExpiresAt: row.retentionExpiresAt,
        createdAt: row.createdAt,
        completedAt: row.completedAt,
        customerName: req.authUser!.fullName,
        customerEmail: req.authUser!.email,
      },
    });
  } catch (error) {
    console.error('Receipt lookup error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load verification receipt.' });
  }
});

// Download or Inline Preview Verification Slip / Receipt as Real Binary PDF (owner-scoped)
// For live/sandbox records requesting a slip (or source=provider): ONLY returns the authentic
// provider/NIMC PDF (stored base64 -> allowlisted provider URL -> live slips.download endpoint).
// Never silently substitutes a platform-generated PDF when the official provider slip is requested.
router.get('/customer/verifications/:reference/slip', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const reference = String(req.params.reference || '').trim();
    const format: 'slip' | 'receipt' = req.query.format === 'receipt' ? 'receipt' : 'slip';
    const isInline = req.query.inline === '1' || req.query.inline === 'true';
    const requestedSource = String(req.query.source || '').toLowerCase();
    const disposition = isInline ? 'inline' : 'attachment';

    const rows = await db
      .select({
        id: verificationRequests.id,
        reference: verificationRequests.reference,
        serviceCode: verificationServices.code,
        serviceName: verificationServices.name,
        serviceCategory: verificationServices.category,
        maskedIdentifier: verificationRequests.maskedIdentifier,
        consentPurpose: verificationRequests.consentPurpose,
        slipType: verificationRequests.slipType,
        verificationMethod: verificationRequests.verificationMethod,
        isRefundable: verificationRequests.isRefundable,
        status: verificationRequests.status,
        environment: verificationRequests.environment,
        amountChargedKobo: verificationRequests.amountChargedKobo,
        providerReference: verificationRequests.providerReference,
        providerStatus: verificationRequests.providerStatus,
        errorMessage: verificationRequests.errorMessage,
        createdAt: verificationRequests.createdAt,
        completedAt: verificationRequests.completedAt,
        encryptedData: verificationResults.authorizedDataEncrypted,
        retentionExpiresAt: verificationResults.retentionExpiresAt,
      })
      .from(verificationRequests)
      .innerJoin(verificationServices, eq(verificationRequests.serviceId, verificationServices.id))
      .leftJoin(verificationResults, eq(verificationRequests.id, verificationResults.requestId))
      .where(and(eq(verificationRequests.reference, reference), eq(verificationRequests.userId, userId)))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: 'Verification record not found.' });
      return;
    }

    const row = rows[0];
    const effectiveMode: 'slip' | 'receipt' = row.status === 'succeeded' && format === 'slip' ? 'slip' : 'receipt';
    const isLive = row.environment !== 'mock';
    const requireProviderPdf =
      effectiveMode === 'slip' && (requestedSource === 'provider' || (isLive && requestedSource !== 'generated'));

    if (
      effectiveMode === 'slip' &&
      row.retentionExpiresAt &&
      new Date(row.retentionExpiresAt).getTime() < Date.now()
    ) {
      res.status(410).json({
        error: 'This slip has passed its 30-day retention period and can no longer be downloaded.',
      });
      return;
    }

    const resolved = row.status === 'succeeded'
      ? await resolveAuthorizedDataForRow({
          requestId: row.id,
          userId,
          encryptedData: row.encryptedData,
          environment: row.environment,
        })
      : { authorizedData: null, decryptionUnavailable: false };
    const authorizedData = resolved.authorizedData;
    const filename = buildSafeFilename(row.reference, row.serviceCode, row.slipType, effectiveMode);

    // 1. Serve official upstream provider/NIMC PDF when downloading or previewing a completed slip
    if (effectiveMode === 'slip' && requestedSource !== 'generated') {
      const correlationId = crypto.randomUUID().slice(0, 8);
      res.setHeader('X-Slip-Request-Id', correlationId);

      const storedPdf = decodeBase64Pdf(authorizedData?.['pdfBase64'] || authorizedData?.['slipBase64']);
      if (storedPdf) {
        if (!isInline) {
          await writeAuditLog({
            actorUserId: userId,
            actorRole: 'customer',
            action: 'slip.downloaded',
            resourceType: 'verification_request',
            resourceId: row.reference,
            details: { serviceCode: row.serviceCode, slipType: row.slipType, environment: row.environment, source: 'provider_pdf_stored' },
            req,
          });
        }
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Slip-Source', 'provider_pdf_stored');
        res.send(storedPdf);
        return;
      }

      const storedUrl = typeof authorizedData?.['slipUrl'] === 'string' ? authorizedData['slipUrl'] : '';
      if (storedUrl) {
        const remotePdf = await fetchAllowlistedPdfFromUrl(storedUrl, correlationId);
        if (remotePdf) {
          if (!isInline) {
            await writeAuditLog({
              actorUserId: userId,
              actorRole: 'customer',
              action: 'slip.downloaded',
              resourceType: 'verification_request',
              resourceId: row.reference,
              details: { serviceCode: row.serviceCode, slipType: row.slipType, environment: row.environment, source: 'provider_pdf_url' },
              req,
            });
          }
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('X-Slip-Source', 'provider_pdf_url');
          res.send(remotePdf);
          return;
        }
      }

      // 2. If record was executed live, attempt configured Hubbu slips.download endpoint
      const rawTxId = authorizedData?.['transaction_id'];
      const txId =
        (typeof rawTxId === 'string' || typeof rawTxId === 'number') && String(rawTxId).trim()
          ? String(rawTxId).trim()
          : null;
      const effectiveSlipType =
        row.slipType ||
        (typeof authorizedData?.['slipType'] === 'string' && authorizedData['slipType'].trim()
          ? authorizedData['slipType'].trim().toLowerCase()
          : null);

      if (isLive) {
        const livePdf = await fetchLiveProviderSlipPdf({
          reference: row.reference,
          providerReference: row.providerReference,
          transactionId: txId,
          downloadUrl: storedUrl || null,
          slipType: effectiveSlipType,
          correlationId,
        });
        if (livePdf) {
          if (!isInline) {
            await writeAuditLog({
              actorUserId: userId,
              actorRole: 'customer',
              action: 'slip.downloaded',
              resourceType: 'verification_request',
              resourceId: row.reference,
              details: { serviceCode: row.serviceCode, slipType: effectiveSlipType, environment: row.environment, source: 'provider_pdf_live' },
              req,
            });
          }
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('X-Slip-Source', 'provider_pdf_live');
          res.send(livePdf);
          return;
        }
      }

      // Never silently replace a live NIMC/provider slip with a platform-generated summary PDF!
      if (requireProviderPdf) {
        const provider = await getActiveProviderConfig();
        const providerBaseHost = (() => { try { return new URL(provider.baseUrl).hostname; } catch { return ''; } })();
        const slipMap = provider.endpointMappings['slips.download'];
        const selfRefBase = isSelfReferentialProviderHost(provider.baseUrl);
        console.warn('[official-slip]', JSON.stringify({
          stage: 'slip_unavailable',
          correlationId,
          reference: row.reference,
          recordEnv: row.environment,
          hasEncryptedRow: Boolean(row.encryptedData),
          decryptionUnavailable: resolved.decryptionUnavailable,
          hasStoredUrl: Boolean(storedUrl),
          hasTxId: Boolean(txId),
          providerEnv: provider.environment,
          providerEnabled: provider.isEnabled,
          providerBaseHost,
          selfReferentialBase: selfRefBase,
          hasApiKey: Boolean(provider.apiKey),
          keyNeedsResave: provider.keyNeedsResave,
          encryptionKeyConfigured: provider.encryptionKeyConfigured,
          slipMappingMethod: slipMap?.method || 'unmapped',
          slipMappingPath: slipMap?.path || null,
        }));

        let errorMessage =
          'The official slip PDF from the verification server could not be retrieved for this record right now. Please tap Retry Slip or check this reference in your Hubbu dashboard.';
        if (!provider.encryptionKeyConfigured) {
          errorMessage =
            'Set ENCRYPTION_KEY in Settings → Secrets and re-save your Hubbu API key in Admin Console → API Management to retrieve official slips.';
        } else if (provider.keyNeedsResave) {
          errorMessage =
            'Your saved Hubbu API key needs to be re-saved in Admin Console → API Management before retrieving live slips.';
        } else if (!provider.apiKey) {
          errorMessage =
            'No active Hubbu API key is configured. Add your API key in Settings → Secrets or Admin Console → API Management.';
        } else if (selfRefBase) {
          errorMessage =
            'The configured verification API base URL points to this app instead of Hubbu. Update it to https://hubbu.com.ng/api/v1 in Admin Console → API Management.';
        } else if (provider.environment === 'mock' || !provider.isEnabled) {
          errorMessage =
            'Live verification provider is currently disabled or in mock mode. Enable Hubbu Live mode in Admin Console → API Management to retrieve official slips.';
        }
        res.status(404).json({
          source: 'provider_unavailable',
          correlationId,
          error: errorMessage,
        });
        return;
      }
    }

    // 3. Generate printable PDF receipt (or mock-mode test slip)
    const pdfBytes = await generateVerificationPdf({
      reference: row.reference,
      serviceCode: row.serviceCode,
      serviceName: row.serviceName,
      serviceCategory: row.serviceCategory,
      maskedIdentifier: row.maskedIdentifier,
      slipType: row.slipType,
      verificationMethod: row.verificationMethod,
      isRefundable: row.isRefundable,
      status: row.status,
      environment: row.environment,
      isMockResult: row.environment === 'mock',
      isGeneratedFallback: requestedSource === 'generated' && row.environment !== 'mock',
      amountChargedKobo: row.amountChargedKobo,
      providerReference: row.providerReference,
      providerStatus: row.providerStatus,
      consentPurpose: row.consentPurpose,
      errorMessage: row.errorMessage,
      customerName: req.authUser!.fullName,
      customerEmail: req.authUser!.email,
      authorizedData,
      createdAt: row.createdAt,
      completedAt: row.completedAt,
      retentionExpiresAt: row.retentionExpiresAt,
      mode: effectiveMode,
    });

    if (!isInline) {
      await writeAuditLog({
        actorUserId: userId,
        actorRole: 'customer',
        action: effectiveMode === 'slip' ? 'slip.downloaded' : 'receipt.downloaded',
        resourceType: 'verification_request',
        resourceId: row.reference,
        details: { serviceCode: row.serviceCode, slipType: row.slipType, environment: row.environment, source: 'generated_pdf' },
        req,
      });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Slip-Source', 'generated_pdf');
    res.send(Buffer.from(pdfBytes));
  } catch (error) {
    console.error('Slip download error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to retrieve downloadable slip PDF. Please try again.' });
  }
});

// Check status / reconcile a timed-out verification request before retrying
router.post('/customer/verifications/:reference/reconcile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const reference = req.params.reference;
    const [verReq] = await db
      .select()
      .from(verificationRequests)
      .where(and(eq(verificationRequests.reference, reference), eq(verificationRequests.userId, userId)))
      .limit(1);

    if (!verReq) {
      res.status(404).json({ error: 'Verification request not found.' });
      return;
    }
    if (verReq.status === 'processing') {
      const ageMs = Date.now() - new Date(verReq.createdAt).getTime();
      if (ageMs < 90_000) {
        res.status(409).json({ status: 'processing', error: 'This verification is still running. Wait a little, then check its status again.' });
        return;
      }
      // A server restart can leave a request in processing. Promote it to unknown status;
      // never repeat the provider call or charge while its outcome is uncertain.
      await db.update(verificationRequests).set({
        status: 'needs_reconciliation',
        providerStatus: verReq.providerStatus || 'UNKNOWN_AFTER_SERVER_INTERRUPTION',
        errorCode: 'REQUEST_INTERRUPTED_STATUS_UNKNOWN',
        errorMessage: 'The request stopped before its final result was saved. Its provider status is unknown; do not submit it again until checked with support/provider.',
      }).where(eq(verificationRequests.id, verReq.id));
    } else if (verReq.status !== 'needs_reconciliation') {
      res.status(400).json({ error: 'Only requests awaiting provider confirmation or wallet settlement can be reconciled.' });
      return;
    }

    // Provider success is already recorded and encrypted. Settle it locally; never call Hubbu again.
    if (verReq.providerStatus === 'VERIFIED_AWAITING_SETTLEMENT') {
      const [storedResult] = await db.select({ encrypted: verificationResults.authorizedDataEncrypted })
        .from(verificationResults)
        .where(and(eq(verificationResults.requestId, verReq.id), eq(verificationResults.userId, userId)))
        .limit(1);
      const decrypted = storedResult?.encrypted ? decryptSecret(storedResult.encrypted) : null;
      let storedData: Record<string, unknown> | null = null;
      try {
        const parsedData = decrypted ? JSON.parse(decrypted) : null;
        if (parsedData && typeof parsedData === 'object' && !Array.isArray(parsedData)) storedData = parsedData as Record<string, unknown>;
      } catch { storedData = null; }
      const amountDue = Number(storedData?.['__settlementAmountKobo']);
      if (!storedData || !Number.isSafeInteger(amountDue) || amountDue <= 0) {
        res.status(409).json({ error: 'The confirmed provider result is saved, but its settlement details need administrator review. No additional provider request was sent and no new charge was made.' });
        return;
      }

      const settlement = await db.transaction(async (tx) => {
        const requestRows = await tx.execute(sql`SELECT status, wallet_transaction_id, idempotency_key FROM verification_requests WHERE id = ${verReq.id} FOR UPDATE`);
        const lockedReq = requestRows.rows[0] as { status: string; wallet_transaction_id: number | null; idempotency_key: string | null } | undefined;
        if (lockedReq?.status === 'succeeded' && lockedReq.wallet_transaction_id) return { status: 'succeeded' as const, duplicate: true };
        if (!lockedReq || lockedReq.status !== 'needs_reconciliation') return { status: 'pending' as const };
        const walletRows = await tx.execute(sql`SELECT id, balance_kobo, total_spent_kobo FROM wallets WHERE user_id = ${userId} FOR UPDATE`);
        const walletRow = walletRows.rows[0] as { id: number; balance_kobo: number; total_spent_kobo: number } | undefined;
        if (!walletRow || walletRow.balance_kobo < amountDue) return { status: 'insufficient' as const, balanceKobo: walletRow?.balance_kobo ?? 0 };
        const after = walletRow.balance_kobo - amountDue;
        await tx.update(wallets).set({ balanceKobo: after, totalSpentKobo: walletRow.total_spent_kobo + amountDue, version: sql`${wallets.version} + 1`, updatedAt: new Date() }).where(eq(wallets.id, walletRow.id));
        const [walletTx] = await tx.insert(walletTransactions).values({
          walletId: walletRow.id, userId, reference: generateReference('WAL'),
          idempotencyKey: `debit:${lockedReq.idempotency_key || verReq.reference}`,
          type: 'debit', category: 'verification', amountKobo: amountDue,
          balanceBeforeKobo: walletRow.balance_kobo, balanceAfterKobo: after, status: 'completed',
          description: `Completed verification settlement (${verReq.maskedIdentifier})`,
          metadataJson: { verificationReference: verReq.reference, recoverySettlement: true, slipType: verReq.slipType },
        }).returning({ id: walletTransactions.id });
        await tx.update(verificationRequests).set({
          walletTransactionId: walletTx.id, status: 'succeeded', amountChargedKobo: amountDue,
          providerStatus: 'VERIFIED', errorCode: null, errorMessage: null, completedAt: new Date(),
        }).where(eq(verificationRequests.id, verReq.id));
        return { status: 'succeeded' as const, duplicate: false, balanceAfter: after };
      });

      if (settlement.status === 'insufficient') {
        res.status(402).json({ status: 'needs_reconciliation', charged: false, error: `Verification is confirmed. Add at least ₦${(amountDue / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })} to your wallet, then check status again. No charge has been made yet.` });
        return;
      }
      if (settlement.status === 'pending') {
        res.status(409).json({ status: 'needs_reconciliation', charged: false, error: 'This request is being settled. Refresh your verification history shortly.' });
        return;
      }
      res.json({ status: 'succeeded', charged: true, duplicate: settlement.duplicate, message: settlement.duplicate ? 'This confirmed verification was already settled.' : 'Confirmed verification safely settled. Your wallet was charged once.' });
      return;
    }

    const check = await checkProviderTransactionStatus(verReq.reference, verReq.providerReference);
    if (check.status === 'failed') {
      if (verReq.walletTransactionId) {
        // Backward compatibility: refund only requests charged by the previous flow.
        await db.transaction(async (tx) => {
        const locked = await tx.execute(
          sql`SELECT id, balance_kobo, total_spent_kobo FROM wallets WHERE user_id = ${userId} FOR UPDATE`,
        );
        const wRow = locked.rows[0] as { id: number; balance_kobo: number; total_spent_kobo: number };
        const after = wRow.balance_kobo + verReq.amountChargedKobo;

        await tx
          .update(wallets)
          .set({
            balanceKobo: after,
            totalSpentKobo: Math.max(0, wRow.total_spent_kobo - verReq.amountChargedKobo),
            version: sql`${wallets.version} + 1`,
            updatedAt: new Date(),
          })
          .where(eq(wallets.id, wRow.id));

        await tx.insert(walletTransactions).values({
          walletId: wRow.id,
          userId,
          reference: generateReference('REF'),
          idempotencyKey: `reconcile-refund:${verReq.reference}`,
          type: 'refund',
          category: 'refund',
          amountKobo: verReq.amountChargedKobo,
          balanceBeforeKobo: wRow.balance_kobo,
          balanceAfterKobo: after,
          status: 'completed',
          description: `Reconciled refund for timed-out request ${verReq.reference}`,
        });

        await tx
          .update(verificationRequests)
          .set({
            status: 'failed',
            providerStatus: check.isMock ? 'MOCK_RECONCILED_REFUNDED' : 'PROVIDER_FAILED',
            errorMessage: check.message,
            completedAt: new Date(),
          })
          .where(eq(verificationRequests.id, verReq.id));
        });
      } else {
        // New flow: pending provider requests were never charged, so mark failed without refund.
        await db
          .update(verificationRequests)
          .set({
            status: 'failed',
            providerStatus: check.isMock ? 'MOCK_FAILED_NO_CHARGE' : 'PROVIDER_FAILED_NO_CHARGE',
            errorMessage: check.message,
            completedAt: new Date(),
          })
          .where(eq(verificationRequests.id, verReq.id));
      }
    }

    res.json({ status: check.status, message: check.message });
  } catch (error) {
    console.error('Reconcile error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to reconcile request status.' });
  }
});

// Paystack Dedicated Virtual Account providers (customer-facing list)
router.get('/customer/wallet/dedicated-account/providers', requireAuth, async (_req: AuthRequest, res) => {
  try {
    const paystack = await getPaystackConfig();
    if (!paystack.secretKey || !paystack.secretKey.startsWith('sk_live_') || paystack.keyNeedsResave) {
      res.status(503).json({ error: 'A valid live Paystack Secret Key is required for dedicated virtual-account requests.' });
      return;
    }
    const result = await getPaystackDvaProviders(paystack.secretKey);
    if (!result.ok) {
      res.status(502).json({ error: result.error });
      return;
    }
    res.json({ providers: result.providers });
  } catch (error) {
    console.error('DVA provider list error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load available transfer banks.' });
  }
});

// Request a customer-linked Paystack DVA. BVN/account details are sent to Paystack only;
// they are deliberately not persisted in SmartVarfy.
router.post('/customer/wallet/dedicated-account/request', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    preferredBank: z.string().min(2).max(80),
    bvn: z.string().regex(/^\d{11}$/, 'Enter a valid 11-digit BVN.'),
    accountNumber: z.string().trim().optional().transform((v) => (v ? v : undefined)),
    bankCode: z.string().trim().optional().transform((v) => (v ? v : undefined)),
    consentAccepted: z.literal(true),
  }).superRefine((val, ctx) => {
    const hasAcc = Boolean(val.accountNumber);
    const hasCode = Boolean(val.bankCode);
    if (hasAcc !== hasCode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide both your 10-digit linked bank account number and bank code, or leave both blank to try BVN only.',
      });
      return;
    }
    if (val.accountNumber && !/^\d{10}$/.test(val.accountNumber)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Linked bank account number must be 10 digits.',
      });
    }
    if (val.bankCode && !/^\d{3,10}$/.test(val.bankCode)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Bank code must be 3 to 10 digits.',
      });
    }
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Select a transfer bank, enter a valid 11-digit BVN, and confirm consent.' });
    return;
  }

  const userId = req.authUser!.id;
  const paystack = await getPaystackConfig();
  if (!paystack.secretKey || !paystack.secretKey.startsWith('sk_live_') || paystack.keyNeedsResave) {
    res.status(503).json({ error: 'A valid live Paystack Secret Key is required. No account request was sent.' });
    return;
  }

  try {
    const providers = await getPaystackDvaProviders(paystack.secretKey);
    if (!providers.ok) {
      res.status(502).json({ error: providers.error });
      return;
    }
    if (!providers.providers.some((provider) => provider.slug === parsed.data.preferredBank)) {
      res.status(400).json({ error: 'That transfer bank is not currently available from Paystack.' });
      return;
    }

    const [user] = await db.select({
      email: users.email,
      fullName: users.fullName,
      phone: users.phone,
    }).from(users).where(eq(users.id, userId)).limit(1);
    if (!user?.email || !user.phone?.trim()) {
      res.status(400).json({ error: 'Complete your profile with a valid phone number before requesting a virtual account.' });
      return;
    }
    const nameParts = user.fullName.trim().split(/\s+/);
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || firstName;
    if (!firstName || !lastName) {
      res.status(400).json({ error: 'Add your full name in Account & Profile before requesting a virtual account.' });
      return;
    }

    const [existing] = await db.select().from(dedicatedVirtualAccounts)
      .where(eq(dedicatedVirtualAccounts.userId, userId)).limit(1);
    if (existing?.status === 'active' && existing.accountNumber) {
      res.json({ account: existing, message: 'Your dedicated bank account is already active.' });
      return;
    }
    if (existing?.status === 'pending') {
      res.status(202).json({ account: existing, message: 'Your virtual-account assignment is still processing. Wait for Paystack confirmation before submitting again.' });
      return;
    }

    if (existing) {
      await db.update(dedicatedVirtualAccounts).set({
        status: 'pending', failureReason: null, accountNumber: null, accountName: null,
        bankName: null, bankSlug: parsed.data.preferredBank, updatedAt: new Date(),
      }).where(eq(dedicatedVirtualAccounts.userId, userId));
    } else {
      await db.insert(dedicatedVirtualAccounts).values({
        userId, provider: 'paystack', status: 'pending', bankSlug: parsed.data.preferredBank,
      });
    }

    const assigned = await assignPaystackDedicatedAccount({
      secretKey: paystack.secretKey,
      email: user.email,
      firstName,
      lastName,
      phone: user.phone,
      preferredBank: parsed.data.preferredBank,
      bvn: parsed.data.bvn,
      ...(parsed.data.accountNumber && parsed.data.bankCode
        ? { accountNumber: parsed.data.accountNumber, bankCode: parsed.data.bankCode }
        : {}),
    });

    if (!assigned.ok) {
      if (assigned.definitive) {
        await db.update(dedicatedVirtualAccounts).set({
          status: 'failed',
          failureReason: assigned.error.slice(0, 240),
          updatedAt: new Date(),
        }).where(eq(dedicatedVirtualAccounts.userId, userId));
        res.status(502).json({ error: assigned.error });
      } else {
        // A timeout/network error may occur after Paystack accepted the request.
        // Keep the row pending to prevent duplicate account assignment attempts.
        res.status(202).json({ status: 'pending', message: 'We could not confirm Paystack’s response. Your request is being held safely to prevent duplicate account assignment. Please contact support before retrying.' });
      }
      return;
    }

    res.status(202).json({
      message: 'Paystack accepted your virtual-account request. It will appear in your wallet after Paystack confirms assignment.',
      status: 'pending',
    });
  } catch (error) {
    console.error('DVA assignment request failed:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to request a virtual account right now. Check the wallet before retrying.' });
  }
});

// Wallet Overview & Ledger
router.get('/customer/wallet', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);
    const transactions = await db
      .select()
      .from(walletTransactions)
      .where(eq(walletTransactions.userId, userId))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(100);
    const payments = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.userId, userId))
      .orderBy(desc(paymentTransactions.createdAt))
      .limit(50);

    const [dedicatedAccount] = await db.select().from(dedicatedVirtualAccounts).where(eq(dedicatedVirtualAccounts.userId, userId)).limit(1);
    const paystack = await getPaystackConfig();
    res.json({
      dedicatedAccount: dedicatedAccount || null,
      wallet: wallet || { currency: 'NGN', balanceKobo: 0, totalFundedKobo: 0, totalSpentKobo: 0 },
      transactions,
      payments,
      gateway: {
        provider: 'paystack',
        hasSecretKey: paystack.hasSecretKey,
        keyNeedsResave: paystack.keyNeedsResave,
        encryptionKeyConfigured: paystack.encryptionKeyConfigured,
        mode: paystack.mode,
      },
    });
  } catch (error) {
    console.error('Wallet overview error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load wallet information.' });
  }
});

// Initialize Wallet Funding via Paystack (creates pending payment record; balance is NOT credited here!)
router.post('/customer/wallet/initialize-funding', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    amountNaira: z.number().min(500, 'Minimum wallet deposit is ₦500.').max(5_000_000, 'Maximum single deposit is ₦5,000,000.'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter a valid funding amount.' });
    return;
  }

  try {
    const userId = req.authUser!.id;
    const amountKobo = Math.round(parsed.data.amountNaira * 100);
    const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);
    if (!wallet) {
      res.status(404).json({ error: 'Wallet not found.' });
      return;
    }

    const paystack = await getPaystackConfig();
    if (paystack.keyNeedsResave) {
      res.status(503).json({
        error:
          'Paystack Secret Key could not be unlocked after a server restart. Set ENCRYPTION_KEY (and optionally PAYSTACK_SECRET_KEY) in Settings → Secrets, then re-save your Paystack key in Admin Console → API Management.',
      });
      return;
    }
    // In live mode Paystack creates the reference. SmartVarfy only stores it
    // after Paystack has initialized checkout successfully.
    let reference = '';
    let authorizationUrl: string | null = null;
    if (paystack.mode === 'live_configured' && paystack.secretKey) {
      const fwdProto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
      const fwdHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
      const origin =
        process.env['APP_URL']?.trim().replace(/\/+$/, '') ||
        `${fwdProto}://${fwdHost}`;
      // Paystack appends its own transaction reference to this callback URL.
      const callbackUrl = `${origin}/`;

      const init = await initializePaystackTransaction({
        secretKey: paystack.secretKey,
        email: req.authUser!.email,
        amountKobo,
        callbackUrl,
      });

      if (!init.ok) {
        res.status(502).json({ error: init.error });
        return;
      }
      reference = init.reference;
      authorizationUrl = init.authorizationUrl;
    } else {
      // Local sandbox testing remains separate from real Paystack references.
      reference = generateReference('PAY');
    }

    const [payment] = await db
      .insert(paymentTransactions)
      .values({
        userId,
        walletId: wallet.id,
        reference,
        gateway: paystack.mode === 'live_configured' ? 'paystack' : 'sandbox',
        amountKobo,
        currency: 'NGN',
        status: 'pending',
        webhookVerified: false,
      })
      .returning();

    const formattedNaira = `₦${(amountKobo / 100).toLocaleString('en-NG', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
    await createNotification({
      userId,
      title: paystack.mode === 'sandbox_test' ? 'Sandbox Deposit Initiated' : 'Paystack Deposit Initiated',
      message: `Deposit of ${formattedNaira} initiated. Reference: ${reference}.`,
      type: 'info',
    });

    res.status(201).json({
      payment,
      authorizationUrl,
      gatewayMode: paystack.mode,
      gatewayProvider: 'paystack',
      message:
        paystack.mode === 'sandbox_test'
          ? 'Sandbox deposit initialized. Your reference has been sent to your Notification Bell.'
          : 'Redirecting to Paystack checkout. Your reference has been sent to your Notification Bell.',
    });
  } catch (error) {
    console.error('Initialize funding error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to initialize wallet funding.' });
  }
});

// Settle an inbound transfer sent to a customer's active Paystack dedicated account.
export async function settleDedicatedAccountTransfer(params: {
  accountNumber: string;
  reference: string;
  amountKobo: number;
  currency: string;
  gatewayReference: string;
  webhookEventId: string;
}): Promise<{ settled: boolean; duplicate?: boolean; error?: string }> {
  if (!/^\d{10}$/.test(params.accountNumber) || !params.reference || !Number.isSafeInteger(params.amountKobo) || params.amountKobo <= 0 || params.currency !== 'NGN') {
    return { settled: false, error: 'Invalid dedicated-account transfer details.' };
  }
  const [account] = await db.select().from(dedicatedVirtualAccounts)
    .where(and(eq(dedicatedVirtualAccounts.accountNumber, params.accountNumber), eq(dedicatedVirtualAccounts.status, 'active')))
    .limit(1);
  if (!account) return { settled: false, error: 'No active customer account matches the receiving account number.' };
  const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, account.userId)).limit(1);
  if (!wallet) return { settled: false, error: 'Customer wallet was not found.' };

  await db.insert(paymentTransactions).values({
    userId: account.userId,
    walletId: wallet.id,
    reference: params.reference,
    gateway: 'paystack',
    gatewayReference: params.gatewayReference,
    amountKobo: params.amountKobo,
    currency: 'NGN',
    status: 'pending',
    webhookVerified: false,
  }).onConflictDoNothing({ target: paymentTransactions.reference });

  return settleVerifiedPayment({
    reference: params.reference,
    webhookEventId: params.webhookEventId,
    gatewayReference: params.gatewayReference,
    rawStatusRedacted: 'webhook:paystack:dedicated_nuban:success',
    expectedUserId: account.userId,
    expectedAmountKobo: params.amountKobo,
    expectedGateway: 'paystack',
  });
}

// Shared atomic idempotent wallet crediting helper (called by webhook & sandbox test confirm)
export async function settleVerifiedPayment(params: {
  reference: string;
  webhookEventId: string;
  gatewayReference: string;
  rawStatusRedacted: string;
  expectedUserId?: number;
  expectedAmountKobo?: number;
  expectedGateway?: 'paystack' | 'sandbox';
}): Promise<{ settled: boolean; duplicate?: boolean; newBalanceKobo?: number; error?: string }> {
  return db.transaction(async (tx) => {
    const payRows = await tx.execute(
      sql`SELECT id, user_id, wallet_id, amount_kobo, status, webhook_verified, gateway FROM payment_transactions WHERE reference = ${params.reference} FOR UPDATE`,
    );
    const pay = payRows.rows[0] as
      | { id: number; user_id: number; wallet_id: number; amount_kobo: number; status: string; webhook_verified: boolean; gateway: string }
      | undefined;

    if (!pay) return { settled: false, error: 'Payment reference not found.' };
    if (params.expectedUserId && pay.user_id !== params.expectedUserId) {
      return { settled: false, error: 'Payment does not belong to this account.' };
    }
    if (params.expectedGateway && pay.gateway !== params.expectedGateway) {
      return { settled: false, error: 'Payment gateway does not match the verified transaction.' };
    }
    if (params.expectedAmountKobo !== undefined && pay.amount_kobo !== params.expectedAmountKobo) {
      return { settled: false, error: 'Verified Paystack amount does not match deposit amount.' };
    }
    if (pay.status === 'verified' || pay.webhook_verified) {
      return { settled: true, duplicate: true };
    }

    const walletRows = await tx.execute(
      sql`SELECT id, balance_kobo, total_funded_kobo FROM wallets WHERE id = ${pay.wallet_id} FOR UPDATE`,
    );
    const walletRow = walletRows.rows[0] as { id: number; balance_kobo: number; total_funded_kobo: number };
    const before = walletRow.balance_kobo;
    const after = before + pay.amount_kobo;

    await tx
      .update(wallets)
      .set({
        balanceKobo: after,
        totalFundedKobo: walletRow.total_funded_kobo + pay.amount_kobo,
        version: sql`${wallets.version} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(wallets.id, pay.wallet_id));

    await tx
      .update(paymentTransactions)
      .set({
        status: 'verified',
        webhookVerified: true,
        webhookEventId: params.webhookEventId,
        gatewayReference: params.gatewayReference,
        rawStatusRedacted: params.rawStatusRedacted,
        verifiedAt: new Date(),
      })
      .where(eq(paymentTransactions.id, pay.id));

    await tx.insert(walletTransactions).values({
      walletId: pay.wallet_id,
      userId: pay.user_id,
      reference: generateReference('WAL'),
      idempotencyKey: `credit:${params.reference}`,
      type: 'credit',
      category: 'funding',
      amountKobo: pay.amount_kobo,
      balanceBeforeKobo: before,
      balanceAfterKobo: after,
      status: 'completed',
      description: `Verified wallet funding (${params.reference})`,
      metadataJson: { paymentReference: params.reference, gatewayReference: params.gatewayReference },
    });

    await tx.insert(notifications).values({
      userId: pay.user_id,
      title: 'Wallet Funded',
      message: `₦${(pay.amount_kobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })} has been credited to your wallet (Ref ${params.reference}).`,
      type: 'success',
    });

    return { settled: true, newBalanceKobo: after };
  });
}

// Server-side Paystack verification endpoint (verifies directly against Paystack API before crediting wallet)
router.post('/customer/wallet/verify-paystack', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({ reference: z.string().trim().min(5).max(80) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid Paystack reference required.' });
    return;
  }

  try {
    const paystack = await getPaystackConfig();
    if (!paystack.secretKey) {
      res.status(503).json({
        error: paystack.keyNeedsResave
          ? 'Your saved Paystack Secret Key could not be read after a server restart because ENCRYPTION_KEY is not set. Add ENCRYPTION_KEY and PAYSTACK_SECRET_KEY in Settings → Secrets (or re-save the key in Admin Console → API Management), then click Verify Paystack again to credit this deposit.'
          : 'Paystack secret key is not configured. Add PAYSTACK_SECRET_KEY in Settings → Secrets or Admin Console → API Management.',
      });
      return;
    }

    const [payment] = await db
      .select({
        id: paymentTransactions.id,
        userId: paymentTransactions.userId,
        amountKobo: paymentTransactions.amountKobo,
        status: paymentTransactions.status,
        gateway: paymentTransactions.gateway,
      })
      .from(paymentTransactions)
      .where(eq(paymentTransactions.reference, parsed.data.reference))
      .limit(1);

    if (!payment || payment.userId !== req.authUser!.id || payment.gateway !== 'paystack') {
      res.status(404).json({ error: 'Payment reference not found on this account.' });
      return;
    }

    if (payment.status === 'verified') {
      res.json({ success: true, duplicate: true, message: 'Payment was already verified and credited.' });
      return;
    }

    const verify = await verifyPaystackTransaction({
      secretKey: paystack.secretKey,
      reference: parsed.data.reference,
    });

    if (!verify.ok) {
      res.status(502).json({ error: verify.error });
      return;
    }

    if (verify.status !== 'success') {
      res.status(400).json({
        error: `Paystack reports payment status as "${verify.status}". Complete checkout before verifying.`,
      });
      return;
    }

    if (verify.currency !== 'NGN' || verify.amountKobo !== payment.amountKobo) {
      res.status(400).json({ error: 'Paystack payment amount or currency does not match this deposit.' });
      return;
    }

    const result = await settleVerifiedPayment({
      reference: parsed.data.reference,
      webhookEventId: verify.eventId,
      gatewayReference: verify.gatewayReference,
      rawStatusRedacted: `paystack_verify:${verify.status}`,
      expectedUserId: req.authUser!.id,
      expectedAmountKobo: verify.amountKobo,
      expectedGateway: 'paystack',
    });

    if (!result.settled) {
      res.status(400).json({ error: result.error || 'Unable to settle Paystack payment.' });
      return;
    }

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: 'customer',
      action: 'wallet.paystack_verified',
      resourceType: 'payment_transaction',
      resourceId: parsed.data.reference,
      details: { duplicate: Boolean(result.duplicate) },
      req,
    });

    res.json({
      success: true,
      duplicate: Boolean(result.duplicate),
      newBalanceKobo: result.newBalanceKobo,
      creditedAmountKobo: payment.amountKobo,
      message: result.duplicate
        ? 'Payment was already verified and credited.'
        : `Paystack payment verified! ₦${(payment.amountKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })} has been credited to your wallet.`,
    });
  } catch (error) {
    console.error('Paystack verify error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to verify Paystack payment.' });
  }
});

// Automatically check & credit all pending Paystack deposits for the logged-in user (idempotent)
router.post('/customer/wallet/reconcile-pending', requireAuth, async (req: AuthRequest, res) => {
  try {
    const paystack = await getPaystackConfig();
    if (!paystack.secretKey) {
      res.json({ checked: 0, credited: 0, keyNeedsResave: paystack.keyNeedsResave, message: 'Paystack secret key is not currently unlocked.' });
      return;
    }

    const pending = await db
      .select({
        reference: paymentTransactions.reference,
        amountKobo: paymentTransactions.amountKobo,
      })
      .from(paymentTransactions)
      .where(
        and(
          eq(paymentTransactions.userId, req.authUser!.id),
          eq(paymentTransactions.gateway, 'paystack'),
          eq(paymentTransactions.status, 'pending'),
        ),
      )
      .orderBy(desc(paymentTransactions.createdAt))
      .limit(10);

    let credited = 0;
    let totalCreditedKobo = 0;
    for (const pay of pending) {
      const verify = await verifyPaystackTransaction({
        secretKey: paystack.secretKey,
        reference: pay.reference,
      });
      if (verify.ok && verify.status === 'success' && verify.currency === 'NGN' && verify.amountKobo === pay.amountKobo) {
        const settled = await settleVerifiedPayment({
          reference: pay.reference,
          webhookEventId: verify.eventId,
          gatewayReference: verify.gatewayReference,
          rawStatusRedacted: `paystack_reconcile:${verify.status}`,
          expectedUserId: req.authUser!.id,
          expectedAmountKobo: verify.amountKobo,
          expectedGateway: 'paystack',
        });
        if (settled.settled && !settled.duplicate) {
          credited += 1;
          totalCreditedKobo += pay.amountKobo;
        }
      }
    }

    res.json({
      checked: pending.length,
      credited,
      totalCreditedKobo,
      message:
        credited > 0
          ? `Credited ${credited} confirmed Paystack deposit(s) totaling ₦${(totalCreditedKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}.`
          : pending.length === 0
            ? 'No pending Paystack deposits found.'
            : `Checked ${pending.length} pending deposit(s); none are confirmed paid on Paystack yet.`,
    });
  } catch (error) {
    console.error('Reconcile pending Paystack error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to check pending Paystack deposits.' });
  }
});

// Sandbox-only confirmation endpoint (strictly disabled when Paystack secret key is configured)
router.post('/customer/wallet/sandbox-confirm', requireAuth, async (req: AuthRequest, res) => {
  const paystack = await getPaystackConfig();
  if (paystack.mode === 'live_configured') {
    res.status(403).json({
      error: 'Sandbox confirmation is disabled while Paystack is configured. Complete Paystack checkout to fund your wallet.',
    });
    return;
  }

  const schema = z.object({ reference: z.string().trim().min(5).max(80) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid payment reference required.' });
    return;
  }

  try {
    const result = await settleVerifiedPayment({
      reference: parsed.data.reference,
      webhookEventId: `sandbox-evt-${parsed.data.reference}`,
      gatewayReference: `SBX-${parsed.data.reference.slice(-8)}`,
      rawStatusRedacted: 'sandbox_webhook_confirmed',
      expectedUserId: req.authUser!.id,
      expectedGateway: 'sandbox',
    });

    if (!result.settled) {
      res.status(400).json({ error: result.error || 'Unable to confirm sandbox payment.' });
      return;
    }

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: 'customer',
      action: 'wallet.sandbox_funded',
      resourceType: 'payment_transaction',
      resourceId: parsed.data.reference,
      details: { duplicate: Boolean(result.duplicate) },
      req,
    });

    res.json({
      success: true,
      duplicate: Boolean(result.duplicate),
      newBalanceKobo: result.newBalanceKobo,
      message: result.duplicate
        ? 'Payment was already credited (duplicate prevented).'
        : 'Sandbox wallet funding confirmed through the idempotent server ledger.',
    });
  } catch (error) {
    console.error('Sandbox confirm error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to confirm sandbox deposit.' });
  }
});

// Notifications
router.get('/customer/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.authUser!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
    res.json({ notifications: rows });
  } catch (error) {
    console.error('Notifications fetch error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

router.post('/customer/notifications/mark-read', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.authUser!.id));
    res.json({ success: true });
  } catch (error) {
    console.error('Mark read error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to update notifications.' });
  }
});

export default router;
