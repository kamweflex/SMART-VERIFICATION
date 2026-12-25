import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import { apiConfigurations } from '../db/schema.ts';

export const VIRTUAL_PRICING_STORAGE_KEY = '__virtual_purchase_pricing__';

export interface VirtualPricingConfig {
  dataGlobalMarkupKobo: number;
  dataGlobalPercent: number;
  airtimePercent: number; // e.g. -2 = 2% discount, 0 = face value, +3 = 3% markup
  cableGlobalFeeKobo: number;
  electricityFeeKobo: number;
  examGlobalMarkupKobo: number;
  dataPlanOverrides: Record<string, number>; // key: "MTN:123" -> exact price in kobo
  cablePlanOverrides: Record<string, number>; // key: "GOTV:45" -> exact price in kobo
  examPriceOverrides: Record<string, number>; // key: "WAEC" | "NECO" | "NABTEB" -> exact price in kobo
  updatedAt: string | null;
}

export const DEFAULT_VIRTUAL_PRICING: VirtualPricingConfig = {
  dataGlobalMarkupKobo: 0,
  dataGlobalPercent: 0,
  airtimePercent: 0,
  cableGlobalFeeKobo: 0,
  electricityFeeKobo: 0,
  examGlobalMarkupKobo: 0,
  dataPlanOverrides: {},
  cablePlanOverrides: {},
  examPriceOverrides: {},
  updatedAt: null,
};

const safeOverrideMapSchema = (keyPattern: RegExp) =>
  z.record(z.string().regex(keyPattern), z.number().int().min(100).max(50_000_000)).default({});

export const virtualPricingUpdateSchema = z.object({
  dataGlobalMarkupKobo: z.number().int().min(0).max(500_000).default(0),
  dataGlobalPercent: z.number().min(-20).max(100).default(0),
  airtimePercent: z.number().min(-15).max(50).default(0),
  cableGlobalFeeKobo: z.number().int().min(0).max(1_000_000).default(0),
  electricityFeeKobo: z.number().int().min(0).max(1_000_000).default(0),
  examGlobalMarkupKobo: z.number().int().min(0).max(1_000_000).default(0),
  dataPlanOverrides: safeOverrideMapSchema(/^(MTN|AIRTEL|GLO|9MOBILE):\d{1,12}$/),
  cablePlanOverrides: safeOverrideMapSchema(/^(GOTV|DSTV|STARTIME|STARTIMES):\d{1,12}$/),
  examPriceOverrides: safeOverrideMapSchema(/^(WAEC|NECO|NABTEB)$/),
});

function sanitizeOverrideRecord(raw: unknown, keyRe: RegExp): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!keyRe.test(k)) continue;
    const n = Number(v);
    if (Number.isInteger(n) && n >= 100 && n <= 50_000_000) {
      out[k] = n;
    }
  }
  return out;
}

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeVirtualPricing(raw: unknown): VirtualPricingConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_VIRTUAL_PRICING };
  }
  const obj = raw as Record<string, unknown>;
  return {
    dataGlobalMarkupKobo: Math.round(clampNum(obj['dataGlobalMarkupKobo'], 0, 500_000, 0)),
    dataGlobalPercent: Math.round(clampNum(obj['dataGlobalPercent'], -20, 100, 0) * 100) / 100,
    airtimePercent: Math.round(clampNum(obj['airtimePercent'], -15, 50, 0) * 100) / 100,
    cableGlobalFeeKobo: Math.round(clampNum(obj['cableGlobalFeeKobo'], 0, 1_000_000, 0)),
    electricityFeeKobo: Math.round(clampNum(obj['electricityFeeKobo'], 0, 1_000_000, 0)),
    examGlobalMarkupKobo: Math.round(clampNum(obj['examGlobalMarkupKobo'], 0, 1_000_000, 0)),
    dataPlanOverrides: sanitizeOverrideRecord(obj['dataPlanOverrides'], /^(MTN|AIRTEL|GLO|9MOBILE):\d{1,12}$/),
    cablePlanOverrides: sanitizeOverrideRecord(obj['cablePlanOverrides'], /^(GOTV|DSTV|STARTIME|STARTIMES):\d{1,12}$/),
    examPriceOverrides: sanitizeOverrideRecord(obj['examPriceOverrides'], /^(WAEC|NECO|NABTEB)$/),
    updatedAt: typeof obj['updatedAt'] === 'string' ? obj['updatedAt'] : null,
  };
}

export function stripReservedMappingKeys<T>(raw: unknown): Record<string, T> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const cleaned: Record<string, T> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (/^__.*__$/.test(k)) continue;
    cleaned[k] = v as T;
  }
  return cleaned;
}

export async function loadVirtualPricing(): Promise<VirtualPricingConfig> {
  try {
    const [row] = await db
      .select({ endpointMappingsJson: apiConfigurations.endpointMappingsJson })
      .from(apiConfigurations)
      .orderBy(desc(apiConfigurations.id))
      .limit(1);

    const mappings =
      row?.endpointMappingsJson && typeof row.endpointMappingsJson === 'object' && !Array.isArray(row.endpointMappingsJson)
        ? (row.endpointMappingsJson as Record<string, unknown>)
        : {};
    return normalizeVirtualPricing(mappings[VIRTUAL_PRICING_STORAGE_KEY]);
  } catch {
    return { ...DEFAULT_VIRTUAL_PRICING };
  }
}

export async function saveVirtualPricing(
  input: z.infer<typeof virtualPricingUpdateSchema>,
  adminId: number | null,
): Promise<VirtualPricingConfig> {
  const nextPricing: VirtualPricingConfig = {
    dataGlobalMarkupKobo: input.dataGlobalMarkupKobo,
    dataGlobalPercent: Math.round(input.dataGlobalPercent * 100) / 100,
    airtimePercent: Math.round(input.airtimePercent * 100) / 100,
    cableGlobalFeeKobo: input.cableGlobalFeeKobo,
    electricityFeeKobo: input.electricityFeeKobo,
    examGlobalMarkupKobo: input.examGlobalMarkupKobo,
    dataPlanOverrides: input.dataPlanOverrides,
    cablePlanOverrides: input.cablePlanOverrides,
    examPriceOverrides: input.examPriceOverrides,
    updatedAt: new Date().toISOString(),
  };

  const [existing] = await db
    .select({ id: apiConfigurations.id, endpointMappingsJson: apiConfigurations.endpointMappingsJson })
    .from(apiConfigurations)
    .orderBy(desc(apiConfigurations.id))
    .limit(1);

  if (existing) {
    const currentMappings =
      existing.endpointMappingsJson &&
      typeof existing.endpointMappingsJson === 'object' &&
      !Array.isArray(existing.endpointMappingsJson)
        ? (existing.endpointMappingsJson as Record<string, unknown>)
        : {};
    await db
      .update(apiConfigurations)
      .set({
        endpointMappingsJson: {
          ...currentMappings,
          [VIRTUAL_PRICING_STORAGE_KEY]: nextPricing,
        },
        updatedByAdminId: adminId ?? undefined,
        updatedAt: new Date(),
      })
      .where(eq(apiConfigurations.id, existing.id));
  } else {
    await db.insert(apiConfigurations).values({
      providerName: 'Hubbu',
      endpointMappingsJson: {
        [VIRTUAL_PRICING_STORAGE_KEY]: nextPricing,
      },
      updatedByAdminId: adminId ?? undefined,
      updatedAt: new Date(),
    });
  }

  return nextPricing;
}

export function computeDataSellingPriceKobo(
  pricing: VirtualPricingConfig,
  network: string,
  planId: number,
  providerPriceKobo: number,
): { priceKobo: number; overridden: boolean } {
  const key = `${network.toUpperCase()}:${planId}`;
  const override = pricing.dataPlanOverrides[key];
  if (typeof override === 'number' && override > 0) {
    return { priceKobo: override, overridden: true };
  }
  const pctAdjusted = Math.round(providerPriceKobo * (1 + pricing.dataGlobalPercent / 100));
  return { priceKobo: Math.max(100, pctAdjusted + pricing.dataGlobalMarkupKobo), overridden: false };
}

export function computeCableSellingPriceKobo(
  pricing: VirtualPricingConfig,
  cable: string,
  planId: number,
  providerPriceKobo: number,
): { priceKobo: number; overridden: boolean } {
  const normalized = cable.toUpperCase() === 'STARTIMES' ? 'STARTIME' : cable.toUpperCase();
  const override = pricing.cablePlanOverrides[`${normalized}:${planId}`] ?? pricing.cablePlanOverrides[`${cable.toUpperCase()}:${planId}`];
  if (typeof override === 'number' && override > 0) {
    return { priceKobo: override, overridden: true };
  }
  return { priceKobo: Math.max(100, providerPriceKobo + pricing.cableGlobalFeeKobo), overridden: false };
}

export function computeExamSellingPriceKobo(
  pricing: VirtualPricingConfig,
  examName: string,
  providerPriceKobo: number,
): { priceKobo: number; overridden: boolean } {
  const override = pricing.examPriceOverrides[examName.toUpperCase()];
  if (typeof override === 'number' && override > 0) {
    return { priceKobo: override, overridden: true };
  }
  return { priceKobo: Math.max(100, providerPriceKobo + pricing.examGlobalMarkupKobo), overridden: false };
}

export function computeAirtimeSellingPriceKobo(pricing: VirtualPricingConfig, amountNaira: number): number {
  return Math.max(100, Math.round(amountNaira * 100 * (1 + pricing.airtimePercent / 100)));
}

export function computeElectricitySellingPriceKobo(pricing: VirtualPricingConfig, amountNaira: number): number {
  return Math.max(100, amountNaira * 100 + pricing.electricityFeeKobo);
}
