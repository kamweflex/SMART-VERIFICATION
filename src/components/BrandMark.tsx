import React from 'react';

interface BrandMarkProps {
  tone?: 'dark' | 'light';
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ tone = 'light', className = '' }) => {
  const textColor = tone === 'dark' ? 'text-white' : 'text-[#083D1F]';
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <img
        src="/brand-icon.png?v=2"
        alt="SmartVarfy"
        width={32}
        height={32}
        className="w-8 h-8 rounded-lg object-contain shrink-0"
      />
      <span className={`font-display text-lg font-bold tracking-tight ${textColor}`}>
        SmartVarfy
      </span>
    </span>
  );
};
