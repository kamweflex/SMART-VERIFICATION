import React from 'react';

interface BrandMarkProps {
  tone?: 'dark' | 'light';
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ tone = 'light', className = '' }) => {
  const textColor = tone === 'dark' ? 'text-white' : 'text-[#083D1F]';
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg className="w-7 h-7 shrink-0" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <rect width="40" height="40" rx="9" fill={tone === 'dark' ? '#0D5C2F' : '#083D1F'} />
        <path
          d="M20 7.5L30.5 11.7V20C30.5 26.8 26 32.1 20 33.8C14 32.1 9.5 26.8 9.5 20V11.7L20 7.5Z"
          stroke="#6EE7B7"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M15.8 20.2L18.7 23.1L24.5 17"
          stroke="#6EE7B7"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={`font-display text-lg font-bold tracking-tight ${textColor}`}>
        SmartVerify
      </span>
    </span>
  );
};
