import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';

interface AndroidDownloadButtonProps {
  variant?: 'dark' | 'light';
  className?: string;
}

const DEFAULT_APK_PATH = '/downloads/smartvarfy.apk';

export const AndroidDownloadButton: React.FC<AndroidDownloadButtonProps> = ({
  variant = 'dark',
  className = '',
}) => {
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const apkUrl = String(import.meta.env.VITE_ANDROID_APK_URL || '').trim() || DEFAULT_APK_PATH;
  const isExternal = /^https?:\/\//i.test(apkUrl);

  const handleDownload = async () => {
    setNotice(null);
    if (isExternal) {
      window.location.href = apkUrl;
      return;
    }

    setChecking(true);
    try {
      const res = await fetch(apkUrl, { method: 'HEAD', cache: 'no-store' });
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      // Reject SPA HTML fallback so users never download index.html renamed as an APK
      if (!res.ok || contentType.includes('text/html')) {
        setNotice('Android APK is being prepared. Run the "Build Android APK" workflow on GitHub to publish it here.');
        return;
      }

      const link = document.createElement('a');
      link.href = apkUrl;
      link.download = 'SmartVarfy.apk';
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setNotice('Unable to reach the Android APK download right now. Please try again shortly.');
    } finally {
      setChecking(false);
    }
  };

  const styles =
    variant === 'dark'
      ? 'bg-white text-[#083D1F] hover:bg-emerald-50 border border-white/20'
      : 'bg-[#0D5C2F] text-white hover:bg-[#083D1F] border border-[#0D5C2F]';

  return (
    <div className={`inline-flex flex-col items-start gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={() => void handleDownload()}
        disabled={checking}
        className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap disabled:opacity-70 ${styles}`}
      >
        {checking ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          <Download className="w-4 h-4 shrink-0" />
        )}
        {checking ? 'Checking APK…' : 'Download Android App (.APK)'}
      </button>
      {notice && (
        <p
          role="status"
          className={`text-xs max-w-xs leading-relaxed ${
            variant === 'dark' ? 'text-amber-200' : 'text-amber-800'
          }`}
        >
          {notice}
        </p>
      )}
    </div>
  );
};
