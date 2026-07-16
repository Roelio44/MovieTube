import React, { useEffect, useState } from 'react';
import { Info, HelpCircle } from 'lucide-react';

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
  const [showStatusGuide, setShowStatusGuide] = useState(false);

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

  // Generate a stable key representing the exact state of this ad unit
  const adKey = `${activeClient}-${activeSlot}-${format}-${rawCode ? 'raw' : 'std'}`;

  // Execute AdSense push after the element is mounted in the DOM
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        // @ts-ignore
        const adsbygoogle = window.adsbygoogle || [];
        adsbygoogle.push({});
      } catch (e) {
        console.debug('AdSense placement push debug info:', e);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [adKey]);

  return (
    <div className="w-full max-w-7xl mx-auto flex items-center justify-center relative" id={`adsense-ad-${placementName || 'general'}`}>
      {/* 
        CONTAINER STYLING Bypasses Flex Container Width Bugs
        AdSense requires a standard block element container with concrete width (100%) and margin auto.
        Do NOT use 'flex' or 'justify-center' on the parent containing the `<ins>` element!
      */}
      <div className="w-full text-center block mx-auto min-h-[90px] overflow-hidden relative" id={`adsense-container-${placementName || 'general'}`}>
        {rawCode ? (
          <div
            key={adKey}
            className="w-full block mx-auto text-center min-h-[90px]"
            dangerouslySetInnerHTML={{
              __html: rawCode.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
            }}
          />
        ) : (
          <ins
            key={adKey}
            className="adsbygoogle"
            style={{
              display: 'block',
              width: '100%',
              minHeight: '90px',
              textAlign: format === 'in-article' ? 'center' : undefined,
              margin: '0 auto'
            }}
            data-ad-client={activeClient}
            data-ad-slot={activeSlot}
            data-ad-format={format === 'in-article' ? 'fluid' : format === 'multiplex' ? 'autorelaxed' : 'auto'}
            data-full-width-responsive="true"
            {...(format === 'in-article' ? { 'data-ad-layout': 'in-article' } : {})}
            {...(format === 'in-feed' ? { 'data-ad-layout-key': '-gw-3+1f-3d+2z' } : {})}
          />
        )}
      </div>
    </div>
  );
};


