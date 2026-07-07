import React, { useState, useEffect } from 'react';
import { Megaphone, Save, Layout, MousePointer, Maximize, Check, AlertCircle } from 'lucide-react';
import { AdSettings } from '../types';

interface AdsProps {
  adsSettings: AdSettings | null;
  onSaveAds: (settings: AdSettings) => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export const Ads: React.FC<AdsProps> = ({
  adsSettings,
  onSaveAds,
  showToast,
}) => {
  // Form State
  const [bannerEnabled, setBannerEnabled] = useState(false);
  const [bannerImageUrl, setBannerImageUrl] = useState('');
  const [bannerTargetUrl, setBannerTargetUrl] = useState('');

  const [popupEnabled, setPopupEnabled] = useState(false);
  const [popupUrl, setPopupUrl] = useState('');
  const [popupDelay, setPopupDelay] = useState(5);

  const [admobEnabled, setAdmobEnabled] = useState(false);
  const [admobBannerId, setAdmobBannerId] = useState('');
  const [admobInterstitialId, setAdmobInterstitialId] = useState('');
  const [admobPublisherId, setAdmobPublisherId] = useState('');

  const [adsterraEnabled, setAdsterraEnabled] = useState(false);
  const [adsterraDirectLink, setAdsterraDirectLink] = useState('');
  const [adsterraScriptSnippet, setAdsterraScriptSnippet] = useState('');
  const [adsterraSmartLink, setAdsterraSmartLink] = useState('');
  const [adsterraPopunderCode, setAdsterraPopunderCode] = useState('');
  const [adsterraNativeBannerCode, setAdsterraNativeBannerCode] = useState('');
  const [adsterraSocialBarCode, setAdsterraSocialBarCode] = useState('');

  // Google AdSense state
  const [adsenseEnabled, setAdsenseEnabled] = useState(false);
  const [adsenseClient, setAdsenseClient] = useState('ca-pub-7754901927724370');
  const [adsenseSlot, setAdsenseSlot] = useState('6901713593');
  const [adsenseCode, setAdsenseCode] = useState('');
  const [adsenseShowTopHeader, setAdsenseShowTopHeader] = useState(false);
  const [adsenseShowAbovePlayer, setAdsenseShowAbovePlayer] = useState(false);
  const [adsenseShowBelowPlayer, setAdsenseShowBelowPlayer] = useState(true);
  const [adsenseShowSearchOverlay, setAdsenseShowSearchOverlay] = useState(false);
  const [adsenseShowBottomFooter, setAdsenseShowBottomFooter] = useState(false);
  const [adsenseFormat, setAdsenseFormat] = useState<'display' | 'in-feed' | 'in-article' | 'multiplex'>('display');
 
  // Settle inputs when settings load from DB
  useEffect(() => {
    if (adsSettings) {
      setBannerEnabled(!!adsSettings.bannerEnabled);
      setBannerImageUrl(adsSettings.bannerImageUrl || '');
      setBannerTargetUrl(adsSettings.bannerTargetUrl || '');
 
      setPopupEnabled(!!adsSettings.popupEnabled);
      setPopupUrl(adsSettings.popupUrl || '');
      setPopupDelay(adsSettings.popupDelay || 5);
 
      setAdmobEnabled(!!adsSettings.admobEnabled);
      setAdmobBannerId(adsSettings.admobBannerId || '');
      setAdmobInterstitialId(adsSettings.admobInterstitialId || '');
      setAdmobPublisherId(adsSettings.admobPublisherId || '');
 
      setAdsterraEnabled(!!adsSettings.adsterraEnabled);
      setAdsterraDirectLink(adsSettings.adsterraDirectLink || '');
      setAdsterraScriptSnippet(adsSettings.adsterraScriptSnippet || '');
      setAdsterraSmartLink(adsSettings.adsterraSmartLink || '');
      setAdsterraPopunderCode(adsSettings.adsterraPopunderCode || '');
      setAdsterraNativeBannerCode(adsSettings.adsterraNativeBannerCode || '');
      setAdsterraSocialBarCode(adsSettings.adsterraSocialBarCode || '');
 
      // Load AdSense
      setAdsenseEnabled(!!adsSettings.adsenseEnabled);
      setAdsenseClient(adsSettings.adsenseClient || 'ca-pub-7754901927724370');
      setAdsenseSlot(adsSettings.adsenseSlot || '6901713593');
      setAdsenseCode(adsSettings.adsenseCode || '');
      setAdsenseShowTopHeader(adsSettings.adsenseShowTopHeader !== false); // default true if not explicitly set to false
      setAdsenseShowAbovePlayer(!!adsSettings.adsenseShowAbovePlayer);
      setAdsenseShowBelowPlayer(adsSettings.adsenseShowBelowPlayer !== false); // default true
      setAdsenseShowSearchOverlay(!!adsSettings.adsenseShowSearchOverlay);
      setAdsenseShowBottomFooter(!!adsSettings.adsenseShowBottomFooter);
      setAdsenseFormat(adsSettings.adsenseFormat || 'display');
    }
  }, [adsSettings]);
 
  const handleSave = async () => {
    const updatedSettings: AdSettings = {
      bannerEnabled,
      bannerImageUrl,
      bannerTargetUrl,
      popupEnabled,
      popupUrl,
      popupDelay: Number(popupDelay) || 5,
      admobEnabled,
      admobBannerId,
      admobInterstitialId,
      admobPublisherId,
      adsterraEnabled,
      adsterraDirectLink,
      adsterraScriptSnippet,
      adsterraSmartLink,
      adsterraPopunderCode,
      adsterraNativeBannerCode,
      adsterraSocialBarCode,
      // Google AdSense
      adsenseEnabled,
      adsenseClient,
      adsenseSlot,
      adsenseCode,
      adsenseShowTopHeader,
      adsenseShowAbovePlayer,
      adsenseShowBelowPlayer,
      adsenseShowSearchOverlay,
      adsenseShowBottomFooter,
      adsenseFormat
    };

    try {
      await onSaveAds(updatedSettings);
      showToast('Ads configuration saved to database!', 'success');
    } catch (e: any) {
      showToast(`Error preserving ads configuration: ${e?.message || e}`, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner Advertisements config */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-850 pb-3">
            <div className="flex items-center gap-2">
              <Layout className="w-5 h-5 text-red-500" />
              <h3 className="font-bold text-sm text-white">Custom Banner Ad Banner</h3>
            </div>
            <button
              onClick={() => setBannerEnabled(!bannerEnabled)}
              className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition ${
                bannerEnabled
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500'
                  : 'border-neutral-800 bg-neutral-950 text-neutral-400'
              }`}
            >
              {bannerEnabled ? 'ENABLED' : 'DISABLED'}
            </button>
          </div>

          <div className="space-y-3.5 text-xs">
            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold">Banner Image URL</label>
              <input
                type="text"
                value={bannerImageUrl}
                onChange={(e) => setBannerImageUrl(e.target.value)}
                placeholder="https://your-server.com/ads/promo.jpg"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold">Destination Redirect Link</label>
              <input
                type="text"
                value={bannerTargetUrl}
                onChange={(e) => setBannerTargetUrl(e.target.value)}
                placeholder="https://affiliate.leads/target_campaign"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none"
              />
            </div>
          </div>

          {bannerEnabled && bannerImageUrl && (
            <div className="pt-2">
              <span className="text-[10px] text-neutral-500 block mb-1">Banner Design Review</span>
              <img
                src={bannerImageUrl}
                alt="Banner Campaign Preview"
                className="w-full h-16 object-cover rounded-lg border border-neutral-800"
                onError={(e) => {
                  (e.target as any).style.display = 'none';
                }}
                referrerPolicy="no-referrer"
              />
            </div>
          )}
        </div>

        {/* Custom Popups Ads */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-850 pb-3">
            <div className="flex items-center gap-2">
              <MousePointer className="w-5 h-5 text-violet-500" />
              <h3 className="font-bold text-sm text-white">Direct Pop-up Redirect Ads</h3>
            </div>
            <button
              onClick={() => setPopupEnabled(!popupEnabled)}
              className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition ${
                popupEnabled
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500'
                  : 'border-neutral-800 bg-neutral-950 text-neutral-400'
              }`}
            >
              {popupEnabled ? 'ENABLED' : 'DISABLED'}
            </button>
          </div>

          <div className="space-y-3.5 text-xs">
            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold">Pop-up Redirection Target</label>
              <input
                type="text"
                value={popupUrl}
                onChange={(e) => setPopupUrl(e.target.value)}
                placeholder="https://ad-network.com/campaign_link"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold">App Delay Before Pop (Seconds)</label>
              <input
                type="number"
                value={popupDelay}
                onChange={(e) => setPopupDelay(Number(e.target.value))}
                placeholder="5"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white"
              />
            </div>
          </div>
        </div>

        {/* Google AdSense Integration & Space Control */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-5 md:col-span-2">
          <div className="flex items-center justify-between border-b border-neutral-850 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-500 font-bold text-sm">
                Ad
              </div>
              <div>
                <h3 className="font-bold text-sm text-white">Google AdSense Integration</h3>
                <p className="text-[10px] text-neutral-500 font-medium">Configure auto-optimizing responsive display ads and placement controls</p>
              </div>
            </div>
            <button
              onClick={() => setAdsenseEnabled(!adsenseEnabled)}
              className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition cursor-pointer ${
                adsenseEnabled
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500'
                  : 'border-neutral-800 bg-neutral-950 text-neutral-400'
              }`}
            >
              {adsenseEnabled ? 'ACTIVE / RUNNING' : 'DISABLED'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            {/* Left side parameters */}
            <div className="lg:col-span-2 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-neutral-400 font-semibold">Publisher Client ID</label>
                  <input
                    type="text"
                    value={adsenseClient}
                    onChange={(e) => setAdsenseClient(e.target.value)}
                    placeholder="ca-pub-7754901927724370"
                    className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500/40"
                  />
                  <span className="text-[10px] text-neutral-500 block">The publisher account ID (format: ca-pub-xxxxxxxxxxxxxx)</span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-neutral-400 font-semibold">Ad Unit Slot ID</label>
                  <input
                    type="text"
                    value={adsenseSlot}
                    onChange={(e) => setAdsenseSlot(e.target.value)}
                    placeholder="6901713593"
                    className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500/40"
                  />
                  <span className="text-[10px] text-neutral-500 block">The specific 10-digit ad unit identifier</span>
                </div>
              </div>

              {/* AdSense Ad Unit Type Selector matching the AdSense Dashboard */}
              <div className="space-y-2.5">
                <label className="text-neutral-400 font-semibold block">Select AdSense Ad Unit Type (Matches Google AdSense console)</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Display Ads Option */}
                  <button
                    type="button"
                    onClick={() => setAdsenseFormat('display')}
                    className={`p-3.5 rounded-xl border text-left transition relative flex flex-col gap-1 cursor-pointer ${
                      adsenseFormat === 'display'
                        ? 'border-amber-500 bg-amber-500/5 text-white shadow-md shadow-amber-500/5'
                        : 'border-neutral-800 bg-neutral-950/60 text-neutral-400 hover:border-neutral-700 hover:bg-neutral-950'
                    }`}
                  >
                    {adsenseFormat === 'display' && (
                      <span className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-amber-500 flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 text-black stroke-[3]" />
                      </span>
                    )}
                    <span className="font-bold text-xs text-neutral-100 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                      Display ads
                    </span>
                    <span className="text-[10px] text-neutral-500 leading-snug">
                      A great all-rounder that's designed to work well anywhere on pages.
                    </span>
                  </button>

                  {/* In-feed Ads Option */}
                  <button
                    type="button"
                    onClick={() => setAdsenseFormat('in-feed')}
                    className={`p-3.5 rounded-xl border text-left transition relative flex flex-col gap-1 cursor-pointer ${
                      adsenseFormat === 'in-feed'
                        ? 'border-amber-500 bg-amber-500/5 text-white shadow-md shadow-amber-500/5'
                        : 'border-neutral-800 bg-neutral-950/60 text-neutral-400 hover:border-neutral-700 hover:bg-neutral-950'
                    }`}
                  >
                    {adsenseFormat === 'in-feed' && (
                      <span className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-amber-500 flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 text-black stroke-[3]" />
                      </span>
                    )}
                    <span className="font-bold text-xs text-neutral-100 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      In-feed ads
                    </span>
                    <span className="text-[10px] text-neutral-500 leading-snug">
                      Match the look of your site and fit in between cards, posts and lists.
                    </span>
                  </button>

                  {/* In-article Ads Option */}
                  <button
                    type="button"
                    onClick={() => setAdsenseFormat('in-article')}
                    className={`p-3.5 rounded-xl border text-left transition relative flex flex-col gap-1 cursor-pointer ${
                      adsenseFormat === 'in-article'
                        ? 'border-amber-500 bg-amber-500/5 text-white shadow-md shadow-amber-500/5'
                        : 'border-neutral-800 bg-neutral-950/60 text-neutral-400 hover:border-neutral-700 hover:bg-neutral-950'
                    }`}
                  >
                    {adsenseFormat === 'in-article' && (
                      <span className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-amber-500 flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 text-black stroke-[3]" />
                      </span>
                    )}
                    <span className="font-bold text-xs text-neutral-100 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                      In-article ads
                    </span>
                    <span className="text-[10px] text-neutral-500 leading-snug">
                      Match your site style and work perfectly with article/info pages.
                    </span>
                  </button>

                  {/* Multiplex Ads Option */}
                  <button
                    type="button"
                    onClick={() => setAdsenseFormat('multiplex')}
                    className={`p-3.5 rounded-xl border text-left transition relative flex flex-col gap-1 cursor-pointer ${
                      adsenseFormat === 'multiplex'
                        ? 'border-amber-500 bg-amber-500/5 text-white shadow-md shadow-amber-500/5'
                        : 'border-neutral-800 bg-neutral-950/60 text-neutral-400 hover:border-neutral-700 hover:bg-neutral-950'
                    }`}
                  >
                    {adsenseFormat === 'multiplex' && (
                      <span className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-amber-500 flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 text-black stroke-[3]" />
                      </span>
                    )}
                    <span className="font-bold text-xs text-neutral-100 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
                      Multiplex ads
                    </span>
                    <span className="text-[10px] text-neutral-500 leading-snug">
                      Grid-based ad recommendation units displaying multiple native ads.
                    </span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-neutral-400 font-semibold">Paste AdSense Custom Code / Script Block directly (Optional)</label>
                  <span className="text-[9px] bg-neutral-850 text-neutral-400 px-2 py-0.5 rounded uppercase font-bold">Raw Embed Override</span>
                </div>
                <textarea
                  value={adsenseCode}
                  onChange={(e) => setAdsenseCode(e.target.value)}
                  placeholder={`<!-- Paste direct AdSense code here -->\n<ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-7754901927724370" data-ad-slot="6901713593" data-ad-format="auto" data-full-width-responsive="true"></ins>`}
                  className="w-full h-24 p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white font-mono placeholder:text-neutral-700 focus:outline-none focus:border-amber-500/40"
                  rows={4}
                />
                <span className="text-[10px] text-neutral-500 block leading-normal">
                  If you paste a custom/raw HTML block, the app will render it verbatim in the selected positions. Leave this empty to automatically generate the ideal responsive layout using the Publisher Client ID and Slot ID above.
                </span>
              </div>
            </div>

            {/* Space Control checkboxes */}
            <div className="bg-neutral-950/40 border border-neutral-850/60 rounded-2xl p-4.5 space-y-3.5">
              <span className="font-bold text-xs text-neutral-200 block uppercase tracking-wider">Ads Space Placement Control</span>
              <p className="text-[10px] text-neutral-500 leading-normal">Configure exactly where the Google AdSense units appear inside your application platform</p>
              
              <div className="space-y-2.5 pt-2">
                <label className="flex items-center gap-3 p-2 bg-neutral-900/40 rounded-xl border border-neutral-850 hover:bg-neutral-900/60 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adsenseShowTopHeader}
                    onChange={(e) => setAdsenseShowTopHeader(e.target.checked)}
                    className="accent-amber-500 w-4 h-4"
                  />
                  <span className="text-xs text-neutral-200 font-medium">Top Header Banner</span>
                </label>

                <label className="flex items-center gap-3 p-2 bg-neutral-900/40 rounded-xl border border-neutral-850 hover:bg-neutral-900/60 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adsenseShowAbovePlayer}
                    onChange={(e) => setAdsenseShowAbovePlayer(e.target.checked)}
                    className="accent-amber-500 w-4 h-4"
                  />
                  <span className="text-xs text-neutral-200 font-medium">Above Stream Player</span>
                </label>

                <label className="flex items-center gap-3 p-2 bg-neutral-900/40 rounded-xl border border-neutral-850 hover:bg-neutral-900/60 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adsenseShowBelowPlayer}
                    onChange={(e) => setAdsenseShowBelowPlayer(e.target.checked)}
                    className="accent-amber-500 w-4 h-4"
                  />
                  <span className="text-xs text-neutral-200 font-medium">Below Stream Player</span>
                </label>

                <label className="flex items-center gap-3 p-2 bg-neutral-900/40 rounded-xl border border-neutral-850 hover:bg-neutral-900/60 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adsenseShowSearchOverlay}
                    onChange={(e) => setAdsenseShowSearchOverlay(e.target.checked)}
                    className="accent-amber-500 w-4 h-4"
                  />
                  <span className="text-xs text-neutral-200 font-medium">Inside Search Overlay</span>
                </label>

                <label className="flex items-center gap-3 p-2 bg-neutral-900/40 rounded-xl border border-neutral-850 hover:bg-neutral-900/60 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adsenseShowBottomFooter}
                    onChange={(e) => setAdsenseShowBottomFooter(e.target.checked)}
                    className="accent-amber-500 w-4 h-4"
                  />
                  <span className="text-xs text-neutral-200 font-medium">Bottom Footer Block</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* AdMob Integrations */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-4 md:col-span-2">
          <div className="flex items-center justify-between border-b border-neutral-850 pb-3">
            <div className="flex items-center gap-2">
              <Maximize className="w-5 h-5 text-amber-500" />
              <h3 className="font-bold text-sm text-white">Google AdMob Mobile Application IDs</h3>
            </div>
            <button
              onClick={() => setAdmobEnabled(!admobEnabled)}
              className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition ${
                admobEnabled
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500'
                  : 'border-neutral-800 bg-neutral-950 text-neutral-400'
              }`}
            >
              {admobEnabled ? 'ENABLED' : 'DISABLED'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold">AdMob Banner Unit ID</label>
              <input
                type="text"
                value={admobBannerId}
                onChange={(e) => setAdmobBannerId(e.target.value)}
                placeholder="ca-app-pub-3940284039402940/1234567890"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold">AdMob Interstitial Unit ID</label>
              <input
                type="text"
                value={admobInterstitialId}
                onChange={(e) => setAdmobInterstitialId(e.target.value)}
                placeholder="ca-app-pub-3940284039402940/0987654321"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold">Publisher Account ID (Optional)</label>
              <input
                type="text"
                value={admobPublisherId}
                onChange={(e) => setAdmobPublisherId(e.target.value)}
                placeholder="pub-3940284039402940"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white"
              />
            </div>
          </div>
        </div>

        {/* Adsterra Integration Settings */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-4 md:col-span-2">
          <div className="flex items-center justify-between border-b border-neutral-850 pb-3">
            <div className="flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-emerald-500 animate-bounce" />
              <div>
                <h3 className="font-bold text-sm text-white">Adsterra Campaign Network</h3>
                <p className="text-[10px] text-neutral-500 font-medium">Bypass conventional mobile setups & run high-yield popunder codes</p>
              </div>
            </div>
            <button
              onClick={() => setAdsterraEnabled(!adsterraEnabled)}
              className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition cursor-pointer ${
                adsterraEnabled
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500'
                  : 'border-neutral-800 bg-neutral-950 text-neutral-400'
              }`}
            >
              {adsterraEnabled ? 'ACTIVE / RUNNING' : 'DISABLED'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-neutral-400 font-semibold text-[11px]">Adsterra Smart Link (Smartlink Smart Router URL)</label>
                <span className="text-[9px] text-emerald-500 bg-emerald-950/25 px-2 py-0.5 rounded uppercase font-bold">A.I. Traffic Router</span>
              </div>
              <input
                type="text"
                value={adsterraSmartLink}
                onChange={(e) => setAdsterraSmartLink(e.target.value)}
                placeholder="https://glorious-rate.com/smart/98765432"
                className="w-full h-11 px-3.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder:text-neutral-700 focus:outline-none focus:border-emerald-500/40"
              />
              <span className="text-[10px] text-neutral-500 block leading-normal">
                High-yield smart links that serve match-ready interstitial, tab-under, or mobile target campaigns dynamically.
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-neutral-400 font-semibold text-[11px]">Adsterra Popunder Code or Direct Link</label>
                <span className="text-[9px] text-red-500 bg-red-950/25 px-2 py-0.5 rounded uppercase font-bold">High CTR Popunder</span>
              </div>
              <textarea
                value={adsterraPopunderCode || adsterraDirectLink}
                onChange={(e) => {
                  setAdsterraPopunderCode(e.target.value);
                  setAdsterraDirectLink(e.target.value); // Sync both for seamless backend compatibility
                }}
                placeholder="Embed code <script> ... </script> or Popunder code link"
                className="w-full h-16 p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white font-mono placeholder:text-neutral-700 focus:outline-none focus:border-red-500/40"
                rows={2}
              />
              <span className="text-[10px] text-neutral-500 block leading-normal">
                Auto-triggered popunder redirects or codes to inject background ads during normal site interactions.
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-neutral-400 font-semibold text-[11px]">Adsterra Native Banner Integration Snippet</label>
                <span className="text-[9px] text-blue-500 bg-blue-950/25 px-2 py-0.5 rounded uppercase font-bold">Native Ads</span>
              </div>
              <textarea
                value={adsterraNativeBannerCode}
                onChange={(e) => setAdsterraNativeBannerCode(e.target.value)}
                placeholder="Paste the <script> ... </script> or placement iframe snippet from Adsterra"
                className="w-full h-16 p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white font-mono placeholder:text-neutral-700 focus:outline-none focus:border-blue-500/40"
                rows={2}
              />
              <span className="text-[10px] text-neutral-500 block leading-normal">
                Renders custom native banner placement rows seamlessly for desktop and mobile players.
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-neutral-400 font-semibold text-[11px]">Adsterra Social Bar Snippet Code</label>
                <span className="text-[9px] text-purple-500 bg-purple-950/25 px-2 py-0.5 rounded uppercase font-bold">Social Dialog Bar</span>
              </div>
              <textarea
                value={adsterraSocialBarCode}
                onChange={(e) => setAdsterraSocialBarCode(e.target.value)}
                placeholder="Paste the Social Bar script widget snippet provided by Adsterra"
                className="w-full h-16 p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white font-mono placeholder:text-neutral-700 focus:outline-none focus:border-purple-500/40"
                rows={2}
              />
              <span className="text-[10px] text-neutral-500 block leading-normal">
                Generates high-CTR floating notification bubbles or social interaction alerts on standard viewable pages.
              </span>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <div className="flex justify-between items-center">
                <label className="text-neutral-400 font-semibold text-[11px]">Global Adsterra Legacy Integration/Banner Snippet</label>
                <span className="text-[9px] text-yellow-500 bg-yellow-950/25 px-2 py-0.5 rounded uppercase font-bold">Fallback Script</span>
              </div>
              <textarea
                value={adsterraScriptSnippet}
                onChange={(e) => setAdsterraScriptSnippet(e.target.value)}
                placeholder="Paste the global/legacy script snippet provided by Adsterra if needed"
                className="w-full h-16 p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white font-mono placeholder:text-neutral-700 focus:outline-none focus:border-yellow-500/40"
                rows={2}
              />
              <span className="text-[10px] text-neutral-500 block leading-normal">
                Any tracking, alert dialog scripts or legacy fallback units placed here will safely self-evaluate for non-VIP accounts.
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-950 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-neutral-400 space-y-1">
          <span className="font-bold text-white block">VIP Ad Exception Engine</span>
          <p>
            When advertisements are saved here, the systems automatically hide custom banners, popups, and AdMob requests from users with upgraded VIP configurations. Free users will encounter the configured placements.
          </p>
        </div>
      </div>

      <button
        onClick={handleSave}
        className="w-full h-13 bg-gradient-to-r from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 text-white font-bold rounded-xl text-sm tracking-wide shadow-lg shadow-red-950/40 cursor-pointer flex items-center justify-center gap-2"
      >
        <Save className="w-4 h-4" /> Save Ad Management Setup
      </button>
    </div>
  );
};
