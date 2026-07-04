import React, { useState, useEffect } from 'react';
import { Users as UsersIcon, Crown, CheckCircle, Search, HelpCircle, X, ShieldAlert, Shield, Award, Calendar, ExternalLink, Trash2, Ban } from 'lucide-react';
import { User, PaymentRequest, SubscriptionPlan } from '../types';

interface UsersProps {
  users: User[];
  paymentRequests: PaymentRequest[];
  subscriptions: SubscriptionPlan[];
  onToggleVip: (userId: string, isVip: boolean, planName?: string, durationDays?: number) => Promise<void>;
  onApprovePayment: (requestId: string, userId: string, subId: string) => Promise<void>;
  onRejectPayment: (requestId: string) => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void>;
  onToggleBanUser: (userId: string, isBanned: boolean) => Promise<void>;
  onToggleAdminUser: (userId: string, isAdmin: boolean) => Promise<void>;
  onViewImage: (url: string) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export const Users: React.FC<UsersProps> = ({
  users,
  paymentRequests,
  subscriptions,
  onToggleVip,
  onApprovePayment,
  onRejectPayment,
  onDeleteUser,
  onToggleBanUser,
  onToggleAdminUser,
  onViewImage,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<'list' | 'pending' | 'vip'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Manual upgrades duration
  const [manualDurationDays, setManualDurationDays] = useState('30');
  const [manualPlanName, setManualPlanName] = useState('Manual VIP');

  // Sync / reset confirmation state when active user changes
  useEffect(() => {
    setConfirmDelete(false);
  }, [selectedUser?.id]);

  const filteredUsers = users.filter((u) => 
    (u.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (u.email || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const pendingPayments = paymentRequests.filter((p) => p.status === 'pending');
  const vipUsersList = users.filter((u) => u.isVip);

  const formatTime = (timestamp?: number) => {
    if (!timestamp) return 'N/A';
    return new Date(timestamp).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const handleManualVipToggle = async () => {
    if (!selectedUser) return;
    const makeVip = !selectedUser.isVip;
    const days = parseInt(manualDurationDays) || 30;

    try {
      await onToggleVip(selectedUser.id, makeVip, manualPlanName, days);
      showToast(makeVip ? 'Upgraded user to VIP status!' : 'Revoked VIP status successfully!', 'success');
      setSelectedUser(null);
    } catch (e) {
      showToast('Error modifying status', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub tabs in User center */}
      <div className="flex gap-2 border-b border-neutral-800 pb-3">
        <button
          onClick={() => setActiveTab('list')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'list'
              ? 'bg-red-600 text-white shadow shadow-red-600/30'
              : 'text-neutral-400 hover:text-white bg-transparent border border-neutral-800'
          }`}
        >
          <UsersIcon className="w-4 h-4" /> Registered Users ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('vip')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'vip'
              ? 'bg-red-600 text-white shadow shadow-red-600/30'
              : 'text-neutral-400 hover:text-white bg-transparent border border-neutral-800'
          }`}
        >
          <Crown className="w-4 h-4 text-amber-500" /> Active VIPs ({vipUsersList.length})
        </button>
        <button
          onClick={() => setActiveTab('pending')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer flex items-center gap-2 relative ${
            activeTab === 'pending'
              ? 'bg-red-600 text-white shadow shadow-red-600/30'
              : 'text-neutral-400 hover:text-white bg-transparent border border-neutral-800'
          }`}
        >
          <CheckCircle className="w-4 h-4 text-emerald-500" /> Pending Approvals
          {pendingPayments.length > 0 && (
            <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full text-[10px] font-extrabold bg-red-600 text-white flex items-center justify-center animate-pulse">
              {pendingPayments.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'list' && (
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center border-b border-neutral-800 pb-4 mb-4">
            <h3 className="font-bold text-base text-white flex items-center gap-2">
              <UsersIcon className="w-4 h-4 text-red-500" />
              <span>Registered Accounts List</span>
            </h3>
            <div className="relative w-full sm:w-72">
              <input
                type="text"
                placeholder="Search users by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-10 pl-9 pr-4 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none"
              />
              <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-3.5" />
            </div>
          </div>

          <div className="space-y-2 max-h-[500px] overflow-y-auto no-scrollbar">
            {filteredUsers.length === 0 ? (
              <div className="text-center py-16 text-neutral-500">
                <HelpCircle className="w-12 h-12 mx-auto mb-3 opacity-30 text-neutral-500" />
                <p className="text-sm">No matched registered users found</p>
              </div>
            ) : (
              filteredUsers.map((u) => (
                <div
                  key={u.id}
                  onClick={() => setSelectedUser(u)}
                  className="p-3.5 flex items-center justify-between bg-neutral-950/70 border border-neutral-800/80 rounded-xl transition hover:border-neutral-700 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={u.profileImage || 'https://www.gravatar.com/avatar/?d=mp'}
                      alt=""
                      className="w-10 h-10 rounded-xl object-cover bg-neutral-850"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-white truncate">{u.name || 'Anonymous User'}</h4>
                      <p className="text-xs text-neutral-400 mt-0.5 truncate">{u.email || 'No email associated'}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {u.isAdmin && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded tracking-wide bg-violet-600/20 text-violet-400 border border-violet-500/35">
                        ADMIN
                      </span>
                    )}
                    {u.isBanned && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded tracking-wide bg-red-650/10 text-red-500 border border-red-500/20">
                        BANNED
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded tracking-wide ${
                        u.isVip
                          ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                          : 'bg-neutral-800 text-neutral-400'
                      }`}
                    >
                      {u.isVip ? 'VIP' : 'FREE USER'}
                    </span>
                    <Award className={`w-4 h-4 ${u.isVip ? 'text-amber-500' : 'text-neutral-600'}`} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'vip' && (
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6">
          <div className="flex items-center gap-3 border-b border-neutral-800 pb-3 mb-4">
            <Crown className="w-5 h-5 text-amber-500" />
            <h3 className="text-base font-bold text-white">Active Premium Subscribers</h3>
          </div>

          <div className="space-y-4 max-h-[500px] overflow-y-auto no-scrollbar">
            {vipUsersList.length === 0 ? (
              <div className="text-center py-16 text-neutral-500">
                <Crown className="w-12 h-12 mx-auto mb-3 opacity-30 text-amber-500" />
                <p className="text-sm">No premium accounts on active tier currently</p>
              </div>
            ) : (
              vipUsersList.map((u) => {
                const isExpired = u.vipExpiry && u.vipExpiry < Date.now();
                return (
                  <div
                    key={u.id}
                    onClick={() => setSelectedUser(u)}
                    className="p-4 bg-gradient-to-br from-neutral-950/80 to-amber-950/10 border border-neutral-850 hover:border-amber-500/30 rounded-xl transition cursor-pointer text-xs space-y-3"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <img
                          src={u.profileImage || 'https://www.gravatar.com/avatar/?d=mp'}
                          alt=""
                          className="w-10 h-10 rounded-xl object-cover bg-neutral-850 border border-amber-500/20"
                          referrerPolicy="no-referrer"
                        />
                        <div>
                          <h4 className="font-bold text-sm text-white">{u.name || 'Anonymous User'}</h4>
                          <span className="text-[10px] text-amber-400 font-bold tracking-wider">{u.vipPlan || 'VIP Plan'}</span>
                        </div>
                      </div>
                      {isExpired ? (
                        <span className="px-2 py-0.5 rounded bg-red-600/10 border border-red-500/20 text-red-500 text-[10px] font-bold">EXPIRED</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-600/15 border border-emerald-500/15 text-emerald-500 text-[10px] font-bold">ACTIVE</span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-neutral-400">
                      <div className="p-2 rounded bg-neutral-900 border border-neutral-850">
                        <span className="text-[10px] text-neutral-500 block">Subscription IssuedAt</span>
                        <span className="font-medium text-neutral-200">{formatTime(u.vipStartDate)}</span>
                      </div>
                      <div className="p-2 rounded bg-neutral-900 border border-neutral-850">
                        <span className="text-[10px] text-neutral-500 block">Expiration Term</span>
                        <span className="font-semibold text-amber-500">{formatTime(u.vipExpiry)}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {activeTab === 'pending' && (
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6">
          <div className="flex items-center gap-3 border-b border-neutral-800 pb-3 mb-4">
            <CheckCircle className="w-5 h-5 text-emerald-500" />
            <h3 className="text-base font-bold text-white">Pending Payment approvals</h3>
          </div>

          <div className="space-y-4">
            {pendingPayments.length === 0 ? (
              <div className="text-center py-20 text-neutral-500">
                <CheckCircle className="w-14 h-14 mx-auto mb-4 opacity-20 text-emerald-500 animate-pulse" />
                <p className="text-sm font-semibold text-neutral-300">Prismatic Shield Secure</p>
                <p className="text-xs text-neutral-500 mt-1">No pending transaction approvals at this hour.</p>
              </div>
            ) : (
              pendingPayments.map((p) => {
                const userObj = users.find((u) => u.id === p.userId) || {};
                const subPlan = subscriptions.find((s) => s.id === p.subscriptionId) || {};
                return (
                  <div
                    key={p.id}
                    className="p-5 border border-neutral-800 rounded-2xl bg-neutral-950/70 text-xs space-y-4"
                  >
                    <div className="flex items-start justify-between pb-2 border-b border-neutral-900">
                      <div className="flex items-center gap-3">
                        <img
                          src={userObj.profileImage || 'https://www.gravatar.com/avatar/?d=mp'}
                          alt=""
                          className="w-11 h-11 rounded-xl object-cover bg-neutral-850"
                          referrerPolicy="no-referrer"
                        />
                        <div>
                          <h4 className="font-bold text-sm text-white">{userObj.name || 'Anonymous User'}</h4>
                          <p className="text-[11px] text-neutral-400 mt-0.5">{userObj.email || 'No email'}</p>
                        </div>
                      </div>
                      <span className="text-neutral-500 font-medium">{formatTime(p.createdAt)}</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-neutral-400">
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="p-2.5 rounded bg-neutral-900 border border-neutral-850">
                            <span className="text-[10px] text-neutral-500 block">Requested Plan</span>
                            <span className="font-bold text-neutral-100">{subPlan.name || 'Deleted Plan'}</span>
                          </div>
                          <div className="p-2.5 rounded bg-neutral-900 border border-neutral-850">
                            <span className="text-[10px] text-neutral-500 block">Duration Days</span>
                            <span className="font-bold text-neutral-100">{subPlan.duration || 0} Days</span>
                          </div>
                          <div className="p-2.5 rounded bg-neutral-900 border border-neutral-850">
                            <span className="text-[10px] text-neutral-500 block">Cost / Value</span>
                            <span className="font-bold text-amber-500 text-sm">₹{subPlan.price || 0}</span>
                          </div>
                          <div className="p-2.5 rounded bg-neutral-900 border border-neutral-850">
                            <span className="text-[10px] text-neutral-500 block">UTR Reference</span>
                            <span className="font-medium text-neutral-200 select-all font-mono truncate block">
                              {p.utrNumber || 'N/A'}
                            </span>
                          </div>
                        </div>

                        <div className="flex gap-2 pt-2 col-span-2">
                          <button
                            onClick={() => onApprovePayment(p.id!, p.userId, p.subscriptionId)}
                            className="flex-1 h-11 bg-emerald-600 hover:bg-emerald-500 text-black font-bold rounded-xl text-xs cursor-pointer transition shadow shadow-emerald-500/10 flex items-center justify-center gap-1.5"
                          >
                            <CheckCircle className="w-4 h-4" /> Approve & Issue VIP
                          </button>
                          <button
                            onClick={() => onRejectPayment(p.id!)}
                            className="flex-1 h-11 bg-red-600/10 text-red-550 border border-red-500/20 hover:bg-red-650/20 font-semibold rounded-xl text-xs cursor-pointer transition"
                          >
                            Reject Request
                          </button>
                        </div>
                      </div>

                      <div>
                        {p.screenshot ? (
                          <div className="space-y-1.5">
                            <span className="text-[10px] text-neutral-500">Receipt Screenshot Reference</span>
                            <div className="relative aspect-video rounded-xl bg-neutral-900 border border-neutral-850 overflow-hidden flex items-center justify-center">
                              <img
                                src={p.screenshot}
                                alt="Uploader confirmation"
                                className="w-full h-full object-contain cursor-zoom-in"
                                onClick={() => onViewImage(p.screenshot!)}
                                referrerPolicy="no-referrer"
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="p-4 rounded-xl border border-dashed border-neutral-850 bg-neutral-900/10 flex flex-col items-center justify-center gap-2 h-full text-center">
                            <ShieldAlert className="w-6 h-6 text-neutral-600" />
                            <span className="text-neutral-500 text-[10px]">No image screenshot furnished for this request</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* User Editing Modal */}
      {selectedUser && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-sm p-5 relative shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-neutral-850 pb-2.5 flex-shrink-0">
              <span className="font-bold text-white text-base">Modify User Account</span>
              <button
                onClick={() => setSelectedUser(null)}
                className="w-7 h-7 bg-neutral-950 border border-neutral-800 rounded-full flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-4 pt-4 pr-1 scrollbar-thin">
              <div className="text-center py-2 space-y-2">
                <img
                  src={selectedUser.profileImage || 'https://www.gravatar.com/avatar/?d=mp'}
                  alt=""
                  className="w-16 h-16 rounded-2xl mx-auto object-cover border-2 border-neutral-800 shadow"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <h4 className="font-bold text-neutral-100 text-sm">{selectedUser.name || 'Anonymous User'}</h4>
                  <p className="text-xs text-neutral-500 mt-0.5">{selectedUser.email || 'No email'}</p>
                </div>
                <div className="pt-1.5 flex flex-wrap justify-center gap-1.5">
                  {selectedUser.isAdmin && (
                    <span className="text-[9px] font-black px-2 py-0.5 rounded bg-violet-600/20 text-violet-400 border border-violet-500/30">
                      ADMIN
                    </span>
                  )}
                  {selectedUser.isBanned && (
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-red-650/15 text-red-500 border border-red-500/20">
                      BANNED
                    </span>
                  )}
                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded tracking-wide ${
                      selectedUser.isVip
                        ? 'bg-amber-500/15 text-amber-500 border border-amber-500/20'
                        : 'bg-neutral-850 text-neutral-500'
                    }`}
                  >
                    {selectedUser.isVip ? 'PREMIUM ACTIVATED' : 'FREE SYSTEM TIER'}
                  </span>
                </div>
              </div>

              {selectedUser.isVip && (
                <div className="grid grid-cols-2 gap-2 text-neutral-400 text-[11px] bg-neutral-950 p-2.5 rounded-lg border border-neutral-850">
                  <div>
                    <span className="text-neutral-500 text-[9px]">Active Plan</span>
                    <span className="font-bold text-neutral-200 mt-0.5 block truncate">
                      {selectedUser.vipPlan || 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500 text-[9px]">Expires On</span>
                    <span className="font-semibold text-neutral-200 mt-0.5 block">
                      {formatTime(selectedUser.vipExpiry)}
                    </span>
                  </div>
                </div>
              )}

              {/* Upgrade custom VIP form section */}
              {!selectedUser.isVip && (
                <div className="space-y-3 pt-2 text-xs border-t border-neutral-850">
                  <span className="font-bold text-neutral-300 block">Manual Premium Provision</span>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] text-neutral-400 font-semibold">Plan Accent Name</label>
                      <input
                        type="text"
                        value={manualPlanName}
                        onChange={(e) => setManualPlanName(e.target.value)}
                        className="w-full h-8 px-2 bg-neutral-950 border border-neutral-850 rounded text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-neutral-400 font-semibold">Validity Days</label>
                      <input
                        type="number"
                        value={manualDurationDays}
                        onChange={(e) => setManualDurationDays(e.target.value)}
                        className="w-full h-8 px-2 bg-neutral-950 border border-neutral-850 rounded text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Safety Controls & Administrative Actions */}
              <div className="space-y-2 pt-3 border-t border-neutral-850">
                <span className="font-bold text-neutral-300 text-xs block">Account Security Controls</span>
                
                <div className="flex gap-2">
                  {/* Ban Button */}
                  <button
                    type="button"
                    onClick={async () => {
                      if (!selectedUser) return;
                      const nextBan = !selectedUser.isBanned;
                      try {
                        await onToggleBanUser(selectedUser.id, nextBan);
                        showToast(nextBan ? 'User successfully banned!' : 'User ban removed successfully!', 'success');
                        setSelectedUser(null);
                      } catch (e) {
                        showToast('Error modifying ban status', 'error');
                      }
                    }}
                    className={`flex-1 h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer border ${
                      selectedUser.isBanned
                        ? 'bg-emerald-600/10 text-emerald-500 border-emerald-500/20 hover:bg-emerald-650/20'
                        : 'bg-red-650/10 text-red-500 border-red-500/20 hover:bg-red-650/20'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    {selectedUser.isBanned ? 'Unban Account' : 'Ban Account'}
                  </button>

                  {/* Delete Button */}
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="flex-1 h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 bg-neutral-950 border border-neutral-800 hover:border-red-500/30 text-neutral-400 hover:text-red-500 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete User
                    </button>
                  ) : (
                    <div className="flex-1 flex gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!selectedUser) return;
                          try {
                            await onDeleteUser(selectedUser.id);
                            showToast('User account successfully deleted.', 'success');
                            setSelectedUser(null);
                          } catch (e) {
                            showToast('Error deleting user account', 'error');
                          }
                        }}
                        className="flex-1 h-9 rounded-xl text-[10px] font-black bg-red-650 text-white hover:bg-red-600 transition cursor-pointer flex items-center justify-center"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="h-9 px-2.5 rounded-xl text-[10px] font-medium bg-neutral-800 text-neutral-400 hover:text-white transition cursor-pointer flex items-center justify-center"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>

                {/* Admin Role Toggle */}
                <div className="pt-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!selectedUser) return;
                      const nextAdmin = !selectedUser.isAdmin;
                      try {
                        await onToggleAdminUser(selectedUser.id, nextAdmin);
                        showToast(nextAdmin ? 'Successfully granted Admin permissions!' : 'Successfully removed Admin permissions!', 'success');
                        setSelectedUser(null);
                      } catch (err: any) {
                        showToast(err.message || 'Error modifying admin permissions', 'error');
                      }
                    }}
                    className={`w-full h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer border ${
                      selectedUser.isAdmin
                        ? 'bg-violet-600/10 text-violet-400 border-violet-500/25 hover:bg-violet-650/20'
                        : 'bg-neutral-950 border border-neutral-800 text-neutral-400 hover:border-violet-500/30 hover:text-violet-400'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    {selectedUser.isAdmin ? 'Revoke Admin Permissions' : 'Grant Admin Permissions'}
                  </button>
                </div>
              </div>

              <button
                onClick={handleManualVipToggle}
                className={`w-full h-11 rounded-xl text-xs font-bold tracking-wide transition shadow cursor-pointer ${
                  selectedUser.isVip
                    ? 'bg-red-600 hover:bg-red-500 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 text-black shadow-amber-500/10'
                }`}
              >
                {selectedUser.isVip ? 'Revoke VIP Level Access' : 'Manually Grant Premium Access'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
