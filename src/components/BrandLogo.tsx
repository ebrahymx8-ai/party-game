import { useId } from "react";
import { GAME_NAME } from "@/lib/constants";

interface BrandMarkProps {
  className?: string;
}

/**
 * Clean, open/transparent geometric Viewfinder + Electric Speed Bolt mark.
 * No separate dark square background — blends seamlessly across all 6 theme/mode combos.
 */
export function BrandMark({ className = "h-10 w-10" }: BrandMarkProps) {
  const uid = useId();
  const frameId = `jeebha-frame-${uid}`;
  const boltId = `jeebha-bolt-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={frameId}
          x1="8"
          y1="8"
          x2="56"
          y2="56"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" style={{ stopColor: "var(--accent-from)" }} />
          <stop offset="52%" style={{ stopColor: "var(--accent-mid)" }} />
          <stop offset="100%" style={{ stopColor: "var(--accent-to)" }} />
        </linearGradient>
        <linearGradient
          id={boltId}
          x1="20"
          y1="14"
          x2="44"
          y2="50"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" style={{ stopColor: "var(--accent-from)" }} />
          <stop offset="48%" style={{ stopColor: "var(--accent-mid)" }} />
          <stop offset="100%" style={{ stopColor: "var(--accent-to)" }} />
        </linearGradient>
      </defs>

      {/* Subtle Lens Focus Ring Echo */}
      <circle
        cx="32"
        cy="32"
        r="19"
        stroke={`url(#${frameId})`}
        strokeOpacity="0.18"
        strokeWidth="2"
        strokeDasharray="6 6"
      />

      {/* Sleek Open Camera Viewfinder Corners */}
      <path
        d="M9 22.5V14.5C9 11.462 11.462 9 14.5 9H22.5"
        stroke={`url(#${frameId})`}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M41.5 9H49.5C52.538 9 55 11.462 55 14.5V22.5"
        stroke={`url(#${frameId})`}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M55 41.5V49.5C55 52.538 52.538 55 49.5 55H41.5"
        stroke={`url(#${frameId})`}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22.5 55H14.5C11.462 55 9 52.538 9 49.5V41.5"
        stroke={`url(#${frameId})`}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Central Electric Speed Bolt */}
      <path
        d="M36.5 15L21 34.5H31.2L27.5 49L43 29.5H32.8L36.5 15Z"
        fill={`url(#${boltId})`}
      />
    </svg>
  );
}

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  asHeading?: boolean;
  className?: string;
}

const SIZE_STYLES = {
  sm: {
    gap: "gap-2",
    mark: "h-7 w-7 sm:h-8 sm:w-8",
    wordmark: "text-2xl sm:text-[26px]",
    tagline: "text-[11px]",
  },
  md: {
    gap: "gap-2.5",
    mark: "h-10 w-10",
    wordmark: "text-3xl sm:text-4xl",
    tagline: "text-xs sm:text-sm",
  },
  lg: {
    gap: "gap-3",
    mark: "h-12 w-12 sm:h-14 sm:w-14",
    wordmark: "text-4xl sm:text-5xl",
    tagline: "text-sm sm:text-base",
  },
} as const;

/**
 * Unified RTL horizontal brand lockup:
 * Open viewfinder-bolt icon + geometric Arabic Black wordmark (generous line-height
 * so dots for ج / ي / ب and diacritics render cleanly without any clipping).
 */
export function BrandLogo({
  size = "sm",
  showTagline = false,
  asHeading = false,
  className = "",
}: BrandLogoProps) {
  const styles = SIZE_STYLES[size];

  return (
    <div
      dir="rtl"
      className={`inline-flex items-center ${styles.gap} ${className}`}
    >
      <BrandMark
        className={`${styles.mark} shrink-0 drop-shadow-[0_3px_10px_var(--accent-glow)]`}
      />
      <div className="flex flex-col text-right">
        {asHeading ? (
          <h1
            className={`${styles.wordmark} font-display text-theme-gradient py-0.5 font-black leading-[1.35] tracking-normal`}
          >
            {GAME_NAME}
          </h1>
        ) : (
          <span
            className={`${styles.wordmark} font-display text-theme-gradient py-0.5 font-black leading-[1.35] tracking-normal`}
          >
            {GAME_NAME}
          </span>
        )}
        {showTagline && (
          <span
            className={`${styles.tagline} -mt-0.5 font-bold text-[var(--text-secondary)]`}
          >
            تحدي السرعة بالكاميرا
          </span>
        )}
      </div>
    </div>
  );
}
