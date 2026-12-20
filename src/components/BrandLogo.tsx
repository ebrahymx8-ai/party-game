import { useId } from "react";
import { GAME_NAME } from "@/lib/constants";

interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = "h-10 w-10" }: BrandMarkProps) {
  const uid = useId();
  const bgId = `jeebha-bg-${uid}`;
  const frameId = `jeebha-frame-${uid}`;
  const boltId = `jeebha-bolt-${uid}`;
  const glowId = `jeebha-glow-${uid}`;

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
          id={bgId}
          x1="6"
          y1="4"
          x2="58"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" style={{ stopColor: "var(--logo-bg-from)" }} />
          <stop offset="100%" style={{ stopColor: "var(--logo-bg-to)" }} />
        </linearGradient>
        <linearGradient
          id={frameId}
          x1="12"
          y1="12"
          x2="52"
          y2="52"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" style={{ stopColor: "var(--accent-from)" }} />
          <stop offset="55%" style={{ stopColor: "var(--accent-mid)" }} />
          <stop offset="100%" style={{ stopColor: "var(--accent-to)" }} />
        </linearGradient>
        <linearGradient
          id={boltId}
          x1="24"
          y1="18"
          x2="40"
          y2="46"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" style={{ stopColor: "var(--accent-from)" }} />
          <stop offset="50%" style={{ stopColor: "var(--accent-mid)" }} />
          <stop offset="100%" style={{ stopColor: "var(--accent-to)" }} />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="50%" r="42%">
          <stop
            offset="0%"
            style={{ stopColor: "var(--accent-mid)", stopOpacity: 0.3 }}
          />
          <stop
            offset="100%"
            style={{ stopColor: "var(--accent-mid)", stopOpacity: 0 }}
          />
        </radialGradient>
      </defs>

      {/* Charcoal / Deep Navy Base */}
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill={`url(#${bgId})`}
        style={{ stroke: "var(--logo-stroke)" }}
        strokeWidth="2"
      />

      {/* Subtle Radial Glow */}
      <circle cx="32" cy="32" r="22" fill={`url(#${glowId})`} />

      {/* Subtle 2x2 Camera Grid Reference */}
      <path
        d="M32 14V20M32 44V50M14 32H20M44 32H50"
        style={{ stroke: "var(--accent-mid)" }}
        strokeOpacity="0.26"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Camera Viewfinder Focus Brackets */}
      <path
        d="M13.5 23.5V17.5C13.5 15.29 15.29 13.5 17.5 13.5H23.5"
        stroke={`url(#${frameId})`}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M40.5 13.5H46.5C48.71 13.5 50.5 15.29 50.5 17.5V23.5"
        stroke={`url(#${frameId})`}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M50.5 40.5V46.5C50.5 48.71 48.71 50.5 46.5 50.5H40.5"
        stroke={`url(#${frameId})`}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 50.5H17.5C15.29 50.5 13.5 48.71 13.5 46.5V40.5"
        stroke={`url(#${frameId})`}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Central Electric Speed Bolt */}
      <path
        d="M35.5 17.5L22.5 34H31.2L28.5 46.5L41.5 30H32.8L35.5 17.5Z"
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
    mark: "h-8 w-8 sm:h-9 sm:w-9",
    title: "text-lg sm:text-xl",
    tagline: "text-[10px]",
  },
  md: {
    gap: "gap-2.5",
    mark: "h-11 w-11",
    title: "text-2xl sm:text-3xl",
    tagline: "text-xs",
  },
  lg: {
    gap: "gap-3.5",
    mark: "h-14 w-14 sm:h-16 sm:w-16",
    title: "text-4xl sm:text-5xl",
    tagline: "text-xs sm:text-sm",
  },
} as const;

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
        className={`${styles.mark} shrink-0 drop-shadow-[0_4px_14px_var(--accent-glow)]`}
      />
      <div className="flex flex-col text-right leading-none">
        {asHeading ? (
          <h1
            className={`${styles.title} text-theme-gradient font-black tracking-tight`}
          >
            {GAME_NAME}
          </h1>
        ) : (
          <span
            className={`${styles.title} text-theme-gradient font-black tracking-tight`}
          >
            {GAME_NAME}
          </span>
        )}
        {showTagline && (
          <span
            className={`${styles.tagline} mt-1 font-bold text-[var(--text-muted)]`}
          >
            تحدي السرعة بالكاميرا
          </span>
        )}
      </div>
    </div>
  );
}
