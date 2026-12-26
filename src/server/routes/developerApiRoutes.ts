import { Router, type NextFunction, type Response } from 'express';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  customerApiKeys,
  users,
  verificationRequests,
  verificationResults,
  verificationServices,
  wallets,
  walletTransactions,
} from '../../db/schema.ts';
import { ensureSystemSeeded } from '../../db/seed.ts';
import { requireAuth, type AuthRequest } from '../auth.ts';
import { writeApiRequestLog, writeAuditLog } from '../audit.ts';
import {
  decryptSecret,
  encryptSecret,
  generateReference,
  generateSecureToken,
  hashToken,
  hmacIdentifier,
  maskIdentifier,
} from '../crypto.ts';
import { createRateLimiter } from '../rateLimit.ts';
import {
  executeVerificationRequest,
  fetchAllowlistedPdfFromUrl,
  fetchLiveProviderSlipPdf,
  getActiveProviderConfig,
} from '../verificationAdapter.ts';
import {
  buildSafeFilename,
  decodeBase64Pdf,
  generateVerificationPdf,
} from '../slipGenerator.ts';

const router = Router();

const devApiLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
  message: 'API rate limit exceeded. Slow down and retry.',
});

interface ApiKeyRequest extends AuthRequest {
  apiKeyOwner?: {
    userId: number;
    email: string;
    keyId: number;
  };
}

// Middleware authenticating customer/reseller REST API keys on /api/v1/*
async function requireCustomerApiKey(req: ApiKeyRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const xApiKey = req.headers['x-api-key'];
    const rawKey =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : typeof xApiKey === 'string'
          ? xApiKey.trim()
          : '';

    if (!rawKey || !rawKey.startsWith('nt_live_')) {
      res.status(401).json({
        success: false,
        error: 'Missing or invalid API key. Send Authorization: Bearer nt_live_... or X-API-Key header.',
      });
      return;
    }

    const hash = hashToken(rawKey);
    const rows = await db
      .select({
        keyId: customerApiKeys.id,
        userId: users.id,
        email: users.email,
        accountStatus: users.accountStatus,
        isActive: customerApiKeys.isActive,
      })
      .from(customerApiKeys)
      .innerJoin(users, eq(customerApiKeys.userId, users.id))
      .where(eq(customerApiKeys.keyHash, hash))
      .limit(1);

    if (rows.length === 0 || !rows[0].isActive) {
      res.status(401).json({ success: false, error: 'API key is invalid or revoked.' });
      return;
    }
    if (rows[0].accountStatus === 'suspended') {
      res.status(403).json({ success: false, error: 'Account associated with this API key is suspended.' });
      return;
    }

    req.apiKeyOwner = { userId: rows[0].userId, email: rows[0].email, keyId: rows[0].keyId };
    db.update(customerApiKeys).set({ lastUsedAt: new Date() }).where(eq(customerApiKeys.id, rows[0].keyId)).catch(() => {});
    next();
  } catch (error) {
    console.error('Developer API key auth failed:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ success: false, error: 'Authentication service error.' });
  }
}

// =============================================================================
// Customer Dashboard Key Management (session-authenticated)
// =============================================================================
export const customerApiKeyRoutes = Router();

customerApiKeyRoutes.get('/api-keys', requireAuth, async (req: AuthRequest, res) => {
  try {
    const keys = await db
      .select({
        id: customerApiKeys.id,
        name: customerApiKeys.name,
        keyPrefix: customerApiKeys.keyPrefix,
        isActive: customerApiKeys.isActive,
        lastUsedAt: customerApiKeys.lastUsedAt,
        createdAt: customerApiKeys.createdAt,
      })
      .from(customerApiKeys)
      .where(eq(customerApiKeys.userId, req.authUser!.id))
      .orderBy(desc(customerApiKeys.createdAt));

    res.json({ apiKeys: keys });
  } catch (error) {
    console.error('List API keys error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to load API keys.' });
  }
});

customerApiKeyRoutes.post('/api-keys', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    name: z.string().trim().min(2, 'Provide a key label (e.g. Mobile App).').max(80),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid API key label.' });
    return;
  }

  try {
    const rawKey = `nt_live_${generateSecureToken(24)}`;
    const keyPrefix = rawKey.slice(0, 15);
    const keyHash = hashToken(rawKey);

    const [created] = await db
      .insert(customerApiKeys)
      .values({
        userId: req.authUser!.id,
        name: parsed.data.name,
        keyPrefix,
        keyHash,
        isActive: true,
      })
      .returning({
        id: customerApiKeys.id,
        name: customerApiKeys.name,
        keyPrefix: customerApiKeys.keyPrefix,
        isActive: customerApiKeys.isActive,
        createdAt: customerApiKeys.createdAt,
      });

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.accountRole,
      action: 'developer_api_key.created',
      resourceType: 'customer_api_key',
      resourceId: created.id,
      details: { name: created.name, keyPrefix },
      req,
    });

    // Return plaintext key ONCE on creation; only the SHA-256 hash is stored
    res.status(201).json({
      apiKey: created,
      secretKey: rawKey,
      warning: 'Copy this key now. For security, it will never be displayed again.',
    });
  } catch (error) {
    console.error('Create API key error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to create API key.' });
  }
});

customerApiKeyRoutes.delete('/api-keys/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const keyId = Number(req.params.id);
    if (!Number.isInteger(keyId)) {
      res.status(400).json({ error: 'Invalid API key ID.' });
      return;
    }

    const [revoked] = await db
      .update(customerApiKeys)
      .set({ isActive: false })
      .where(and(eq(customerApiKeys.id, keyId), eq(customerApiKeys.userId, req.authUser!.id)))
      .returning({ id: customerApiKeys.id });

    if (!revoked) {
      res.status(404).json({ error: 'API key not found.' });
      return;
    }

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.accountRole,
      action: 'developer_api_key.revoked',
      resourceType: 'customer_api_key',
      resourceId: keyId,
      req,
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Revoke API key error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ error: 'Unable to revoke API key.' });
  }
});

// =============================================================================
// Public Developer REST API (/api/v1/*) — authenticated by Customer API Key
// =============================================================================
router.get('/services', devApiLimiter, async (_req, res) => {
  try {
    await ensureSystemSeeded();
    const list = await db
      .select({
        code: verificationServices.code,
        name: verificationServices.name,
        category: verificationServices.category,
        description: verificationServices.description,
        priceNaira: sql<number>`(${verificationServices.priceKobo}::float / 100)`,
        inputFields: verificationServices.inputFieldsJson,
      })
      .from(verificationServices)
      .where(eq(verificationServices.isEnabled, true))
      .orderBy(asc(verificationServices.sortOrder));

    const provider = await getActiveProviderConfig();
    res.json({ success: true, environment: provider.environment, data: list });
  } catch (error) {
    console.error('v1/services error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ success: false, error: 'Unable to list services.' });
  }
});

router.get('/wallet/balance', devApiLimiter, requireCustomerApiKey, async (req: ApiKeyRequest, res) => {
  try {
    const [wallet] = await db
      .select({ currency: wallets.currency, balanceKobo: wallets.balanceKobo })
      .from(wallets)
      .where(eq(wallets.userId, req.apiKeyOwner!.userId))
      .limit(1);

    res.json({
      success: true,
      data: {
        currency: wallet?.currency || 'NGN',
        balanceKobo: wallet?.balanceKobo || 0,
        balanceNaira: (wallet?.balanceKobo || 0) / 100,
      },
    });
  } catch (error) {
    console.error('v1/wallet error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ success: false, error: 'Unable to load wallet balance.' });
  }
});

const v1VerifySchema = z.object({
  serviceCode: z.string().trim().min(2).max(80),
  fields: z.record(z.string(), z.string()),
  consentAccepted: z.literal(true, { message: 'consentAccepted must be true.' }),
  consentPurpose: z.string().trim().min(4).max(200),
  slipType: z.enum(['regular', 'standard', 'premium', 'vnin']).optional(),
  verificationMethod: z.enum(['nin', 'phone', 'tracking_id', 'demographic', 'bvn', 'rc', 'validation']).optional(),
  nonRefundableAccepted: z.boolean().optional().default(false),
  idempotencyKey: z.string().trim().min(8).max(120),
});

router.post('/verify', devApiLimiter, requireCustomerApiKey, async (req: ApiKeyRequest, res) => {
  try {
    await ensureSystemSeeded();
    const parsed = v1VerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid verification payload.' });
      return;
    }

    const userId = req.apiKeyOwner!.userId;
    const { serviceCode, fields, consentPurpose, slipType, verificationMethod, nonRefundableAccepted, idempotencyKey } = parsed.data;

    const [existingReq] = await db
      .select({ reference: verificationRequests.reference, status: verificationRequests.status })
      .from(verificationRequests)
      .where(and(eq(verificationRequests.userId, userId), eq(verificationRequests.idempotencyKey, idempotencyKey)))
      .limit(1);

    if (existingReq) {
      res.json({
        success: true,
        duplicate: true,
        reference: existingReq.reference,
        status: existingReq.status,
      });
      return;
    }

    const [service] = await db
      .select()
      .from(verificationServices)
      .where(and(eq(verificationServices.code, serviceCode), eq(verificationServices.isEnabled, true)))
      .limit(1);

    if (!service) {
      res.status(404).json({ success: false, error: 'Service code not found or disabled.' });
      return;
    }

    if (!service.isRefundable && !nonRefundableAccepted) {
      res.status(400).json({
        success: false,
        error: `This service (${service.name}) is non-refundable. Set nonRefundableAccepted: true to proceed.`,
      });
      return;
    }

    const inputSchema = Array.isArray(service.inputFieldsJson)
      ? (service.inputFieldsJson as Array<{ name: string; label: string; required?: boolean; pattern?: string }>)
      : [];
    const cleanedFields: Record<string, string> = {};
    for (const f of inputSchema) {
      const val = (fields[f.name] || '').trim();
      if (f.required && !val) {
        res.status(400).json({ success: false, error: `${f.label} (${f.name}) is required.` });
        return;
      }
      if (val && f.pattern && !new RegExp(f.pattern).test(val)) {
        res.status(400).json({ success: false, error: `${f.label} (${f.name}) format is invalid.` });
        return;
      }
      cleanedFields[f.name] = val;
    }

    const slipPriceMap: Record<string, number> = { regular: 15000, standard: 15000, premium: 15000, vnin: 16000 };
    const chargeKobo =
      service.code === 'nin_verify' && slipType && slipPriceMap[slipType] !== undefined
        ? slipPriceMap[slipType]
        : service.priceKobo;

    const rawId =
      cleanedFields['nin'] ||
      cleanedFields['bvn'] ||
      cleanedFields['trackingId'] ||
      cleanedFields['phone'] ||
      cleanedFields['rcNumber'] ||
      cleanedFields['identifier'] ||
      '';
    const maskedId = service.category === 'CAC' ? rawId.toUpperCase() : maskIdentifier(rawId);
    const idHash = hmacIdentifier(`${service.code}:${rawId}`);
    const requestRef = generateReference('VER');
    const provider = await getActiveProviderConfig();

    const debit = await db.transaction(async (tx) => {
      const locked = await tx.execute(
        sql`SELECT id, balance_kobo, total_spent_kobo FROM wallets WHERE user_id = ${userId} FOR UPDATE`,
      );
      const w = locked.rows[0] as { id: number; balance_kobo: number; total_spent_kobo: number } | undefined;
      if (!w) return { ok: false as const, status: 404, error: 'Wallet not found.' };
      if (w.balance_kobo < chargeKobo) {
        return { ok: false as const, status: 402, error: 'Insufficient wallet balance.' };
      }
      const after = w.balance_kobo - chargeKobo;
      await tx
        .update(wallets)
        .set({ balanceKobo: after, totalSpentKobo: w.total_spent_kobo + chargeKobo, version: sql`${wallets.version} + 1`, updatedAt: new Date() })
        .where(eq(wallets.id, w.id));

      const [wtx] = await tx
        .insert(walletTransactions)
        .values({
          walletId: w.id,
          userId,
          reference: generateReference('WAL'),
          idempotencyKey: `debit:${idempotencyKey}`,
          type: 'debit',
          category: 'verification',
          amountKobo: chargeKobo,
          balanceBeforeKobo: w.balance_kobo,
          balanceAfterKobo: after,
          status: 'completed',
          description: `API ${service.name}${slipType ? ` - ${slipType.toUpperCase()} Slip` : ''} (${maskedId})`,
        })
        .returning({ id: walletTransactions.id });

      const [vr] = await tx
        .insert(verificationRequests)
        .values({
          userId,
          serviceId: service.id,
          reference: requestRef,
          idempotencyKey,
          walletTransactionId: wtx.id,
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
          amountChargedKobo: chargeKobo,
        })
        .returning();
      return { ok: true as const, walletId: w.id, verReq: vr };
    });

    if (!debit.ok) {
      res.status(debit.status).json({ success: false, error: debit.error });
      return;
    }

    const result = await executeVerificationRequest({
      serviceCode: service.code,
      providerOperation: service.providerOperation,
      reference: debit.verReq.reference,
      fields: cleanedFields,
      slipType,
      verificationMethod,
    });

    await writeApiRequestLog({
      requestId: debit.verReq.id,
      serviceCode: service.code,
      endpointPath: result.endpointPath,
      httpMethod: 'POST',
      httpStatus: result.httpStatus,
      durationMs: result.durationMs,
      environment: result.environment,
      requestData: { source: 'developer_api_v1', reference: debit.verReq.reference, maskedIdentifier: maskedId },
      responseData: result.rawRedactedForLog,
      errorCode: result.errorCode || null,
    });

    if (result.outcome === 'succeeded' && result.authorizedData) {
      await db.transaction(async (tx) => {
        await tx
          .update(verificationRequests)
          .set({ status: 'succeeded', providerReference: result.providerReference, providerStatus: result.providerStatus, completedAt: new Date() })
          .where(eq(verificationRequests.id, debit.verReq.id));
        await tx.insert(verificationResults).values({
          requestId: debit.verReq.id,
          userId,
          summaryStatus: result.isMockResult ? 'VERIFIED_MOCK' : 'VERIFIED',
          authorizedDataEncrypted: encryptSecret(JSON.stringify(result.authorizedData)),
          retentionExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        });
      });

      const safeDisplayData = Object.fromEntries(
        Object.entries(result.authorizedData).filter(
          ([k]) => k !== 'pdfBase64' && k !== 'slipBase64' && k !== 'photoBase64' && k !== 'slipUrl' && k !== 'pdfUrl',
        ),
      );

      res.json({
        success: true,
        reference: debit.verReq.reference,
        status: 'succeeded',
        environment: result.environment,
        isMockResult: result.isMockResult,
        slipDownloadUrl: `/api/v1/verifications/${encodeURIComponent(debit.verReq.reference)}/slip`,
        data: safeDisplayData,
      });
      return;
    }

    if (result.outcome === 'needs_reconciliation') {
      await db
        .update(verificationRequests)
        .set({ status: 'needs_reconciliation', providerReference: result.providerReference, providerStatus: result.providerStatus, errorCode: result.errorCode, errorMessage: result.errorMessage })
        .where(eq(verificationRequests.id, debit.verReq.id));
      res.status(202).json({
        success: false,
        reference: debit.verReq.reference,
        status: 'needs_reconciliation',
        error: result.errorMessage,
      });
      return;
    }

    if (service.isRefundable) {
      await db.transaction(async (tx) => {
        const locked = await tx.execute(sql`SELECT id, balance_kobo, total_spent_kobo FROM wallets WHERE id = ${debit.walletId} FOR UPDATE`);
        const w = locked.rows[0] as { id: number; balance_kobo: number; total_spent_kobo: number };
        const after = w.balance_kobo + chargeKobo;
        await tx
          .update(wallets)
          .set({ balanceKobo: after, totalSpentKobo: Math.max(0, w.total_spent_kobo - chargeKobo), version: sql`${wallets.version} + 1`, updatedAt: new Date() })
          .where(eq(wallets.id, debit.walletId));
        await tx.insert(walletTransactions).values({
          walletId: debit.walletId,
          userId,
          reference: generateReference('REF'),
          idempotencyKey: `refund:${idempotencyKey}`,
          type: 'refund',
          category: 'refund',
          amountKobo: chargeKobo,
          balanceBeforeKobo: w.balance_kobo,
          balanceAfterKobo: after,
          status: 'completed',
          description: `Auto-refund API ${service.name} (${debit.verReq.reference})`,
        });
        await tx
          .update(verificationRequests)
          .set({ status: 'failed', providerStatus: result.providerStatus, errorCode: result.errorCode, errorMessage: result.errorMessage, completedAt: new Date() })
          .where(eq(verificationRequests.id, debit.verReq.id));
      });
    } else {
      await db
        .update(verificationRequests)
        .set({ status: 'failed', providerStatus: result.providerStatus, errorCode: result.errorCode, errorMessage: result.errorMessage, completedAt: new Date() })
        .where(eq(verificationRequests.id, debit.verReq.id));
    }

    res.status(422).json({
      success: false,
      reference: debit.verReq.reference,
      status: 'failed',
      refunded: service.isRefundable,
      errorCode: result.errorCode,
      error: result.errorMessage,
    });
  } catch (error) {
    console.error('v1/verify error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ success: false, error: 'Verification request failed.' });
  }
});

router.get('/verifications/:reference', devApiLimiter, requireCustomerApiKey, async (req: ApiKeyRequest, res) => {
  try {
    const rows = await db
      .select({
        reference: verificationRequests.reference,
        status: verificationRequests.status,
        environment: verificationRequests.environment,
        maskedIdentifier: verificationRequests.maskedIdentifier,
        serviceCode: verificationServices.code,
        providerStatus: verificationRequests.providerStatus,
        createdAt: verificationRequests.createdAt,
        completedAt: verificationRequests.completedAt,
        encryptedData: verificationResults.authorizedDataEncrypted,
      })
      .from(verificationRequests)
      .innerJoin(verificationServices, eq(verificationRequests.serviceId, verificationServices.id))
      .leftJoin(verificationResults, eq(verificationRequests.id, verificationResults.requestId))
      .where(
        and(
          eq(verificationRequests.reference, req.params.reference),
          eq(verificationRequests.userId, req.apiKeyOwner!.userId),
        ),
      )
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ success: false, error: 'Reference not found.' });
      return;
    }

    const r = rows[0];
    let data: Record<string, unknown> | null = null;
    if (r.encryptedData) {
      const dec = decryptSecret(r.encryptedData);
      if (dec) {
        try {
          data = JSON.parse(dec);
        } catch {
          data = null;
        }
      }
    }

    res.json({
      success: true,
      reference: r.reference,
      status: r.status,
      environment: r.environment,
      maskedIdentifier: r.maskedIdentifier,
      serviceCode: r.serviceCode,
      providerStatus: r.providerStatus,
      slipDownloadUrl: r.status === 'succeeded' ? `/api/v1/verifications/${encodeURIComponent(r.reference)}/slip` : null,
      data: data
        ? Object.fromEntries(
            Object.entries(data).filter(
              ([k]) => k !== 'pdfBase64' && k !== 'slipBase64' && k !== 'photoBase64' && k !== 'slipUrl' && k !== 'pdfUrl',
            ),
          )
        : null,
      createdAt: r.createdAt,
      completedAt: r.completedAt,
    });
  } catch (error) {
    console.error('v1/verifications lookup error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ success: false, error: 'Unable to fetch verification.' });
  }
});

// Download real PDF slip via Developer API key
router.get('/verifications/:reference/slip', devApiLimiter, requireCustomerApiKey, async (req: ApiKeyRequest, res) => {
  try {
    const reference = String(req.params.reference || '').trim();
    const rows = await db
      .select({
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
      .where(
        and(
          eq(verificationRequests.reference, reference),
          eq(verificationRequests.userId, req.apiKeyOwner!.userId),
        ),
      )
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ success: false, error: 'Reference not found.' });
      return;
    }

    const row = rows[0];
    if (
      row.status === 'succeeded' &&
      row.retentionExpiresAt &&
      new Date(row.retentionExpiresAt).getTime() < Date.now()
    ) {
      res.status(410).json({ success: false, error: 'This slip has expired past its retention window.' });
      return;
    }

    let authorizedData: Record<string, unknown> | null = null;
    if (row.encryptedData) {
      const dec = decryptSecret(row.encryptedData);
      if (dec) {
        try {
          authorizedData = JSON.parse(dec) as Record<string, unknown>;
        } catch {
          authorizedData = null;
        }
      }
    }

    const filename = buildSafeFilename(row.reference, row.serviceCode, row.slipType, row.status === 'succeeded' ? 'slip' : 'receipt');

    if (row.status === 'succeeded') {
      const storedPdf = decodeBase64Pdf(authorizedData?.['pdfBase64'] || authorizedData?.['slipBase64']);
      if (storedPdf) {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Cache-Control', 'no-store');
        res.send(storedPdf);
        return;
      }
      const storedUrl = typeof authorizedData?.['slipUrl'] === 'string' ? authorizedData['slipUrl'] : '';
      if (storedUrl) {
        const remotePdf = await fetchAllowlistedPdfFromUrl(storedUrl);
        if (remotePdf) {
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
          res.setHeader('Cache-Control', 'no-store');
          res.send(remotePdf);
          return;
        }
      }
      if (row.environment !== 'mock') {
        const rawTxId = authorizedData?.['transaction_id'];
        const txId =
          (typeof rawTxId === 'string' || typeof rawTxId === 'number') && String(rawTxId).trim()
            ? String(rawTxId).trim()
            : null;
        const livePdf = await fetchLiveProviderSlipPdf({
          reference: row.reference,
          providerReference: row.providerReference,
          transactionId: txId,
          downloadUrl: storedUrl || null,
          slipType:
            row.slipType ||
            (typeof authorizedData?.['slipType'] === 'string' ? authorizedData['slipType'].toLowerCase() : null),
        });
        if (livePdf) {
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
          res.setHeader('Cache-Control', 'no-store');
          res.send(livePdf);
          return;
        }
      }
    }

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
      amountChargedKobo: row.amountChargedKobo,
      providerReference: row.providerReference,
      providerStatus: row.providerStatus,
      consentPurpose: row.consentPurpose,
      errorMessage: row.errorMessage,
      customerName: req.apiKeyOwner!.email,
      customerEmail: req.apiKeyOwner!.email,
      authorizedData,
      createdAt: row.createdAt,
      completedAt: row.completedAt,
      retentionExpiresAt: row.retentionExpiresAt,
      mode: row.status === 'succeeded' ? 'slip' : 'receipt',
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(Buffer.from(pdfBytes));
  } catch (error) {
    console.error('v1/verifications slip download error:', error instanceof Error ? error.message : 'unknown');
    res.status(500).json({ success: false, error: 'Unable to download slip PDF.' });
  }
});

export default router;
