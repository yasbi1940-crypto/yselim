import React from 'react';
import { ClubColors } from '../types/game';

interface ClubCrestProps {
  colors: ClubColors;
  shortName: string;
  size?: number;
  className?: string;
}

export const ClubCrest: React.FC<ClubCrestProps> = ({
  colors,
  shortName,
  size = 40,
  className = '',
}) => {
  const clipId = React.useId().replace(/:/g, '');
  const label = shortName.slice(0, 4).toUpperCase();
  const fontSize = label.length >= 4 ? 11 : label.length === 3 ? 13 : 15;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 drop-shadow-sm ${className}`}
      aria-label={shortName}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M10 8 L54 8 L54 32 C54 47 32 58 32 58 C32 58 10 47 10 32 Z" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect x="8" y="6" width="48" height="54" fill={colors.primary} />

        {colors.pattern === 'STRIPES' && (
          <>
            <rect x="16" y="6" width="8" height="54" fill={colors.secondary} />
            <rect x="32" y="6" width="8" height="54" fill={colors.secondary} />
            <rect x="48" y="6" width="8" height="54" fill={colors.secondary} />
          </>
        )}

        {colors.pattern === 'HALVES' && (
          <rect x="32" y="6" width="24" height="54" fill={colors.secondary} />
        )}

        {colors.pattern === 'HOOPS' && (
          <>
            <rect x="8" y="16" width="48" height="9" fill={colors.secondary} />
            <rect x="8" y="34" width="48" height="9" fill={colors.secondary} />
          </>
        )}

        {colors.pattern === 'SASH' && (
          <polygon points="8,44 48,6 58,6 58,18 18,58 8,58" fill={colors.secondary} />
        )}

        {colors.pattern === 'SOLID' && (
          <path d="M10 8 L54 8 L54 19 L10 19 Z" fill={colors.secondary} fillOpacity="0.22" />
        )}

        {/* Center ribbon for crisp contrast */}
        <rect x="8" y="23" width="48" height="18" fill="#070E1C" fillOpacity="0.72" />
      </g>

      {/* Outer Shield Border */}
      <path
        d="M10 8 L54 8 L54 32 C54 47 32 58 32 58 C32 58 10 47 10 32 Z"
        stroke={colors.accent || '#FACC15'}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      <text
        x="32"
        y="36"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="Outfit, sans-serif"
        fontWeight="800"
        fontSize={fontSize}
        letterSpacing="0.5"
      >
        {label}
      </text>
    </svg>
  );
};
