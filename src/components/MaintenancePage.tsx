import React from 'react';
import { Ban, RefreshCw, Shield } from 'lucide-react';

interface MaintenancePageProps {
  onAdminAccess?: () => void;
}

export const MaintenancePage: React.FC<MaintenancePageProps> = ({ onAdminAccess }) => {
  const handleRefresh = () => {
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-[#000000] text-white flex flex-col justify-center items-center p-6 select-none relative font-sans tracking-tight">
      {/* Background Decorative Radial Gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.08)_0%,transparent_70%)] pointer-events-none" />

      <div className="w-full max-w-sm text-center space-y-8 relative z-10 flex flex-col items-center">
        {/* Glow-ring Red Ban Icon */}
        <div className="relative">
          <div className="absolute inset-0 bg-red-600/20 rounded-full blur-xl animate-pulse" />
          <div className="relative w-24 h-24 bg-red-600/10 border-2 border-red-500 rounded-full flex items-center justify-center text-red-500 shadow-[0_0_25px_rgba(239,68,68,0.2)]">
            <Ban className="w-11 h-11 stroke-[2.5]" />
          </div>
        </div>

        {/* Display Typography */}
        <div className="space-y-3">
          <h1 className="text-2xl font-black tracking-[0.2em] text-white font-display uppercase animate-pulse">
            Under Maintenance
          </h1>
          <p className="text-xs text-neutral-400 font-medium leading-relaxed max-w-xs mx-auto">
            We are currently upgrading our server infrastructure to improve stream stability. Please check back shortly.
          </p>
        </div>

        {/* Pulsing Loading Line Indicator */}
        <div className="w-24 h-1 bg-neutral-900 rounded-full overflow-hidden">
          <div className="w-1/2 h-full bg-red-600 rounded-full animate-[shimmer_1.5s_infinite_linear]" />
        </div>

        {/* Rounded Pill Refresh Button */}
        <button
          onClick={handleRefresh}
          className="h-12 px-8 bg-red-650 hover:bg-red-600 text-white font-extrabold text-xs tracking-widest uppercase rounded-full shadow-[0_4px_15px_rgba(239,68,68,0.25)] hover:shadow-[0_4px_25px_rgba(239,68,68,0.4)] active:scale-95 transition-all duration-250 cursor-pointer flex items-center justify-center gap-2"
        >
          <RefreshCw className="w-3.5 h-3.5 animate-spin-slow" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Hidden Admin Access Trigger */}
      <div className="absolute bottom-6 text-center">
        <button
          onClick={() => {
            window.location.hash = '#admin';
            if (onAdminAccess) {
              onAdminAccess();
            } else {
              window.location.reload();
            }
          }}
          className="text-[10px] font-bold tracking-widest text-neutral-700 hover:text-red-500/60 uppercase transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <Shield className="w-3 h-3" /> Console Access
        </button>
      </div>

      {/* Keyframe additions */}
      <style>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(200%); }
        }
        .animate-spin-slow {
          animation: spin 3s linear infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
