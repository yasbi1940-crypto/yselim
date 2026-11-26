import React from 'react';
import { ClubColors } from '../types/game';

interface PlayerAvatarProps {
  playerId: string;
  shirtNumber: number;
  colors?: ClubColors;
  size?: number;
  className?: string;
}

const SKIN_TONES = ['#F5D0B5', '#E8B896', '#D49A6A', '#A86C42', '#734529'];
const HAIR_COLORS = ['#1C1917', '#3F2716', '#784A24', '#C58C3B', '#52525B'];

function hashStr(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  playerId,
  shirtNumber,
  colors,
  size = 56,
  className = '',
}) => {
  const hash = hashStr(playerId);
  const skin = SKIN_TONES[hash % SKIN_TONES.length];
  const hair = HAIR_COLORS[(hash >> 3) % HAIR_COLORS.length];
  const primary = colors?.primary || '#10B981';
  const secondary = colors?.secondary || '#0F172A';

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative rounded-xl overflow-hidden bg-gradient-to-b from-slate-800 to-slate-950 border border-slate-700/70 shrink-0 flex items-end justify-center ${className}`}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full">
        {/* Shoulders / Jersey */}
        <path d="M10 64 C10 47 20 42 32 42 C44 42 54 47 54 64 Z" fill={primary} />
        <path d="M25 43 L32 51 L39 43 Z" fill={secondary} />

        {/* Neck */}
        <rect x="27" y="34" width="10" height="10" rx="4" fill={skin} />

        {/* Head */}
        <ellipse cx="32" cy="24" rx="11.5" ry="13" fill={skin} />

        {/* Hair */}
        <path
          d="M20 22 C20 12 26 9 32 9 C38 9 44 12 44 22 C42 17 38 15 32 15 C26 15 22 17 20 22 Z"
          fill={hair}
        />

        {/* Subtle facial features */}
        <circle cx="27.5" cy="24" r="1.3" fill="#0F172A" />
        <circle cx="36.5" cy="24" r="1.3" fill="#0F172A" />
        <path d="M29 30 Q32 32 35 30" stroke="#7C2D12" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      </svg>

      <span className="absolute bottom-0.5 right-1 text-[10px] font-mono font-bold text-white/90 drop-shadow">
        {shirtNumber}
      </span>
    </div>
  );
};
