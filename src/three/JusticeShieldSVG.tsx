import React from 'react';

interface JusticeShieldSVGProps {
  className?: string;
  size?: number;
  withAura?: boolean;
}

export function JusticeShieldSVG({
  className = '',
  size = 180,
  withAura = true,
}: JusticeShieldSVGProps) {
  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
    >
      {withAura && (
        <div
          className="animate-vortex-spin pointer-events-none absolute inset-[14%] overflow-hidden rounded-full opacity-55"
          aria-hidden="true"
        >
          <img
            src="/assets/aistudio/Screenshot_2026-12-09_114243_d621413b.png"
            alt=""
            className="h-full w-full object-cover"
          />
        </div>
      )}
      <svg
        viewBox="0 0 120 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 h-full w-full drop-shadow-[0_14px_28px_rgba(16,42,86,0.28)]"
        role="img"
        aria-label="Private Grievance Management System Justice Shield Emblem"
      >
        <defs>
          <linearGradient id="pgmsShieldBody" x1="18" y1="8" x2="102" y2="118" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D407C" />
            <stop offset="50%" stopColor="#102A56" />
            <stop offset="100%" stopColor="#091A3A" />
          </linearGradient>
          <linearGradient id="pgmsGoldRim" x1="16" y1="6" x2="104" y2="122" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5DC8E" />
            <stop offset="48%" stopColor="#D6AD55" />
            <stop offset="100%" stopColor="#9D7322" />
          </linearGradient>
          <linearGradient id="pgmsBlueRing" x1="36" y1="36" x2="84" y2="84" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>

        <path
          d="M60 6L14 23V57.5C14 87.2 33.4 111.4 60 122C86.6 111.4 106 87.2 106 57.5V23L60 6Z"
          fill="url(#pgmsShieldBody)"
          stroke="url(#pgmsGoldRim)"
          strokeWidth="4"
        />
        <path
          d="M60 13L21 27.5V57.5C21 82.8 37.5 103.8 60 113.5C82.5 103.8 99 82.8 99 57.5V27.5L60 13Z"
          stroke="#2563EB"
          strokeOpacity="0.4"
          strokeWidth="1.4"
        />
        <circle
          cx="60"
          cy="60"
          r="25"
          fill="#0E234A"
          fillOpacity="0.72"
          stroke="url(#pgmsBlueRing)"
          strokeWidth="1.8"
        />
        <path
          d="M60 33V85M46 85H74M37 46H83"
          stroke="url(#pgmsGoldRim)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle cx="60" cy="33" r="3.8" fill="#F5DC8E" />
        <path
          d="M37 46L29.5 64H44.5L37 46ZM83 46L75.5 64H90.5L83 46Z"
          stroke="url(#pgmsGoldRim)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M28 64C28 69.5 32 72.5 37 72.5C42 72.5 46 69.5 46 64H28ZM74 64C74 69.5 78 72.5 83 72.5C88 72.5 92 69.5 92 64H74Z"
          fill="url(#pgmsGoldRim)"
        />
      </svg>
    </div>
  );
}
