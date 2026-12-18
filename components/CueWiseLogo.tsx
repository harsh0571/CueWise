import type { SVGProps } from "react";

interface CueWiseLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-8 w-8 rounded-xl",
  md: "h-9 w-9 rounded-xl",
  lg: "h-12 w-12 rounded-2xl",
};

const ICON_SIZES = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-6 w-6",
};

/**
 * Heart + compass emblem inside a rose-pink gradient badge.
 */
export function HeartCompassIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {/* Subtle outer compass ring */}
      <circle cx="12" cy="12" r="9.5" strokeOpacity="0.9" />
      {/* Cardinal tick marks */}
      <path d="M12 2.5v1.6M12 19.9v1.6M2.5 12h1.6M19.9 12h1.6" strokeOpacity="0.7" />
      {/* Centered heart-needle motif */}
      <path
        d="M12 16.4s-4.2-2.6-4.2-5.4a2.35 2.35 0 0 1 4.2-1.45A2.35 2.35 0 0 1 16.2 11c0 2.8-4.2 5.4-4.2 5.4Z"
        fill="currentColor"
        fillOpacity="0.22"
      />
      {/* Compass pointer dot */}
      <circle cx="12" cy="11.2" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CueWiseLogo({ size = "md", className = "" }: CueWiseLogoProps) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-sm shadow-rose-200/80 ${SIZE_CLASSES[size]} ${className}`}
    >
      <HeartCompassIcon className={ICON_SIZES[size]} />
    </div>
  );
}
