import React, { useEffect, useRef, useState } from 'react';

interface AdSenseAdProps {
  client?: string;
  slot?: string;
  rawCode?: string;
  placementName?: string;
  format?: 'display' | 'in-feed' | 'in-article' | 'multiplex';
}

export const AdSenseAd: React.FC<AdSenseAdProps> = ({
  client = 'ca-pub-7754901927724370',
  slot = '8759338714',
  rawCode,
  placementName,
  format = 'display'
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [initKey, setInitKey] = useState(0);

  // Extract clean client & slot if rawCode is passed as snippet
  let activeClient = client.trim();
  let activeSlot = slot.trim();

  if (rawCode) {
    const clientMatch = rawCode.match(/data-ad-client="([^"]+)"/) || rawCode.match(/data-ad-client='([^']+)'/);
    const slotMatch = rawCode.match(/data-ad-slot="([^"]+)"/) || rawCode.match(/data-ad-slot='([^']+)'/);
    if (clientMatch) activeClient = clientMatch[1].trim();
    if (slotMatch) activeSlot = slotMatch[1].trim();
  }

  // Normalize client ID if it's missing the prefix
  if (activeClient && !activeClient.startsWith('ca-pub-') && /^\d+$/.test(activeClient)) {
    activeClient = `ca-pub-${activeClient}`;
  }

  // Remount the ad unit when configuration changes
  useEffect(() => {
    setInitKey(prev => prev + 1);
  }, [activeClient, activeSlot, rawCode, format]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (containerRef.current) {
          containerRef.current.innerHTML = '';

          if (rawCode) {
            // Strip any <script> tags to prevent duplicate script loading and multiple push calls on SPA route changes
            const cleanCode = rawCode.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
            const fragment = document.createRange().createContextualFragment(cleanCode);
            containerRef.current.appendChild(fragment);
          } else {
            // Render the element using verified config and specific format parameters matching AdSense's layout type
            const ins = document.createElement('ins');
            ins.className = 'adsbygoogle';
            ins.style.display = 'block';
            ins.setAttribute('data-ad-client', activeClient);
            ins.setAttribute('data-ad-slot', activeSlot);

            if (format === 'in-article') {
              ins.style.textAlign = 'center';
              ins.setAttribute('data-ad-layout', 'in-article');
              ins.setAttribute('data-ad-format', 'fluid');
            } else if (format === 'in-feed') {
              ins.setAttribute('data-ad-format', 'fluid');
              ins.setAttribute('data-ad-layout-key', '-gw-3+1f-3d+2z');
            } else if (format === 'multiplex') {
              ins.setAttribute('data-ad-format', 'autorelaxed');
            } else {
              // Display Ad / default
              ins.setAttribute('data-ad-format', 'auto');
              ins.setAttribute('data-full-width-responsive', 'true');
            }

            containerRef.current.appendChild(ins);
          }

          // Push to adsbygoogle exactly once per mounted ad unit to avoid the "No slot size for..." error
          // @ts-ignore
          const adsbygoogle = window.adsbygoogle || [];
          adsbygoogle.push({});
        }
      } catch (e) {
        console.debug('AdSense ad placement rendering/push debug info:', e);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [initKey]);

  return (
    <div className="w-full max-w-7xl mx-auto p-4 flex flex-col items-center justify-center bg-neutral-950/20 border-b border-neutral-900/10" id={`adsense-ad-${placementName || 'general'}`}>
      <span className="text-[9px] text-neutral-500 uppercase tracking-wider mb-2 font-mono">
        Advertisement {placementName ? `(${placementName})` : ''}
      </span>
      <div className="w-full overflow-hidden flex justify-center min-h-[90px]" ref={containerRef} key={initKey} />
    </div>
  );
};

