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
          borderRadius: 40,
          background: "linear-gradient(135deg, #F43F5E 0%, #DB2777 100%)",
        }}
      >
        <svg
          width="124"
          height="124"
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle
            cx="16"
            cy="16"
            r="10.2"
            stroke="rgba(255, 255, 255, 0.92)"
            strokeWidth="2"
          />
          <path
            d="M16 5.8V7.8M16 24.2V26.2M5.8 16H7.8M24.2 16H26.2"
            stroke="rgba(255, 255, 255, 0.78)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M16 21.8C16 21.8 10.6 18.45 10.6 14.75C10.6 12.95 12 11.6 13.7 11.6C14.75 11.6 15.55 12.1 16 12.85C16.45 12.1 17.25 11.6 18.3 11.6C20 11.6 21.4 12.95 21.4 14.75C21.4 18.45 16 21.8 16 21.8Z"
            fill="rgba(255, 255, 255, 0.28)"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="15.1" r="1.25" fill="#FFFFFF" />
        </svg>
      </div>
    ),
    {
      ...size,
    }
  );
}
