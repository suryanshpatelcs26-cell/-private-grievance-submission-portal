import React from 'react';
import { JusticeShieldSVG } from '../three/JusticeShieldSVG';

export function LoadingScreen({ label = 'Securing workspace...' }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F7FC] px-6 dark:bg-[#091122]">
      <JusticeShieldSVG size={112} />
      <h2 className="font-display mt-5 text-lg font-semibold tracking-tight text-[#102A56] dark:text-slate-100">
        Private Grievance Management System
      </h2>
      <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{label}</p>
    </div>
  );
}
