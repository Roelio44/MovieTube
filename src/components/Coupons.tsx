import React, { useState } from 'react';
import { Gift, Plus, Trash, HelpCircle, Users as UsersIcon, Calendar, Hash, Key, Clock } from 'lucide-react';
import { Coupon, CouponClaim } from '../types';

interface CouponsProps {
  coupons: Coupon[];
  onCreateCoupon: (code: string, days: number, maxClaims: number) => Promise<void>;
  onDeleteCoupon: (id: string) => Promise<void>;
}

export const Coupons: React.FC<CouponsProps> = ({
  coupons,
  onCreateCoupon,
  onDeleteCoupon,
}) => {
  const [code, setCode] = useState('');
  const [days, setDays] = useState(30);
  const [maxClaims, setMaxClaims] = useState(10);
  const [selectedCoupon, setSelectedCoupon] = useState<Coupon | null>(null);

  const handleCreate = async () => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) return;
    if (days <= 0 || maxClaims <= 0) return;
    await onCreateCoupon(cleanCode, days, maxClaims);
    setCode('');
    setDays(30);
    setMaxClaims(10);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {/* Create Coupon Card */}
      <div className="xl:col-span-1">
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-neutral-200">
            <Gift className="w-5 h-5 text-amber-500 animate-pulse" />
            <span>Generate Gift Coupon</span>
          </div>
          <p className="text-[11px] text-neutral-400 leading-relaxed">
            Create custom promo codes to grant instant VIP status with utilization limits and validity passes.
          </p>

          <div className="space-y-4 text-xs pt-1">
            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold flex items-center gap-1">
                <Key className="w-3.5 h-3.5 text-neutral-500" /> Coupon Promo Code
              </label>
              <input
                type="text"
                placeholder="PROMO100"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm font-mono tracking-wider text-white focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-600 uppercase"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-neutral-400 font-semibold flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-neutral-500" /> VIP Duration (Days)
                </label>
                <input
                  type="number"
                  min="1"
                  value={days}
                  onChange={(e) => setDays(Math.max(1, parseInt(e.target.value) || 0))}
                  className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-600"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-neutral-400 font-semibold flex items-center gap-1">
                  <Hash className="w-3.5 h-3.5 text-neutral-500" /> Claims Limit
                </label>
                <input
                  type="number"
                  min="1"
                  value={maxClaims}
                  onChange={(e) => setMaxClaims(Math.max(1, parseInt(e.target.value) || 0))}
                  className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-600"
                />
              </div>
            </div>
          </div>

          <button
            onClick={handleCreate}
            disabled={!code.trim()}
            className="w-full h-11 bg-red-600 hover:bg-red-500 disabled:bg-neutral-800 disabled:text-neutral-600 text-white font-semibold rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-md mt-2"
          >
            <Plus className="w-4 h-4" /> Generate Coupon Code
          </button>
        </div>
      </div>

      {/* Coupons List & Detail Block */}
      <div className="xl:col-span-2 space-y-6">
        {/* Main List Box */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-3 mb-4">
            <div className="flex items-center gap-3">
              <Gift className="w-5 h-5 text-red-500" />
              <h3 className="text-base font-bold text-white">All Active Coupons</h3>
            </div>
            <span className="text-[10px] bg-neutral-950 border border-neutral-800 text-neutral-400 px-2.5 py-1 rounded-full font-mono font-bold">
              Total: {coupons.length}
            </span>
          </div>

          <div className="space-y-3">
            {coupons.length === 0 ? (
              <div className="text-center py-16 text-neutral-500">
                <HelpCircle className="w-12 h-12 mx-auto mb-3 opacity-30 text-neutral-500" />
                <p className="text-sm">No coupons created in system yet</p>
                <p className="text-[10px] text-neutral-600 mt-1">Generate a code on the left pane to get started</p>
              </div>
            ) : (
              coupons.map((coupon) => {
                const claimsObj = coupon.claims || {};
                const claimsList = Object.values(claimsObj);
                const isSelected = selectedCoupon?.id === coupon.id;

                return (
                  <div
                    key={coupon.id}
                    className={`p-4 bg-neutral-950/70 border rounded-xl transition ${
                      isSelected ? 'border-amber-500/85 bg-neutral-950' : 'border-neutral-800/80 bg-neutral-950/40 hover:border-neutral-700'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-extrabold text-xs text-amber-500 bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded-lg uppercase tracking-wider">
                            {coupon.code}
                          </span>
                          <span className="text-[10px] bg-red-650/10 text-red-400 px-2 py-0.5 rounded-md font-bold">
                            {coupon.days} Days VIP
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-neutral-500 pt-0.5">
                          <span className="flex items-center gap-1 font-semibold">
                            <Clock className="w-3" /> Created: {new Date(coupon.createdAt).toLocaleDateString()}
                          </span>
                          <span className="flex items-center gap-1 font-semibold">
                            <UsersIcon className="w-3" /> Redemptions: {claimsList.length} / {coupon.maxClaims} limit
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setSelectedCoupon(isSelected ? null : coupon)}
                          className={`px-3.5 h-8.5 text-[10px] font-bold rounded-lg transition border flex items-center gap-1 cursor-pointer select-none ${
                            isSelected
                              ? 'bg-amber-500 text-black border-amber-500 font-extrabold'
                              : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:text-white'
                          }`}
                        >
                          <UsersIcon className="w-3.5 h-3.5" />
                          <span>Claims ({claimsList.length})</span>
                        </button>

                        <button
                          onClick={() => {
                            if (window.confirm(`Are you absolutely sure you want to delete coupon ${coupon.code}?`)) {
                              onDeleteCoupon(coupon.id!).then(() => {
                                if (isSelected) setSelectedCoupon(null);
                              });
                            }
                          }}
                          className="w-8.5 h-8.5 rounded-lg bg-red-650/15 text-red-500 hover:bg-red-650/25 flex items-center justify-center transition border border-red-500/10 cursor-pointer"
                        >
                          <Trash className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Coupon Claimers Modal/Subsegment */}
        {selectedCoupon && (
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-4 animate-fade-in-down">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div className="flex items-center gap-2">
                <UsersIcon className="w-5 h-5 text-amber-500" />
                <h3 className="text-xs font-extrabold text-white">
                  Redemptions List for <span className="text-amber-500 font-mono text-sm">{selectedCoupon.code}</span>
                </h3>
              </div>
              <button
                onClick={() => setSelectedCoupon(null)}
                className="text-neutral-500 hover:text-white text-xs font-semibold"
              >
                Close list
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {Object.keys(selectedCoupon.claims || {}).length === 0 ? (
                <div className="text-center py-10 text-neutral-500 text-xs">
                  This promo code has not been claimed by any registered profiles yet.
                </div>
              ) : (
                Object.values(selectedCoupon.claims || {}).map((claim: CouponClaim, index) => (
                  <div
                    key={index}
                    className="p-3 bg-neutral-950/45 border border-neutral-850 rounded-xl flex items-center justify-between text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-extrabold text-neutral-200">{claim.userName}</div>
                      <div className="text-[10px] text-neutral-500 font-semibold">{claim.userEmail}</div>
                    </div>
                    <div className="text-right space-y-0.5">
                      <div className="text-[10px] text-neutral-400 font-bold uppercase flex items-center gap-1 justify-end">
                        <Calendar className="w-3 h-3 text-neutral-500" /> Claimed Date
                      </div>
                      <div className="text-[10px] text-neutral-500 font-mono font-semibold">
                        {new Date(claim.claimedAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
