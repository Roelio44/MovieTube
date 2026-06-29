import React, { useState } from 'react';
import { CreditCard, Plus, Trash, HelpCircle, Save } from 'lucide-react';
import { SubscriptionPlan } from '../types';

interface SubscriptionsProps {
  subscriptions: SubscriptionPlan[];
  onCreatePlan: (plan: Omit<SubscriptionPlan, 'id'>) => Promise<void>;
  onDeletePlan: (id: string) => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export const Subscriptions: React.FC<SubscriptionsProps> = ({
  subscriptions,
  onCreatePlan,
  onDeletePlan,
  showToast,
}) => {
  const [subName, setSubName] = useState('');
  const [subPrice, setSubPrice] = useState('');
  const [subDuration, setSubDuration] = useState('');
  const [subFeatures, setSubFeatures] = useState('');

  const handleCreate = async () => {
    if (!subName.trim() || !subPrice || !subDuration) {
      showToast('All plan attributes are mandatory', 'error');
      return;
    }

    const planObj: Omit<SubscriptionPlan, 'id'> = {
      name: subName.trim(),
      price: Number(subPrice) || 0,
      duration: Number(subDuration) || 0,
      features: subFeatures.split('\n').map(f => f.trim()).filter(Boolean),
      createdAt: Date.now()
    };

    try {
      await onCreatePlan(planObj);
      setSubName('');
      setSubPrice('');
      setSubDuration('');
      setSubFeatures('');
    } catch (e) {}
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Create Box */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-850 pb-3">
          <Plus className="w-5 h-5 text-red-500" />
          <h3 className="font-bold text-sm text-white">Create Subscription Plan</h3>
        </div>

        <div className="space-y-3.5 text-xs">
          <div className="space-y-1.5">
            <label className="text-neutral-400 font-semibold">Plan Name</label>
            <input
              type="text"
              placeholder="e.g. Monthly VIP Pass"
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold">Price (₹)</label>
              <input
                type="number"
                placeholder="149"
                value={subPrice}
                onChange={(e) => setSubPrice(e.target.value)}
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold">Validity Duration (Days)</label>
              <input
                type="number"
                placeholder="30"
                value={subDuration}
                onChange={(e) => setSubDuration(e.target.value)}
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-neutral-400 font-semibold">Included Features (one per line)</label>
            <textarea
              placeholder="Full HD 1080p Streaming&#10;Direct Fast Download Links&#10;Premium TV Serials Access&#10;Absolute Ad-Free Experience"
              value={subFeatures}
              onChange={(e) => setSubFeatures(e.target.value)}
              rows={4}
              className="w-full p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white resize-none"
            />
          </div>
        </div>

        <button
          onClick={handleCreate}
          className="w-full h-12 bg-gradient-to-r from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 text-white font-bold rounded-xl text-xs tracking-wide cursor-pointer transition shadow"
        >
          Publish Subscription Plan
        </button>
      </div>

      {/* List Box */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-850 pb-3">
          <CreditCard className="w-5 h-5 text-red-500" />
          <h3 className="font-bold text-sm text-white">Active Subscription Plans</h3>
        </div>

        <div className="space-y-3">
          {subscriptions.length === 0 ? (
            <div className="text-center py-16 text-neutral-500">
              <HelpCircle className="w-12 h-12 mx-auto mb-3 opacity-30 text-neutral-500" />
              <p className="text-sm">No plans are established in DB yet</p>
            </div>
          ) : (
            subscriptions.map((s) => (
              <div
                key={s.id}
                className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-3 hover:border-neutral-750 transition"
              >
                <div className="flex items-center justify-between pb-1">
                  <div className="font-bold text-sm text-white">{s.name}</div>
                  <div className="font-extrabold text-base text-red-500">₹{s.price}</div>
                </div>

                <div className="space-y-1 sm:space-y-0 text-xs text-neutral-400 flex flex-wrap gap-y-1 gap-x-2.5">
                  <span className="font-bold text-neutral-300">{s.duration} Days Validity /</span>
                  {s.features.map((f, i) => (
                    <span key={i} className="bg-neutral-900 px-1 rounded-md text-[10px] text-neutral-400">
                      • {f}
                    </span>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => onDeletePlan(s.id!)}
                  className="w-full h-9 bg-red-650/10 text-red-500 hover:bg-red-650/15 font-semibold text-xs rounded-lg transition border border-red-500/10 cursor-pointer"
                >
                  Terminate Plan Structure
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
