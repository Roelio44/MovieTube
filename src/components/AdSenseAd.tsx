import React, { useEffect, useRef, useState } from 'react';

interface AdSenseAdProps {
  client?: string;
  slot?: string;
  rawCode?: string;
  placementName?: string;
}

export const AdSenseAd: React.FC<AdSenseAdProps> = ({
  client = 'ca-pub-7754901927724370',
  slot = '6901713593',
  rawCode,
  placementName
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [initKey, setInitKey] = useState(0);

  // Extract clean client & slot if rawCode is passed as snippet
  let activeClient = client;
  let activeSlot = slot;

  if (rawCode) {
    const clientMatch = rawCode.match(/data-ad-client="([^"]+)"/) || rawCode.match(/data-ad-client='([^']+)'/);
    const slotMatch = rawCode.match(/data-ad-slot="([^"]+)"/) || rawCode.match(/data-ad-slot='([^']+)'/);
    if (clientMatch) activeClient = clientMatch[1];
    if (slotMatch) activeSlot = slotMatch[1];
  }

  // Remount the ad-ins unit when configuration changes
  useEffect(() => {
    setInitKey(prev => prev + 1);
  }, [activeClient, activeSlot, rawCode]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (rawCode && containerRef.current) {
          containerRef.current.innerHTML = '';
          const fragment = document.createRange().createContextualFragment(rawCode);
          containerRef.current.appendChild(fragment);
        }
        
        // Push adsbygoogle to initialize the ad unit in a safe async block
        // @ts-ignore
        const adsbygoogle = window.adsbygoogle || [];
        adsbygoogle.push({});
      } catch (e) {
        console.debug('AdSense ad push info (normal during fast SPA re-renders):', e);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [initKey]);

  return (
    <div className="w-full max-w-7xl mx-auto p-4 flex flex-col items-center justify-center bg-neutral-950/20 border-b border-neutral-900/10" id={`adsense-ad-${placementName || 'general'}`}>
      <span className="text-[9px] text-neutral-500 uppercase tracking-wider mb-2 font-mono">
        Advertisement {placementName ? `(${placementName})` : ''}
      </span>
      <div className="w-full overflow-hidden flex justify-center min-h-[90px]">
        {rawCode ? (
          <div ref={containerRef} key={initKey} className="w-full flex justify-center" />
        ) : (
          <ins
            key={initKey}
            className="adsbygoogle"
            style={{ display: 'block', width: '100%', minWidth: '250px' }}
            data-ad-client={activeClient}
            data-ad-slot={activeSlot}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        )}
      </div>
    </div>
  );
};
