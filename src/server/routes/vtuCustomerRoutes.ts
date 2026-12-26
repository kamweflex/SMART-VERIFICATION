import { Router } from 'express';
import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import { users, walletTransactions, wallets } from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../auth.ts';
import { generateReference, maskPhone, verifyPassword } from '../crypto.ts';
import { createRateLimiter } from '../rateLimit.ts';
import {
  CABLE_IDS,
  DISCO_LIST,
  NETWORK_IDS,
  callMegadata4u,
  fetchMegadata4uCatalog,
  readMegadata4uConfig,
  submitMegadata4uPurchase,
  type CableProvider,
  type VtuNetwork,
} from '../megadata4uClient.ts';
import {
  computeAirtimeSellingPriceKobo,
  computeCableSellingPriceKobo,
  computeDataSellingPriceKobo,
  computeElectricitySellingPriceKobo,
  computeExamSellingPriceKobo,
  loadVirtualPricing,
} from '../virtualPricing.ts';
import { checkAndAlertLowProviderBalance } from '../lowBalanceAlert.ts';

const router = Router();

const vtuPurchaseLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 30,
  message: 'Too many purchase attempts right now. Please wait a minute and try again.',
});

const vtuPinLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 10,
  keyFn: (req) => {
    const authUser = (req as AuthRequest).authUser;
    return authUser ? `pin:user:${authUser.id}` : `pin:ip:${req.ip || 'unknown'}`;
  },
  message: 'Too many incorrect Transaction PIN attempts. Please wait 5 minutes before trying again.',
});

const purchaseSchema = z.discriminatedUnion('serviceType', [
  z.object({
    serviceType: z.literal('airtime'),
    network: z.enum(['MTN', 'GLO', '9MOBILE', 'AIRTEL']),
    phone: z.string().trim().regex(/^0\d{10}$/, 'Enter a valid 11-digit Nigerian phone number (e.g. 08012345678).'),
    amountNaira: z.coerce.number().int().min(50, 'Minimum airtime amount is ₦50.').max(50000, 'Maximum airtime amount is ₦50,000.'),
    transactionPin: z.string().trim().regex(/^\d{4}$/, 'Enter your 4-digit transaction PIN.'),
    idempotencyKey: z.string().trim().min(8).max(120),
  }),
  z.object({
    serviceType: z.literal('data'),
    network: z.enum(['MTN', 'GLO', '9MOBILE', 'AIRTEL']),
    phone: z.string().trim().regex(/^0\d{10}$/, 'Enter a valid 11-digit Nigerian phone number (e.g. 08012345678).'),
    planId: z.coerce.number().int().positive('Select a valid data plan.'),
    transactionPin: z.string().trim().regex(/^\d{4}$/, 'Enter your 4-digit transaction PIN.'),
    idempotencyKey: z.string().trim().min(8).max(120),
  }),
  z.object({
    serviceType: z.literal('cable'),
    cablename: z.enum(['GOTV', 'DSTV', 'STARTIME']),
    planId: z.coerce.number().int().positive('Select a valid cable package.'),
    smartCardNumber: z.string().trim().regex(/^\d{6,20}$/, 'Enter a valid smart card / IUC number.'),
    transactionPin: z.string().trim().regex(/^\d{4}$/, 'Enter your 4-digit transaction PIN.'),
    idempotencyKey: z.string().trim().min(8).max(120),
  }),
  z.object({
    serviceType: z.literal('electricity'),
    discoId: z.coerce.number().int().min(1).max(20),
    meterNumber: z.string().trim().regex(/^\d{6,20}$/, 'Enter a valid meter number.'),
    meterType: z.enum(['PREPAID', 'POSTPAID']),
    amountNaira: z.coerce.number().int().min(500, 'Minimum electricity payment is ₦500.').max(100000, 'Maximum electricity payment is ₦100,000.'),
    transactionPin: z.string().trim().regex(/^\d{4}$/, 'Enter your 4-digit transaction PIN.'),
    idempotencyKey: z.string().trim().min(8).max(120),
  }),
  z.object({
    serviceType: z.literal('exam'),
    examName: z.enum(['WAEC', 'NECO', 'NABTEB']),
    quantity: z.coerce.number().int().min(1).max(5).default(1),
    transactionPin: z.string().trim().regex(/^\d{4}$/, 'Enter your 4-digit transaction PIN.'),
    idempotencyKey: z.string().trim().min(8).max(120),
  }),
]);

// Customer-safe live catalog (never leaks admin Megadata4u balance, email, phone, or token)
router.get('/catalog', requireAuth, async (req: AuthRequest, res) => {
  try {
    const cfg = readMegadata4uConfig();
    if (!cfg.configured || !cfg.validBaseUrl) {
      res.status(503).json({
        ok: false,
        configured: false,
        error: 'VTU services are temporarily unavailable.',
      });
      return;
    }

    const userId = req.authUser!.id;
    const [[userRow], catResult, pricing] = await Promise.all([
      db.select({ transactionPinHash: users.transactionPinHash }).from(users).where(eq(users.id, userId)).limit(1),
      fetchMegadata4uCatalog(req.query['refresh'] === '1'),
      loadVirtualPricing(),
    ]);

    if (!catResult.ok || !catResult.catalog) {
      res.status(502).json({
        ok: false,
        error: 'Service is temporarily busy. Please try again in a few minutes.',
      });
      return;
    }

  // Apply admin selling prices without exposing raw provider cost or markup configuration.
  const applyDataSellingPrice = (network: 'MTN' | 'AIRTEL' | 'GLO' | '9MOBILE', plans: typeof catResult.catalog.dataPlans.MTN) =>
    plans.map((p) => {
      const sellingKobo = computeDataSellingPriceKobo(pricing, network, p.id, p.priceKobo).priceKobo;
      return {
        ...p,
        priceKobo: sellingKobo,
        priceNaira: Math.round(sellingKobo) / 100,
      };
    });

  const dataPlans = {
    MTN: applyDataSellingPrice('MTN', catResult.catalog.dataPlans.MTN),
    AIRTEL: applyDataSellingPrice('AIRTEL', catResult.catalog.dataPlans.AIRTEL),
    GLO: applyDataSellingPrice('GLO', catResult.catalog.dataPlans.GLO),
    '9MOBILE': applyDataSellingPrice('9MOBILE', catResult.catalog.dataPlans['9MOBILE']),
  };

  const applyCableSellingPrice = (provider: 'GOTV' | 'DSTV' | 'STARTIME', plans: typeof catResult.catalog.cablePlans.GOTV) =>
    plans.map((p) => {
      const sellingKobo = computeCableSellingPriceKobo(pricing, provider, p.id, p.priceKobo).priceKobo;
      return {
        ...p,
        priceKobo: sellingKobo,
        priceNaira: Math.round(sellingKobo) / 100,
      };
    });

  const cablePlans = {
    GOTV: applyCableSellingPrice('GOTV', catResult.catalog.cablePlans.GOTV),
    DSTV: applyCableSellingPrice('DSTV', catResult.catalog.cablePlans.DSTV),
    STARTIMES: applyCableSellingPrice('STARTIME', catResult.catalog.cablePlans.STARTIMES),
  };

  const examPrices: Record<string, { amount: number; priceKobo: number }> = {};
  for (const [name, info] of Object.entries(catResult.catalog.examPrices)) {
    const computed = computeExamSellingPriceKobo(pricing, name, info.priceKobo);
    examPrices[name] = {
      amount: Math.round(computed.priceKobo) / 100,
      priceKobo: computed.priceKobo,
    };
  }

  res.json({
    ok: true,
    hasPin: Boolean(userRow?.transactionPinHash),
    networks: [
      { code: 'MTN', id: NETWORK_IDS.MTN },
      { code: 'AIRTEL', id: NETWORK_IDS.AIRTEL },
      { code: 'GLO', id: NETWORK_IDS.GLO },
      { code: '9MOBILE', id: NETWORK_IDS['9MOBILE'] },
    ],
    cableProviders: [
      { code: 'GOTV', id: CABLE_IDS.GOTV, label: 'GOtv' },
      { code: 'DSTV', id: CABLE_IDS.DSTV, label: 'DStv' },
      { code: 'STARTIME', id: CABLE_IDS.STARTIME, label: 'Startimes' },
    ],
    discos: DISCO_LIST,
    dataPlans,
    cablePlans,
    examPrices: {},
    airtimePercentages: catResult.catalog.airtimePercentages,
      pricingRules: {
        airtimePercent: pricing.airtimePercent,
        electricityFeeKobo: pricing.electricityFeeKobo,
      },
    });
  } catch (err) {
    console.error('[VTU] catalog error:', err instanceof Error ? err.message : 'unknown');
    res.status(503).json({ ok: false, error: 'Unable to load Virtual Purchases catalog right now. Please try again.' });
  }
});

router.get('/validate-iuc', requireAuth, async (req, res) => {
  const parsed = z.object({
    cablename: z.enum(['GOTV', 'DSTV', 'STARTIME']),
    smartCardNumber: z.string().trim().regex(/^\d{6,20}$/, 'Enter a valid smart card / IUC number.'),
  }).safeParse({
    cablename: String(req.query['cablename'] || '').toUpperCase(),
    smartCardNumber: String(req.query['smartCardNumber'] || ''),
  });

  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid smart card lookup.' });
    return;
  }

  try {
    const result = await callMegadata4u('/api/validateiuc/', {
      query: {
        smart_card_number: parsed.data.smartCardNumber,
        cablename: parsed.data.cablename,
      },
      timeoutMs: 15000,
    });

    if (!result.ok || !result.data) {
      res.status(502).json({ ok: false, error: 'Service is temporarily busy. Please try again in a few seconds.' });
      return;
    }

    const invalid = Boolean(result.data['invalid']);
    const customerName = typeof result.data['name'] === 'string' ? result.data['name'].trim() : '';
    res.json({
      ok: !invalid && Boolean(customerName),
      valid: !invalid && Boolean(customerName),
      customerName: customerName || null,
      error: invalid ? 'Invalid smart card / IUC number for the selected provider.' : null,
    });
  } catch (err) {
    console.error('[VTU] validate-iuc error:', err instanceof Error ? err.message : 'unknown');
    res.status(503).json({ ok: false, error: 'Unable to validate smart card right now. Please try again.' });
  }
});

router.get('/validate-meter', requireAuth, async (req, res) => {
  const parsed = z.object({
    discoId: z.coerce.number().int().min(1).max(20),
    meterNumber: z.string().trim().regex(/^\d{6,20}$/, 'Enter a valid meter number.'),
    meterType: z.enum(['PREPAID', 'POSTPAID']),
  }).safeParse({
    discoId: req.query['discoId'],
    meterNumber: String(req.query['meterNumber'] || ''),
    meterType: String(req.query['meterType'] || '').toUpperCase(),
  });

  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid meter lookup.' });
    return;
  }

  const disco = DISCO_LIST.find((d) => d.id === parsed.data.discoId);
  if (!disco) {
    res.status(400).json({ ok: false, error: 'Unsupported electricity distribution company.' });
    return;
  }

  try {
    const result = await callMegadata4u('/api/validatemeter/', {
      query: {
        meternumber: parsed.data.meterNumber,
        disconame: disco.name,
        mtype: parsed.data.meterType,
      },
      timeoutMs: 15000,
    });

    if (!result.ok || !result.data) {
      res.status(502).json({ ok: false, error: 'Service is temporarily busy. Please try again in a few seconds.' });
      return;
    }

    const invalid = Boolean(result.data['invalid']);
    const customerName = typeof result.data['name'] === 'string' ? result.data['name'].trim() : '';
    const address = typeof result.data['address'] === 'string' ? result.data['address'].trim() : '';
    res.json({
      ok: !invalid && Boolean(customerName),
      valid: !invalid && Boolean(customerName),
      customerName: customerName || null,
      address: address || null,
      error: invalid ? 'Invalid meter number for the selected DisCo.' : null,
    });
  } catch (err) {
    console.error('[VTU] validate-meter error:', err instanceof Error ? err.message : 'unknown');
    res.status(503).json({ ok: false, error: 'Unable to validate meter number right now. Please try again.' });
  }
});

router.get('/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const rows = await db
      .select({
        id: walletTransactions.id,
        reference: walletTransactions.reference,
        type: walletTransactions.type,
        category: walletTransactions.category,
        amountKobo: walletTransactions.amountKobo,
        status: walletTransactions.status,
        description: walletTransactions.description,
        metadataJson: walletTransactions.metadataJson,
        createdAt: walletTransactions.createdAt,
      })
      .from(walletTransactions)
      .where(and(eq(walletTransactions.userId, userId), sql`${walletTransactions.category} IN ('vtu_purchase', 'vtu_refund')`))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(40);

    res.json({ ok: true, orders: rows });
  } catch (err) {
    console.error('[VTU] history error:', err instanceof Error ? err.message : 'unknown');
    res.status(503).json({ ok: false, error: 'Unable to load Virtual Purchases history right now.' });
  }
});

router.post('/purchase', requireAuth, vtuPurchaseLimiter, vtuPinLimiter, async (req: AuthRequest, res) => {
  let reservedOrderReference: string | null = null;
  try {
    const parsed = purchaseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid VTU request.' });
      return;
    }

    const userId = req.authUser!.id;
    const input = parsed.data;

  // Do not expose or charge for result-checker PIN orders until the provider confirms
  // the official endpoint contract. This is deliberately blocked before wallet reservation.
  if (input.serviceType === 'exam') {
    res.status(503).json({
      error: 'Result Checker PINs are coming soon while the provider API contract is being confirmed.',
      code: 'SERVICE_COMING_SOON',
      charged: false,
    });
    return;
  }

  const debitIdempotencyKey = `vtu:${userId}:${input.idempotencyKey}`;

  // Check for duplicate submission before touching provider or wallet.
  const [existing] = await db
    .select({
      reference: walletTransactions.reference,
      status: walletTransactions.status,
      amountKobo: walletTransactions.amountKobo,
      description: walletTransactions.description,
      metadataJson: walletTransactions.metadataJson,
    })
    .from(walletTransactions)
    .where(and(eq(walletTransactions.userId, userId), eq(walletTransactions.idempotencyKey, debitIdempotencyKey)))
    .limit(1);

  if (existing) {
    res.json({
      ok: existing.status === 'completed',
      duplicate: true,
      status: existing.status,
      reference: existing.reference,
      amountKobo: existing.amountKobo,
      description: existing.description,
      metadata: existing.metadataJson,
      message: 'This request was already submitted.',
    });
    return;
  }

  // Verify customer's 4-digit Transaction PIN on the server.
  const [userRow] = await db
    .select({ transactionPinHash: users.transactionPinHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!userRow?.transactionPinHash) {
    res.status(403).json({
      error: 'Please set your 4-digit Transaction PIN in Account & PIN before making VTU purchases.',
      code: 'PIN_NOT_SET',
    });
    return;
  }

  const pinValid = await verifyPassword(input.transactionPin, userRow.transactionPinHash);
  if (!pinValid) {
    res.status(401).json({ error: 'Incorrect 4-digit Transaction PIN.' });
    return;
  }

  // Resolve authoritative server-side pricing & provider payload from live catalog + admin overrides.
  const pricing = await loadVirtualPricing();
  let chargeKobo = 0;
  let description = '';
  let endpointPath: '/api/data/' | '/api/topup/' | '/api/cablesub/' | '/api/billpayment/' | '/api/epin/';
  let providerPayload: Record<string, unknown>;
  let metaDetails: Record<string, unknown> = { provider: 'megadata4u', serviceType: input.serviceType };

  if (input.serviceType === 'airtime') {
    chargeKobo = computeAirtimeSellingPriceKobo(pricing, input.amountNaira);
    endpointPath = '/api/topup/';
    providerPayload = {
      network: NETWORK_IDS[input.network as VtuNetwork],
      amount: input.amountNaira,
      mobile_number: input.phone,
      Ported_number: true,
      airtime_type: 'VTU',
    };
    description = `${input.network} Airtime ₦${input.amountNaira.toLocaleString('en-NG')} (${maskPhone(input.phone)})`;
    metaDetails = { ...metaDetails, network: input.network, recipient: maskPhone(input.phone), amountNaira: input.amountNaira };
  } else if (input.serviceType === 'data') {
    const cat = await fetchMegadata4uCatalog(false);
    if (!cat.ok || !cat.catalog) {
      res.status(502).json({ error: 'Service is temporarily busy. Please try again in a few minutes.' });
      return;
    }
    const plan = cat.catalog.dataPlans[input.network].find((p) => p.id === input.planId);
    if (!plan) {
      res.status(400).json({ error: 'Selected data plan is no longer available. Refresh the plan list and try again.' });
      return;
    }
    chargeKobo = computeDataSellingPriceKobo(pricing, input.network, plan.id, plan.priceKobo).priceKobo;
    endpointPath = '/api/data/';
    providerPayload = {
      network: NETWORK_IDS[input.network as VtuNetwork],
      mobile_number: input.phone,
      plan: plan.id,
      Ported_number: true,
    };
    description = `${input.network} Data ${plan.plan} ${plan.plan_type} (${maskPhone(input.phone)})`;
    metaDetails = {
      ...metaDetails,
      network: input.network,
      planId: plan.id,
      planName: `${plan.plan} ${plan.plan_type}`.trim(),
      validity: plan.month_validate,
      recipient: maskPhone(input.phone),
    };
  } else if (input.serviceType === 'cable') {
    const cat = await fetchMegadata4uCatalog(false);
    if (!cat.ok || !cat.catalog) {
      res.status(502).json({ error: 'Service is temporarily busy. Please try again in a few minutes.' });
      return;
    }
    const cableBucket =
      input.cablename === 'GOTV'
        ? cat.catalog.cablePlans.GOTV
        : input.cablename === 'DSTV'
          ? cat.catalog.cablePlans.DSTV
          : cat.catalog.cablePlans.STARTIMES;
    const plan = cableBucket.find((p) => p.id === input.planId);
    if (!plan) {
      res.status(400).json({ error: 'Selected cable package is no longer available. Refresh and try again.' });
      return;
    }
    chargeKobo = computeCableSellingPriceKobo(pricing, input.cablename, plan.id, plan.priceKobo).priceKobo;
    endpointPath = '/api/cablesub/';
    providerPayload = {
      cablename: CABLE_IDS[input.cablename as CableProvider],
      cableplan: plan.id,
      smart_card_number: input.smartCardNumber,
    };
    description = `${input.cablename} ${plan.package} (${maskPhone(input.smartCardNumber)})`;
    metaDetails = {
      ...metaDetails,
      cablename: input.cablename,
      planId: plan.id,
      packageName: plan.package,
      recipient: maskPhone(input.smartCardNumber),
    };
  } else if (input.serviceType === 'electricity') {
    const disco = DISCO_LIST.find((d) => d.id === input.discoId);
    if (!disco) {
      res.status(400).json({ error: 'Unsupported electricity distribution company.' });
      return;
    }
    chargeKobo = computeElectricitySellingPriceKobo(pricing, input.amountNaira);
    endpointPath = '/api/billpayment/';
    providerPayload = {
      disco_name: disco.id,
      amount: input.amountNaira,
      meter_number: input.meterNumber,
      MeterType: input.meterType,
    };
    description = `${disco.name} ${input.meterType} ₦${input.amountNaira.toLocaleString('en-NG')} (${maskPhone(input.meterNumber)})`;
    metaDetails = {
      ...metaDetails,
      discoName: disco.name,
      meterType: input.meterType,
      recipient: maskPhone(input.meterNumber),
      amountNaira: input.amountNaira,
      serviceFeeKobo: pricing.electricityFeeKobo,
    };
  } else {
    res.status(400).json({ error: 'Unsupported VTU service type.', code: 'UNSUPPORTED_SERVICE_TYPE', charged: false });
    return;
  }

  const orderReference = generateReference('WAL');

  // Step 1: Atomically lock wallet & reserve debit as pending.
  let reservation:
    | { ok: false; balanceKobo: number }
    | { ok: true; walletId: number; txId: number; balanceAfter: number };
  try {
    reservation = await db.transaction(async (tx) => {
      const locked = await tx.execute(
        sql`SELECT id, balance_kobo, total_spent_kobo FROM wallets WHERE user_id = ${userId} FOR UPDATE`,
      );
      const walletRow = locked.rows[0] as { id: number; balance_kobo: number; total_spent_kobo: number } | undefined;
      if (!walletRow || walletRow.balance_kobo < chargeKobo) {
        return { ok: false as const, balanceKobo: walletRow?.balance_kobo ?? 0 };
      }

      const before = walletRow.balance_kobo;
      const after = before - chargeKobo;

      await tx
        .update(wallets)
        .set({
          balanceKobo: after,
          totalSpentKobo: walletRow.total_spent_kobo + chargeKobo,
          version: sql`${wallets.version} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, walletRow.id));

      const [txRow] = await tx
        .insert(walletTransactions)
        .values({
          walletId: walletRow.id,
          userId,
          reference: orderReference,
          idempotencyKey: debitIdempotencyKey,
          type: 'debit',
          category: 'vtu_purchase',
          amountKobo: chargeKobo,
          balanceBeforeKobo: before,
          balanceAfterKobo: after,
          status: 'pending',
          description,
          metadataJson: metaDetails,
        })
        .returning({ id: walletTransactions.id });

      return { ok: true as const, walletId: walletRow.id, txId: txRow.id, balanceAfter: after };
    });
  } catch (err) {
    const pgCode = (err as { code?: string; cause?: { code?: string } } | null)?.code ||
      (err as { cause?: { code?: string } } | null)?.cause?.code;
    if (pgCode === '23505') {
      const [dup] = await db
        .select({
          reference: walletTransactions.reference,
          status: walletTransactions.status,
          amountKobo: walletTransactions.amountKobo,
          description: walletTransactions.description,
          metadataJson: walletTransactions.metadataJson,
        })
        .from(walletTransactions)
        .where(and(eq(walletTransactions.userId, userId), eq(walletTransactions.idempotencyKey, debitIdempotencyKey)))
        .limit(1);
      if (dup) {
        res.json({
          ok: dup.status === 'completed',
          duplicate: true,
          status: dup.status,
          reference: dup.reference,
          amountKobo: dup.amountKobo,
          description: dup.description,
          metadata: dup.metadataJson,
          message: 'This request was already submitted.',
        });
        return;
      }
    }
    throw err;
  }

  if (!reservation.ok) {
    res.status(402).json({
      error: `Insufficient wallet balance. This order costs ₦${(chargeKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}, and your balance is ₦${(reservation.balanceKobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}.`,
    });
    return;
  }

  reservedOrderReference = orderReference;

  // Step 2: Single non-retried live call to Megadata4u.
  const outcome = await submitMegadata4uPurchase(endpointPath, providerPayload);

  const finalMeta: Record<string, unknown> = {
    ...metaDetails,
    providerReference: outcome.providerReference,
    providerStatus: outcome.providerStatus,
    providerMessage: outcome.customerMessage,
    token: outcome.token || null,
    pins: outcome.pins || null,
  };

  if (outcome.state === 'succeeded') {
    await db
      .update(walletTransactions)
      .set({ status: 'completed', metadataJson: finalMeta })
      .where(eq(walletTransactions.id, reservation.txId));

    // Non-blocking balance check to alert admin email & bell if below threshold.
    void checkAndAlertLowProviderBalance({
      fetchBalance: async () => {
        const refreshed = await fetchMegadata4uCatalog(true);
        return refreshed.catalog?.account?.accountBalance ?? null;
      },
    });

    res.json({
      ok: true,
      status: 'completed',
      reference: orderReference,
      providerReference: outcome.providerReference,
      amountKobo: chargeKobo,
      balanceKobo: reservation.balanceAfter,
      description,
      token: outcome.token || null,
      pins: outcome.pins || null,
      message: outcome.customerMessage,
    });
    return;
  }

  if (outcome.state === 'failed') {
    const refundIdempotencyKey = `vtu-refund:${userId}:${input.idempotencyKey}`;
    const refundBalance = await db.transaction(async (tx) => {
      const lockedTx = await tx.execute(
        sql`SELECT status FROM wallet_transactions WHERE id = ${reservation.txId} FOR UPDATE`,
      );
      const currentTxStatus = (lockedTx.rows[0] as { status?: string } | undefined)?.status;

      const locked = await tx.execute(
        sql`SELECT id, balance_kobo, total_spent_kobo FROM wallets WHERE id = ${reservation.walletId} FOR UPDATE`,
      );
      const walletRow = locked.rows[0] as { id: number; balance_kobo: number; total_spent_kobo: number };

      if (currentTxStatus !== 'pending') {
        return walletRow.balance_kobo;
      }

      const [existingRefund] = await tx
        .select({ id: walletTransactions.id })
        .from(walletTransactions)
        .where(and(eq(walletTransactions.userId, userId), eq(walletTransactions.idempotencyKey, refundIdempotencyKey)))
        .limit(1);
      if (existingRefund) {
        return walletRow.balance_kobo;
      }

      const before = walletRow.balance_kobo;
      const after = before + chargeKobo;

      await tx
        .update(wallets)
        .set({
          balanceKobo: after,
          totalSpentKobo: Math.max(0, walletRow.total_spent_kobo - chargeKobo),
          version: sql`${wallets.version} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, walletRow.id));

      await tx
        .update(walletTransactions)
        .set({ status: 'failed', metadataJson: finalMeta })
        .where(eq(walletTransactions.id, reservation.txId));

      await tx.insert(walletTransactions).values({
        walletId: walletRow.id,
        userId,
        reference: generateReference('REF'),
        idempotencyKey: refundIdempotencyKey,
        type: 'refund',
        category: 'vtu_refund',
        amountKobo: chargeKobo,
        balanceBeforeKobo: before,
        balanceAfterKobo: after,
        status: 'completed',
        description: `Refund: ${description} (${orderReference})`,
        metadataJson: { ...finalMeta, originalReference: orderReference },
      });

      return after;
    });

    if (outcome.isProviderBalanceIssue) {
      void checkAndAlertLowProviderBalance({
        reason: 'Customer order could not be completed because provider balance is low.',
        force: true,
        fetchBalance: async () => {
          const refreshed = await fetchMegadata4uCatalog(true);
          return refreshed.catalog?.account?.accountBalance ?? null;
        },
      });
    }

    res.status(502).json({
      ok: false,
      status: 'failed',
      refunded: true,
      reference: orderReference,
      balanceKobo: refundBalance,
      error: outcome.customerMessage,
    });
    return;
  }

  // Pending / ambiguous outcome: keep reserved & notify customer cleanly.
  await db
    .update(walletTransactions)
    .set({ status: 'pending', metadataJson: finalMeta })
    .where(eq(walletTransactions.id, reservation.txId));

  if (outcome.isProviderBalanceIssue) {
    void checkAndAlertLowProviderBalance({
      reason: 'Customer order paused because provider balance is low.',
      force: true,
      fetchBalance: async () => {
        const refreshed = await fetchMegadata4uCatalog(true);
        return refreshed.catalog?.account?.accountBalance ?? null;
      },
    });
  }

    res.status(202).json({
      ok: true,
      status: 'pending',
      reference: orderReference,
      providerReference: outcome.providerReference,
      amountKobo: chargeKobo,
      balanceKobo: reservation.balanceAfter,
      description,
      message: outcome.customerMessage,
    });
  } catch (err) {
    console.error('[VTU] purchase error:', err instanceof Error ? err.message : 'unknown');
    if (reservedOrderReference) {
      res.status(202).json({
        ok: true,
        status: 'pending',
        reference: reservedOrderReference,
        message: 'Your order was received and is being confirmed. Please check Virtual Purchases history before trying again.',
      });
      return;
    }
    res.status(503).json({
      ok: false,
      error: 'Unable to process your Virtual Purchase right now. Your wallet was not charged. Please try again in a moment.',
      code: 'VTU_SERVICE_ERROR',
      charged: false,
    });
  }
});

export default router;
