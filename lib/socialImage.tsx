import { ImageResponse } from "next/og";

export const SOCIAL_IMAGE_SIZE = {
  width: 1200,
  height: 630,
};

export const SOCIAL_IMAGE_ALT =
  "Dilwise — Read the signals. Protect your peace.";

const PILL_BADGES = [
  "Facts vs. Assumptions",
  "Pattern & Mirror Mode",
  "English & Hinglish",
  "100% Private",
];

/**
 * Generates the branded 1200x630 Open Graph / Twitter share card for Dilwise.
 */
export function renderDilwiseSocialImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 48,
          background:
            "linear-gradient(135deg, #FFFBFB 0%, #FFF1F2 55%, #FCE7F3 100%)",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            borderRadius: 36,
            border: "2px solid #FDE2E7",
            background: "#FFFFFF",
            padding: "52px 60px",
            boxShadow: "0 24px 60px rgba(225, 29, 72, 0.12)",
          }}
        >
          {/* Top Brand Row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 18,
              }}
            >
              <div
                style={{
                  width: 64,
                  height: 64,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 18,
                  background:
                    "linear-gradient(135deg, #F43F5E 0%, #DB2777 100%)",
                }}
              >
                <svg
                  width="38"
                  height="38"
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
              <span
                style={{
                  fontSize: 36,
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                  color: "#2A161F",
                }}
              >
                Dilwise
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                borderRadius: 999,
                border: "1px solid #FECDD3",
                background: "#FFF1F2",
                padding: "10px 20px",
                fontSize: 18,
                fontWeight: 600,
                color: "#BE123C",
              }}
            >
              AI Relationship Clarity
            </div>
          </div>

          {/* Center Headline & Copy */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 18,
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontSize: 60,
                fontWeight: 800,
                lineHeight: 1.12,
                letterSpacing: "-0.03em",
                color: "#2A161F",
              }}
            >
              <span>Read the signals.</span>
              <span style={{ color: "#E11D48" }}>Protect your peace.</span>
            </div>
            <div
              style={{
                fontSize: 25,
                lineHeight: 1.4,
                color: "#735562",
                maxWidth: 920,
              }}
            >
              Stop overthinking mixed signals. Track behavioral patterns over
              time and make calm, grounded love-life decisions.
            </div>
          </div>

          {/* Bottom Pill Badges */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            {PILL_BADGES.map((label) => (
              <div
                key={label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  borderRadius: 999,
                  border: "1px solid #FDE2E7",
                  background: "#FFFBFB",
                  padding: "10px 20px",
                  fontSize: 19,
                  fontWeight: 600,
                  color: "#735562",
                }}
              >
                {label}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      ...SOCIAL_IMAGE_SIZE,
    }
  );
}
