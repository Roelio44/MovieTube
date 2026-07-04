import React, { useEffect } from 'react';

export const AdSenseAd: React.FC = () => {
  useEffect(() => {
    try {
      // @ts-ignore
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (e) {
      console.error('AdSense initialization error:', e);
    }
  }, []);

  return (
    <div className="w-full max-w-7xl mx-auto p-4 flex flex-col items-center justify-center bg-neutral-950/20 border-b border-neutral-900/10" id="adsense-ad-container">
      <span className="text-[9px] text-neutral-500 uppercase tracking-wider mb-2 font-mono">Advertisement</span>
      <div className="w-full overflow-hidden flex justify-center min-h-[90px]">
        <ins
          className="adsbygoogle"
          style={{ display: 'block', width: '100%', minWidth: '250px' }}
          data-ad-client="ca-pub-7754901927724370"
          data-ad-slot="6901713593"
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    </div>
  );
};
