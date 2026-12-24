import React from 'react';
import { ShieldCheck, X } from 'lucide-react';

interface ConsentNoticeModalProps {
  onClose: () => void;
}

export const ConsentNoticeModal: React.FC<ConsentNoticeModalProps> = ({ onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
    <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto">
      <div className="bg-[#0D5C2F] px-6 py-4 text-white flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-emerald-200 shrink-0" />
          <h3 className="font-display text-base font-bold">Data Owner Authorization Notice</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close notice"
          className="p-1.5 rounded-lg text-emerald-100 hover:text-white hover:bg-white/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-6 space-y-4 text-sm text-slate-700 leading-relaxed">
        <p>
          By submitting a verification, validation, clearance, or modification request on SmartVerify, you confirm that you have obtained clear authorization from the owner of the identity details being submitted.
        </p>
        <p>
          You agree to use any returned identity information strictly for the authorized purpose requested by the data owner and to handle downloaded slips responsibly.
        </p>
        <p>
          For privacy protection, raw 11-digit NIN and BVN numbers are immediately masked in your account history and excluded from application logs. Encrypted slip summaries remain available until their retention window expires.
        </p>
        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] text-xs font-semibold text-white"
          >
            I Understand
          </button>
        </div>
      </div>
    </div>
  </div>
);
