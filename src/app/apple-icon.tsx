import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #111827 0%, #090d1a 100%)",
          borderRadius: "40px",
        }}
      >
        <svg
          width="148"
          height="148"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Subtle 2x2 Camera Grid Ticks */}
          <path
            d="M32 14V20M32 44V50M14 32H20M44 32H50"
            stroke="#facc15"
            strokeOpacity="0.28"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Camera Viewfinder Focus Frame */}
          <path
            d="M12.5 23.5V17C12.5 14.51 14.51 12.5 17 12.5H23.5"
            stroke="#facc15"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M40.5 12.5H47C49.49 12.5 51.5 14.51 51.5 17V23.5"
            stroke="#facc15"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M51.5 40.5V47C51.5 49.49 49.49 51.5 47 51.5H40.5"
            stroke="#f97316"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M23.5 51.5H17C14.51 51.5 12.5 49.49 12.5 47V40.5"
            stroke="#f97316"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Central Electric Speed Bolt */}
          <path
            d="M35.5 17.5L22.5 34H31.2L28.5 46.5L41.5 30H32.8L35.5 17.5Z"
            fill="#facc15"
          />
        </svg>
      </div>
    ),
    {
      ...size,
    }
  );
}
