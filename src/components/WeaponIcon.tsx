import React from 'react';
import { WeaponDef } from '../game/types';

interface WeaponIconProps {
  weaponType: WeaponDef['weaponType'];
  accentColor: string;
  className?: string;
}

export const WeaponIcon: React.FC<WeaponIconProps> = ({ weaponType, accentColor, className = 'w-7 h-7' }) => {
  switch (weaponType) {
    case 'shield':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path
            d="M7 5h18v11c0 6-4 10-9 12-5-2-9-6-9-12V5z"
            fill="#1f2937"
            stroke={accentColor}
            strokeWidth="2"
          />
          <path d="M16 8v16M11 14h10" stroke="#fde047" strokeWidth="1.6" />
        </svg>
      );
    case 'staff':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <line x1="7" y1="26" x2="22" y2="11" stroke="#785636" strokeWidth="2.6" strokeLinecap="round" />
          <polygon points="22,6 27,10 24,15 19,12" fill={accentColor} stroke="#e0f2fe" strokeWidth="1.2" />
          <circle cx="23" cy="10" r="1.5" fill="#ffffff" />
        </svg>
      );
    case 'katana':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M6 26L11 21" stroke="#78350f" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="9" y1="19" x2="13" y2="23" stroke="#d4af37" strokeWidth="2" />
          <path d="M11 21Q19 13 26 5" fill="none" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M12 20Q19 13 26 5" fill="none" stroke="#f8fafc" strokeWidth="0.9" />
        </svg>
      );
    case 'halberd':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <line x1="6" y1="26" x2="25" y2="7" stroke="#64748b" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="22,6 27,4 26,10" fill="#e2e8f0" />
          <path d="M19 8c4 0 6 4 4 8l-5-3z" fill={accentColor} stroke="#f8fafc" strokeWidth="1" />
        </svg>
      );
    case 'rapier':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <line x1="6" y1="26" x2="27" y2="5" stroke={accentColor} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="11" cy="21" r="3" fill="none" stroke="#d4af37" strokeWidth="1.8" />
          <line x1="8" y1="18" x2="14" y2="24" stroke="#d4af37" strokeWidth="1.6" />
        </svg>
      );
    case 'curved_sword':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <line x1="6" y1="26" x2="11" y2="21" stroke="#475569" strokeWidth="2.6" />
          <path d="M10 20C14 14 20 8 27 6C24 13 18 19 12 22Z" fill={accentColor} stroke="#f8fafc" strokeWidth="1.1" />
        </svg>
      );
    case 'dagger':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <line x1="8" y1="24" x2="13" y2="19" stroke="#78350f" strokeWidth="2.4" />
          <line x1="11" y1="17" x2="15" y2="21" stroke="#d4af37" strokeWidth="2" />
          <polygon points="13,19 23,9 19,17" fill={accentColor} stroke="#f8fafc" strokeWidth="1" />
        </svg>
      );
    case 'colossal':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <line x1="5" y1="27" x2="10" y2="22" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="7" y1="18" x2="14" y2="25" stroke="#d4af37" strokeWidth="2.6" />
          <polygon points="10,20 24,3 29,6 27,10 14,24" fill={accentColor} stroke="#f8fafc" strokeWidth="1.2" />
          <line x1="14" y1="19" x2="25" y2="7" stroke="#fde047" strokeWidth="1" />
        </svg>
      );
    case 'greatsword':
    default:
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <line x1="6" y1="26" x2="10" y2="22" stroke="#78350f" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="8" y1="18" x2="14" y2="24" stroke="#d4af37" strokeWidth="2.2" />
          <polygon points="11,21 25,5 27,7 13,23" fill={accentColor} stroke="#f8fafc" strokeWidth="1" />
        </svg>
      );
  }
};
