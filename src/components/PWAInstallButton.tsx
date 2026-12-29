import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'row';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    if (variant === 'row') {
      return (
        <div
          onClick={() => void install()}
          className="p-4 flex items-center justify-between cursor-pointer hover:bg-neutral-800/10 transition group"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-600/15 text-red-500 flex items-center justify-center">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-extrabold text-white block">Install MovieTube App</span>
              <span className="text-[10px] text-neutral-500">Add to home screen for fullscreen viewing</span>
            </div>
          </div>
          <span className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-extrabold uppercase tracking-wider">
            Install
          </span>
        </div>
      );
    }

    return (
      <button
        onClick={() => void install()}
        className="h-8.5 px-2.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg text-[11px] cursor-pointer flex items-center gap-1.5 shadow transition"
        title="Install MovieTube App"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        {variant === 'row' ? (
          <div
            onClick={() => setShowIOSGuide(true)}
            className="p-4 flex items-center justify-between cursor-pointer hover:bg-neutral-800/10 transition group"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-600/15 text-red-500 flex items-center justify-center">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-extrabold text-white block">Install on iPhone / iPad</span>
                <span className="text-[10px] text-neutral-500">Add MovieTube to your home screen</span>
              </div>
            </div>
            <span className="px-3 py-1 rounded-lg border border-red-500/30 bg-red-600/10 text-red-400 text-[10px] font-extrabold uppercase tracking-wider">
              Guide
            </span>
          </div>
        ) : (
          <button
            onClick={() => setShowIOSGuide(true)}
            className="h-8.5 px-2.5 bg-neutral-900 border border-neutral-800 hover:border-red-600/40 text-white font-bold rounded-lg text-[11px] cursor-pointer flex items-center gap-1.5 transition"
            title="Install on iOS"
          >
            <Download className="w-3.5 h-3.5 text-red-500" />
            <span className="hidden sm:inline">Install</span>
          </button>
        )}

        {showIOSGuide && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-3xl bg-neutral-900 border border-neutral-800 p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-white uppercase tracking-wider">Install on iPhone / iPad</h3>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="w-7 h-7 rounded-full bg-neutral-950 border border-neutral-800 flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-neutral-300 leading-relaxed">
                1. Tap the <strong className="text-white">Share</strong> button in Safari&apos;s toolbar.
                <br />
                2. Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                <br />
                3. Tap <strong className="text-white">Add</strong> to launch MovieTube in fullscreen mode.
              </p>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="w-full h-10 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer transition"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
