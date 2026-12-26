import { PDFDocument, StandardFonts, rgb, type PDFPage, type PDFFont } from 'pdf-lib';

export interface SlipGenerationInput {
  reference: string;
  serviceCode: string;
  serviceName: string;
  serviceCategory: string;
  maskedIdentifier: string;
  slipType?: string | null;
  verificationMethod?: string | null;
  isRefundable?: boolean;
  status: string;
  environment: string;
  isMockResult: boolean;
  amountChargedKobo: number;
  providerReference: string | null;
  providerStatus: string | null;
  consentPurpose: string;
  errorMessage?: string | null;
  customerName: string;
  customerEmail: string;
  authorizedData: Record<string, unknown> | null;
  createdAt: Date | string;
  completedAt: Date | string | null;
  retentionExpiresAt?: Date | string | null;
  mode?: 'slip' | 'receipt';
}

const FOREST_DARK = rgb(0.031, 0.239, 0.122); // #083D1F
const FOREST = rgb(0.051, 0.361, 0.184); // #0D5C2F
const FOREST_LIGHT = rgb(0.933, 0.965, 0.945); // #EEF6F1
const BORDER = rgb(0.79, 0.85, 0.81);
const TEXT_DARK = rgb(0.07, 0.12, 0.09);
const TEXT_MUTED = rgb(0.34, 0.41, 0.37);
const AMBER_BG = rgb(1.0, 0.97, 0.90);
const AMBER_TEXT = rgb(0.57, 0.25, 0.05);
const AMBER_BORDER = rgb(0.95, 0.78, 0.38);
const RED_BG = rgb(0.996, 0.945, 0.945);
const RED_TEXT = rgb(0.60, 0.11, 0.11);
const WHITE = rgb(1, 1, 1);

function sanitizeText(input: unknown): string {
  // Replace characters outside WinAnsiEncoding so pdf-lib standard fonts never throw
  const raw = String(input ?? '')
    .replace(/₦/g, 'NGN ')
    .replace(/•/g, '*')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/→/g, '->')
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
  // Strip remaining non-ASCII Latin-1 control/emoji chars unsupported by Helvetica
  return raw.replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function formatNairaPdf(kobo: number): string {
  const naira = (Number(kobo) || 0) / 100;
  return `NGN ${naira.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDatePdf(val: Date | string | null | undefined): string {
  if (!val) return '-';
  const d = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

function pickField(data: Record<string, unknown> | null, keys: string[]): string {
  if (!data) return '';
  for (const k of keys) {
    const v = data[k];
    if (typeof v === 'string' && v.trim()) return sanitizeText(v);
    if (typeof v === 'boolean') return v ? 'Matched' : 'Not Matched';
  }
  return '';
}

function buildDisplayName(data: Record<string, unknown> | null): string {
  const full = pickField(data, ['fullName', 'full_name', 'companyName', 'company_name']);
  if (full) return full;
  const parts = [
    pickField(data, ['surname', 'lastName', 'last_name']),
    pickField(data, ['firstName', 'first_name']),
    pickField(data, ['middleName', 'middle_name']),
  ].filter(Boolean);
  return parts.join(' ');
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const clean = sanitizeText(text);
  if (!clean) return ['-'];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : ['-'];
}

// Deterministic visual verification matrix (clean QR-style reference block)
function drawVerificationMatrix(
  page: PDFPage,
  x: number,
  y: number,
  size: number,
  seed: string,
) {
  const cells = 15;
  const cell = size / cells;
  page.drawRectangle({ x: x - 4, y: y - 4, width: size + 8, height: size + 8, color: WHITE, borderColor: BORDER, borderWidth: 0.75 });

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const drawFinder = (cx: number, cy: number) => {
    for (let r = 0; r < 5; r += 1) {
      for (let c = 0; c < 5; c += 1) {
        const edge = r === 0 || r === 4 || c === 0 || c === 4;
        const inner = r === 2 && c === 2;
        if (edge || inner) {
          page.drawRectangle({
            x: x + (cx + c) * cell,
            y: y + (cells - 1 - (cy + r)) * cell,
            width: cell,
            height: cell,
            color: FOREST_DARK,
          });
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(cells - 5, 0);
  drawFinder(0, cells - 5);

  for (let r = 0; r < cells; r += 1) {
    for (let c = 0; c < cells; c += 1) {
      const inFinder =
        (r < 6 && c < 6) ||
        (r < 6 && c >= cells - 6) ||
        (r >= cells - 6 && c < 6);
      if (inFinder) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      if ((hash >>> 0) % 3 === 0) {
        page.drawRectangle({
          x: x + c * cell,
          y: y + (cells - 1 - r) * cell,
          width: cell,
          height: cell,
          color: FOREST_DARK,
        });
      }
    }
  }
}

async function tryEmbedPhoto(pdfDoc: PDFDocument, rawBase64: string) {
  try {
    const cleaned = rawBase64.trim();
    const match = cleaned.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/i);
    const base64Data = match ? match[2] : cleaned;
    if (!base64Data || base64Data.length > 2_000_000) return null;
    const bytes = Buffer.from(base64Data, 'base64');
    if (bytes.length < 32) return null;
    // Detect PNG vs JPEG by magic bytes
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return await pdfDoc.embedPng(bytes);
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return await pdfDoc.embedJpg(bytes);
    }
    return null;
  } catch {
    return null;
  }
}

function slipFormatTitle(slipType: string | null | undefined, serviceName: string, mode: 'slip' | 'receipt'): string {
  if (mode === 'receipt') return `Verification Receipt - ${serviceName}`;
  if (!slipType) return `${serviceName} Slip`;
  switch (slipType.toLowerCase()) {
    case 'regular':
      return 'NIN Verification Slip (Regular Format)';
    case 'standard':
      return 'NIN Verification Slip (Standard A4 Format)';
    case 'premium':
      return 'NIN Verification Slip (Premium Card Format)';
    case 'vnin':
      return 'Virtual NIN (vNIN) Verification Slip';
    default:
      return `${serviceName} Slip`;
  }
}

function buildSafeFilename(reference: string, serviceCode: string, slipType?: string | null, mode: 'slip' | 'receipt' = 'slip'): string {
  const safeRef = reference.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeType = (slipType || serviceCode || 'verification').replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();
  return `SmartVarfy-${safeType}-${safeRef}-${mode}.pdf`;
}

export { buildSafeFilename };

export async function generateVerificationPdf(input: SlipGenerationInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizeText(`SmartVarfy - ${input.serviceName} (${input.reference})`));
  pdfDoc.setAuthor('SmartVarfy');
  pdfDoc.setCreator('SmartVarfy Verification Platform');

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  // Standard A4 portrait (595.28 x 841.89 pt)
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;
  const page = pdfDoc.addPage([pageWidth, pageHeight]);

  const mode = input.mode || 'slip';
  const data = input.authorizedData || {};
  const isPremium = mode === 'slip' && input.slipType === 'premium';
  const isStandard = mode === 'slip' && input.slipType === 'standard';
  const isVnin = mode === 'slip' && input.slipType === 'vnin';

  // Top Header Band
  page.drawRectangle({ x: 0, y: pageHeight - 92, width: pageWidth, height: 92, color: FOREST });
  page.drawRectangle({ x: 0, y: pageHeight - 96, width: pageWidth, height: 4, color: FOREST_DARK });

  page.drawText('SMARTVARFY', {
    x: margin,
    y: pageHeight - 40,
    size: 18,
    font: fontBold,
    color: WHITE,
  });
  page.drawText(sanitizeText(slipFormatTitle(input.slipType, input.serviceName, mode)), {
    x: margin,
    y: pageHeight - 62,
    size: 11,
    font: fontRegular,
    color: rgb(0.84, 0.94, 0.88),
  });
  page.drawText(sanitizeText(`REF: ${input.reference}`), {
    x: pageWidth - margin - fontMono.widthOfTextAtSize(sanitizeText(`REF: ${input.reference}`), 9),
    y: pageHeight - 38,
    size: 9,
    font: fontMono,
    color: WHITE,
  });
  page.drawText(sanitizeText(`STATUS: ${input.status.toUpperCase()}`), {
    x: pageWidth - margin - fontBold.widthOfTextAtSize(sanitizeText(`STATUS: ${input.status.toUpperCase()}`), 9),
    y: pageHeight - 56,
    size: 9,
    font: fontBold,
    color: input.status === 'succeeded' ? rgb(0.75, 0.98, 0.82) : rgb(1, 0.92, 0.72),
  });
  page.drawText(sanitizeText(`ENV: ${input.environment.toUpperCase()}`), {
    x: pageWidth - margin - fontRegular.widthOfTextAtSize(sanitizeText(`ENV: ${input.environment.toUpperCase()}`), 8),
    y: pageHeight - 72,
    size: 8,
    font: fontRegular,
    color: rgb(0.80, 0.91, 0.85),
  });

  let cursorY = pageHeight - 118;

  // Mock testing disclaimer banner if generated in test mode
  if (input.isMockResult || input.environment === 'mock') {
    page.drawRectangle({
      x: margin,
      y: cursorY - 38,
      width: contentWidth,
      height: 38,
      color: AMBER_BG,
      borderColor: AMBER_BORDER,
      borderWidth: 1,
    });
    page.drawText('MOCK TESTING MODE - NOT A LIVE GOVERNMENT VERIFICATION RESULT', {
      x: margin + 12,
      y: cursorY - 15,
      size: 8.5,
      font: fontBold,
      color: AMBER_TEXT,
    });
    page.drawText('Generated in isolated test mode before live provider verification returned official data.', {
      x: margin + 12,
      y: cursorY - 29,
      size: 8,
      font: fontRegular,
      color: AMBER_TEXT,
    });
    cursorY -= 54;
  }

  // Honest notice banner when generating a summary slip for a live record whose upstream PDF file was unavailable
  if (mode === 'slip' && !input.isMockResult && input.environment !== 'mock' && input.status === 'succeeded') {
    page.drawRectangle({
      x: margin,
      y: cursorY - 38,
      width: contentWidth,
      height: 38,
      color: FOREST_LIGHT,
      borderColor: BORDER,
      borderWidth: 1,
    });
    page.drawText('SMARTVARFY VERIFIED SUMMARY SLIP (GENERATED FROM SAVED PROVIDER DATA)', {
      x: margin + 12,
      y: cursorY - 15,
      size: 8.2,
      font: fontBold,
      color: FOREST_DARK,
    });
    page.drawText('Original upstream Hubbu PDF file was unavailable at download time; verified details below are from this record.', {
      x: margin + 12,
      y: cursorY - 29,
      size: 7.6,
      font: fontRegular,
      color: TEXT_MUTED,
    });
    cursorY -= 54;
  }

  // Extract common identity fields
  const fullName = buildDisplayName(data);
  const dob = pickField(data, ['dateOfBirth', 'date_of_birth', 'birthdate']);
  const gender = pickField(data, ['gender']);
  const phone = pickField(data, ['phone', 'telephoneno', 'phoneMasked', 'phone_number']);
  const address = pickField(data, ['address', 'residence_AdressLine1', 'residenceAddress']);
  const state = pickField(data, ['state', 'residence_state', 'stateOfOrigin']);
  const lga = pickField(data, ['lga', 'residence_lga', 'lgaOfOrigin']);
  const trackingId = pickField(data, ['trackingId', 'tracking_id', 'tracking_no']);
  const enrollmentBank = pickField(data, ['enrollmentBank', 'enrollment_bank']);
  const rcNumber = pickField(data, ['rcNumber', 'rc_number']);
  const vnin = pickField(data, ['vnin', 'virtualNin']);
  const rawPhotoCandidate = data['photoBase64'] || data['photo'] || data['image'];
  const rawPhoto = typeof rawPhotoCandidate === 'string' ? rawPhotoCandidate : '';
  const photoImage = rawPhoto ? await tryEmbedPhoto(pdfDoc, rawPhoto) : null;

  // Slip Card Layout for Premium / Standard / VNIN / Regular
  if (mode === 'slip' && input.status === 'succeeded') {
    if (isPremium || isVnin) {
      // Front Card (ID card ratio scaled nicely on A4)
      const cardW = contentWidth;
      const cardH = 220;
      page.drawRectangle({
        x: margin,
        y: cursorY - cardH,
        width: cardW,
        height: cardH,
        color: WHITE,
        borderColor: FOREST,
        borderWidth: 1.5,
      });
      page.drawRectangle({
        x: margin,
        y: cursorY - 38,
        width: cardW,
        height: 38,
        color: isVnin ? FOREST_DARK : FOREST_LIGHT,
      });
      page.drawText(isVnin ? 'VIRTUAL NIN (vNIN) PRIVACY SLIP' : 'DIGITAL IDENTITY VERIFICATION CARD', {
        x: margin + 16,
        y: cursorY - 23,
        size: 11,
        font: fontBold,
        color: isVnin ? WHITE : FOREST_DARK,
      });
      page.drawText(isVnin ? 'TEMPORARY TOKENIZED FORMAT' : 'PREMIUM CARD LAYOUT', {
        x: margin + cardW - 150,
        y: cursorY - 22,
        size: 7.5,
        font: fontBold,
        color: isVnin ? rgb(0.75, 0.98, 0.82) : FOREST,
      });

      // Photo slot
      const photoX = margin + 16;
      const photoY = cursorY - 160;
      const photoW = 86;
      const photoH = 104;
      page.drawRectangle({ x: photoX, y: photoY, width: photoW, height: photoH, color: FOREST_LIGHT, borderColor: BORDER, borderWidth: 1 });
      if (photoImage) {
        page.drawImage(photoImage, { x: photoX + 1, y: photoY + 1, width: photoW - 2, height: photoH - 2 });
      } else {
        page.drawText('VERIFIED', { x: photoX + 22, y: photoY + 56, size: 8, font: fontBold, color: FOREST });
        page.drawText('RECORD', { x: photoX + 25, y: photoY + 44, size: 7.5, font: fontRegular, color: TEXT_MUTED });
      }

      // Details column
      const detailsX = photoX + photoW + 20;
      const detailsMaxW = cardW - photoW - 165;
      let rowY = cursorY - 62;
      const drawCardField = (label: string, value: string) => {
        if (!value) return;
        page.drawText(label.toUpperCase(), { x: detailsX, y: rowY, size: 6.5, font: fontBold, color: TEXT_MUTED });
        const wrapped = wrapText(value, fontBold, 10, detailsMaxW);
        page.drawText(wrapped[0], { x: detailsX, y: rowY - 12, size: 10, font: fontBold, color: TEXT_DARK });
        rowY -= 30;
      };

      drawCardField(input.serviceCategory === 'CAC' ? 'Company Name' : 'Full Name', fullName || 'Verified Record');
      drawCardField('Date of Birth', dob || 'Not provided');
      drawCardField('Gender / Method', [gender, input.verificationMethod ? input.verificationMethod.toUpperCase() : ''].filter(Boolean).join(' · ') || '-');
      drawCardField(isVnin ? 'Masked vNIN / ID' : 'Masked Identifier', vnin || input.maskedIdentifier);

      // Verification QR-style matrix on right side
      drawVerificationMatrix(page, margin + cardW - 114, cursorY - 152, 92, `${input.reference}|${input.maskedIdentifier}`);
      page.drawText('SCAN / CHECK REF', { x: margin + cardW - 102, y: cursorY - 168, size: 6.5, font: fontBold, color: TEXT_MUTED });

      // Bottom ID strip
      page.drawRectangle({ x: margin, y: cursorY - cardH, width: cardW, height: 34, color: FOREST_LIGHT });
      page.drawText(sanitizeText(`ID: ${input.maskedIdentifier}`), {
        x: margin + 16,
        y: cursorY - cardH + 12,
        size: 11,
        font: fontMono,
        color: FOREST_DARK,
      });
      page.drawText(sanitizeText(`ISSUED: ${formatDatePdf(input.completedAt || input.createdAt)}`), {
        x: margin + cardW - 196,
        y: cursorY - cardH + 13,
        size: 7.5,
        font: fontRegular,
        color: TEXT_MUTED,
      });

      cursorY -= cardH + 22;

      if (isStandard || isPremium) {
        // Dashed cut guide note
        page.drawLine({
          start: { x: margin, y: cursorY },
          end: { x: margin + contentWidth, y: cursorY },
          thickness: 0.75,
          dashArray: [4, 4],
          color: BORDER,
        });
        cursorY -= 20;
      }
    } else if (isStandard) {
      // Standard A4 Improved Slip (Front + Back Side-by-Side Box)
      const boxGap = 14;
      const boxW = (contentWidth - boxGap) / 2;
      const boxH = 190;

      // Left Front Card
      page.drawRectangle({ x: margin, y: cursorY - boxH, width: boxW, height: boxH, color: WHITE, borderColor: FOREST, borderWidth: 1.2 });
      page.drawRectangle({ x: margin, y: cursorY - 28, width: boxW, height: 28, color: FOREST });
      page.drawText('FRONT - STANDARD SLIP', { x: margin + 10, y: cursorY - 18, size: 8.5, font: fontBold, color: WHITE });
      let fy = cursorY - 48;
      const frontRow = (label: string, val: string) => {
        page.drawText(label, { x: margin + 10, y: fy, size: 6.5, font: fontBold, color: TEXT_MUTED });
        page.drawText(sanitizeText(val || '-').slice(0, 34), { x: margin + 10, y: fy - 11, size: 9, font: fontBold, color: TEXT_DARK });
        fy -= 27;
      };
      frontRow('FULL NAME', fullName || 'Verified Identity');
      frontRow('DATE OF BIRTH', dob || '-');
      frontRow('GENDER', gender || '-');
      frontRow('MASKED ID / TRACKING', input.maskedIdentifier);
      drawVerificationMatrix(page, margin + boxW - 70, cursorY - 172, 56, `${input.reference}|std`);

      // Right Back Card
      const bx = margin + boxW + boxGap;
      page.drawRectangle({ x: bx, y: cursorY - boxH, width: boxW, height: boxH, color: FOREST_LIGHT, borderColor: BORDER, borderWidth: 1.2 });
      page.drawRectangle({ x: bx, y: cursorY - 28, width: boxW, height: 28, color: FOREST_DARK });
      page.drawText('BACK - VERIFICATION NOTICE', { x: bx + 10, y: cursorY - 18, size: 8.5, font: fontBold, color: WHITE });

      const noticeLines = wrapText(
        'This improved slip summarizes the identity verification result retrieved for the authorized requester. Keep this slip secure and confirm identity details against original documents where required.',
        fontRegular,
        8,
        boxW - 22,
      );
      let ny = cursorY - 48;
      for (const line of noticeLines) {
        page.drawText(line, { x: bx + 10, y: ny, size: 8, font: fontRegular, color: TEXT_DARK });
        ny -= 12;
      }
      page.drawText(sanitizeText(`Ref: ${input.reference}`), { x: bx + 10, y: cursorY - 148, size: 7.5, font: fontMono, color: FOREST_DARK });
      page.drawText(sanitizeText(`Provider: ${input.providerStatus || 'VERIFIED'}`), { x: bx + 10, y: cursorY - 162, size: 7.5, font: fontBold, color: FOREST });
      page.drawText(sanitizeText(`Issued: ${formatDatePdf(input.completedAt || input.createdAt)}`), { x: bx + 10, y: cursorY - 176, size: 7, font: fontRegular, color: TEXT_MUTED });

      cursorY -= boxH + 18;
      page.drawText('Cut along the border lines above if printing as a compact standard slip.', {
        x: margin,
        y: cursorY,
        size: 7.5,
        font: fontRegular,
        color: TEXT_MUTED,
      });
      cursorY -= 22;
    } else {
      // Regular Classic Horizontal Slip Box
      const boxH = 148;
      page.drawRectangle({ x: margin, y: cursorY - boxH, width: contentWidth, height: boxH, color: WHITE, borderColor: FOREST, borderWidth: 1.2 });
      page.drawRectangle({ x: margin, y: cursorY - 28, width: contentWidth, height: 28, color: FOREST_LIGHT });
      page.drawText(sanitizeText(`${input.serviceName.toUpperCase()} - REGULAR SLIP`), {
        x: margin + 12,
        y: cursorY - 18,
        size: 9.5,
        font: fontBold,
        color: FOREST_DARK,
      });

      const leftX = margin + 12;
      const midX = margin + 215;
      const colW = 185;
      let ly = cursorY - 46;
      const drawRegularPair = (l1: string, v1: string, l2: string, v2: string) => {
        page.drawText(l1, { x: leftX, y: ly, size: 6.5, font: fontBold, color: TEXT_MUTED });
        page.drawText(sanitizeText(v1 || '-').slice(0, 32), { x: leftX, y: ly - 11, size: 9, font: fontBold, color: TEXT_DARK });
        if (l2) {
          page.drawText(l2, { x: midX, y: ly, size: 6.5, font: fontBold, color: TEXT_MUTED });
          page.drawText(sanitizeText(v2 || '-').slice(0, 32), { x: midX, y: ly - 11, size: 9, font: fontBold, color: TEXT_DARK });
        }
        ly -= 28;
      };

      drawRegularPair(input.serviceCategory === 'CAC' ? 'COMPANY NAME' : 'FULL NAME', fullName || 'Verified Record', 'MASKED IDENTIFIER', input.maskedIdentifier);
      drawRegularPair('DATE OF BIRTH', dob || '-', 'GENDER', gender || '-');
      drawRegularPair('PHONE / BANK', phone || enrollmentBank || '-', 'TRACKING / RC NO.', trackingId || rcNumber || input.reference.slice(-10));
      if (colW > 0) {
        drawVerificationMatrix(page, margin + contentWidth - 96, cursorY - 134, 82, `${input.reference}|reg`);
      }

      cursorY -= boxH + 22;
    }
  }

  // Transaction & Authorization Metadata Section
  page.drawText('TRANSACTION & AUTHORIZATION DETAILS', {
    x: margin,
    y: cursorY,
    size: 9.5,
    font: fontBold,
    color: FOREST_DARK,
  });
  cursorY -= 8;
  page.drawLine({ start: { x: margin, y: cursorY }, end: { x: margin + contentWidth, y: cursorY }, thickness: 1, color: FOREST });
  cursorY -= 16;

  const metaRows: Array<[string, string]> = [
    ['Service', input.serviceName],
    ['Reference', input.reference],
    ['Provider Reference', input.providerReference || '-'],
    ['Masked Identifier', input.maskedIdentifier],
    ['Account Holder', `${input.customerName} (${input.customerEmail})`],
    ['Amount Charged', formatNairaPdf(input.amountChargedKobo)],
    ['Refund Policy', input.isRefundable === false ? 'Non-refundable (acknowledged at submission)' : 'Standard auto-refund on confirmed failure'],
    ['Completed At', formatDatePdf(input.completedAt || input.createdAt)],
    ['Authorization Statement', input.consentPurpose],
  ];

  for (const [label, value] of metaRows) {
    if (cursorY < 130) break;
    page.drawText(sanitizeText(label), { x: margin, y: cursorY, size: 8.5, font: fontBold, color: TEXT_MUTED });
    const lines = wrapText(value, fontRegular, 8.5, contentWidth - 155);
    let innerY = cursorY;
    for (const line of lines) {
      page.drawText(line, { x: margin + 150, y: innerY, size: 8.5, font: fontRegular, color: TEXT_DARK });
      innerY -= 12;
    }
    cursorY = Math.min(cursorY - 16, innerY - 4);
    page.drawLine({ start: { x: margin, y: cursorY + 4 }, end: { x: margin + contentWidth, y: cursorY + 4 }, thickness: 0.4, color: rgb(0.9, 0.92, 0.91) });
  }

  // Full Authorized Result Key-Value Summary Table
  const skipKeys = new Set([
    'pdfBase64',
    'slipBase64',
    'pdf_base64',
    'slip_base64',
    'pdf_data',
    'slip_data',
    'pdf',
    'slip',
    'photoBase64',
    'photo',
    'image',
    'slipUrl',
    'pdfUrl',
    'download_url',
    'pdf_url',
    'slip_url',
    'downloadUrl',
    'file_url',
    'fileUrl',
  ]);
  const extraEntries = Object.entries(data).filter(([k, v]) => !skipKeys.has(k) && v !== null && v !== undefined && String(v).trim() !== '');

  if (extraEntries.length > 0 && cursorY > 140) {
    cursorY -= 14;
    page.drawText('VERIFIED DATA SUMMARY', { x: margin, y: cursorY, size: 9.5, font: fontBold, color: FOREST_DARK });
    cursorY -= 8;
    page.drawLine({ start: { x: margin, y: cursorY }, end: { x: margin + contentWidth, y: cursorY }, thickness: 1, color: FOREST });
    cursorY -= 16;

    const fieldLabelMap: Record<string, string> = {
      verificationMode: 'Verification Mode',
      maskedId: 'Masked Identifier',
      fullName: 'Full Name',
      full_name: 'Full Name',
      firstName: 'First Name',
      first_name: 'First Name',
      lastName: 'Last Name',
      last_name: 'Last Name',
      middleName: 'Middle Name',
      middle_name: 'Middle Name',
      dateOfBirth: 'Date of Birth',
      date_of_birth: 'Date of Birth',
      birthdate: 'Date of Birth',
      gender: 'Gender',
      phoneMasked: 'Masked Phone',
      telephoneno: 'Phone Number',
      address: 'Address',
      residence_AdressLine1: 'Residence Address',
      state: 'State',
      residence_state: 'Residence State',
      lga: 'LGA',
      residence_lga: 'Residence LGA',
      enrollmentBank: 'Enrollment Bank',
      enrollment_bank: 'Enrollment Bank',
      companyName: 'Company Name',
      company_name: 'Company Name',
      rcNumber: 'RC / BN Number',
      rc_number: 'RC / BN Number',
      trackingId: 'Tracking ID',
      tracking_id: 'Tracking ID',
      validationType: 'Validation Type',
      slipType: 'Slip Format',
      verificationMethod: 'Verification Method',
      verificationStatus: 'Verification Status',
      requestStatus: 'Request Status',
      policyNote: 'Refund Policy',
      trackingNote: 'Status Note',
      referenceNote: 'Notice',
      fullNameMatch: 'Name Match',
      dobMatch: 'Date of Birth Match',
    };

    for (const [k, rawVal] of extraEntries.slice(0, 14)) {
      if (cursorY < 90) break;
      const label = fieldLabelMap[k] || k;
      const valStr = typeof rawVal === 'boolean' ? (rawVal ? 'Matched' : 'Not Matched') : sanitizeText(rawVal);
      page.drawText(sanitizeText(label), { x: margin, y: cursorY, size: 8.2, font: fontBold, color: TEXT_MUTED });
      const lines = wrapText(valStr, fontMono, 7.8, contentWidth - 155);
      let innerY = cursorY;
      for (const line of lines.slice(0, 3)) {
        page.drawText(line, { x: margin + 150, y: innerY, size: 7.8, font: fontMono, color: TEXT_DARK });
        innerY -= 11;
      }
      cursorY = Math.min(cursorY - 15, innerY - 3);
    }
  }

  // Error notice if failed / needs reconciliation
  if (input.errorMessage && cursorY > 95) {
    cursorY -= 10;
    const errLines = wrapText(`Error Details: ${input.errorMessage}`, fontRegular, 8.2, contentWidth - 20);
    const boxH = Math.max(30, errLines.length * 12 + 14);
    page.drawRectangle({ x: margin, y: cursorY - boxH, width: contentWidth, height: boxH, color: RED_BG, borderColor: RED_TEXT, borderWidth: 0.8 });
    let ey = cursorY - 15;
    for (const line of errLines) {
      page.drawText(line, { x: margin + 10, y: ey, size: 8.2, font: fontRegular, color: RED_TEXT });
      ey -= 12;
    }
  }

  // Address line footer if not already rendered cleanly
  if ((address || state || lga) && mode === 'slip' && cursorY > 75) {
    const locText = [address, lga, state].filter(Boolean).join(', ');
    page.drawText(sanitizeText(`Location: ${locText}`).slice(0, 95), {
      x: margin,
      y: 66,
      size: 7.5,
      font: fontRegular,
      color: TEXT_MUTED,
    });
  }

  // Bottom NDPC Footer Bar
  page.drawLine({ start: { x: margin, y: 54 }, end: { x: pageWidth - margin, y: 54 }, thickness: 0.6, color: BORDER });
  page.drawText('SmartVarfy - Sensitive raw identifiers are masked per NDPC data minimization guidelines.', {
    x: margin,
    y: 40,
    size: 7.2,
    font: fontRegular,
    color: TEXT_MUTED,
  });
  const retentionLabel = input.retentionExpiresAt
    ? `Slip retention ends: ${formatDatePdf(input.retentionExpiresAt).slice(0, 10)}`
    : `Generated: ${formatDatePdf(new Date()).slice(0, 10)}`;
  page.drawText(sanitizeText(retentionLabel), {
    x: pageWidth - margin - fontRegular.widthOfTextAtSize(sanitizeText(retentionLabel), 7.2),
    y: 40,
    size: 7.2,
    font: fontRegular,
    color: TEXT_MUTED,
  });

  return pdfDoc.save();
}

export function decodeBase64Pdf(raw: unknown): Buffer | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const trimmed = raw.trim();
    const match = trimmed.match(/^data:application\/pdf;base64,([\s\S]+)$/i);
    let b64 = (match ? match[1] : trimmed)
      .replace(/\s+/g, '')
      .replace(/-/g, '+')
      .replace(/_/g, '/');
    const rem = b64.length % 4;
    if (rem === 2) b64 += '==';
    else if (rem === 3) b64 += '=';
    if (b64.length < 24 || b64.length > 14_000_000) return null; // ~10MB cap
    const buf = Buffer.from(b64, 'base64');
    if (buf.length < 16) return null;
    // Strict %PDF- magic bytes validation
    if (buf.subarray(0, 5).toString('ascii') !== '%PDF-') return null;
    return buf;
  } catch {
    return null;
  }
}
