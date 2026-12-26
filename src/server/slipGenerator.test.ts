// @ts-ignore Bun provides this test module at runtime; Bun types are intentionally not part of app type-checking.
import { expect, test } from 'bun:test';
import { PDFDocument } from 'pdf-lib';
import { generateVerificationPdf } from './slipGenerator.ts';

test('generates a valid, clearly labelled SmartVarfy fallback PDF for a successful live record', async () => {
  const bytes = await generateVerificationPdf({
    reference: 'TEST-SMARTVARFY-FALLBACK-001',
    serviceCode: 'nin.verify',
    serviceName: 'NIN Verification',
    serviceCategory: 'identity',
    maskedIdentifier: '*********1234',
    slipType: 'regular',
    verificationMethod: 'nin',
    status: 'succeeded',
    environment: 'live',
    isMockResult: false,
    isGeneratedFallback: true,
    amountChargedKobo: 150000,
    providerReference: 'HUBBU-TEST-REFERENCE',
    providerStatus: 'VERIFIED',
    consentPurpose: 'Automated PDF fallback test',
    customerName: 'Test Customer',
    customerEmail: 'test@example.invalid',
    authorizedData: { verificationStatus: 'VERIFIED', fullName: 'Test Customer' },
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    completedAt: new Date('2026-01-01T00:00:05.000Z'),
  });

  expect(bytes.length).toBeGreaterThan(1000);
  expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');

  const pdf = await PDFDocument.load(bytes);
  expect(pdf.getPageCount()).toBeGreaterThan(0);
  expect(pdf.getTitle()).toContain('SmartVarfy');
  expect(pdf.getAuthor()).toBe('SmartVarfy');
});
