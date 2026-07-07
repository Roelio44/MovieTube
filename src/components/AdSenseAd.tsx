import React, { useEffect, useRef, useState } from 'react';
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
  const containerRef = useRef<HTMLDivElement>(null);
  const [initKey, setInitKey] = useState(0);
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
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[9px] text-neutral-500 uppercase tracking-wider font-mono">
          Advertisement {placementName ? `(${placementName})` : ''}
        </span>
        <button
          onClick={() => setShowStatusGuide(!showStatusGuide)}
          className="text-[9px] text-amber-500 hover:text-amber-400 font-semibold flex items-center gap-1 transition-colors px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 cursor-pointer"
          title="Check why ads might be empty"
        >
          <Info className="w-2.5 h-2.5" />
          Why is this blank?
        </button>
      </div>

      {showStatusGuide && (
        <div className="w-full max-w-lg mb-4 p-3.5 bg-neutral-950 border border-amber-500/30 rounded-xl text-neutral-300 text-[11px] leading-relaxed space-y-2.5 shadow-xl shadow-black/60">
          <div className="font-bold text-xs text-amber-400 flex items-center gap-1.5 border-b border-neutral-900 pb-1.5">
            <HelpCircle className="w-3.5 h-3.5 text-amber-500" />
            AdSense Integration & Troubleshooting Checklist
          </div>
          <ul className="space-y-2 text-neutral-400">
            <li className="flex gap-2">
              <span className="text-amber-500 font-bold">1.</span>
              <span>
                <strong className="text-neutral-200">Domain Approval Required:</strong> Google AdSense requires your specific domain (<span className="text-amber-400 font-mono">{window.location.hostname}</span>) to be added and verified inside your AdSense console (<strong className="text-neutral-300">Sites &gt; Add site</strong>). If Google has not approved your domain, the ad unit will remain completely blank/transparent.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-amber-500 font-bold">2.</span>
              <span>
                <strong className="text-neutral-200">New Ad Units Delay:</strong> Freshly created ad units take anywhere from a few hours to 48 hours for Google to index, crawl, and start delivering live creatives.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-amber-500 font-bold">3.</span>
              <span>
                <strong className="text-neutral-200">ads.txt File:</strong> If you see "Earnings at risk" in AdSense, ensure your domain serves an <code className="text-neutral-300 font-mono">ads.txt</code> containing your publisher ID.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-amber-500 font-bold">4.</span>
              <span>
                <strong className="text-neutral-200">Adblockers:</strong> Disable browser extensions like uBlock Origin, AdBlock, or Brave Shields which prevent the AdSense script from requesting assets.
              </span>
            </li>
          </ul>
          <div className="text-[10px] text-neutral-500 italic pt-1 border-t border-neutral-900 flex justify-between items-center">
            <span>Client ID: <span className="text-neutral-400 font-mono">{activeClient}</span></span>
            <span>Slot ID: <span className="text-neutral-400 font-mono">{activeSlot}</span></span>
          </div>
        </div>
      )}

      <div className="w-full overflow-hidden flex justify-center min-h-[90px]" ref={containerRef} key={initKey} />
    </div>
  );
};

