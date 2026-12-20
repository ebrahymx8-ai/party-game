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
          background:
            "linear-gradient(145deg, #1f1238 0%, #110c21 55%, #0b1020 100%)",
          borderRadius: "40px",
        }}
      >
        <svg
          width="136"
          height="136"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Sleek Viewfinder Corners */}
          <path
            d="M8 22V14C8 10.686 10.686 8 14 8H22"
            stroke="#fde047"
            strokeWidth="5.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M42 8H50C53.314 8 56 10.686 56 14V22"
            stroke="#facc15"
            strokeWidth="5.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M56 42V50C56 53.314 53.314 56 50 56H42"
            stroke="#f97316"
            strokeWidth="5.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M22 56H14C10.686 56 8 53.314 8 50V42"
            stroke="#fb923c"
            strokeWidth="5.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Central Electric Bolt */}
          <path
            d="M36.5 14.5L20.5 34.5H31L27.5 49.5L43.5 29.5H33L36.5 14.5Z"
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
