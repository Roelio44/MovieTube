import React, { useEffect, useRef } from 'react';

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

  useEffect(() => {
    if (rawCode && containerRef.current) {
      try {
        containerRef.current.innerHTML = '';
        const fragment = document.createRange().createContextualFragment(rawCode);
        containerRef.current.appendChild(fragment);
        
        // Push adsbygoogle to initialize the ads
        // @ts-ignore
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch (err) {
        console.error('Error rendering custom AdSense raw HTML snippet', err);
      }
    } else {
      try {
        // @ts-ignore
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch (e) {
        console.error('AdSense initialization error:', e);
      }
    }
  }, [client, slot, rawCode]);

  return (
    <div className="w-full max-w-7xl mx-auto p-4 flex flex-col items-center justify-center bg-neutral-950/20 border-b border-neutral-900/10" id={`adsense-ad-${placementName || 'general'}`}>
      <span className="text-[9px] text-neutral-500 uppercase tracking-wider mb-2 font-mono">
        Advertisement {placementName ? `(${placementName})` : ''}
      </span>
      <div className="w-full overflow-hidden flex justify-center min-h-[90px]">
        {rawCode ? (
          <div ref={containerRef} className="w-full flex justify-center" />
        ) : (
          <ins
            className="adsbygoogle"
            style={{ display: 'block', width: '100%', minWidth: '250px' }}
            data-ad-client={client}
            data-ad-slot={slot}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        )}
      </div>
    </div>
  );
};
