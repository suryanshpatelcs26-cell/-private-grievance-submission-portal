import React from 'react';

export function NavbarLogo3D({ size = 38 }: { size?: number }) {
  return (
    <div
      className="group relative inline-flex shrink-0 items-center justify-center transition-transform duration-300 hover:scale-105"
      style={{ width: size, height: size, perspective: '400px' }}
    >
      <div
        className="animate-vortex-spin pointer-events-none absolute inset-[16%] overflow-hidden rounded-full opacity-75"
        aria-hidden="true"
      >
        <img
          src="/assets/aistudio/Screenshot_2026-12-09_114243_d621413b.png"
          alt=""
          className="h-full w-full object-cover"
        />
      </div>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className="relative z-10 h-full w-full drop-shadow-sm transition-transform duration-300 group-hover:rotate-y-12"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="navShieldBg" x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E3A8A" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#102A56" stopOpacity="0.96" />
          </linearGradient>
          <linearGradient id="navGold" x1="14" y1="8" x2="50" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5DC8E" />
            <stop offset="100%" stopColor="#C4963B" />
          </linearGradient>
        </defs>
        <path
          d="M32 4L10 12.5V29.5C10 44.2 19.4 55.6 32 60C44.6 55.6 54 44.2 54 29.5V12.5L32 4Z"
          fill="url(#navShieldBg)"
          stroke="url(#navGold)"
          strokeWidth="2.5"
        />
        <circle cx="32" cy="31" r="12.5" stroke="#60A5FA" strokeOpacity="0.6" strokeWidth="1.2" />
        <path
          d="M32 19V43M25 43H39M20 25H44"
          stroke="url(#navGold)"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M20 25L15.8 34H24.2L20 25ZM44 25L39.8 34H48.2L44 25Z"
          stroke="url(#navGold)"
          strokeWidth="1.5"
          strokeLinejoin="round"
          fill="#D6AD55"
          fillOpacity="0.28"
        />
      </svg>
    </div>
  );
}
