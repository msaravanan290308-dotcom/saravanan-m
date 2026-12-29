import { useId } from 'react';

interface BrandIconProps {
  size?: number;
  className?: string;
}

/**
 * StudyMate AI bespoke vector emblem:
 * Layered cobalt-to-sky squircle housing sculpted open-book wings,
 * a floating academic mortarboard crest, and a warm amber precision star & tassel.
 */
export function BrandIcon({ size = 34, className = '' }: BrandIconProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const bgId = `sm-bg-${uid}`;
  const glowId = `sm-glow-${uid}`;
  const depthId = `sm-depth-${uid}`;
  const rimId = `sm-rim-${uid}`;
  const capId = `sm-cap-${uid}`;
  const leftPageId = `sm-left-${uid}`;
  const rightPageId = `sm-right-${uid}`;
  const goldId = `sm-gold-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="60" x2="58" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F1F5C" />
          <stop offset="48%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>

        <radialGradient
          id={glowId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(50 12) rotate(132) scale(44)"
        >
          <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.52" />
          <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
        </radialGradient>

        <radialGradient
          id={depthId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(12 58) rotate(-38) scale(36)"
        >
          <stop offset="0%" stopColor="#09103A" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#09103A" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={rimId} x1="10" y1="4" x2="54" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="45%" stopColor="#93C5FD" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.28" />
        </linearGradient>

        <linearGradient id={capId} x1="16" y1="12" x2="48" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DBEAFE" />
        </linearGradient>

        <linearGradient id={leftPageId} x1="15" y1="29" x2="32" y2="49" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#BFDBFE" />
        </linearGradient>

        <linearGradient id={rightPageId} x1="49" y1="29" x2="32" y2="49" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F0F9FF" />
          <stop offset="100%" stopColor="#93C5FD" />
        </linearGradient>

        <linearGradient id={goldId} x1="45" y1="21" x2="50" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>

        <linearGradient id={`sm-star-${uid}`} x1="27" y1="15" x2="37" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F256E" />
          <stop offset="55%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>

      {/* Rounded squircle badge */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${glowId})`} />
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${depthId})`} />

      {/* Subtle glass specular arc along upper surface */}
      <path
        d="M18 2.75H46C54.4223 2.75 61.25 9.57766 61.25 18V21.5C50.5 14.5 28 11.5 2.75 18.5V18C2.75 9.57766 9.57766 2.75 18 2.75Z"
        fill="#FFFFFF"
        fillOpacity="0.1"
      />

      {/* Inner layered fan pages (subtle depth behind main open book) */}
      <path
        d="M32 35.4C26.8 32 20.6 30.6 15.2 31C14.1 31.1 13.4 32 13.4 33.1V34C19.8 33.3 26.2 35 32 38.8C37.8 35 44.2 33.3 50.6 34V33.1C50.6 32 49.9 31.1 48.8 31C43.4 30.6 37.2 32 32 35.4Z"
        fill="#FFFFFF"
        fillOpacity="0.3"
      />

      {/* Left sculpted open book wing */}
      <path
        d="M31.2 37.4C26.3 33.9 20.3 32.6 14.8 33.4C13.75 33.55 13 34.45 13 35.5V45.4C13 46.45 13.9 47.28 14.95 47.17C20.65 46.55 26.3 47.65 31.2 50.7V37.4Z"
        fill={`url(#${leftPageId})`}
      />

      {/* Right sculpted open book wing */}
      <path
        d="M32.8 37.4C37.7 33.9 43.7 32.6 49.2 33.4C50.25 33.55 51 34.45 51 35.5V45.4C51 46.45 50.1 47.28 49.05 47.17C43.35 46.55 37.7 47.65 32.8 50.7V37.4Z"
        fill={`url(#${rightPageId})`}
      />

      {/* Crisp center spine fold accent */}
      <path
        d="M32 37.4V51.2"
        stroke="#0F296B"
        strokeOpacity="0.35"
        strokeWidth="1.25"
        strokeLinecap="round"
      />

      {/* Fine book underline shimmer */}
      <path
        d="M17.5 50.2C22.2 49.7 27.1 50.5 31.3 52.8H32.7C36.9 50.5 41.8 49.7 46.5 50.2"
        stroke="#BAE6FD"
        strokeOpacity="0.6"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Floating mortarboard / academic diamond prism */}
      <path
        d="M32 10.6L49.4 19.1C50.2 19.49 50.2 20.61 49.4 21L32 29.5L14.6 21C13.8 20.61 13.8 19.49 14.6 19.1L32 10.6Z"
        fill={`url(#${capId})`}
      />

      {/* Subtle mortarboard lower bevel shadow */}
      <path
        d="M32 29.5L14.6 21C14.2 20.8 14 20.43 14 20.05H50C50 20.43 49.8 20.8 49.4 21L32 29.5Z"
        fill="#1E3A8A"
        fillOpacity="0.14"
      />

      {/* High-contrast cobalt four-point AI insight star nested cleanly in cap center */}
      <path
        d="M32 14.2L33.55 18.5L37.85 20.05L33.55 21.6L32 25.9L30.45 21.6L26.15 20.05L30.45 18.5L32 14.2Z"
        fill={`url(#sm-star-${uid})`}
      />

      {/* Academic tassel sweeping neatly from right corner */}
      <path
        d="M47.6 21V27.6"
        stroke="#FDE047"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M47.6 26.2L49.65 29.8C49.88 30.2 49.6 30.7 49.14 30.7H46.06C45.6 30.7 45.32 30.2 45.55 29.8L47.6 26.2Z"
        fill={`url(#${goldId})`}
      />

      {/* Crisp inner edge highlight ring */}
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        stroke={`url(#${rimId})`}
        strokeWidth="1.25"
      />
    </svg>
  );
}

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CONFIG = {
  sm: { icon: 28, text: 'text-base', gap: 'gap-2.5' },
  md: { icon: 34, text: 'text-lg', gap: 'gap-2.5' },
  lg: { icon: 40, text: 'text-xl', gap: 'gap-3' },
};

/**
 * Full single-line brand lockup: custom StudyMate AI emblem + crisp wordmark.
 */
export function BrandLogo({ variant = 'light', size = 'md', className = '' }: BrandLogoProps) {
  const cfg = SIZE_CONFIG[size];
  const primaryText = variant === 'dark' ? 'text-white' : 'text-slate-900';
  const accentText = variant === 'dark' ? 'text-sky-300' : 'text-blue-600';
  const iconRing =
    variant === 'dark'
      ? 'shadow-[0_6px_18px_rgba(2,132,199,0.38)] ring-1 ring-white/25 rounded-[26%]'
      : 'shadow-[0_4px_12px_rgba(29,78,216,0.26)] rounded-[26%]';

  return (
    <span className={`inline-flex items-center ${cfg.gap} whitespace-nowrap shrink-0 ${className}`}>
      <span className={`inline-flex ${iconRing}`}>
        <BrandIcon size={cfg.icon} />
      </span>
      <span className={`font-display ${cfg.text} font-extrabold tracking-tight leading-none ${primaryText}`}>
        StudyMate <span className={accentText}>AI</span>
      </span>
    </span>
  );
}
