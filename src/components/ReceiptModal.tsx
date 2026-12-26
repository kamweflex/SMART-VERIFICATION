import React, { useEffect, useState, useCallback } from 'react';
import {
  ArrowLeft,
  Download,
  Printer,
  X,
  AlertTriangle,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  FileText,
} from 'lucide-react';
import type { ReceiptData } from '../lib/types.ts';
import { downloadAuthenticatedFile, formatDateTime, formatNaira, getAuthToken, resolveApiUrl } from '../lib/api.ts';
import { BrandMark } from './BrandMark.tsx';
import { StatusText } from './StatusText.tsx';
import { PdfSlipCanvasViewer } from './PdfSlipCanvasViewer.tsx';

interface ReceiptModalProps {
  receipt: ReceiptData;
  onClose: () => void;
}

const FIELD_LABELS: Record<string, string> = {
  verificationMode: 'Mode',
  maskedId: 'Masked Identifier',
  fullName: 'Full Name',
  full_name: 'Full Name',
  firstName: 'First Name',
  firstname: 'First Name',
  first_name: 'First Name',
  lastName: 'Last Name',
  last_name: 'Last Name',
  surname: 'Surname',
  middleName: 'Middle Name',
  middlename: 'Middle Name',
  middle_name: 'Middle Name',
  dateOfBirth: 'Date of Birth',
  date_of_birth: 'Date of Birth',
  birthdate: 'Date of Birth',
  birthstate: 'Birth State',
  birthlga: 'Birth LGA',
  gender: 'Gender',
  phone: 'Phone',
  telephoneno: 'Phone',
  phoneMasked: 'Masked Phone',
  address: 'Address',
  residence_AdressLine1: 'Address',
  residence_Town: 'Town',
  state: 'State',
  residence_state: 'Residence State',
  self_origin_state: 'State of Origin',
  lga: 'LGA',
  residence_lga: 'Residence LGA',
  self_origin_lga: 'LGA of Origin',
  trackingId: 'Tracking ID',
  tracking_id: 'Tracking ID',
  transaction_id: 'Provider Transaction ID',
  responseCode: 'Response Code',
  enrollmentBank: 'Enrollment Bank',
  enrollment_bank: 'Enrollment Bank',
  companyName: 'Company Name',
  company_name: 'Company Name',
  rcNumber: 'RC / BN Number',
  rc_number: 'RC / BN Number',
  fullNameMatch: 'Name Match',
  dobMatch: 'Date of Birth Match',
  verificationStatus: 'Provider Result Status',
  requestStatus: 'Request Status',
  slipType: 'Slip Format',
  verificationMethod: 'Verification Method',
  validationType: 'Validation Type',
  policyNote: 'Refund Policy',
  trackingNote: 'Status Note',
  referenceNote: 'Notice',
  message: 'Server Message',
};

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ receipt, onClose }) => {
  const [downloading, setDownloading] = useState(false);
  const [downloadingSummary, setDownloadingSummary] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewPdfBytes, setPreviewPdfBytes] = useState<Uint8Array | null>(null);
  const [previewSource, setPreviewSource] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewDiagnostic, setPreviewDiagnostic] = useState<string | null>(null);
  const [previewFilename, setPreviewFilename] = useState<string>(`SmartVarfy-${receipt.reference}-slip.pdf`);

  const canDownloadSlip = receipt.status === 'succeeded' && !receipt.slipExpired;
  const isLive = receipt.environment !== 'mock';

  const loadOfficialSlipPreview = useCallback(async () => {
    if (!canDownloadSlip) return;
    setPreviewLoading(true);
    setPreviewError(null);
    setPreviewDiagnostic(null);
    setPreviewSource(null);

    try {
      const headers = new Headers();
      headers.set('X-Requested-With', 'SmartVarfy');
      const token = getAuthToken();
      if (token) headers.set('Authorization', `Bearer ${token}`);

      const rawUrl =
        receipt.slipPreviewUrl ||
        `/api/customer/verifications/${encodeURIComponent(receipt.reference)}/slip?inline=1${isLive ? '&source=provider' : ''}`;
      const url = resolveApiUrl(rawUrl);

      const retryDelays = [1000, 2000, 4000];
      let res: Response | null = null;
      for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
        try {
          const candidate = await fetch(url, {
            method: 'GET',
            headers,
            credentials: 'include',
          });
          const retryable =
            candidate.status === 429 ||
            candidate.status === 500 ||
            candidate.status === 502 ||
            candidate.status === 503 ||
            candidate.status === 504;
          const exhausted = candidate.headers.get('x-sv-retries-exhausted') === '1';
          if (!candidate.ok && !exhausted && retryable && attempt < retryDelays.length) {
            await new Promise((r) => setTimeout(r, retryDelays[attempt]));
            continue;
          }
          res = candidate;
          break;
        } catch (err) {
          if (attempt < retryDelays.length) {
            await new Promise((r) => setTimeout(r, retryDelays[attempt]));
            continue;
          }
          throw err;
        }
      }

      if (!res) {
        setPreviewError('Unable to load slip preview right now. Please tap Retry Slip.');
        return;
      }

      if (!res.ok) {
        let msg = `Could not load slip preview (${res.status}).`;
        let diagLine: string | null = null;
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const json = (await res.json().catch(() => ({}))) as {
            error?: string;
            diagnostic?: {
              correlationId?: string;
              hasStoredUrl?: boolean;
              hasTxId?: boolean;
              urlStage?: string | null;
              urlStatus?: number | null;
              urlMessage?: string | null;
              liveStage?: string | null;
              liveStatus?: number | null;
              liveMessage?: string | null;
              slipMapping?: string;
              providerBaseHost?: string;
              decryptionUnavailable?: boolean;
            };
          };
          if (json.error) msg = json.error;
          if (json.diagnostic) {
            const d = json.diagnostic;
            const parts: string[] = [];
            if (d.correlationId) parts.push(`Ref ${d.correlationId}`);
            if (d.providerBaseHost) parts.push(`Host ${d.providerBaseHost}`);
            if (d.slipMapping) parts.push(`Map ${d.slipMapping}`);
            parts.push(`url:${d.hasStoredUrl ? 'yes' : 'no'}`);
            parts.push(`tx:${d.hasTxId ? 'yes' : 'no'}`);
            if (d.decryptionUnavailable) parts.push('decrypt:fail');
            if (d.urlStage) {
              parts.push(`urlResult:${d.urlStage}${d.urlStatus ? `(${d.urlStatus})` : ''}${d.urlMessage ? ` "${d.urlMessage}"` : ''}`);
            }
            if (d.liveStage) {
              parts.push(`liveResult:${d.liveStage}${d.liveStatus ? `(${d.liveStatus})` : ''}${d.liveMessage ? ` "${d.liveMessage}"` : ''}`);
            }
            diagLine = parts.join(' · ');
          }
        }
        setPreviewError(msg);
        setPreviewDiagnostic(diagLine);
        return;
      }

      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/pdf') && !ct.includes('application/octet-stream')) {
        setPreviewError('Verification server did not return a PDF slip.');
        return;
      }

      const disposition = res.headers.get('content-disposition') || '';
      const filenameMatch = disposition.match(/filename="?([^";\n]+)"?/i);
      if (filenameMatch?.[1]) {
        setPreviewFilename(filenameMatch[1].trim());
      }

      const src = res.headers.get('x-slip-source') || null;
      const blob = await res.blob();
      const buffer = await blob.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const nextUrl = URL.createObjectURL(blob);

      setPreviewSource(src);
      setPreviewPdfBytes(bytes);
      setPreviewBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
    } catch (err) {
      setPreviewPdfBytes(null);
      setPreviewError(err instanceof Error ? err.message : 'Unable to fetch official slip preview.');
    } finally {
      setPreviewLoading(false);
    }
  }, [canDownloadSlip, isLive, receipt.reference, receipt.slipPreviewUrl]);

  useEffect(() => {
    loadOfficialSlipPreview();
  }, [loadOfficialSlipPreview]);

  useEffect(() => {
    return () => {
      if (previewBlobUrl) {
        URL.revokeObjectURL(previewBlobUrl);
      }
    };
  }, [previewBlobUrl]);

  const handleDownloadOfficialSlip = async () => {
    setDownloadMsg(null);
    // If we already fetched the verified PDF blob for preview, download those exact bytes immediately
    if (previewBlobUrl) {
      const link = document.createElement('a');
      link.href = previewBlobUrl;
      link.download = previewFilename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setDownloadMsg({
        kind: 'success',
        text: previewSource?.startsWith('provider_pdf')
          ? `Downloaded official provider/NIMC slip (${previewFilename}).`
          : `Downloaded ${previewFilename}.`,
      });
      return;
    }

    setDownloading(true);
    try {
      const url =
        receipt.slipDownloadUrl ||
        `/api/customer/verifications/${encodeURIComponent(receipt.reference)}/slip${isLive ? '?source=provider' : ''}`;
      const result = await downloadAuthenticatedFile(url, previewFilename);
      setDownloadMsg({
        kind: 'success',
        text: result.source?.startsWith('provider_pdf')
          ? `Downloaded official provider/NIMC slip (${result.filename}).`
          : `Downloaded ${result.filename}.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to download official slip PDF right now.';
      // If the preview card is already showing this exact error, avoid duplicating it on screen
      if (!previewError || previewError !== msg) {
        setDownloadMsg({
          kind: 'error',
          text: msg,
        });
      }
      if (!previewError) {
        setPreviewError(msg);
      }
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadGeneratedSlip = async () => {
    setDownloadMsg(null);
    setDownloadingSummary(true);
    try {
      const result = await downloadAuthenticatedFile(
        `/api/customer/verifications/${encodeURIComponent(receipt.reference)}/slip?source=generated`,
        `SmartVarfy-${receipt.reference}-summary-slip.pdf`,
      );
      setDownloadMsg({
        kind: 'success',
        text: `Downloaded SmartVarfy verification summary slip (${result.filename}).`,
      });
    } catch (err) {
      setDownloadMsg({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to generate summary slip PDF right now.',
      });
    } finally {
      setDownloadingSummary(false);
    }
  };

  const handleDownloadReceiptPdf = async () => {
    setDownloadMsg(null);
    setDownloading(true);
    try {
      const result = await downloadAuthenticatedFile(
        `/api/customer/verifications/${encodeURIComponent(receipt.reference)}/slip?format=receipt`,
        `SmartVarfy-${receipt.reference}-receipt.pdf`,
      );
      setDownloadMsg({
        kind: 'success',
        text: `Downloaded transaction receipt (${result.filename}).`,
      });
    } catch (err) {
      setDownloadMsg({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to download receipt PDF right now.',
      });
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${receipt.reference}-receipt.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handlePrint = () => {
    window.print();
  };

  const isOfficialProviderPdf = Boolean(previewSource?.startsWith('provider_pdf'));

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-950/70 p-2 sm:p-4 overflow-y-auto">
      <div className="print-only-receipt w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-2 sm:my-auto">
        <div className="bg-[#0D5C2F] px-4 sm:px-6 py-4 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="no-print inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold text-white min-h-[36px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
            <BrandMark tone="dark" />
          </div>
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/15 hover:bg-white/25 text-white whitespace-nowrap shrink-0 min-h-[36px]"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/15 hover:bg-white/25 text-white whitespace-nowrap shrink-0 min-h-[36px]"
            >
              JSON
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="p-1.5 rounded-lg text-emerald-100 hover:text-white hover:bg-white/10 min-h-[36px] min-w-[36px] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Primary Official Slip Download Bar */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#EEF6F1] border border-[#C6E0D0] p-4">
            <div className="text-xs text-[#083D1F]">
              <p className="font-bold flex items-center gap-1.5">
                {isOfficialProviderPdf ? (
                  <CheckCircle2 className="w-4 h-4 text-[#0D5C2F]" />
                ) : (
                  <FileText className="w-4 h-4 text-[#0D5C2F]" />
                )}
                {canDownloadSlip
                  ? isLive
                    ? 'Official Verification Server Slip (NIMC / Provider PDF)'
                    : `${receipt.slipType ? `${receipt.slipType.toUpperCase()} Slip` : 'Test Slip'} Ready (Mock Mode)`
                  : receipt.slipExpired
                    ? 'Slip Retention Expired'
                    : 'Transaction Receipt Ready (PDF)'}
              </p>
              <p className="mt-0.5 text-slate-600">
                {canDownloadSlip
                  ? isLive
                    ? 'Preview the exact PDF returned by the verification server below, then download it.'
                    : 'Preview the mock test slip below, or connect your live Hubbu API key to receive official NIMC PDFs.'
                  : receipt.slipExpired
                    ? 'This slip passed its 30-day retention window. You can still download the payment receipt.'
                    : 'Download a PDF copy of this transaction record.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canDownloadSlip && (
                <button
                  type="button"
                  disabled={downloading || previewLoading}
                  onClick={handleDownloadOfficialSlip}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap min-h-[40px]"
                >
                  {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  {isLive ? 'Download Official Slip (PDF)' : 'Download Slip (PDF)'}
                </button>
              )}
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadReceiptPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:border-[#0D5C2F] disabled:opacity-60 text-xs font-semibold text-[#083D1F] whitespace-nowrap min-h-[40px]"
              >
                <Download className="w-3.5 h-3.5" />
                Receipt PDF
              </button>
            </div>
          </div>

          {downloadMsg && (
            <div
              className={`no-print rounded-lg px-3.5 py-2.5 text-xs flex items-center gap-2 border ${
                downloadMsg.kind === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {downloadMsg.kind === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0D5C2F]" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-700" />
              )}
              <span>{downloadMsg.text}</span>
            </div>
          )}

          {/* LIVE EMBEDDED OFFICIAL SLIP PREVIEW */}
          {canDownloadSlip && (
            <div className="no-print space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[#083D1F]">
                  {isLive ? 'Verified Slip Preview (From Verification Server)' : 'Slip Preview (Mock Mode)'}
                </h3>
                <div className="flex items-center gap-2">
                  {previewBlobUrl && (
                    <a
                      href={previewBlobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 hover:border-[#0D5C2F] text-xs font-semibold text-[#083D1F]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Full Preview
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={loadOfficialSlipPreview}
                    disabled={previewLoading}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 hover:border-[#0D5C2F] text-xs font-semibold text-slate-700 disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${previewLoading ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                </div>
              </div>

              {previewLoading && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 h-64 flex flex-col items-center justify-center gap-2 text-xs text-slate-600">
                  <Loader2 className="w-6 h-6 animate-spin text-[#0D5C2F]" />
                  <span>Loading official verification slip preview…</span>
                </div>
              )}

              {!previewLoading && previewError && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col gap-3 text-xs text-amber-950">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                    <div className="min-w-0">
                      <p className="font-semibold">Official Verification Server Slip Not Available</p>
                      <p className="mt-0.5 text-amber-900">{previewError}</p>
                      {previewDiagnostic && (
                        <p className="mt-2 rounded-md bg-amber-100/80 border border-amber-300/70 px-2.5 py-1.5 font-mono text-[10px] leading-relaxed text-amber-950 break-words">
                          Admin diagnostic: {previewDiagnostic}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:pl-6">
                    <button
                      type="button"
                      onClick={loadOfficialSlipPreview}
                      className="px-3.5 py-2 rounded-lg bg-[#0D5C2F] text-white font-semibold whitespace-nowrap"
                    >
                      Retry Slip
                    </button>
                    {isLive && (
                      <button
                        type="button"
                        disabled={downloadingSummary}
                        onClick={handleDownloadGeneratedSlip}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#0D5C2F] text-[#083D1F] hover:bg-[#EEF6F1] disabled:opacity-60 font-semibold whitespace-nowrap"
                      >
                        {downloadingSummary ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                        Download SmartVarfy Slip (PDF)
                      </button>
                    )}
                  </div>
                </div>
              )}

              {!previewLoading && previewBlobUrl && previewPdfBytes && (
                <div className="rounded-xl border border-slate-300 bg-slate-100 overflow-hidden">
                  <PdfSlipCanvasViewer
                    pdfBytes={previewPdfBytes}
                    blobUrl={previewBlobUrl}
                    title={`Verified Slip Preview ${receipt.reference}`}
                  />
                  <p className="px-3 py-2 text-[11px] text-slate-600 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Source:{' '}
                      <strong className="text-[#083D1F]">
                        {isOfficialProviderPdf
                          ? 'Authentic PDF returned directly by Hubbu / NIMC server'
                          : 'Mock Test Slip PDF'}
                      </strong>
                    </span>
                    <span className="text-slate-500">
                      Tap <strong>Download Official Slip (PDF)</strong> to save the exact unmodified PDF file.
                    </span>
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <p className="text-xs font-medium text-slate-500">
                {receipt.slipType ? `${receipt.slipType.toUpperCase()} Slip · Verification Record` : 'Verification Record'}
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-[#083D1F]">{receipt.serviceName}</h2>
              <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">{receipt.reference}</p>
            </div>
            <div className="text-left sm:text-right">
              <StatusText status={receipt.status} />
              <p className="mt-1.5 font-mono text-lg font-semibold text-[#083D1F] tabular-nums">
                {formatNaira(receipt.amountChargedKobo)}
              </p>
              <p className="text-xs text-slate-500">{formatDateTime(receipt.completedAt || receipt.createdAt)}</p>
            </div>
          </div>

          {receipt.isMockResult && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <div>
                <p className="font-semibold">Mock Testing Mode Output</p>
                <p className="mt-0.5 text-amber-800">
                  This record was generated in isolated test mode before connecting live provider documentation and credentials. It is not a live government verification result.
                </p>
              </div>
            </div>
          )}

          {receipt.decryptionUnavailable && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                The saved encrypted summary could not be decoded after a server restart. Set a permanent <span className="font-mono font-semibold">ENCRYPTION_KEY</span> in Settings → Secrets so future records remain permanently readable.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Account Holder</p>
              <p className="font-medium text-slate-900">{receipt.customerName}</p>
              <p className="text-xs text-slate-500">{receipt.customerEmail}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Category / Environment</p>
              <p className="font-medium text-slate-900">
                {receipt.serviceCategory} · {receipt.environment.toUpperCase()}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Masked Identifier</p>
              <p className="font-mono font-medium text-slate-900 tabular-nums">{receipt.maskedIdentifier}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Provider Status</p>
              <p className="font-mono text-xs font-medium text-slate-900">{receipt.providerStatus || '—'}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-slate-500">Authorization Statement</p>
              <p className="text-slate-900">{receipt.consentPurpose}</p>
            </div>
            {receipt.isRefundable === false && (
              <div className="sm:col-span-2 rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                Non-refundable service fee acknowledged at submission.
              </div>
            )}
          </div>

          {(receipt.photoDataUrl || (receipt.authorizedData && Object.keys(receipt.authorizedData).length > 0)) && (
            <div className="pt-5 border-t border-slate-200">
              <h3 className="font-display text-sm font-semibold text-[#083D1F] mb-3">Verified Identity Summary</h3>
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                {receipt.photoDataUrl && (
                  <img
                    src={receipt.photoDataUrl}
                    alt="Verified portrait"
                    className="w-24 h-28 object-cover rounded-xl border border-slate-200 bg-slate-50 shrink-0"
                  />
                )}
                {receipt.authorizedData && Object.keys(receipt.authorizedData).length > 0 && (
                  <dl className="flex-1 w-full divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                    {Object.entries(receipt.authorizedData).map(([key, value]) => (
                      <div key={key} className="flex flex-col sm:flex-row sm:justify-between gap-1 px-4 py-2 text-xs sm:text-sm bg-white">
                        <dt className="text-slate-500">{FIELD_LABELS[key] || key}</dt>
                        <dd className="font-medium text-slate-900 font-mono text-xs sm:text-sm sm:text-right break-words">
                          {typeof value === 'boolean' ? (value ? 'Matched' : 'Not Matched') : String(value ?? '—')}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </div>
          )}

          {receipt.errorMessage && (
            <div className="rounded-lg bg-red-50 border border-red-200 p-3.5 text-xs text-red-800">
              {receipt.errorMessage}
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0D5C2F]" />
              Sensitive raw identifiers are masked per NDPC data minimization.
            </span>
            {receipt.retentionExpiresAt && (
              <span className="whitespace-nowrap">
                Retention ends {new Date(receipt.retentionExpiresAt).toLocaleDateString('en-NG')}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
