import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  FileCheck2,
  Lock,
  Mail,
  Menu,
  Phone,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark.tsx';
import { AndroidDownloadButton } from '../components/AndroidDownloadButton.tsx';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';
import { formatNaira } from '../lib/api.ts';
import type { VerificationServiceItem } from '../lib/types.ts';

interface LandingPageProps {
  services: VerificationServiceItem[];
  isMockMode: boolean;
  onNavigateAuth: (mode: 'login' | 'register' | 'claim-admin') => void;
  canClaimInitialAdmin: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  onOpenDashboard: () => void;
}

const FAQS = [
  {
    q: 'Are full NIN or BVN numbers stored in your database?',
    a: 'No. Every identifier is masked immediately (for example *******4821) and replaced with a keyed cryptographic hash for duplicate checks. Application and API logs automatically redact 11-digit numbers and credentials.',
  },
  {
    q: 'How does wallet funding work?',
    a: 'Customers fund their NGN wallet directly through Paystack. Wallet credit is applied only after Paystack transaction verification or a signed server-side webhook confirms the exact payment inside a locked database transaction.',
  },
  {
    q: 'What happens if a verification fails or times out?',
    a: 'If the identity provider returns a confirmed failure, the verification charge is refunded automatically to your wallet with a unique reference. If a network timeout leaves the result unknown, the request pauses for status reconciliation so you are never double-charged.',
  },
  {
    q: 'Can I use the same account on Android and desktop?',
    a: 'Yes. The web platform is an installable Progressive Web App (PWA) and shares the exact same Express/PostgreSQL backend, authentication, wallet balance, and receipt history with the Capacitor Android application.',
  },
  {
    q: 'Is my identity provider API key exposed to browsers or the APK?',
    a: 'Never. All verification services route through a single backend integration module reading encrypted credentials from server environment variables or the protected admin configuration table.',
  },
];

const HOW_STEPS = [
  {
    num: '01',
    title: 'Create Account & Fund Wallet',
    desc: 'Register your individual or business account, verify your contact details, and deposit NGN into your dedicated wallet.',
  },
  {
    num: '02',
    title: 'Select Service & Confirm Authorization',
    desc: 'Pick an authorized NIN, BVN, or CAC service, enter the required details, and confirm authorization from the data owner with your 4-digit PIN.',
  },
  {
    num: '03',
    title: 'Server-Side Adapter Processing',
    desc: 'Our backend validates input, reserves the fee atomically with an idempotency key, and calls the centralized identity API.',
  },
  {
    num: '04',
    title: 'Authorized Result & Receipt',
    desc: 'Inspect the masked confirmation status immediately and print or export a structured receipt for compliance records.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  services,
  isMockMode,
  onNavigateAuth,
  canClaimInitialAdmin,
  isAuthenticated,
  isAdmin,
  onOpenDashboard,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const ninServices = services.filter((s) => s.category === 'NIN');
  const bvnServices = services.filter((s) => s.category === 'BVN');
  const businessAndModServices = services.filter(
    (s) => s.category === 'CAC' || s.category === 'MODIFICATION' || s.category === 'OTHER',
  );

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#083D1F]">
      {/* Strictly 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#083D1F]/95 backdrop-blur border-b border-white/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="shrink-0">
            <BrandMark tone="dark" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#services" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Services</a>
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">How It Works</a>
            <a href="#pricing" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Pricing</a>
            <a href="#security" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Security</a>
            <a href="#faq" className="hover:text-white transition-colors whitespace-nowrap shrink-0">FAQ</a>
          </nav>

          <div className="hidden md:flex items-center gap-4 shrink-0">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#059669] hover:bg-[#047857] text-white transition-colors whitespace-nowrap shrink-0"
              >
                {isAdmin ? 'Open Admin Console' : 'Open Dashboard'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateAuth('register')}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#059669] hover:bg-[#047857] text-white transition-colors whitespace-nowrap shrink-0"
              >
                Create Account
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 text-slate-200 hover:text-white"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-[#083D1F] border-t border-white/10 px-4 py-4 space-y-3">
            <a href="#services" onClick={() => setMobileMenuOpen(false)} className="block py-1.5 text-sm text-slate-200">Services</a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="block py-1.5 text-sm text-slate-200">How It Works</a>
            <a href="#pricing" onClick={() => setMobileMenuOpen(false)} className="block py-1.5 text-sm text-slate-200">Pricing</a>
            <a href="#security" onClick={() => setMobileMenuOpen(false)} className="block py-1.5 text-sm text-slate-200">Security</a>
            <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="block py-1.5 text-sm text-slate-200">FAQ</a>
            <div className="pt-3 border-t border-white/10 flex flex-col gap-2.5">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => { setMobileMenuOpen(false); onOpenDashboard(); }}
                  className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#059669] text-white"
                >
                  Open Dashboard
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => { setMobileMenuOpen(false); onNavigateAuth('register'); }}
                    className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#059669] text-white"
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMobileMenuOpen(false); onNavigateAuth('login'); }}
                    className="w-full py-2.5 text-sm font-medium rounded-lg border border-white/20 text-white"
                  >
                    Sign In
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="top" className="relative bg-[#083D1F] text-white overflow-hidden">
        <img
          src="/src/assets/images/hero_lagos_fintech_1797865255272.jpg"
          alt="Modern financial district towers in Lagos at twilight"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#062D17] via-[#083D1F]/90 to-[#0D5C2F]/60" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-32">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-emerald-400">
              Nigerian Identity Verification · NIN &amp; BVN Infrastructure
            </p>
            <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold leading-[1.08] tracking-tight text-balance">
              Verify NIN and BVN identities with bank-grade control
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              A unified web, PWA, and Android verification platform built for Nigerian businesses and compliance teams. Fund your NGN wallet, run consent-backed identity checks, and issue masked receipts from one protected backend.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={onOpenDashboard}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-[#059669] hover:bg-[#047857] text-white transition-colors"
                >
                  {isAdmin ? 'Open Admin Console' : 'Go to Customer Dashboard'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigateAuth('register')}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-[#059669] hover:bg-[#047857] text-white transition-colors"
                  >
                    Create Account
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateAuth('login')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-lg border border-white/25 text-white hover:bg-white/10 transition-colors"
                  >
                    Sign In
                  </button>
                </>
              )}
              <AndroidDownloadButton variant="dark" />
              <PWAInstallButton variant="dark" />
            </div>

            {isMockMode && (
              <p className="mt-6 text-xs text-amber-300/95">
                Current integration state: Mock testing mode active until provider API documentation and credentials are connected in the Admin Console.
              </p>
            )}
          </div>
        </div>

        {/* Full-width structural fact bar below hero copy */}
        <div className="relative border-t border-white/10 bg-[#062D17]/80">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
            <div>
              <p className="font-mono text-base font-semibold text-white">ID &amp; Virtual Purchases</p>
              <p className="mt-0.5 text-xs text-slate-400">NIN, BVN, Data, Airtime &amp; Bills</p>
            </div>
            <div>
              <p className="font-mono text-base font-semibold text-white">NDPC-Aligned</p>
              <p className="mt-0.5 text-xs text-slate-400">Masked IDs &amp; encrypted results</p>
            </div>
            <div>
              <p className="font-mono text-base font-semibold text-white">Atomic NGN Wallet</p>
              <p className="mt-0.5 text-xs text-slate-400">Webhook-verified deposits</p>
            </div>
            <div>
              <p className="font-mono text-base font-semibold text-white">Developer API v1</p>
              <p className="mt-0.5 text-xs text-slate-400">Web, PWA, Android &amp; REST</p>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Services Section */}
      <section id="services" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-emerald-700">Verification Capabilities</p>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B172A] text-balance">
            Built around your identity verification API
          </h2>
          <p className="mt-3 text-slate-600 leading-relaxed">
            Every enabled service below is dynamically loaded from PostgreSQL and routed through a single server-side integration module. Administrators can adjust pricing or enable additional provider capabilities without redeploying the frontend.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 rounded-xl overflow-hidden bg-[#0B172A] flex flex-col">
            <img
              src="/src/assets/images/nin_compliance_desk_1797865257450.jpg"
              alt="Nigerian financial compliance officer verifying customer records"
              referrerPolicy="no-referrer"
              className="w-full h-64 lg:h-full object-cover object-top"
            />
          </div>

          <div className="lg:col-span-7 divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white">
            <div className="p-6 sm:p-8">
              <p className="text-xs font-medium text-slate-500">01. National Identification Number</p>
              <h3 className="mt-1 font-display text-xl font-bold text-[#0B172A]">NIN Verification Services</h3>
              <p className="mt-2 text-sm text-slate-600">
                Confirm 11-digit National Identification Numbers and cross-check submitted names and dates of birth against authorized provider responses.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-700">
                {ninServices.map((s) => (
                  <li key={s.code} className="flex items-center justify-between gap-4 py-1.5 border-b border-slate-100 last:border-b-0">
                    <span className="font-medium text-slate-900">{s.name}</span>
                    <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatNaira(s.priceKobo)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-6 sm:p-8">
              <p className="text-xs font-medium text-slate-500">02. Bank Verification Number</p>
              <h3 className="mt-1 font-display text-xl font-bold text-[#0B172A]">BVN Verification Services</h3>
              <p className="mt-2 text-sm text-slate-600">
                Validate 11-digit Bank Verification Numbers for fintech onboarding, lending checks, and fraud prevention with full consent logging.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-700">
                {bvnServices.map((s) => (
                  <li key={s.code} className="flex items-center justify-between gap-4 py-1.5 border-b border-slate-100 last:border-b-0">
                    <span className="font-medium text-slate-900">{s.name}</span>
                    <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatNaira(s.priceKobo)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {businessAndModServices.length > 0 && (
              <div className="p-6 sm:p-8">
                <p className="text-xs font-medium text-slate-500">03. Business KYC, Modifications &amp; Developer API</p>
                <h3 className="mt-1 font-display text-xl font-bold text-[#0B172A]">CAC, Modification &amp; Extensible Services</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Run Corporate Affairs Commission lookups, submit authorized record modification requests, or integrate programmatically through your customer <span className="font-mono text-xs">/api/v1</span> keys.
                </p>
                <ul className="mt-4 space-y-2 text-sm text-slate-700">
                  {businessAndModServices.map((s) => (
                    <li key={s.code} className="flex items-center justify-between gap-4 py-1.5 border-b border-slate-100 last:border-b-0">
                      <span className="font-medium text-slate-900">{s.name}</span>
                      <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatNaira(s.priceKobo)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="p-6 sm:p-8">
              <p className="text-xs font-medium text-slate-500">04. Data, Airtime &amp; Bill Payments</p>
              <h3 className="mt-1 font-display text-xl font-bold text-[#0B172A]">Virtual Purchases</h3>
              <p className="mt-2 text-sm text-slate-600">
                Purchase everyday digital utilities directly from your SmartVarfy wallet with 4-digit PIN protection and automatic refunds on failed orders.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-700">
                <li className="flex items-center justify-between gap-4 py-1.5 border-b border-slate-100">
                  <span className="font-medium text-slate-900">Data Bundles</span>
                  <span className="text-xs font-semibold text-emerald-700">MTN · Airtel · Glo · 9mobile</span>
                </li>
                <li className="flex items-center justify-between gap-4 py-1.5 border-b border-slate-100">
                  <span className="font-medium text-slate-900">Airtime Top-up (VTU)</span>
                  <span className="text-xs font-semibold text-emerald-700">From ₦50</span>
                </li>
                <li className="flex items-center justify-between gap-4 py-1.5 border-b border-slate-100">
                  <span className="font-medium text-slate-900">Cable TV Subscriptions</span>
                  <span className="text-xs font-semibold text-emerald-700">GOtv · DStv · Startimes</span>
                </li>
                <li className="flex items-center justify-between gap-4 py-1.5 border-b border-slate-100">
                  <span className="font-medium text-slate-900">Electricity Bill Payments</span>
                  <span className="text-xs font-semibold text-emerald-700">Prepaid &amp; Postpaid</span>
                </li>
                <li className="flex items-center justify-between gap-4 py-1.5">
                  <span className="font-medium text-slate-900">Exam Result Checker PINs</span>
                  <span className="text-xs font-semibold text-emerald-700">WAEC · NECO · NABTEB</span>
                </li>
              </ul>
              <button
                type="button"
                onClick={() => (isAuthenticated ? onOpenDashboard() : onNavigateAuth('register'))}
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900"
              >
                {isAuthenticated ? 'Open Virtual Purchases' : 'Create Account for Virtual Purchases'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-[#F6F8FA] border-y border-slate-200 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-emerald-700">Verification Workflow</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B172A]">
              Four auditable steps from consent to receipt
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {HOW_STEPS.map((step) => (
              <div key={step.num} className="pt-5 border-t-2 border-[#0B172A]">
                <p className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">{step.num}</p>
                <h3 className="mt-2 font-display text-lg font-bold text-[#0B172A]">{step.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose & Security */}
      <section id="security" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24 space-y-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div>
              <p className="text-xs font-medium text-emerald-700">Security &amp; NDPC Protection</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B172A] text-balance">
                Engineered for sensitive Nigerian identity records
              </h2>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-3.5">
                <Lock className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#0B172A]">Backend-Only API Credentials</h3>
                  <p className="text-sm text-slate-600 mt-0.5">Provider secrets are encrypted with AES-256-GCM at rest and never exposed in browser bundles, cookies, or the Android APK.</p>
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#0B172A]">Purpose Limitation &amp; Redaction</h3>
                  <p className="text-sm text-slate-600 mt-0.5">Every request requires explicit customer consent and purpose declaration. Raw 11-digit numbers are masked and scrubbed from logs.</p>
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <Wallet className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#0B172A]">Idempotent Wallet Accounting</h3>
                  <p className="text-sm text-slate-600 mt-0.5">PostgreSQL row-level locks and unique transaction references prevent duplicate deductions, double credits, and unverified balances.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <img
              src="/src/assets/images/security_architecture_1797865258798.jpg"
              alt="Precision dark navy metal and emerald glass architectural fins symbolizing data protection"
              referrerPolicy="no-referrer"
              className="w-full h-72 sm:h-96 object-cover rounded-xl"
            />
          </div>
        </div>

        {/* Mobile PWA & Android */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <img
              src="/src/assets/images/mobile_pwa_banking_1797865256820.jpg"
              alt="Smartphone ready for mobile identity verification and wallet management"
              referrerPolicy="no-referrer"
              className="w-full h-72 sm:h-96 object-cover rounded-xl"
            />
          </div>
          <div className="lg:col-span-6 order-1 lg:order-2 space-y-4">
            <p className="text-xs font-medium text-emerald-700">Android &amp; Progressive Web App</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#0B172A]">
              One platform across phones, tablets, and desktops
            </h2>
            <p className="text-slate-600 leading-relaxed">
              Install SmartVarfy directly from your browser on Android or iOS, or package the same build using the included Capacitor configuration for the Google Play Store. Both clients share the same database, authentication tokens, wallet ledger, and verification services.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <AndroidDownloadButton variant="light" />
              <PWAInstallButton variant="light" />
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                <Smartphone className="w-4 h-4 text-emerald-700" />
                Live-synced with www.smartvarfy.com.ng
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Pricing */}
      <section id="pricing" className="bg-[#083D1F] text-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-xl">
              <p className="text-xs font-medium text-emerald-400">Transparent Pay-As-You-Verify Pricing</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Live rates synced from the Admin Console
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateAuth('register')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#059669] hover:bg-[#047857] text-white transition-colors self-start whitespace-nowrap"
            >
              Start Verifying
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-10 overflow-x-auto border border-white/15 rounded-xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-xs font-medium text-slate-400 bg-white/5">
                  <th className="py-3.5 px-5">Service Name</th>
                  <th className="py-3.5 px-5">Category</th>
                  <th className="py-3.5 px-5 hidden sm:table-cell">Authorized Summary</th>
                  <th className="py-3.5 px-5 text-right">Price per Check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-sm">
                {services.map((svc) => (
                  <tr key={svc.code} className="hover:bg-white/5 transition-colors">
                    <td className="py-4 px-5 font-medium text-white">{svc.name}</td>
                    <td className="py-4 px-5 text-slate-300">{svc.category}</td>
                    <td className="py-4 px-5 text-slate-400 hidden sm:table-cell">
                      <span className="inline-flex items-center gap-1.5">
                        <FileCheck2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        Printable &amp; JSON receipt included
                      </span>
                    </td>
                    <td className="py-4 px-5 text-right font-mono font-semibold text-emerald-400 tabular-nums whitespace-nowrap">
                      {formatNaira(svc.priceKobo)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="text-center">
          <p className="text-xs font-medium text-emerald-700">Frequently Asked Questions</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0B172A]">
            Security, wallet billing, and integration details
          </h2>
        </div>

        <div className="mt-10 divide-y divide-slate-200 border-y border-slate-200">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left py-1 font-display text-base font-semibold text-[#0B172A]"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <p className="mt-2.5 text-sm text-slate-600 leading-relaxed pr-8">{item.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Contact & Support */}
      <section className="bg-[#F6F8FA] border-t border-slate-200 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#0B172A]">Need compliance or API onboarding help?</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Reach our Nigerian support desk for provider onboarding, enterprise limits, or NDPC documentation requests.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-700">
            <span className="inline-flex items-center gap-2">
              <Mail className="w-4 h-4 text-emerald-700" />
              support@smartvarfy.com.ng
            </span>
            <a
              href="https://wa.me/2348137663316"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 hover:text-[#0D5C2F]"
            >
              <Phone className="w-4 h-4 text-emerald-700" />
              +234 813 766 3316 (WhatsApp)
            </a>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#062D17] text-emerald-100/75 py-10 border-t border-white/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <BrandMark tone="dark" />
            <p className="text-xs text-slate-500">
              &copy; {new Date().getFullYear()} SmartVarfy. Consent-based identity verification infrastructure.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <button type="button" onClick={() => onNavigateAuth('login')} className="hover:text-white transition-colors">
              Customer Sign In
            </button>
            <button type="button" onClick={() => onNavigateAuth('register')} className="hover:text-white transition-colors">
              Register
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth(canClaimInitialAdmin ? 'claim-admin' : 'login')}
              className="hover:text-white transition-colors"
            >
              {canClaimInitialAdmin ? 'Initial Admin Setup' : 'Admin Portal'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
