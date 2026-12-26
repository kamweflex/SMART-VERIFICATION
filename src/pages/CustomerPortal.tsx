import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Code2,
  Copy,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileBadge2,
  FileText,
  History,
  IdCard,
  Smartphone,
  MessageSquare,
  Gift,
  Package,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Menu,
  MessageCircle,
  RefreshCw,
  SearchCheck,
  ShieldCheck,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark.tsx';
import { ConsentNoticeModal } from '../components/ConsentNoticeModal.tsx';
import { DeveloperApiPanel } from '../components/DeveloperApiPanel.tsx';
import { CustomerVtuPanel } from '../components/CustomerVtuPanel.tsx';
import { CentralProviderWalletPanel } from '../components/CentralProviderWalletPanel.tsx';
import { NotificationBellMenu, isAllowedBellNotification } from '../components/NotificationBellMenu.tsx';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';
import { ReceiptModal } from '../components/ReceiptModal.tsx';
import { StatusText } from '../components/StatusText.tsx';
import {
  apiRequest,
  downloadAuthenticatedFile,
  formatDateTime,
  formatNaira,
  generateIdempotencyKey,
} from '../lib/api.ts';
import { showToast } from '../lib/buttonActivity.ts';
import type {
  NotificationItem,
  PaymentTransactionItem,
  ReceiptData,
  UserProfile,
  VerificationHistoryItem,
  VerificationServiceItem,
  WalletSummary,
  WalletTransactionItem,
} from '../lib/types.ts';

type CustomerTab =
  | 'overview'
  | 'megadata4u'
  | 'nin-verify'
  | 'nin-validation'
  | 'nin-personalisation'
  | 'ipe-clearance'
  | 'verify'
  | 'history'
  | 'wallet'
  | 'developer-api'
  | 'account';

interface CustomerPortalProps {
  user: UserProfile;
  services: VerificationServiceItem[];
  isMockMode: boolean;
  onRefreshUser: () => Promise<void>;
  onLogout: () => Promise<void>;
  onSwitchToAdmin?: () => void;
  registerBackHandler?: (fn: (() => boolean) | null) => void;
}

const NIN_METHODS = [
  { id: 'nin' as const, label: 'NIN Number' },
  { id: 'phone' as const, label: 'Phone Number' },
  { id: 'tracking_id' as const, label: 'Tracking ID' },
  { id: 'demographic' as const, label: 'Demographic Information' },
];

const NIN_SLIPS = [
  {
    id: 'regular' as const,
    name: 'Regular Slip',
    priceKobo: 15000,
    note: 'Includes PDF · Basic NIMC layout',
  },
  {
    id: 'standard' as const,
    name: 'Standard Slip',
    priceKobo: 15000,
    note: 'Includes PDF · Improved front & back A4 layout',
  },
  {
    id: 'premium' as const,
    name: 'Premium Slip',
    priceKobo: 15000,
    note: 'Includes PDF · Card layout with QR format',
  },
  {
    id: 'vnin' as const,
    name: 'VNIN Slip',
    priceKobo: 16000,
    note: 'Includes PDF · Virtual NIN privacy slip',
  },
];

const VALIDATION_TYPES = [
  'No Record Found',
  'SIM Validation',
  'vNIN Validation',
  'Update Records Validation',
  'Bank Validation',
  'Modification Validation',
  'Photographic Error',
];

type SlipPreviewKind = 'regular' | 'standard' | 'premium' | 'vnin' | 'bvn-standard' | 'bvn-premium';

const NIN_SLIP_IMAGES: Partial<Record<SlipPreviewKind, { src: string; alt: string }>> = {
  regular: { src: '/assets/slips/regular.png', alt: 'Regular Slip preview' },
  standard: { src: '/assets/slips/standard.png', alt: 'Standard Slip preview' },
  premium: { src: '/assets/slips/premium.png', alt: 'Premium Slip preview' },
  vnin: { src: '/assets/slips/vnin.png', alt: 'VNIN Slip preview' },
};

const SlipPreview: React.FC<{ kind: SlipPreviewKind }> = ({ kind }) => {
  const slipImage = NIN_SLIP_IMAGES[kind];
  if (slipImage) {
    return (
      <div className="mx-auto flex aspect-[18/11] w-full max-w-[230px] items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5 shadow-sm">
        <img
          src={slipImage.src}
          alt={slipImage.alt}
          className="h-full w-full object-contain"
          loading="lazy"
        />
      </div>
    );
  }
  const isPremium = kind === 'bvn-premium';
  const isVnin = false;
  const isStandard = kind === 'bvn-standard';
  const title = 'BANK VERIFICATION';
  return (
    <div
      aria-label={`${kind.replace('-', ' ')} slip preview`}
      className={`relative mx-auto w-full max-w-[230px] overflow-hidden rounded-lg border border-slate-200 bg-white p-2.5 text-left shadow-sm ${isStandard ? 'min-h-[112px]' : 'min-h-[112px]'}`}
    >
      <div className={`-mx-2.5 -mt-2.5 mb-2 flex items-center justify-between px-2.5 py-2 ${isVnin ? 'bg-slate-800' : isPremium ? 'bg-[#0D5C2F]' : 'bg-[#174B36]'}`}>
        <div className="flex items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[8px] font-black text-white">ID</span>
          <span className="text-[7px] font-bold tracking-[0.12em] text-white">{title}</span>
        </div>
        <span className="rounded bg-white/15 px-1.5 py-0.5 text-[6px] font-semibold text-white">SAMPLE</span>
      </div>
      <div className="flex gap-2">
        <div className={`flex h-[52px] w-[40px] shrink-0 items-center justify-center rounded border text-[18px] ${isVnin ? 'border-slate-300 bg-slate-100 text-slate-500' : 'border-emerald-100 bg-emerald-50 text-[#0D5C2F]'}`}>
          <User className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
          <div className="h-1.5 w-3/4 rounded bg-slate-300" />
          <div className="h-1 w-full rounded bg-slate-200" />
          <div className="h-1 w-4/5 rounded bg-slate-200" />
          <div className="h-1 w-2/3 rounded bg-slate-200" />
          <div className="mt-1 h-1.5 w-1/2 rounded bg-emerald-100" />
        </div>
        {isPremium && (
          <div className="grid h-10 w-10 shrink-0 grid-cols-4 gap-px rounded border border-slate-200 bg-white p-1">
            {Array.from({ length: 16 }, (_, i) => <span key={i} className={`rounded-[1px] ${[0,1,3,4,6,8,9,11,12,14,15].includes(i) ? 'bg-slate-800' : 'bg-slate-100'}`} />)}
          </div>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between border-t border-dashed border-slate-200 pt-1.5">
        <div className="h-1 w-1/3 rounded bg-slate-200" />
        <div className="h-1 w-1/4 rounded bg-slate-200" />
        <span className="text-[6px] font-semibold uppercase tracking-wide text-slate-400">{isVnin ? 'Privacy format' : isPremium ? 'QR layout' : isStandard ? 'A4 format' : 'Basic format'}</span>
      </div>
    </div>
  );
};

function formatSlipLabel(slip?: string | null): string {
  if (!slip) return 'Standard Slip';
  if (slip === 'vnin') return 'VNIN Slip';
  return `${slip.charAt(0).toUpperCase()}${slip.slice(1)} Slip`;
}

function isSlipExpired(retentionExpiresAt?: string | null): boolean {
  if (!retentionExpiresAt) return false;
  return new Date(retentionExpiresAt).getTime() < Date.now();
}

export const CustomerPortal: React.FC<CustomerPortalProps> = ({
  user,
  services,
  isMockMode,
  onRefreshUser,
  onLogout,
  onSwitchToAdmin,
  registerBackHandler,
}) => {
  const [tab, setTabState] = useState<CustomerTab>('overview');
  const [vtuSubTab, setVtuSubTab] = useState<'data' | 'airtime' | 'cable' | 'electricity' | 'exam' | 'history'>('data');
  const [tabHistory, setTabHistory] = useState<CustomerTab[]>([]);
  const [downloadingSlipRef, setDownloadingSlipRef] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);

  // History-aware tab switcher so Back always returns where the user came from
  const setTab = useCallback((next: CustomerTab) => {
    setTabState((prev) => {
      if (prev === next) return prev;
      setTabHistory((hist) => [...hist.slice(-20), prev]);
      return next;
    });
  }, []);

  const [wallet, setWallet] = useState<WalletSummary>({
    currency: 'NGN',
    balanceKobo: 0,
    totalFundedKobo: 0,
    totalSpentKobo: 0,
  });
  const [stats, setStats] = useState({ total: 0, succeeded: 0, failed: 0, pending: 0 });
  const [recentVerifications, setRecentVerifications] = useState<VerificationHistoryItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [history, setHistory] = useState<VerificationHistoryItem[]>([]);
  const [successHistoryFilter, setSuccessHistoryFilter] = useState<'ALL' | 'SLIPS' | 'NIN' | 'BVN' | 'CAC' | 'IPE' | 'PERSONALISATION'>('ALL');
  const [failedHistoryFilter, setFailedHistoryFilter] = useState<'ALL' | 'SLIPS' | 'NIN' | 'BVN' | 'CAC' | 'IPE' | 'PERSONALISATION'>('ALL');
  const [pendingHistoryFilter, setPendingHistoryFilter] = useState<'ALL' | 'SLIPS' | 'NIN' | 'BVN' | 'CAC' | 'IPE' | 'PERSONALISATION'>('ALL');
  const [activeHistorySection, setActiveHistorySection] = useState<'successful' | 'failed' | 'pending'>('successful');
  const [walletTx, setWalletTx] = useState<WalletTransactionItem[]>([]);
  const [payments, setPayments] = useState<PaymentTransactionItem[]>([]);
  const [gatewayMode, setGatewayMode] = useState<'sandbox_test' | 'live_configured'>('sandbox_test');
  const [gatewayKeyNeedsResave, setGatewayKeyNeedsResave] = useState(false);
  const [dedicatedAccount, setDedicatedAccount] = useState<{
    accountName: string | null; accountNumber: string | null; bankName: string | null; status: string; failureReason?: string | null;
  } | null>(null);
  const [dvaProviders, setDvaProviders] = useState<Array<{ name: string; slug: string }>>([]);
  const [dvaBankSlug, setDvaBankSlug] = useState('');
  const [dvaBvn, setDvaBvn] = useState('');
  const [dvaLinkedAccount, setDvaLinkedAccount] = useState('');
  const [dvaBankCode, setDvaBankCode] = useState('');
  const [dvaConsent, setDvaConsent] = useState(false);
  const [dvaLoading, setDvaLoading] = useState(false);


  const [loadingData, setLoadingData] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);
  const [lastCompletedRef, setLastCompletedRef] = useState<{ reference: string; label: string; isMock?: boolean } | null>(null);
  const [feedback, setFeedbackState] = useState<{ kind: 'success' | 'error' | 'warning'; text: string } | null>(null);
  const setFeedback = useCallback((next: { kind: 'success' | 'error' | 'warning'; text: string } | null) => {
    setFeedbackState(next);
    if (next) {
      showToast({ kind: next.kind, text: next.text });
    }
  }, []);

  const handleBack = useCallback((): boolean => {
    if (activeReceipt) {
      setActiveReceipt(null);
      return true;
    }
    if (showConsentModal) {
      setShowConsentModal(false);
      return true;
    }
    if (mobileNavOpen) {
      setMobileNavOpen(false);
      return true;
    }
    if (tabHistory.length > 0) {
      const prev = tabHistory[tabHistory.length - 1];
      setTabHistory((h) => h.slice(0, -1));
      setTabState(prev);
      return true;
    }
    if (tab !== 'overview') {
      setTabState('overview');
      return true;
    }
    return false;
  }, [activeReceipt, showConsentModal, mobileNavOpen, tabHistory, tab]);

  useEffect(() => {
    if (!registerBackHandler) return;
    registerBackHandler(handleBack);
    return () => registerBackHandler(null);
  }, [registerBackHandler, handleBack]);

  // NIN Verification state
  const [ninMethod, setNinMethod] = useState<'nin' | 'phone' | 'tracking_id' | 'demographic'>('nin');
  const [ninSlip, setNinSlip] = useState<'regular' | 'standard' | 'premium' | 'vnin'>('regular');
  const [ninFields, setNinFields] = useState<Record<string, string>>({});
  const [ninPin, setNinPin] = useState('');
  const [ninConsent, setNinConsent] = useState(false);
  const [bvnSlip, setBvnSlip] = useState<'standard' | 'premium'>('standard');

  // NIN Validation state
  const [validationType, setValidationType] = useState(VALIDATION_TYPES[0]);
  const [valNin, setValNin] = useState('');
  const [valPin, setValPin] = useState('');
  const [valConsent, setValConsent] = useState(false);

  // NIN Personalization state
  const [persTrackingId, setPersTrackingId] = useState('');
  const [persPin, setPersPin] = useState('');
  const [persNoRefundAck, setPersNoRefundAck] = useState(false);

  // IPE Clearance state
  const [ipeTrackingId, setIpeTrackingId] = useState('');
  const [ipePin, setIpePin] = useState('');
  const [ipeNoRefundAck, setIpeNoRefundAck] = useState(false);

  // Generic Service Verification (BVN / CAC / Modifications)
  const [selectedService, setSelectedService] = useState<VerificationServiceItem | null>(null);
  const [formFields, setFormFields] = useState<Record<string, string>>({});
  const [genericPin, setGenericPin] = useState('');
  const [genericConsent, setGenericConsent] = useState(false);

  const [submittingVerify, setSubmittingVerify] = useState(false);
  const submitLockRef = useRef(false);
  const completedVerificationCacheRef = useRef<
    Map<string, { reference: string; status: string; isMockResult?: boolean }>
  >(new Map());
  const inFlightVerificationKeysRef = useRef<Set<string>>(new Set());

  // Wallet funding state (Paystack)
  const [depositAmount, setDepositAmount] = useState('2000');
  const [fundingLoading, setFundingLoading] = useState(false);
  const [pendingPaymentRef, setPendingPaymentRef] = useState<string | null>(null);
  const [paystackCheckoutUrl, setPaystackCheckoutUrl] = useState<string | null>(null);
  const [dvaCopied, setDvaCopied] = useState(false);

  const isAllowedPaystackUrl = (url: string | null | undefined): url is string => {
    if (!url) return false;
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      return (
        host === 'checkout.paystack.com' ||
        host.endsWith('.paystack.com') ||
        host.endsWith('.paystack.co')
      );
    } catch {
      return false;
    }
  };

  // Profile / Security / PIN state
  const [profileForm, setProfileForm] = useState({
    fullName: user.fullName,
    phone: user.phone,
    companyName: user.companyName,
    profilePictureDataUrl: user.profilePictureDataUrl || '',
  });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [pinForm, setPinForm] = useState({ currentPin: '', currentPassword: '', newPin: '', confirmPin: '' });
  const [otpInput, setOtpInput] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [previewVerifyUrl, setPreviewVerifyUrl] = useState<string | null>(null);

  const findService = useCallback(
    (code: string) => services.find((s) => s.code === code) || null,
    [services],
  );

  const loadDashboard = useCallback(async () => {
    setLoadingData(true);
    try {
      const data = await apiRequest<{
        wallet: WalletSummary;
        stats: typeof stats;
        recentVerifications: VerificationHistoryItem[];
        notifications: NotificationItem[];
      }>('/api/customer/dashboard');
      setWallet(data.wallet);
      setStats(data.stats);
      setRecentVerifications(data.recentVerifications);
      setNotifications(data.notifications);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Could not load dashboard.' });
    } finally {
      setLoadingData(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const data = await apiRequest<{ verifications: VerificationHistoryItem[] }>('/api/customer/verifications');
      setHistory(data.verifications);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Could not load history.' });
    }
  }, []);

  const loadWallet = useCallback(async () => {
    try {
      const data = await apiRequest<{
        wallet: WalletSummary;
        transactions: WalletTransactionItem[];
        payments: PaymentTransactionItem[];
        dedicatedAccount: { accountName: string | null; accountNumber: string | null; bankName: string | null; status: string; failureReason?: string | null } | null;
        gateway: { mode: 'sandbox_test' | 'live_configured'; provider: string; keyNeedsResave?: boolean };
      }>('/api/customer/wallet');
      setWallet(data.wallet);
      setWalletTx(data.transactions);
      setPayments(data.payments);
      setDedicatedAccount(data.dedicatedAccount || null);
      if (data.gateway.mode === 'live_configured') {
        try {
          const providerData = await apiRequest<{ providers: Array<{ name: string; slug: string }> }>('/api/customer/wallet/dedicated-account/providers');
          setDvaProviders(providerData.providers);
          setDvaBankSlug((current) => current || providerData.providers[0]?.slug || '');
        } catch {
          setDvaProviders([]);
        }
      }
      setGatewayMode(data.gateway.mode);
      setGatewayKeyNeedsResave(Boolean(data.gateway.keyNeedsResave));
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Could not load wallet.' });
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    if (tab === 'history' || tab === 'nin-verify' || tab === 'ipe-clearance' || tab === 'nin-personalisation') {
      loadHistory();
    }
    if (tab === 'wallet') {
      loadWallet();
    }
  }, [tab, loadDashboard, loadHistory, loadWallet]);

  const openReceipt = async (reference: string) => {
    try {
      const data = await apiRequest<{ receipt: ReceiptData }>(`/api/customer/verifications/${encodeURIComponent(reference)}`);
      setActiveReceipt(data.receipt);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Could not load receipt.' });
    }
  };

  const downloadSlip = async (reference: string, format: 'slip' | 'receipt' = 'slip') => {
    setFeedback(null);
    setDownloadingSlipRef(reference);
    try {
      // Explicitly request the official Hubbu/provider PDF for live slip downloads.
      // The backend still decides based on each record's environment and owner scope.
      const qs = format === 'receipt' ? '?format=receipt' : !isMockMode ? '?source=provider' : '';
      const res = await downloadAuthenticatedFile(
        `/api/customer/verifications/${encodeURIComponent(reference)}/slip${qs}`,
        `SmartVarfy-${reference}-${format}.pdf`,
      );
      setFeedback({
        kind: 'success',
        text: res.source?.startsWith('provider_pdf')
          ? `Downloaded official provider/NIMC slip (${res.filename}).`
          : `Downloaded ${res.filename}.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to download official slip PDF right now.',
      });
    } finally {
      setDownloadingSlipRef(null);
    }
  };

  const openGenericService = (code: string) => {
    const svc = findService(code);
    if (!svc) {
      setFeedback({
        kind: 'warning',
        text: 'This service is not yet enabled by the administrator. Please check back later.',
      });
      return;
    }
    setSelectedService(svc);
    setFormFields({});
    setGenericPin('');
    setGenericConsent(false);
    if (!isMockMode && svc.isProviderReady === false) {
      setFeedback({
        kind: 'warning',
        text: 'This service is temporarily unavailable right now. Please try again shortly.',
      });
    } else {
      setFeedback(null);
    }
    setTab('verify');
  };

  const executeServiceSubmission = async (payload: {
    serviceCode: string;
    fields: Record<string, string>;
    transactionPin: string;
    slipType?: 'regular' | 'standard' | 'premium' | 'vnin';
    verificationMethod?: 'nin' | 'phone' | 'tracking_id' | 'demographic' | 'bvn' | 'rc' | 'validation';
    nonRefundableAccepted?: boolean;
    consentPurpose?: string;
    onReset?: () => void;
  }) => {
    if (submitLockRef.current) {
      return;
    }

    if (!user.hasTransactionPin) {
      setFeedback({
        kind: 'warning',
        text: 'Please create your 4-digit Transaction PIN in Account & Profile → Change PIN before submitting requests.',
      });
      setTab('account');
      return;
    }

    if (!/^\d{4}$/.test(payload.transactionPin)) {
      setFeedback({ kind: 'error', text: 'Enter your 4-digit Transaction PIN.' });
      return;
    }

    // Acquire synchronous lock immediately (before any await) to block rapid double-clicks
    submitLockRef.current = true;
    setFeedback({ kind: 'warning', text: 'Please wait, verifying...' });
    setSubmittingVerify(true);

    // Build a non-reversible SHA-256 fingerprint so raw IDs are never cached unmasked in memory keys
    let fingerprint = '';
    try {
      const sortedFields = Object.keys(payload.fields)
        .sort()
        .map((k) => [k, (payload.fields[k] || '').trim()]);
      const canonical = JSON.stringify({
        u: user.id,
        s: payload.serviceCode,
        m: payload.verificationMethod || '',
        t: payload.slipType || '',
        f: sortedFields,
      });
      fingerprint = canonical;
      if (typeof crypto !== 'undefined' && crypto.subtle) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
        fingerprint = Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      }

      // Avoid duplicate API calls if the same verification already succeeded in this session
      const cached = completedVerificationCacheRef.current.get(fingerprint);
      if (cached && cached.status === 'succeeded') {
        const slipLabel = payload.slipType ? formatSlipLabel(payload.slipType) : 'Verification Slip';
        setLastCompletedRef({ reference: cached.reference, label: slipLabel, isMock: cached.isMockResult });
        setFeedback({
          kind: 'success',
          text: `Already verified (Ref ${cached.reference}). Reused saved result without charging again.`,
        });
        await openReceipt(cached.reference);
        return;
      }

      if (inFlightVerificationKeysRef.current.has(fingerprint)) {
        return;
      }

      inFlightVerificationKeysRef.current.add(fingerprint);

      // Reuse one idempotency key across all automatic retries so the wallet is never double-charged
      const stableIdempotencyKey = generateIdempotencyKey('ver');
      const res = await apiRequest<{
        reference: string;
        status: string;
        isMockResult?: boolean;
        errorMessage?: string;
        message?: string;
      }>(
        '/api/customer/verifications',
        {
          method: 'POST',
          body: JSON.stringify({
            serviceCode: payload.serviceCode,
            fields: payload.fields,
            consentAccepted: true,
            consentPurpose: payload.consentPurpose || 'Data owner authorization confirmed',
            slipType: payload.slipType,
            verificationMethod: payload.verificationMethod,
            nonRefundableAccepted: payload.nonRefundableAccepted || false,
            transactionPin: payload.transactionPin,
            idempotencyKey: stableIdempotencyKey,
          }),
        },
        {
          retries: 3,
          onRetry: () => {
            setFeedback({ kind: 'warning', text: 'Please wait, verifying...' });
          },
        },
      );

      await Promise.all([loadDashboard(), loadHistory()]);
      payload.onReset?.();

      if (res.status === 'succeeded') {
        completedVerificationCacheRef.current.set(fingerprint, {
          reference: res.reference,
          status: res.status,
          isMockResult: res.isMockResult,
        });
        const slipLabel = payload.slipType ? formatSlipLabel(payload.slipType) : 'Verification Slip';
        setLastCompletedRef({ reference: res.reference, label: slipLabel, isMock: res.isMockResult });
        setFeedback({
          kind: 'success',
          text: `Request completed (Ref ${res.reference}). ${res.isMockResult ? 'Mock test slip preview opened.' : 'Official verification slip preview opened — review and download.'}`,
        });
        await openReceipt(res.reference);
      } else if (res.status === 'needs_reconciliation') {
        setFeedback({
          kind: 'warning',
          text: res.message || res.errorMessage || `Ref ${res.reference} is awaiting confirmation. Check status in History before retrying.`,
        });
      }
    } catch (err) {
      await Promise.all([loadDashboard(), loadHistory()]);
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'High traffic, please try again in a few seconds',
      });
    } finally {
      if (fingerprint) inFlightVerificationKeysRef.current.delete(fingerprint);
      submitLockRef.current = false;
      setSubmittingVerify(false);
    }
  };

  const handleNinVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ninConsent) {
      setFeedback({ kind: 'error', text: 'Confirm that you have obtained authorization from the data owner.' });
      return;
    }
    await executeServiceSubmission({
      serviceCode: 'nin_verify',
      fields: ninFields,
      transactionPin: ninPin,
      slipType: ninSlip,
      verificationMethod: ninMethod,
      consentPurpose: 'NIN Verification — Data owner authorization confirmed',
      onReset: () => {
        setNinFields({});
        setNinPin('');
        setNinConsent(false);
      },
    });
  };

  const handleNinValidationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valConsent) {
      setFeedback({ kind: 'error', text: 'Confirm that you have obtained authorization from the data owner.' });
      return;
    }
    await executeServiceSubmission({
      serviceCode: 'nin_validation',
      fields: { nin: valNin, validationType },
      transactionPin: valPin,
      verificationMethod: 'validation',
      consentPurpose: `NIN Validation (${validationType})`,
      onReset: () => {
        setValNin('');
        setValPin('');
        setValConsent(false);
      },
    });
  };

  const handlePersonalizationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!persNoRefundAck) {
      setFeedback({
        kind: 'error',
        text: 'Confirm that you understand NIN Personalization is non-refundable.',
      });
      return;
    }
    await executeServiceSubmission({
      serviceCode: 'nin_personalisation',
      fields: { trackingId: persTrackingId },
      transactionPin: persPin,
      verificationMethod: 'tracking_id',
      nonRefundableAccepted: true,
      consentPurpose: 'NIN Personalization (Non-refundable policy accepted)',
      onReset: () => {
        setPersTrackingId('');
        setPersPin('');
        setPersNoRefundAck(false);
      },
    });
  };

  const handleIpeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ipeNoRefundAck) {
      setFeedback({
        kind: 'error',
        text: 'Confirm that you understand IPE Clearance fees are non-refundable.',
      });
      return;
    }
    await executeServiceSubmission({
      serviceCode: 'ipe_clearance',
      fields: { trackingId: ipeTrackingId },
      transactionPin: ipePin,
      verificationMethod: 'tracking_id',
      nonRefundableAccepted: true,
      consentPurpose: 'IPE Clearance (Non-refundable policy accepted)',
      onReset: () => {
        setIpeTrackingId('');
        setIpePin('');
        setIpeNoRefundAck(false);
      },
    });
  };

  const handleGenericSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) return;
    if (!genericConsent) {
      setFeedback({ kind: 'error', text: 'Confirm that you have obtained authorization from the data owner.' });
      return;
    }
    await executeServiceSubmission({
      serviceCode: selectedService.code,
      fields: formFields,
      transactionPin: genericPin,
      verificationMethod: selectedService.category === 'BVN' ? 'bvn' : selectedService.category === 'CAC' ? 'rc' : 'nin',
      slipType: selectedService.code === 'bvn_verify' ? bvnSlip : undefined,
      nonRefundableAccepted: selectedService.isRefundable === false,
      consentPurpose: `${selectedService.name} — Data owner authorization confirmed`,
      onReset: () => {
        setFormFields({});
        setGenericPin('');
        setGenericConsent(false);
      },
    });
  };

  const handleReconcile = async (reference: string) => {
    try {
      const res = await apiRequest<{ message: string }>(`/api/customer/verifications/${encodeURIComponent(reference)}/reconcile`, {
        method: 'POST',
      });
      setFeedback({ kind: 'success', text: res.message });
      await Promise.all([loadHistory(), loadDashboard()]);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Reconciliation failed.' });
    }
  };

  const handleInitFunding = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setFundingLoading(true);
    try {
      const amount = Number(depositAmount);
      const res = await apiRequest<{
        payment: PaymentTransactionItem;
        authorizationUrl?: string | null;
        message: string;
        gatewayMode: 'sandbox_test' | 'live_configured';
      }>('/api/customer/wallet/initialize-funding', {
        method: 'POST',
        body: JSON.stringify({ amountNaira: amount }),
      });
      setPendingPaymentRef(res.payment.reference);
      try {
        sessionStorage.setItem('smartvarfy_pending_paystack_ref', res.payment.reference);
      } catch {
        // Ignore storage errors
      }
      const safeCheckoutUrl = isAllowedPaystackUrl(res.authorizationUrl) ? res.authorizationUrl : null;
      setPaystackCheckoutUrl(safeCheckoutUrl);
      if (safeCheckoutUrl) {
        // Jump straight to Paystack checkout without flashing the reference code or waiting on extra fetches.
        window.location.assign(safeCheckoutUrl);
        return;
      }
      setFeedback({ kind: 'success', text: res.message });
      await Promise.all([loadWallet(), loadDashboard()]);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Could not initialize Paystack funding.' });
      setFundingLoading(false);
      return;
    }
    setFundingLoading(false);
  };

  const handleVerifyPaystack = useCallback(
    async (ref: string, silentIfUnpaid = false) => {
      setFundingLoading(true);
      try {
        const res = await apiRequest<{ message: string; success?: boolean }>('/api/customer/wallet/verify-paystack', {
          method: 'POST',
          body: JSON.stringify({ reference: ref }),
        });
        setPendingPaymentRef(null);
        setPaystackCheckoutUrl(null);
        try {
          sessionStorage.removeItem('smartvarfy_pending_paystack_ref');
        } catch {
          // Ignore storage errors
        }
        setFeedback({ kind: 'success', text: res.message });
        await Promise.all([loadWallet(), loadDashboard()]);
      } catch (err) {
        if (!silentIfUnpaid) {
          setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Paystack verification failed.' });
        }
      } finally {
        setFundingLoading(false);
      }
    },
    [loadWallet, loadDashboard],
  );

  const handleReconcilePendingPaystack = useCallback(
    async (silent = false) => {
      if (!silent) setFundingLoading(true);
      try {
        const res = await apiRequest<{ credited: number; checked: number; message: string; keyNeedsResave?: boolean }>(
          '/api/customer/wallet/reconcile-pending',
          { method: 'POST' },
        );
        if (res.keyNeedsResave) setGatewayKeyNeedsResave(true);
        if (res.credited > 0) {
          setPendingPaymentRef(null);
          setPaystackCheckoutUrl(null);
          try {
            sessionStorage.removeItem('smartvarfy_pending_paystack_ref');
          } catch {
            // Ignore storage errors
          }
          setFeedback({ kind: 'success', text: res.message });
          await Promise.all([loadWallet(), loadDashboard()]);
        } else if (!silent) {
          setFeedback({
            kind: res.keyNeedsResave ? 'warning' : 'success',
            text: res.message,
          });
        }
      } catch (err) {
        if (!silent) {
          setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Unable to check pending deposits.' });
        }
      } finally {
        if (!silent) setFundingLoading(false);
      }
    },
    [loadWallet, loadDashboard],
  );

  // Auto-detect Paystack redirect callback (?payment_ref=... / ?reference=... / ?trxref=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refFromUrl =
      params.get('payment_ref') || params.get('reference') || params.get('trxref') || '';

    if (refFromUrl && /^[A-Za-z0-9_-]{5,80}$/.test(refFromUrl)) {
      setTabState('wallet');
      params.delete('payment_ref');
      params.delete('reference');
      params.delete('trxref');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
      handleVerifyPaystack(refFromUrl);
      return;
    }

    try {
      const savedRef = sessionStorage.getItem('smartvarfy_pending_paystack_ref');
      if (savedRef && /^[A-Za-z0-9_-]{5,80}$/.test(savedRef)) {
        setPendingPaymentRef((prev) => prev || savedRef);
      }
    } catch {
      // Ignore storage errors
    }
  }, [handleVerifyPaystack]);

  // Automatically re-check pending Paystack deposits when returning to the app tab/window
  useEffect(() => {
    if (!pendingPaymentRef && tab !== 'wallet') return;
    let lastCheck = 0;
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastCheck < 10_000) return;
      lastCheck = now;
      if (pendingPaymentRef) {
        handleVerifyPaystack(pendingPaymentRef, true);
      } else if (tab === 'wallet' && gatewayMode === 'live_configured') {
        handleReconcilePendingPaystack(true);
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [pendingPaymentRef, tab, gatewayMode, handleVerifyPaystack, handleReconcilePendingPaystack]);

  // Check any pending Paystack deposits automatically when opening the Wallet tab
  useEffect(() => {
    if (tab === 'wallet' && gatewayMode === 'live_configured') {
      const hasPending = payments.some((p) => p.status === 'pending' && p.gateway === 'paystack');
      if (hasPending) {
        handleReconcilePendingPaystack(true);
      }
    }
  }, [tab, gatewayMode, payments.length, handleReconcilePendingPaystack]);

  const handleCopyDvaAccount = async (accountNumber: string) => {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setDvaCopied(true);
      window.setTimeout(() => setDvaCopied(false), 2000);
    } catch {
      setFeedback({ kind: 'error', text: 'Unable to copy account number. Please select and copy it manually.' });
    }
  };

  const handleRequestDedicatedAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dvaConsent) {
      setFeedback({ kind: 'error', text: 'Please confirm consent before sending your BVN to Paystack.' });
      return;
    }
    if (!/^\d{11}$/.test(dvaBvn)) {
      setFeedback({ kind: 'error', text: 'Enter a valid 11-digit BVN (not NIN).' });
      return;
    }
    const trimmedAcc = dvaLinkedAccount.trim();
    const trimmedCode = dvaBankCode.trim();
    if ((trimmedAcc && !trimmedCode) || (!trimmedAcc && trimmedCode)) {
      setFeedback({ kind: 'error', text: 'Enter both linked bank account number and bank code, or leave both blank.' });
      return;
    }
    if (trimmedAcc && !/^\d{10}$/.test(trimmedAcc)) {
      setFeedback({ kind: 'error', text: 'Linked bank account number must be 10 digits.' });
      return;
    }
    if (trimmedCode && !/^\d{3,10}$/.test(trimmedCode)) {
      setFeedback({ kind: 'error', text: 'Bank code must be 3 to 10 digits.' });
      return;
    }
    setDvaLoading(true);
    try {
      const result = await apiRequest<{ status?: string; message: string; account?: typeof dedicatedAccount }>(
        '/api/customer/wallet/dedicated-account/request',
        {
          method: 'POST',
          body: JSON.stringify({
            preferredBank: dvaBankSlug,
            bvn: dvaBvn,
            ...(trimmedAcc && trimmedCode
              ? { accountNumber: trimmedAcc, bankCode: trimmedCode }
              : {}),
            consentAccepted: true,
          }),
        },
      );
      setDvaBvn('');
      setDvaLinkedAccount('');
      setDvaBankCode('');
      setDvaConsent(false);
      setFeedback({ kind: 'success', text: result.message });
      await loadWallet();
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Unable to request a dedicated bank account.' });
    } finally {
      setDvaLoading(false);
    }
  };

  const handleConfirmSandboxPayment = async (ref: string) => {
    setFundingLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/customer/wallet/sandbox-confirm', {
        method: 'POST',
        body: JSON.stringify({ reference: ref }),
      });
      setPendingPaymentRef(null);
      setPaystackCheckoutUrl(null);
      try {
        sessionStorage.removeItem('smartvarfy_pending_paystack_ref');
      } catch {
        // Ignore storage errors
      }
      setFeedback({ kind: 'success', text: res.message });
      await Promise.all([loadWallet(), loadDashboard()]);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Confirmation failed.' });
    } finally {
      setFundingLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(profileForm),
      });
      await onRefreshUser();
      setFeedback({ kind: 'success', text: 'Profile updated.' });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinForm.newPin)) {
      setFeedback({ kind: 'error', text: 'New Transaction PIN must be exactly 4 digits.' });
      return;
    }
    if (pinForm.newPin !== pinForm.confirmPin) {
      setFeedback({ kind: 'error', text: 'New PIN and confirmation do not match.' });
      return;
    }
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/pin', {
        method: 'POST',
        body: JSON.stringify({
          newPin: pinForm.newPin,
          currentPin: pinForm.currentPin,
          currentPassword: pinForm.currentPassword,
        }),
      });
      setPinForm({ currentPin: '', currentPassword: '', newPin: '', confirmPin: '' });
      await onRefreshUser();
      setFeedback({ kind: 'success', text: res.message });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Could not update Transaction PIN.' });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(pwForm),
      });
      setPwForm({ currentPassword: '', newPassword: '' });
      setFeedback({ kind: 'success', text: res.message });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Password change failed.' });
    }
  };

  const handleRequestOtp = async () => {
    try {
      const res = await apiRequest<{
        message: string;
        delivered?: boolean;
        previewVerificationCode?: string;
        previewVerificationUrl?: string;
      }>('/api/auth/request-verification-code', { method: 'POST' });
      setPreviewOtp(res.previewVerificationCode || null);
      setPreviewVerifyUrl(res.previewVerificationUrl || null);
      setFeedback({
        kind: res.delivered === false ? 'warning' : 'success',
        text: res.message,
      });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Could not send code.' });
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/verify-code', {
        method: 'POST',
        body: JSON.stringify({ code: otpInput, channel: 'email' }),
      });
      setOtpInput('');
      setPreviewOtp(null);
      setPreviewVerifyUrl(null);
      await onRefreshUser();
      setFeedback({ kind: 'success', text: res.message });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Invalid code.' });
    }
  };

  const handleMarkNotificationsRead = async () => {
    await apiRequest('/api/customer/notifications/mark-read', { method: 'POST' });
    await loadDashboard();
  };

  const bellNotifications = notifications.filter((n) => isAllowedBellNotification(n.title, n.message));
  const unreadCount = bellNotifications.filter((n) => !n.isRead).length;
  const ninRecent = history.filter((h) => h.serviceCode === 'nin_verify' || h.serviceCategory === 'NIN').slice(0, 15);
  const ipeRecent = history.filter((h) => h.serviceCode === 'ipe_clearance').slice(0, 15);
  const persRecent = history.filter((h) => h.serviceCode === 'nin_personalisation').slice(0, 15);

  const filterHistoryForSection = (
    filter: 'ALL' | 'SLIPS' | 'NIN' | 'BVN' | 'CAC' | 'IPE' | 'PERSONALISATION',
    section: 'successful' | 'failed' | 'pending',
  ) => history.filter((h) => {
    // Keep each view status-specific so pending/ambiguous requests are not mislabelled as failures.
    if (section === 'successful' && h.status !== 'succeeded') return false;
    if (section === 'failed' && h.status !== 'failed') return false;
    if (section === 'pending' && !['pending', 'processing', 'needs_reconciliation'].includes(h.status)) return false;
    if (filter === 'SLIPS') return h.status === 'succeeded' && !isSlipExpired(h.retentionExpiresAt);
    if (filter === 'PERSONALISATION') return h.serviceCode === 'nin_personalisation';
    if (filter === 'IPE') return h.serviceCode === 'ipe_clearance';
    if (filter === 'NIN') return h.serviceCategory === 'NIN';
    if (filter === 'BVN') return h.serviceCategory === 'BVN';
    if (filter === 'CAC') return h.serviceCategory === 'CAC';
    return true;
  });

  const renderHistorySection = (section: 'successful' | 'failed' | 'pending') => {
    const isSuccessful = section === 'successful';
    const isPending = section === 'pending';
    const filter = isSuccessful ? successHistoryFilter : isPending ? pendingHistoryFilter : failedHistoryFilter;
    const setFilter = isSuccessful ? setSuccessHistoryFilter : isPending ? setPendingHistoryFilter : setFailedHistoryFilter;
    const rows = filterHistoryForSection(filter, section);
    const filters = [
      { id: 'ALL', label: 'All History' },
      { id: 'SLIPS', label: 'Completed Slips' },
      { id: 'NIN', label: 'NIN & Slips' },
      { id: 'BVN', label: 'BVN' },
      { id: 'CAC', label: 'CAC' },
      { id: 'IPE', label: 'IPE Clearance' },
      { id: 'PERSONALISATION', label: 'Personalization' },
    ] as const;

    return (
      <section aria-labelledby={`${section}-history-heading`} className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${isSuccessful ? 'bg-emerald-100 text-emerald-800' : isPending ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-700'}`}>
            {isSuccessful ? <CheckCircle2 className="h-5 w-5" /> : isPending ? <Clock className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
          </div>
          <div>
            <h2 id={`${section}-history-heading`} className="font-display text-base font-bold text-[#083D1F]">
              {isSuccessful ? 'Successful Verification' : isPending ? 'Pending Verification' : 'Failed Verification'}
            </h2>
            <p className="text-xs text-slate-500">{rows.length} {rows.length === 1 ? 'record' : 'records'}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1">
            {filters.filter((f) => isSuccessful || f.id !== 'SLIPS').map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                aria-pressed={filter === f.id}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${filter === f.id ? 'bg-white text-[#083D1F] shadow-sm' : 'text-slate-600 hover:text-[#083D1F]'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={loadHistory} className="text-xs font-semibold text-[#0D5C2F] hover:underline">
            Refresh
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Reference / Date</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Masked ID</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Cost (₦)</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                      No records found for this filter in {isSuccessful ? 'successful' : isPending ? 'pending' : 'failed'} verifications.
                    </td>
                  </tr>
                ) : rows.map((row) => (
                  <tr key={row.reference} className="hover:bg-[#F3F6F4]">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                      {row.reference}
                      <span className="block font-sans text-[11px] text-slate-500">{formatDateTime(row.createdAt)}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#083D1F]">
                      {row.serviceName}
                      {row.slipType && <span className="block text-[11px] font-normal text-slate-500">{formatSlipLabel(row.slipType)}</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-slate-600">{row.maskedIdentifier}</td>
                    <td className="px-4 py-3"><StatusText status={row.status} /></td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">{(row.amountChargedKobo / 100).toFixed(2)}</td>
                    <td className="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                      {row.status === 'succeeded' && !isSlipExpired(row.retentionExpiresAt) ? (
                        <button
                          type="button"
                          disabled={downloadingSlipRef === row.reference}
                          onClick={() => downloadSlip(row.reference, 'slip')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0D5C2F] px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-60"
                        >
                          {downloadingSlipRef === row.reference ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
                          PDF Slip
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={downloadingSlipRef === row.reference}
                          onClick={() => downloadSlip(row.reference, 'receipt')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#083D1F] disabled:opacity-60"
                        >
                          <Download className="h-3 w-3" /> Receipt
                        </button>
                      )}
                      <button type="button" onClick={() => openReceipt(row.reference)} className="text-xs font-semibold text-[#0D5C2F] hover:underline">View</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    );
  };

  const activeSlipPrice = NIN_SLIPS.find((s) => s.id === ninSlip)?.priceKobo || 15000;
  const validationService = findService('nin_validation');
  const personalisationService = findService('nin_personalisation');
  const ipeService = findService('ipe_clearance');

  const navItems: Array<{ id: CustomerTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'megadata4u', label: 'Virtual Purchases', icon: <Smartphone className="w-4 h-4" /> },
    { id: 'nin-verify', label: 'NIN Verification', icon: <IdCard className="w-4 h-4" /> },
    { id: 'nin-validation', label: 'NIN Validation', icon: <SearchCheck className="w-4 h-4" /> },
    { id: 'nin-personalisation', label: 'Personalization', icon: <FileBadge2 className="w-4 h-4" /> },
    { id: 'ipe-clearance', label: 'IPE Clearance', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'wallet', label: 'Wallet & Funding', icon: <Wallet className="w-4 h-4" /> },
    { id: 'history', label: 'History & Slips', icon: <History className="w-4 h-4" /> },
    { id: 'developer-api', label: 'Developer API', icon: <Code2 className="w-4 h-4" /> },
    { id: 'account', label: 'Account & PIN', icon: <User className="w-4 h-4" /> },
  ];

  const pageTitle =
    tab === 'verify'
      ? selectedService?.name || 'Service Request'
      : navItems.find((n) => n.id === tab)?.label || 'Dashboard';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#083D1F] text-white">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
        <BrandMark tone="dark" />
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-emerald-100 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-4 border-b border-white/10">
        <p className="text-[11px] text-emerald-200/80">Wallet Balance</p>
        <p className="mt-0.5 font-mono text-xl font-bold text-white tabular-nums">
          {hideBalance ? '••••••' : formatNaira(wallet.balanceKobo)}
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-lg bg-white/10 px-2.5 py-2 text-[10px] text-emerald-100">
          <div className="min-w-0">
            <span className="block text-emerald-200/75">Total Funded</span>
            <strong className="font-mono text-[11px] font-semibold text-white tabular-nums truncate block">
              {hideBalance ? '••••' : formatNaira(wallet.totalFundedKobo)}
            </strong>
          </div>
          <div className="min-w-0 border-l border-white/15 pl-2">
            <span className="block text-emerald-200/75">Total Spent</span>
            <strong className="font-mono text-[11px] font-semibold text-white tabular-nums truncate block">
              {hideBalance ? '••••' : formatNaira(wallet.totalSpentKobo)}
            </strong>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setTab('wallet');
            setMobileNavOpen(false);
          }}
          className="mt-2.5 w-full py-2 rounded-lg bg-white text-[#0D5C2F] hover:bg-emerald-50 text-xs font-semibold transition-colors"
        >
          Fund Wallet
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left min-h-[42px] ${
                active ? 'bg-white/15 text-white' : 'text-emerald-100/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
        {onSwitchToAdmin && (
          <button
            type="button"
            onClick={onSwitchToAdmin}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-emerald-200 hover:bg-white/10 transition-colors text-left mt-3 border-t border-white/10 pt-3"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Admin Console</span>
          </button>
        )}
      </nav>

      {/* Need Help section moved into hamburger menu */}
      <div className="mx-3 mb-3 rounded-xl bg-white/10 p-3 text-[11px] text-emerald-50 space-y-1.5">
        <div className="flex items-center gap-2 font-semibold text-white">
          <MessageCircle className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
          <span>Need help?</span>
        </div>
        <p className="text-emerald-100/85 leading-snug">
          Questions on verifications or wallet funding? Reach our support desk.
        </p>
        <p className="truncate">
          Email: <span className="font-semibold text-white">support@smartvarfy.com.ng</span>
        </p>
        <p>
          WhatsApp:{' '}
          <a
            href="https://wa.me/2348137663316"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-white underline hover:text-emerald-100"
          >
            +234 813 766 3316
          </a>
        </p>
      </div>

      <div className="p-4 border-t border-white/10 space-y-3">
        <PWAInstallButton variant="sidebar" />
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="font-semibold text-white truncate">{user.fullName}</p>
            <p className="text-emerald-200/80 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            className="p-2 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F3F6F4] flex text-[#0F2318]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{SidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{SidebarContent}</div>
          <button
            type="button"
            aria-label="Close drawer backdrop"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-black/55"
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            {tab !== 'overview' ? (
              <button
                type="button"
                onClick={handleBack}
                aria-label="Go back"
                className="inline-flex items-center gap-1 px-2.5 py-2 -ml-2 rounded-lg text-xs font-semibold text-[#0D5C2F] hover:bg-[#EEF6F1] min-h-[40px] shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open menu"
                className="lg:hidden p-2 -ml-2 text-slate-700 hover:text-[#083D1F] min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <h1 className="font-display text-lg font-bold text-[#083D1F] truncate">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <NotificationBellMenu
              serverNotifications={notifications}
              onMarkServerRead={handleMarkNotificationsRead}
              onRefreshServer={loadDashboard}
              footerLabel="Open Account & All Notifications"
              onFooterClick={() => setTab('account')}
            />
            <div className="hidden sm:block text-right leading-tight">
              <p className="text-xs font-semibold text-[#083D1F] truncate max-w-[140px]">{user.fullName}</p>
              <p className="text-[11px] text-slate-500">Customer Account</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6 pb-20 lg:pb-10">
          {!user.hasTransactionPin && tab !== 'account' && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
              <div className="flex items-start gap-2.5">
                <KeyRound className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span>
                  <span className="font-semibold">Set Your 4-Digit Transaction PIN:</span> Required before submitting any NIN, BVN, Validation, Personalization, or IPE Clearance request.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTab('account')}
                className="px-3.5 py-2 rounded-lg bg-[#0D5C2F] text-white font-semibold whitespace-nowrap self-start sm:self-auto"
              >
                Create PIN
              </button>
            </div>
          )}

          {isMockMode && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                <span className="font-semibold">Test Mode Active:</span> Connect live Hubbu endpoint paths in Admin Console → API Management. Numbers ending in <span className="font-mono font-semibold">9999</span> simulate a failure; <span className="font-mono font-semibold">8888</span> simulate timeout reconciliation.
              </span>
            </div>
          )}

          {lastCompletedRef && (
            <div className="rounded-xl bg-[#EEF6F1] border border-[#0D5C2F]/30 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#083D1F]">
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0D5C2F]" />
                  {lastCompletedRef.isMock ? `${lastCompletedRef.label} Ready (Mock)` : `Official ${lastCompletedRef.label} Ready`}
                </p>
                <p className="font-mono text-[11px] text-slate-600 mt-0.5">Ref: {lastCompletedRef.reference}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openReceipt(lastCompletedRef.reference)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] text-white text-xs font-semibold"
                >
                  Preview Official Slip
                </button>
                <button
                  type="button"
                  disabled={downloadingSlipRef === lastCompletedRef.reference}
                  onClick={() => downloadSlip(lastCompletedRef.reference, 'slip')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#0D5C2F]/40 hover:border-[#0D5C2F] text-xs font-semibold text-[#083D1F] disabled:opacity-60"
                >
                  {downloadingSlipRef === lastCompletedRef.reference ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => setLastCompletedRef(null)}
                  aria-label="Dismiss download banner"
                  className="p-1 text-slate-500 hover:text-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ===================== TAB: DASHBOARD OVERVIEW ===================== */}
          {tab === 'overview' && (
            <div className="space-y-6">
              {user.admin && <CentralProviderWalletPanel />}
              {/* Greeting header */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#083D1F]">
                    Welcome back, {user.fullName}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    {user.lastLoginAt
                      ? `Last login: ${formatDateTime(user.lastLoginAt)}`
                      : `Signed in as ${user.email}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadDashboard}
                  disabled={loadingData}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#083D1F] self-start min-h-[36px]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                  Refresh Balance
                </button>
              </div>

              {/* Compact Wallet Balance & Funding Strip */}
              <div className="rounded-2xl bg-[#0D5C2F] text-white px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center justify-between sm:justify-start gap-3 min-w-0">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-emerald-100/90">Wallet Balance</p>
                    <p className="font-mono text-2xl sm:text-[1.7rem] font-bold tracking-tight tabular-nums leading-tight">
                      {hideBalance ? '₦ ••••••' : formatNaira(wallet.balanceKobo)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHideBalance((v) => !v)}
                    aria-label={hideBalance ? 'Show wallet balance' : 'Hide wallet balance'}
                    className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
                  >
                    {hideBalance ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setTab('wallet')}
                    className="flex-1 sm:flex-initial py-2 px-4 rounded-lg bg-white text-[#0D5C2F] hover:bg-emerald-50 text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    Fund Wallet
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('wallet')}
                    className="flex-1 sm:flex-initial py-2 px-3.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    Funding History
                  </button>
                </div>
              </div>

              {/* ALL SERVICES GRID (categorized matching screenshots) */}
              <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-8">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#083D1F]">All Services</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Select any identity service or account tool below.</p>
                  </div>
                </div>

                {/* 1. NIMC / NIN Services */}
                <div className="space-y-3">
                  <h4 className="font-display text-sm font-semibold text-[#083D1F]">NIMC / NIN Services</h4>
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
                    <ServiceTile
                      imageSrc="/assets/services/nin-card.png"
                      imageAlt="NIN Verification card"
                      imageVariant="card"
                      label="NIN Verification"
                      sub="From ₦150"
                      onClick={() => setTab('nin-verify')}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/nin-validation.png"
                      imageAlt="NIN Validation"
                      label="NIN Validation"
                      sub={validationService ? formatNaira(validationService.priceKobo) : '₦999'}
                      onClick={() => setTab('nin-validation')}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/nin-modification.png"
                      imageAlt="NIN Modification"
                      label="NIN Modification"
                      sub="Data update"
                      onClick={() => openGenericService('nin_modification')}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/personalization.png"
                      imageAlt="NIN Personalization"
                      label="Personalization"
                      sub={personalisationService ? formatNaira(personalisationService.priceKobo) : '₦230'}
                      onClick={() => setTab('nin-personalisation')}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/ipe-clearance.png"
                      imageAlt="IPE Clearance"
                      label="IPE Clearance"
                      sub={ipeService ? formatNaira(ipeService.priceKobo) : '₦499'}
                      onClick={() => setTab('ipe-clearance')}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/slip-history.png"
                      imageAlt="Slip History"
                      label="Slip History"
                      sub="Download PDF"
                      onClick={() => {
                        setSuccessHistoryFilter('NIN');
                        setFailedHistoryFilter('NIN');
                        setTab('history');
                      }}
                    />
                  </div>
                </div>

                {/* 2. Virtual Purchases */}
                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="font-display text-sm font-semibold text-[#083D1F]">Virtual Purchases</h4>
                    <button
                      type="button"
                      onClick={() => { setVtuSubTab('data'); setTab('megadata4u'); }}
                      className="text-xs font-semibold text-[#0D5C2F] hover:underline"
                    >
                      Open all
                    </button>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
                    <ServiceTile
                      imageSrc="/assets/services/data.png"
                      imageAlt="Buy Data"
                      label="Data Bundles"
                      sub="MTN · Airtel · Glo"
                      onClick={() => { setVtuSubTab('data'); setTab('megadata4u'); }}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/airtime.png"
                      imageAlt="Airtime TopUp"
                      label="Airtime"
                      sub="From ₦50"
                      onClick={() => { setVtuSubTab('airtime'); setTab('megadata4u'); }}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/cable.png"
                      imageAlt="Cable TV Subscription"
                      label="Cable TV"
                      sub="GOtv · DStv"
                      onClick={() => { setVtuSubTab('cable'); setTab('megadata4u'); }}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/electricity.png"
                      imageAlt="Electricity Bills"
                      label="Electricity"
                      sub="Prepaid/Postpaid"
                      onClick={() => { setVtuSubTab('electricity'); setTab('megadata4u'); }}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/exam.png"
                      imageAlt="Exam Result Checker"
                      label="Exam PINs"
                      sub="WAEC · NECO"
                      onClick={() => { setVtuSubTab('exam'); setTab('megadata4u'); }}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/vtu-orders.png"
                      imageAlt="VTU Orders"
                      label="VTU Orders"
                      sub="Tokens & history"
                      onClick={() => { setVtuSubTab('history'); setTab('megadata4u'); }}
                    />
                  </div>
                </div>

                {/* 3. BVN Services */}
                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <h4 className="font-display text-sm font-semibold text-[#083D1F]">BVN Services</h4>
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
                    <ServiceTile
                      imageSrc="/assets/services/bvn-card.png"
                      imageAlt="BVN Verification card"
                      imageVariant="card"
                      label="BVN Verification"
                      sub="Verify 11-digit BVN"
                      onClick={() => openGenericService('bvn_verify')}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/bvn-retrieve.png"
                      imageAlt="BVN Retrieve"
                      label="BVN Retrieve"
                      sub="Lookup BVN"
                      onClick={() => openGenericService('bvn_retrieval')}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/bvn-modification.png"
                      imageAlt="BVN Modification"
                      label="BVN Modification"
                      sub="Record correction"
                      onClick={() => openGenericService('bvn_modification')}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/bvn-match.png"
                      imageAlt="BVN Info Match"
                      label="BVN Info Match"
                      sub="Name & DOB check"
                      onClick={() => openGenericService('bvn_info_match')}
                    />
                  </div>
                </div>

                {/* 3. CAC Services */}
                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <h4 className="font-display text-sm font-semibold text-[#083D1F]">CAC Services</h4>
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
                    <ServiceTile
                      imageSrc="/assets/services/cac-verify.png"
                      imageAlt="CAC Verification"
                      label="CAC Verification"
                      sub="RC / BN Lookup"
                      onClick={() => openGenericService('cac_verify')}
                    />
                  </div>
                </div>

                {/* 4. Account & Profile */}
                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <h4 className="font-display text-sm font-semibold text-[#083D1F]">Account &amp; Profile</h4>
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
                    <ServiceTile
                      imageSrc="/assets/services/profile.png"
                      imageAlt="My Profile"
                      label="My Profile"
                      onClick={() => setTab('account')}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/change-pin.png"
                      imageAlt="Change PIN"
                      label="Change PIN"
                      onClick={() => setTab('account')}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/developer-api.png"
                      imageAlt="Developer API"
                      label="Developer API"
                      onClick={() => setTab('developer-api')}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/history.png"
                      imageAlt="History"
                      label="History"
                      onClick={() => {
                        setSuccessHistoryFilter('ALL');
                        setFailedHistoryFilter('ALL');
                        setTab('history');
                      }}
                    />
                    <ServiceTile
                      imageSrc="/assets/services/personalization-history.png"
                      imageAlt="Personalization History"
                      label="Personalization History"
                      onClick={() => {
                        setSuccessHistoryFilter('PERSONALISATION');
                        setFailedHistoryFilter('PERSONALISATION');
                        setTab('history');
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Clickable Verification KPI Stats Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSuccessHistoryFilter('ALL');
                    setFailedHistoryFilter('ALL');
                    setActiveHistorySection('successful');
                    setTab('history');
                  }}
                  className="group rounded-2xl bg-white border border-slate-200 hover:border-[#0D5C2F] hover:shadow-sm p-4 text-left transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-500">Total Verifications</p>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0D5C2F] transition-colors" />
                  </div>
                  <p className="mt-1.5 font-mono text-2xl font-bold text-[#083D1F] tabular-nums">{stats.total}</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingHistoryFilter('ALL');
                    setActiveHistorySection('pending');
                    setTab('history');
                  }}
                  className="group rounded-2xl bg-white border border-slate-200 hover:border-amber-500 hover:shadow-sm p-4 text-left transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-500">Pending Requests</p>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-amber-600 transition-colors" />
                  </div>
                  <p className="mt-1.5 font-mono text-2xl font-bold text-amber-700 tabular-nums">{stats.pending}</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSuccessHistoryFilter('ALL');
                    setFailedHistoryFilter('ALL');
                    setActiveHistorySection('successful');
                    setTab('history');
                  }}
                  className="group rounded-2xl bg-white border border-slate-200 hover:border-[#0D5C2F] hover:shadow-sm p-4 text-left transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-500">Succeeded</p>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0D5C2F] transition-colors" />
                  </div>
                  <p className="mt-1.5 font-mono text-2xl font-bold text-[#0D5C2F] tabular-nums">{stats.succeeded}</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFailedHistoryFilter('ALL');
                    setActiveHistorySection('failed');
                    setTab('history');
                  }}
                  className="group rounded-2xl bg-white border border-slate-200 hover:border-red-400 hover:shadow-sm p-4 text-left transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-500">Failed</p>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-red-600 transition-colors" />
                  </div>
                  <p className="mt-1.5 font-mono text-2xl font-bold text-red-700 tabular-nums">{stats.failed}</p>
                </button>
              </div>

              {/* Recent Activity Snapshot */}
              <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[#083D1F]">Recent Activity</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setSuccessHistoryFilter('ALL');
                        setFailedHistoryFilter('ALL');
                      setTab('history');
                    }}
                    className="text-xs font-semibold text-[#0D5C2F] hover:underline"
                  >
                    View all
                  </button>
                </div>
                {recentVerifications.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500">No requests yet. Fund your wallet and select any service above.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {recentVerifications.slice(0, 8).map((item) => {
                      const expired = isSlipExpired(item.retentionExpiresAt);
                      return (
                        <div
                          key={item.reference}
                          className="px-5 py-3.5 hover:bg-[#F3F6F4] flex flex-wrap items-center justify-between gap-3"
                        >
                          <button
                            type="button"
                            onClick={() => openReceipt(item.reference)}
                            className="min-w-0 text-left flex-1"
                          >
                            <p className="text-sm font-semibold text-[#083D1F] truncate">
                              {item.serviceName}
                              {item.slipType ? ` · ${formatSlipLabel(item.slipType)}` : ''}
                            </p>
                            <p className="text-xs font-mono text-slate-500 truncate">
                              {item.maskedIdentifier} · {formatDateTime(item.createdAt)}
                            </p>
                          </button>
                          <div className="flex items-center gap-3 shrink-0">
                            {item.status === 'succeeded' && !expired && (
                              <button
                                type="button"
                                disabled={downloadingSlipRef === item.reference}
                                onClick={() => downloadSlip(item.reference, 'slip')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] text-white text-xs font-semibold disabled:opacity-60"
                              >
                                {downloadingSlipRef === item.reference ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Download className="w-3 h-3" />
                                )}
                                Slip PDF
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openReceipt(item.reference)}
                              className="text-right space-y-0.5"
                            >
                              <StatusText status={item.status} />
                              <p className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                                {formatNaira(item.amountChargedKobo)}
                              </p>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ===================== TAB: SMARTVARFY VTU SERVICES ===================== */}
          {tab === 'megadata4u' && (
            <CustomerVtuPanel
              walletBalanceKobo={wallet.balanceKobo}
              initialTab={vtuSubTab}
              onGoToWallet={() => setTab('wallet')}
              onGoToAccount={() => setTab('account')}
              onBalanceChanged={loadDashboard}
            />
          )}

          {/* ===================== TAB: NIN VERIFICATION ===================== */}
          {tab === 'nin-verify' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
                </button>
                <p className="text-xs text-slate-600">
                  Balance: <span className="font-mono font-bold text-[#083D1F] tabular-nums">{formatNaira(wallet.balanceKobo)}</span>
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-6">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#083D1F]">NIN Verification</h2>
                  <p className="mt-1 text-sm text-slate-600 max-w-2xl">
                    Verify a National Identification Number (NIN) using your preferred method. Select a slip type, provide the required details, confirm authorization and enter your 4-digit transaction PIN.
                  </p>
                </div>

                {/* Step 1: Method Selector */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-700">1. Choose Verification Method</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {NIN_METHODS.map((m) => {
                      const active = ninMethod === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setNinMethod(m.id);
                            if (m.id === 'demographic') setNinSlip('premium');
                            setNinFields({});
                          }}
                          className={`px-3.5 py-3 rounded-xl text-xs font-semibold border transition-colors min-h-[44px] ${
                            active
                              ? 'bg-[#0D5C2F] text-white border-[#0D5C2F]'
                              : 'bg-white text-slate-800 border-slate-200 hover:border-[#0D5C2F]'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Slip Type Selector */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-700">2. Select Slip Type</p>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {NIN_SLIPS.filter((s) => ninMethod !== 'demographic' || s.id === 'premium').map((s) => {
                      const active = ninSlip === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setNinSlip(s.id)}
                          className={`rounded-xl p-3 border text-left transition-all space-y-2 ${
                            active
                              ? 'bg-[#EEF6F1] border-[#0D5C2F] ring-2 ring-[#0D5C2F]/20 shadow-sm'
                              : 'bg-white border-slate-200 hover:border-[#0D5C2F]/50'
                          }`}
                        >
                          <SlipPreview kind={s.id} />
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-display text-sm font-bold text-[#083D1F]">{s.name}</p>
                            {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D5C2F]" />}
                          </div>
                          <p className="font-mono text-lg font-bold text-[#0D5C2F] tabular-nums">{formatNaira(s.priceKobo)}</p>
                          <p className="text-[11px] font-medium text-slate-600">{s.note}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 3: Details & Transaction PIN Form */}
                <form onSubmit={handleNinVerifySubmit} className="pt-5 border-t border-slate-200 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {ninMethod === 'nin' && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">NIN Number</label>
                        <input
                          type="text"
                          required
                          maxLength={11}
                          inputMode="numeric"
                          placeholder="Enter 11-digit NIN"
                          value={ninFields.nin || ''}
                          onChange={(e) => setNinFields({ nin: e.target.value.replace(/\D/g, '') })}
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none focus:ring-2 focus:ring-[#0D5C2F]/15"
                        />
                      </div>
                    )}
                    {ninMethod === 'phone' && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phone Number</label>
                        <input
                          type="tel"
                          required
                          placeholder="Enter linked phone number"
                          value={ninFields.phone || ''}
                          onChange={(e) => setNinFields({ phone: e.target.value.replace(/[^\d]/g, '') })}
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none focus:ring-2 focus:ring-[#0D5C2F]/15"
                        />
                      </div>
                    )}
                    {ninMethod === 'tracking_id' && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tracking ID</label>
                        <input
                          type="text"
                          required
                          placeholder="Enter Tracking ID"
                          value={ninFields.trackingId || ''}
                          onChange={(e) => setNinFields({ trackingId: e.target.value })}
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none focus:ring-2 focus:ring-[#0D5C2F]/15"
                        />
                      </div>
                    )}
                    {ninMethod === 'demographic' && (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">First Name</label>
                          <input
                            type="text"
                            required
                            placeholder="First name"
                            value={ninFields.firstName || ''}
                            onChange={(e) => setNinFields((p) => ({ ...p, firstName: e.target.value }))}
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-[#0D5C2F] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Last Name</label>
                          <input
                            type="text"
                            required
                            placeholder="Last name"
                            value={ninFields.lastName || ''}
                            onChange={(e) => setNinFields((p) => ({ ...p, lastName: e.target.value }))}
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-[#0D5C2F] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Gender</label>
                          <select
                            required
                            value={ninFields.gender || ''}
                            onChange={(e) => setNinFields((p) => ({ ...p, gender: e.target.value }))}
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-[#0D5C2F] focus:outline-none"
                          >
                            <option value="">Select gender</option>
                            <option value="MALE">Male</option>
                            <option value="FEMALE">Female</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Date of Birth</label>
                          <input
                            type="date"
                            required
                            value={ninFields.dateOfBirth || ''}
                            onChange={(e) => setNinFields((p) => ({ ...p, dateOfBirth: e.target.value }))}
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-[#0D5C2F] focus:outline-none"
                          />
                        </div>
                      </>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Transaction PIN</label>
                      <input
                        type="password"
                        required
                        maxLength={4}
                        inputMode="numeric"
                        placeholder="Enter 4-digit PIN"
                        value={ninPin}
                        onChange={(e) => setNinPin(e.target.value.replace(/\D/g, ''))}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm tracking-widest focus:border-[#0D5C2F] focus:outline-none focus:ring-2 focus:ring-[#0D5C2F]/15"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ninConsent}
                        onChange={(e) => setNinConsent(e.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0D5C2F] focus:ring-[#0D5C2F]"
                      />
                      <span className="font-medium">I confirm that I have obtained authorization from the data owner.</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowConsentModal(true)}
                      className="text-xs font-semibold text-[#0D5C2F] underline hover:text-[#083D1F]"
                    >
                      View full consent text
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={submittingVerify || wallet.balanceKobo < activeSlipPrice}
                    className="px-6 py-3.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white min-h-[48px]"
                  >
                    {submittingVerify
                      ? 'Please wait, verifying...'
                      : wallet.balanceKobo < activeSlipPrice
                        ? 'Insufficient Balance — Fund Wallet'
                        : `Verify NIN (${formatNaira(activeSlipPrice)})`}
                  </button>
                  {feedback && (
                    <div
                      role="status"
                      className={`rounded-xl border px-4 py-3 text-xs font-medium leading-relaxed ${
                        feedback.kind === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : feedback.kind === 'warning'
                            ? 'bg-amber-50 border-amber-200 text-amber-950'
                            : 'bg-red-50 border-red-200 text-red-900'
                      }`}
                    >
                      {feedback.text}
                    </div>
                  )}
                </form>
              </div>

              {/* Recent NIN Verifications Table (matching screenshot columns) */}
              <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                  <h3 className="font-display text-base font-bold text-[#083D1F]">Recent NIN Verifications</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setSuccessHistoryFilter('NIN');
                        setFailedHistoryFilter('NIN');
                      setTab('history');
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-slate-600 hover:bg-slate-700 text-xs font-semibold text-white"
                  >
                    View All
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Slip Type</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Cost (₦)</th>
                        <th className="py-3 px-4 text-right">Download</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ninRecent.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-slate-500 text-xs">
                            No NIN verifications recorded yet.
                          </td>
                        </tr>
                      ) : (
                        ninRecent.map((row) => {
                          const expired = isSlipExpired(row.retentionExpiresAt);
                          return (
                            <tr key={row.reference} className="hover:bg-[#F3F6F4]">
                              <td className="py-3 px-4 font-semibold text-[#083D1F] whitespace-nowrap">
                                {formatSlipLabel(row.slipType)}
                                <span className="block text-[11px] font-mono font-normal text-slate-500">
                                  {row.maskedIdentifier}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <StatusText status={row.status} />
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                                {(row.amountChargedKobo / 100).toFixed(2)}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                {row.status === 'succeeded' && !expired ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={downloadingSlipRef === row.reference}
                                      onClick={() => downloadSlip(row.reference, 'slip')}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-white text-xs font-semibold"
                                    >
                                      {downloadingSlipRef === row.reference ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Download className="w-3.5 h-3.5" />
                                      )}
                                      Slip PDF
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openReceipt(row.reference)}
                                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-[#0D5C2F] text-xs font-semibold text-[#083D1F]"
                                    >
                                      View
                                    </button>
                                  </div>
                                ) : row.status === 'succeeded' && expired ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                                    <Clock className="w-3.5 h-3.5" /> Expired
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openReceipt(row.reference)}
                                    className="text-xs font-medium text-slate-600 hover:underline"
                                  >
                                    Details
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ===================== TAB: NIN VALIDATION ===================== */}
          {tab === 'nin-validation' && (
            <div className="space-y-6">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
              </button>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-6">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#083D1F]">NIN Validation</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Validate an 11-digit NIN for record status, SIM linkage, vNIN, bank updates, or photo errors.
                  </p>
                </div>

                <div className="rounded-xl bg-blue-50 border border-blue-200 p-4 text-xs text-blue-950 leading-relaxed mb-4">
                  <strong className="font-semibold">Processing time:</strong> Validation usually takes 24–48 hours.
                </div>

                <div className="rounded-xl bg-[#EEF6F1] border border-[#C6E0D0] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#083D1F]">Service Cost</p>
                    <p className="text-xs text-slate-600 mt-0.5">Cost depends on the selected validation type.</p>
                  </div>
                  <p className="font-mono text-2xl font-bold text-[#0D5C2F] tabular-nums">
                    {formatNaira(validationService?.priceKobo || 99900)}
                  </p>
                </div>

                <form onSubmit={handleNinValidationSubmit} className="space-y-5">
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-slate-700">Select Validation Type</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {VALIDATION_TYPES.map((vt) => {
                        const active = validationType === vt;
                        return (
                          <button
                            key={vt}
                            type="button"
                            onClick={() => setValidationType(vt)}
                            className={`px-4 py-3 rounded-xl text-left text-xs font-semibold border transition-colors min-h-[44px] ${
                              active
                                ? 'bg-[#0D5C2F] text-white border-[#0D5C2F]'
                                : 'bg-white text-slate-800 border-slate-200 hover:border-[#0D5C2F]'
                            }`}
                          >
                            {vt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">NIN Number</label>
                      <input
                        type="text"
                        required
                        maxLength={11}
                        inputMode="numeric"
                        placeholder="Enter 11-digit NIN"
                        value={valNin}
                        onChange={(e) => setValNin(e.target.value.replace(/\D/g, ''))}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Transaction PIN</label>
                      <input
                        type="password"
                        required
                        maxLength={4}
                        inputMode="numeric"
                        placeholder="Enter 4-digit PIN"
                        value={valPin}
                        onChange={(e) => setValPin(e.target.value.replace(/\D/g, ''))}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm tracking-widest focus:border-[#0D5C2F] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={valConsent}
                        onChange={(e) => setValConsent(e.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0D5C2F] focus:ring-[#0D5C2F]"
                      />
                      <span className="font-medium">I confirm that I have obtained authorization from the data owner.</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowConsentModal(true)}
                      className="text-xs font-semibold text-[#0D5C2F] underline"
                    >
                      View full consent text
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={submittingVerify || wallet.balanceKobo < (validationService?.priceKobo || 99900)}
                    className="px-6 py-3.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white min-h-[48px]"
                  >
                    {submittingVerify
                      ? 'Please wait, verifying...'
                      : wallet.balanceKobo < (validationService?.priceKobo || 99900)
                        ? 'Insufficient Balance — Fund Wallet'
                        : `Submit Validation (${formatNaira(validationService?.priceKobo || 99900)})`}
                  </button>
                  {feedback && (
                    <div
                      role="status"
                      className={`rounded-xl border px-4 py-3 text-xs font-medium leading-relaxed ${
                        feedback.kind === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : feedback.kind === 'warning'
                            ? 'bg-amber-50 border-amber-200 text-amber-950'
                            : 'bg-red-50 border-red-200 text-red-900'
                      }`}
                    >
                      {feedback.text}
                    </div>
                  )}
                </form>
              </div>
            </div>
          )}

          {/* ===================== TAB: NIN PERSONALISATION ===================== */}
          {tab === 'nin-personalisation' && (
            <div className="space-y-6">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
              </button>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#083D1F]">Personalization</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Use this feature to personalize or correct a Tracking ID when your NIN verification result displays “Invalid NIN”. Enter your Tracking ID below. Service Cost:{' '}
                    <span className="font-mono font-bold text-[#083D1F] tabular-nums">
                      {formatNaira(personalisationService?.priceKobo || 23000)}
                    </span>
                  </p>
                </div>

                <div className="rounded-xl bg-blue-50 border border-blue-200 p-4 text-xs text-blue-950 leading-relaxed">
                  <strong className="font-semibold">Processing time:</strong> Personalization requests are usually processed within 24 hours.
                </div>

                <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-2.5 text-xs text-red-900 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                  <p>
                    <strong className="font-semibold">No Refund Policy:</strong> NIN Personalization requests are non-refundable once submitted, including requests that fail or are rejected. Please confirm your Tracking ID before you submit.
                  </p>
                </div>

                <form onSubmit={handlePersonalizationSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tracking ID</label>
                      <input
                        type="text"
                        required
                        placeholder="Enter Tracking ID"
                        value={persTrackingId}
                        onChange={(e) => setPersTrackingId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Transaction PIN</label>
                      <input
                        type="password"
                        required
                        maxLength={4}
                        inputMode="numeric"
                        placeholder="Enter 4-digit PIN"
                        value={persPin}
                        onChange={(e) => setPersPin(e.target.value.replace(/\D/g, ''))}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm tracking-widest focus:border-[#0D5C2F] focus:outline-none"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={persNoRefundAck}
                      onChange={(e) => setPersNoRefundAck(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0D5C2F] focus:ring-[#0D5C2F]"
                    />
                    <span>I understand that this service is non-refundable, even if the request fails or is rejected.</span>
                  </label>

                  <button
                    type="submit"
                    disabled={submittingVerify || wallet.balanceKobo < (personalisationService?.priceKobo || 23000)}
                    className="px-6 py-3.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white min-h-[48px]"
                  >
                    {submittingVerify
                      ? 'Please wait, verifying...'
                      : wallet.balanceKobo < (personalisationService?.priceKobo || 23000)
                        ? 'Insufficient Balance — Fund Wallet'
                        : `Submit (${formatNaira(personalisationService?.priceKobo || 23000)})`}
                  </button>
                  {feedback && (
                    <div
                      role="status"
                      className={`rounded-xl border px-4 py-3 text-xs font-medium leading-relaxed ${
                        feedback.kind === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : feedback.kind === 'warning'
                            ? 'bg-amber-50 border-amber-200 text-amber-950'
                            : 'bg-red-50 border-red-200 text-red-900'
                      }`}
                    >
                      {feedback.text}
                    </div>
                  )}
                </form>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-[#083D1F]">Recent Personalization Requests</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setSuccessHistoryFilter('PERSONALISATION');
                        setFailedHistoryFilter('PERSONALISATION');
                      setTab('history');
                    }}
                    className="text-xs font-semibold text-[#0D5C2F] hover:underline"
                  >
                    View All
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Date &amp; Time</th>
                        <th className="py-3 px-4">Tracking ID</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Download</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {persRecent.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                            No personalisation requests submitted yet.
                          </td>
                        </tr>
                      ) : (
                        persRecent.map((row) => (
                          <tr key={row.reference} className="hover:bg-[#F3F6F4]">
                            <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{formatDateTime(row.createdAt)}</td>
                            <td className="py-3 px-4 font-mono text-xs text-[#083D1F]">{row.maskedIdentifier}</td>
                            <td className="py-3 px-4"><StatusText status={row.status} /></td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                disabled={downloadingSlipRef === row.reference}
                                onClick={() => downloadSlip(row.reference, row.status === 'succeeded' ? 'slip' : 'receipt')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0D5C2F] text-white text-xs font-semibold disabled:opacity-60"
                              >
                                <Download className="w-3 h-3" /> PDF
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ===================== TAB: IPE CLEARANCE ===================== */}
          {tab === 'ipe-clearance' && (
            <div className="space-y-6">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
              </button>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#083D1F]">IPE Clearance</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Submit IPE Clearance using your Tracking ID method. Enter the required details and your transaction PIN.
                  </p>
                  <p className="mt-2 text-sm text-slate-700">
                    Service Cost:{' '}
                    <span className="font-mono font-bold text-[#083D1F] tabular-nums">
                      {formatNaira(ipeService?.priceKobo || 49900)}
                    </span>
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-2.5 text-xs text-amber-950 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <p>
                    <strong className="font-semibold">Important:</strong> IPE Clearance fees are <strong>non-refundable</strong> if the request fails or is rejected. Please confirm your Tracking ID is correct before submitting.
                  </p>
                </div>

                <form onSubmit={handleIpeSubmit} className="space-y-4">
                  <h3 className="font-display text-base font-bold text-[#083D1F]">Submit IPE Clearance</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tracking ID</label>
                      <input
                        type="text"
                        required
                        placeholder="Enter Tracking ID"
                        value={ipeTrackingId}
                        onChange={(e) => setIpeTrackingId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Transaction PIN</label>
                      <input
                        type="password"
                        required
                        maxLength={4}
                        inputMode="numeric"
                        placeholder="Enter 4-digit PIN"
                        value={ipePin}
                        onChange={(e) => setIpePin(e.target.value.replace(/\D/g, ''))}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm tracking-widest focus:border-[#0D5C2F] focus:outline-none"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ipeNoRefundAck}
                      onChange={(e) => setIpeNoRefundAck(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0D5C2F] focus:ring-[#0D5C2F]"
                    />
                    <span>I understand that IPE Clearance fees are non-refundable if this request fails.</span>
                  </label>

                  <button
                    type="submit"
                    disabled={submittingVerify || wallet.balanceKobo < (ipeService?.priceKobo || 49900)}
                    className="px-6 py-3.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white min-h-[48px]"
                  >
                    {submittingVerify
                      ? 'Please wait, verifying...'
                      : wallet.balanceKobo < (ipeService?.priceKobo || 49900)
                        ? 'Insufficient Balance — Fund Wallet'
                        : `Submit (${formatNaira(ipeService?.priceKobo || 49900)})`}
                  </button>
                  {feedback && (
                    <div
                      role="status"
                      className={`rounded-xl border px-4 py-3 text-xs font-medium leading-relaxed ${
                        feedback.kind === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : feedback.kind === 'warning'
                            ? 'bg-amber-50 border-amber-200 text-amber-950'
                            : 'bg-red-50 border-red-200 text-red-900'
                      }`}
                    >
                      {feedback.text}
                    </div>
                  )}
                </form>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-[#083D1F]">Recent IPE Clearance Requests</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setSuccessHistoryFilter('IPE');
                        setFailedHistoryFilter('IPE');
                      setTab('history');
                    }}
                    className="text-xs font-semibold text-[#0D5C2F] hover:underline"
                  >
                    View All
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-[#083D1F]">
                        <th className="py-3 px-4">Date &amp; Time</th>
                        <th className="py-3 px-4">Tracking ID</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Download</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ipeRecent.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                            No IPE Clearance requests submitted yet.
                          </td>
                        </tr>
                      ) : (
                        ipeRecent.map((row) => (
                          <tr key={row.reference} className="hover:bg-[#F3F6F4]">
                            <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{formatDateTime(row.createdAt)}</td>
                            <td className="py-3 px-4 font-mono text-xs text-[#083D1F]">{row.maskedIdentifier}</td>
                            <td className="py-3 px-4"><StatusText status={row.status} /></td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                disabled={downloadingSlipRef === row.reference}
                                onClick={() => downloadSlip(row.reference, row.status === 'succeeded' ? 'slip' : 'receipt')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0D5C2F] text-white text-xs font-semibold disabled:opacity-60"
                              >
                                <Download className="w-3 h-3" /> PDF
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ===================== TAB: BVN / CAC / MODIFICATIONS ===================== */}
          {tab === 'verify' && selectedService && (
            <div className="space-y-6">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
              </button>

              <form onSubmit={handleGenericSubmit} className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-5 max-w-2xl">
                <div className="pb-4 border-b border-slate-200 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">{selectedService.category} Service</p>
                    <h2 className="mt-0.5 font-display text-2xl font-bold text-[#083D1F]">{selectedService.name}</h2>
                    <p className="mt-1 text-xs text-slate-600">{selectedService.description}</p>
                  </div>
                  <p className="font-mono text-xl font-bold text-[#0D5C2F] tabular-nums whitespace-nowrap">
                    {formatNaira(selectedService.priceKobo)}
                  </p>
                </div>

                {selectedService.code === 'bvn_verify' && (
                  <div className="space-y-2.5">
                    <label className="block text-xs font-semibold text-slate-700">BVN Slip Type</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {([
                        { id: 'standard' as const, label: 'Standard Slip', note: 'Clean standard BVN report layout.' },
                        { id: 'premium' as const, label: 'Premium Slip', note: 'Enhanced layout with QR-style verification area.' },
                      ]).map((slip) => {
                        const active = bvnSlip === slip.id;
                        return (
                          <button
                            key={slip.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setBvnSlip(slip.id)}
                            className={`rounded-xl border p-3 text-left transition-all space-y-2 ${
                              active ? 'border-[#0D5C2F] bg-[#EEF6F1] ring-2 ring-[#0D5C2F]/20' : 'border-slate-200 bg-white hover:border-[#0D5C2F]/50'
                            }`}
                          >
                            <SlipPreview kind={slip.id === 'standard' ? 'bvn-standard' : 'bvn-premium'} />
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-[#083D1F]">{slip.label}</span>
                              {active && <CheckCircle2 className="h-4 w-4 text-[#0D5C2F]" />}
                            </div>
                            <p className="text-[11px] text-slate-600">{slip.note}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {selectedService.inputFieldsJson.map((field) => (
                  <div key={field.name}>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {field.label} {field.required && <span className="text-red-600">*</span>}
                    </label>
                    <input
                      type={field.type || 'text'}
                      required={field.required}
                      placeholder={field.placeholder}
                      value={formFields[field.name] || ''}
                      onChange={(e) => setFormFields((prev) => ({ ...prev, [field.name]: e.target.value }))}
                      className={`w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-[#0D5C2F] focus:outline-none ${
                        field.sensitive ? 'font-mono tracking-wide' : ''
                      }`}
                    />
                    {field.helpText && <p className="mt-1 text-xs text-slate-500">{field.helpText}</p>}
                  </div>
                ))}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Transaction PIN</label>
                  <input
                    type="password"
                    required
                    maxLength={4}
                    inputMode="numeric"
                    placeholder="Enter 4-digit PIN"
                    value={genericPin}
                    onChange={(e) => setGenericPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm tracking-widest focus:border-[#0D5C2F] focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={genericConsent}
                      onChange={(e) => setGenericConsent(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0D5C2F] focus:ring-[#0D5C2F]"
                    />
                    <span className="font-medium">I confirm that I have obtained authorization from the data owner.</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowConsentModal(true)}
                    className="text-xs font-semibold text-[#0D5C2F] underline"
                  >
                    View full consent text
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submittingVerify || wallet.balanceKobo < selectedService.priceKobo}
                  className="px-6 py-3.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white min-h-[48px]"
                >
                  {submittingVerify
                    ? 'Please wait, verifying...'
                    : wallet.balanceKobo < selectedService.priceKobo
                      ? 'Insufficient Balance — Fund Wallet'
                      : `Submit (${formatNaira(selectedService.priceKobo)})`}
                </button>
                {feedback && (
                  <div
                    role="status"
                    className={`rounded-xl border px-4 py-3 text-xs font-medium leading-relaxed ${
                      feedback.kind === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : feedback.kind === 'warning'
                          ? 'bg-amber-50 border-amber-200 text-amber-950'
                          : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}
              </form>
            </div>
          )}

          {/* ===================== TAB: HISTORY & RECEIPTS ===================== */}
          {tab === 'history' && (
            <div className="space-y-8">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>

              <div role="tablist" aria-label="Verification history status" className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-100 p-1.5">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeHistorySection === 'successful'}
                  onClick={() => setActiveHistorySection('successful')}
                  className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition-colors ${activeHistorySection === 'successful' ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-200' : 'text-slate-600 hover:bg-white/70'}`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Successful
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs tabular-nums text-emerald-800">{history.filter((item) => item.status === 'succeeded').length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeHistorySection === 'failed'}
                  onClick={() => setActiveHistorySection('failed')}
                  className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition-colors ${activeHistorySection === 'failed' ? 'bg-white text-red-700 shadow-sm ring-1 ring-red-200' : 'text-slate-600 hover:bg-white/70'}`}
                >
                  <AlertTriangle className="h-4 w-4" />
                  Failed
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs tabular-nums text-red-700">{history.filter((item) => item.status === 'failed').length}</span>
                </button>
              </div>
              {renderHistorySection(activeHistorySection)}
            </div>
          )}

          {/* ===================== TAB: WALLET & FUNDING (PAYSTACK ONLY) ===================== */}
          {tab === 'wallet' && (
            <div className="space-y-6">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-[#0D5C2F] text-white p-5">
                  <p className="text-xs text-emerald-100">Available Balance</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums">{formatNaira(wallet.balanceKobo)}</p>
                </div>
                <div className="rounded-2xl bg-white border border-slate-200 p-5">
                  <p className="text-xs text-slate-500">Total Funded</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-[#0D5C2F] tabular-nums">{formatNaira(wallet.totalFundedKobo)}</p>
                </div>
                <div className="rounded-2xl bg-white border border-slate-200 p-5">
                  <p className="text-xs text-slate-500">Total Verification Spend</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-[#083D1F] tabular-nums">{formatNaira(wallet.totalSpentKobo)}</p>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#083D1F]">Dedicated Bank Transfer Account</h2>
                  <p className="mt-1 text-xs text-slate-600">Request a personal bank account for wallet deposits. Transfer directly from any bank; SmartVarfy credits your wallet only after Paystack confirms the transfer.</p>
                </div>
                {dedicatedAccount?.status === 'active' && dedicatedAccount.accountNumber ? (
                  <div className="rounded-xl bg-[#EEF6F1] border border-[#C6E0D0] p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#083D1F]">Your dedicated transfer account</p>
                        <p className="text-xs text-slate-600">{dedicatedAccount.bankName || 'Bank'} · {dedicatedAccount.accountName || 'Account name'}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyDvaAccount(dedicatedAccount.accountNumber!)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D5C2F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0A4B26]"
                      >
                        {dvaCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {dvaCopied ? 'Copied' : 'Copy Account'}
                      </button>
                    </div>
                    <p className="font-mono text-2xl font-bold tracking-wide text-[#083D1F]">{dedicatedAccount.accountNumber}</p>
                    <p className="text-[11px] text-slate-600">Transfer to this account from any bank app anytime to fund your wallet automatically.</p>
                  </div>
                ) : dedicatedAccount?.status === 'pending' ? (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
                    <span>Your virtual account is pending Paystack confirmation. Please do not submit another request.</span>
                    <button
                      type="button"
                      onClick={() => loadWallet()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Refresh Status
                    </button>
                  </div>
                ) : (
                  <>
                    {gatewayMode !== 'live_configured' ? (
                      <p className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">Dedicated accounts require an enabled live Paystack account. Sandbox mode cannot issue real bank account numbers.</p>
                    ) : (
                      <form onSubmit={handleRequestDedicatedAccount} className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Receiving bank</label>
                            <select required value={dvaBankSlug} onChange={(e) => setDvaBankSlug(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm">
                              <option value="">Select available bank</option>
                              {dvaProviders.map((provider) => <option key={provider.slug} value={provider.slug}>{provider.name}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">BVN (11 digits, not NIN)</label>
                            <input required inputMode="numeric" maxLength={11} value={dvaBvn} onChange={(e) => setDvaBvn(e.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="Enter your 11-digit BVN" className="w-full rounded-xl border border-slate-300 px-3 py-3 font-mono text-sm" />
                          </div>
                        </div>
                        <details className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                          <summary className="cursor-pointer text-xs font-semibold text-slate-700">
                            Optional: Linked bank account &amp; bank code (only if Paystack requires it)
                          </summary>
                          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Linked bank account number</label>
                              <input inputMode="numeric" maxLength={10} value={dvaLinkedAccount} onChange={(e) => setDvaLinkedAccount(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit account" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm" />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Bank code</label>
                              <input inputMode="numeric" maxLength={10} value={dvaBankCode} onChange={(e) => setDvaBankCode(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="Linked bank code" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm" />
                            </div>
                          </div>
                        </details>
                        <label className="flex items-start gap-2 text-xs text-slate-700">
                          <input type="checkbox" checked={dvaConsent} onChange={(e) => setDvaConsent(e.target.checked)} className="mt-0.5" />
                          <span>I authorize SmartVarfy to send my BVN securely to Paystack to verify my identity and generate a dedicated virtual account. SmartVarfy does not store my BVN or linked bank account number.</span>
                        </label>
                        <button type="submit" disabled={dvaLoading || !dvaBankSlug} className="px-5 py-3 rounded-xl bg-[#0D5C2F] text-white text-sm font-semibold disabled:opacity-60 hover:bg-[#0A4B26]">
                          {dvaLoading ? 'Generating account…' : 'Generate Virtual Account'}
                        </button>
                      </form>
                    )}
                  </>
                )}
                {dedicatedAccount?.status === 'failed' && dedicatedAccount.failureReason && (
                  <p className="text-xs text-red-700">{dedicatedAccount.failureReason}</p>
                )}
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#083D1F]">Fund Wallet with Paystack</h2>
                    <p className="mt-1 text-xs text-slate-600">
                      Payments are processed exclusively via Paystack ·{' '}
                      {gatewayKeyNeedsResave
                        ? 'Paystack Secret Key needs re-saving after server restart.'
                        : gatewayMode === 'sandbox_test'
                          ? 'Sandbox mode active until a Paystack Secret Key is saved.'
                          : 'Live Paystack checkout and automatic server verification active.'}
                    </p>
                  </div>
                  <CreditCard className="w-5 h-5 text-[#0D5C2F]" />
                </div>

                {gatewayKeyNeedsResave && (
                  <div className="mt-4 rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-900">
                    <p className="font-bold">Paystack Key Needs Re-Saving to Credit Pending Deposits</p>
                    <p className="mt-1">
                      Because <span className="font-mono font-semibold">ENCRYPTION_KEY</span> is not set in <strong>Settings → Secrets</strong>, the saved Paystack Secret Key could not be read after the server restarted. Add <span className="font-mono font-semibold">ENCRYPTION_KEY</span> and <span className="font-mono font-semibold">PAYSTACK_SECRET_KEY</span> in <strong>Settings → Secrets</strong> (or re-save the key in Admin Console → API Management), then click <strong>Verify &amp; Credit</strong> on your pending deposit below.
                    </p>
                  </div>
                )}

                <form onSubmit={handleInitFunding} className="mt-5 flex flex-col sm:flex-row gap-3">
                  <input
                    type="number"
                    min={500}
                    max={5000000}
                    step={100}
                    required
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    placeholder="Amount in NGN (min 500)"
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={fundingLoading}
                    className="px-6 py-3 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-sm font-semibold text-white whitespace-nowrap min-h-[48px]"
                  >
                    {fundingLoading
                      ? 'Initializing…'
                      : gatewayMode === 'live_configured'
                        ? 'Pay with Paystack'
                        : 'Initialize Sandbox Deposit'}
                  </button>
                </form>

                {pendingPaymentRef && (gatewayMode === 'live_configured' || gatewayKeyNeedsResave) && (
                  <div className="mt-4 rounded-xl bg-[#EEF6F1] border border-[#C6E0D0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-[#083D1F]">
                      <p className="font-semibold">Paystack Deposit Pending Confirmation</p>
                      <p className="mt-0.5 text-slate-700">Your reference code has been sent to your Notification Bell. After completing payment on Paystack, tap Verify Payment to credit your wallet.</p>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      {isAllowedPaystackUrl(paystackCheckoutUrl) && (
                        <a
                          href={paystackCheckoutUrl}
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#0D5C2F] text-white text-xs font-semibold"
                        >
                          Continue to Paystack
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleVerifyPaystack(pendingPaymentRef)}
                        disabled={fundingLoading}
                        className="px-4 py-2 rounded-lg bg-[#083D1F] text-white text-xs font-semibold"
                      >
                        Verify Payment
                      </button>
                    </div>
                  </div>
                )}

                {pendingPaymentRef && gatewayMode === 'sandbox_test' && (
                  <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-amber-900">
                      <p className="font-semibold">Sandbox Deposit Pending</p>
                      <p className="mt-0.5">Your reference code has been sent to your Notification Bell.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleConfirmSandboxPayment(pendingPaymentRef)}
                      disabled={fundingLoading}
                      className="px-4 py-2 rounded-lg bg-[#0D5C2F] text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Confirm Sandbox Deposit
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200">
                    <h3 className="font-display text-sm font-bold text-[#083D1F]">Wallet Ledger</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <th className="py-2.5 px-4">Reference / Description</th>
                          <th className="py-2.5 px-4 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {walletTx.length === 0 ? (
                          <tr><td colSpan={2} className="py-6 px-4 text-center text-slate-500">No ledger entries yet.</td></tr>
                        ) : walletTx.map((tx) => (
                          <tr key={tx.reference}>
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#083D1F]">{tx.description}</p>
                              <p className="font-mono text-[11px] text-slate-500">{tx.reference} · {formatDateTime(tx.createdAt)}</p>
                            </td>
                            <td className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${tx.type === 'debit' ? 'text-slate-900' : 'text-[#0D5C2F]'}`}>
                              {tx.type === 'debit' ? '−' : '+'}{formatNaira(tx.amountKobo)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#083D1F]">Funding History</h3>
                    {payments.some((p) => p.status === 'pending' && p.gateway === 'paystack') && (
                      <button
                        type="button"
                        disabled={fundingLoading}
                        onClick={() => handleReconcilePendingPaystack(false)}
                        className="text-xs font-semibold text-[#0D5C2F] hover:underline disabled:opacity-60"
                      >
                        Check Pending Deposits
                      </button>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <th className="py-2.5 px-4">Reference</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {payments.length === 0 ? (
                          <tr><td colSpan={3} className="py-6 px-4 text-center text-slate-500">No deposits initialized yet.</td></tr>
                        ) : payments.map((pay) => (
                          <tr key={pay.reference}>
                            <td className="py-3 px-4">
                              <p className={pay.status === 'pending' ? 'font-medium text-[#083D1F]' : 'font-mono text-[#083D1F]'}>
                                {pay.status === 'pending' ? 'Reference in Notification Bell' : pay.reference}
                              </p>
                              <p className="text-[11px] text-slate-500 capitalize">{pay.gateway}</p>
                            </td>
                            <td className="py-3 px-4">
                              <StatusText status={pay.status} />
                              {pay.status === 'pending' && pay.gateway === 'paystack' && (
                                <button
                                  type="button"
                                  disabled={fundingLoading}
                                  onClick={() => handleVerifyPaystack(pay.reference)}
                                  className="block mt-1 px-2.5 py-1 rounded-md bg-[#0D5C2F] text-white text-[11px] font-semibold hover:bg-[#0A4B26] disabled:opacity-60"
                                >
                                  Verify &amp; Credit
                                </button>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                              {formatNaira(pay.amountKobo)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===================== TAB: ACCOUNT & TRANSACTION PIN ===================== */}
          {tab === 'account' && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Transaction PIN Card */}
              <form onSubmit={handleSavePin} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#083D1F]">
                      {user.hasTransactionPin ? 'Change Transaction PIN' : 'Create 4-Digit Transaction PIN'}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Required for every NIN, BVN, Validation, Personalization, and IPE Clearance request. Stored securely using scrypt hashing.
                    </p>
                  </div>
                  <KeyRound className="w-5 h-5 text-[#0D5C2F] shrink-0" />
                </div>

                {user.hasTransactionPin && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Current 4-Digit PIN (or use password below)</label>
                    <input
                      type="password"
                      maxLength={4}
                      inputMode="numeric"
                      placeholder="Current PIN"
                      value={pinForm.currentPin}
                      onChange={(e) => setPinForm((p) => ({ ...p, currentPin: e.target.value.replace(/\D/g, '') }))}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm tracking-widest"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {user.hasTransactionPin ? 'Account Password (if you forgot current PIN)' : 'Confirm Account Password'}
                  </label>
                  <input
                    type="password"
                    required={!user.hasTransactionPin}
                    placeholder="Enter your account password"
                    value={pinForm.currentPassword}
                    onChange={(e) => setPinForm((p) => ({ ...p, currentPassword: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">New 4-Digit PIN</label>
                    <input
                      type="password"
                      required
                      maxLength={4}
                      inputMode="numeric"
                      placeholder="••••"
                      value={pinForm.newPin}
                      onChange={(e) => setPinForm((p) => ({ ...p, newPin: e.target.value.replace(/\D/g, '') }))}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm tracking-widest"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm PIN</label>
                    <input
                      type="password"
                      required
                      maxLength={4}
                      inputMode="numeric"
                      placeholder="••••"
                      value={pinForm.confirmPin}
                      onChange={(e) => setPinForm((p) => ({ ...p, confirmPin: e.target.value.replace(/\D/g, '') }))}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm tracking-widest"
                    />
                  </div>
                </div>

                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#0D5C2F] hover:bg-[#0A4B26] text-white text-xs font-semibold min-h-[42px]">
                  {user.hasTransactionPin ? 'Update Transaction PIN' : 'Save Transaction PIN'}
                </button>
              </form>

              {/* Profile Card */}
              <form onSubmit={handleSaveProfile} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-[#083D1F]">My Profile</h2>
                <div className="flex items-center gap-4">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-emerald-100 bg-emerald-50 flex items-center justify-center">
                    {profileForm.profilePictureDataUrl ? (
                      <img src={profileForm.profilePictureDataUrl} alt="Profile picture preview" className="h-full w-full object-cover" />
                    ) : (
                      <User className="h-8 w-8 text-[#0D5C2F]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">Profile Picture</label>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 500 * 1024) {
                        setFeedback({ kind: 'error', text: 'Choose a JPG, PNG, or WebP image under 500 KB.' });
                        e.target.value = '';
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') setProfileForm((p) => ({ ...p, profilePictureDataUrl: reader.result as string }));
                      };
                      reader.onerror = () => setFeedback({ kind: 'error', text: 'Could not read this image. Please try another file.' });
                      reader.readAsDataURL(file);
                    }} className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#0D5C2F]" />
                    <p className="text-[11px] text-slate-500">JPG, PNG, or WebP · Maximum 500 KB</p>
                    {profileForm.profilePictureDataUrl && <button type="button" onClick={() => setProfileForm((p) => ({ ...p, profilePictureDataUrl: '' }))} className="text-xs font-semibold text-red-700 hover:underline">Remove picture</button>}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={profileForm.fullName}
                    onChange={(e) => setProfileForm((p) => ({ ...p, fullName: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business Name</label>
                  <input
                    type="text"
                    value={profileForm.companyName}
                    onChange={(e) => setProfileForm((p) => ({ ...p, companyName: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#083D1F] text-white text-xs font-semibold min-h-[42px]">
                  Save Profile
                </button>
              </form>

              {/* Email Verification */}
              <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#083D1F]">Email Verification</h2>
                  {user.emailVerified ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D5C2F]">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-amber-700">Pending</span>
                  )}
                </div>
                {!user.emailVerified && (
                  <>
                    <button type="button" onClick={handleRequestOtp} className="text-xs font-semibold text-[#0D5C2F] hover:underline">
                      Send verification code &amp; link
                    </button>
                    {(previewOtp || previewVerifyUrl) && (
                      <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5 space-y-1.5">
                        {previewOtp && (
                          <p>
                            Preview code (SMTP not configured): <span className="font-mono font-semibold">{previewOtp}</span>
                          </p>
                        )}
                        {previewVerifyUrl && (
                          <p>
                            <a
                              href={previewVerifyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-[#0D5C2F] underline"
                            >
                              Click here to verify email directly
                            </a>
                          </p>
                        )}
                      </div>
                    )}
                    <form onSubmit={handleVerifyOtp} className="flex gap-2">
                      <input
                        type="text"
                        maxLength={6}
                        required
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value)}
                        placeholder="6-digit code"
                        className="flex-1 rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                      />
                      <button type="submit" className="px-4 py-2 rounded-xl bg-[#0D5C2F] text-white text-xs font-semibold">
                        Verify
                      </button>
                    </form>
                  </>
                )}
              </div>

              {/* Password Change */}
              <form onSubmit={handleChangePassword} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
                <h2 className="font-display text-base font-bold text-[#083D1F]">Change Password</h2>
                <input
                  type="password"
                  required
                  placeholder="Current password"
                  value={pwForm.currentPassword}
                  onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="New password (min 8 chars)"
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#083D1F] text-white text-xs font-semibold min-h-[42px]">
                  Update Password
                </button>
              </form>

              {/* Notifications */}
              <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-[#083D1F]">Notifications ({unreadCount} unread)</h2>
                  {unreadCount > 0 && (
                    <button type="button" onClick={handleMarkNotificationsRead} className="text-xs font-semibold text-[#0D5C2F] hover:underline">
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="divide-y divide-slate-100">
                  {bellNotifications.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">No deposit notifications or admin messages yet.</p>
                  ) : bellNotifications.map((n) => (
                    <div key={n.id} className={`px-5 py-3.5 ${n.isRead ? 'bg-white' : 'bg-[#EEF6F1]/60'}`}>
                      <div className="flex items-start justify-between gap-4">
                        <p className="text-sm font-semibold text-[#083D1F]">{n.title}</p>
                        <span className="text-xs text-slate-500 whitespace-nowrap">{formatDateTime(n.createdAt)}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            </div>
          )}

          {/* ===================== TAB: DEVELOPER API ===================== */}
          {tab === 'developer-api' && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C2F] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              <DeveloperApiPanel />
            </div>
          )}
        </main>

        {/* Compact Mobile Bottom Thumb Navigation */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 grid grid-cols-5 h-16">
          {([
            { id: 'overview', label: 'Home', icon: <LayoutDashboard className="w-5 h-5" /> },
            { id: 'megadata4u', label: 'VTU', icon: <Smartphone className="w-5 h-5" /> },
            { id: 'nin-verify', label: 'Verify', icon: <IdCard className="w-5 h-5" /> },
            { id: 'wallet', label: 'Wallet', icon: <Wallet className="w-5 h-5" /> },
            { id: 'account', label: 'Account', icon: <User className="w-5 h-5" /> },
          ] as const).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  active ? 'text-[#0D5C2F]' : 'text-slate-500'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {activeReceipt && <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />}
      {showConsentModal && <ConsentNoticeModal onClose={() => setShowConsentModal(false)} />}
    </div>
  );
};

interface ServiceTileProps {
  icon?: React.ReactNode;
  imageSrc?: string;
  imageAlt?: string;
  imageVariant?: 'icon' | 'card';
  label: string;
  sub?: string;
  onClick: () => void;
}

const ServiceTile: React.FC<ServiceTileProps> = ({
  icon,
  imageSrc,
  imageAlt,
  imageVariant = 'icon',
  label,
  sub,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="group rounded-xl bg-[#F3F6F4] hover:bg-[#EEF6F1] border border-slate-200 hover:border-[#0D5C2F] p-2.5 sm:p-3 flex flex-col items-center justify-center text-center gap-1.5 transition-colors min-h-[100px] sm:min-h-[108px]"
  >
    {imageSrc ? (
      <span
        className={`bg-white border border-slate-200 group-hover:border-[#0D5C2F] flex items-center justify-center overflow-hidden shadow-xs transition-colors ${
          imageVariant === 'card'
            ? 'w-16 h-11 sm:w-[72px] sm:h-12 rounded-lg p-0.5'
            : 'w-11 h-11 sm:w-12 sm:h-12 rounded-xl p-1'
        }`}
      >
        <img
          src={imageSrc}
          alt={imageAlt || label}
          className="w-full h-full object-contain"
          loading="lazy"
        />
      </span>
    ) : (
      <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white border border-slate-200 group-hover:border-[#0D5C2F] flex items-center justify-center text-[#0D5C2F] transition-colors">
        {icon}
      </span>
    )}
    <span className="font-display text-[11px] sm:text-xs font-semibold text-[#083D1F] leading-tight line-clamp-2">{label}</span>
    {sub && <span className="text-[10px] text-slate-500 font-medium leading-tight line-clamp-1">{sub}</span>}
  </button>
);
