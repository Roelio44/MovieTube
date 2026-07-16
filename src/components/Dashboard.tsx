import React, { useState } from 'react';
import { Film, Tv, Folder, Users, Crown, Clock, CheckCircle, Eye, Activity, Play, ShieldAlert } from 'lucide-react';
import { Movie, Serial, Category, User, PaymentRequest, SubscriptionPlan } from '../types';

interface DashboardProps {
  movies: Movie[];
  serials: Serial[];
  categories: Category[];
  users: User[];
  subscriptions: SubscriptionPlan[];
  paymentRequests: PaymentRequest[];
  onNavigate: (section: string) => void;
  onApprovePayment: (requestId: string, userId: string, subId: string) => Promise<void>;
  onRejectPayment: (requestId: string) => Promise<void>;
  onViewImage: (url: string) => void;
  onlineUsers?: any[];
  viewsMap?: Record<string, number>;
  maintenanceMode?: boolean;
  onToggleMaintenance?: (enabled: boolean) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  movies,
  serials,
  categories,
  users,
  subscriptions,
  paymentRequests,
  onNavigate,
  onApprovePayment,
  onRejectPayment,
  onViewImage,
  onlineUsers = [],
  viewsMap = {},
  maintenanceMode = false,
  onToggleMaintenance,
}) => {
  const [presenceTab, setPresenceTab] = useState<'online' | 'offline'>('online');

  // Compute Stats
  const totalMovies = movies.length;
  const totalSerials = serials.length;
  const totalCategories = categories.length;
  const totalUsers = users.length;
  const totalVips = users.filter((u) => u.isVip).length;

  // Sorting recent items (movies & serials merged)
  const recentItems = [
    ...movies.map(m => ({ ...m, type: 'Movie' as const })),
    ...serials.map(s => ({ ...s, type: 'Serial' as const }))
  ]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 5);

  const pendingPayments = paymentRequests.filter((p) => p.status === 'pending');

  // Active online users cutoff (within 2 minutes of real-time movement)
  const activeCutoff = Date.now() - 120000;
  const activeOnline = onlineUsers.filter((u) => u.lastActive && u.lastActive > activeCutoff);

  // Identify registered users who are online by email or user ID
  const onlineRegisteredEmails = new Set(activeOnline.map(o => o.email?.toLowerCase()).filter(Boolean));
  const onlineRegisteredIds = new Set(activeOnline.map(o => o.id).filter(Boolean));

  // Registered offline users list
  const offlineUsersList = users.filter(u => 
    !onlineRegisteredEmails.has(u.email?.toLowerCase()) && 
    !onlineRegisteredIds.has(u.id)
  );
  const registeredOfflineCount = offlineUsersList.length;

  // Popular items by cumulative database play count
  const popularItems = [
    ...movies.map(m => ({ ...m, type: 'Movie' as const })),
    ...serials.map(s => ({ ...s, type: 'Serial' as const }))
  ]
    .map(item => ({ ...item, views: viewsMap[item.id || ''] || 0 }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);

  const formatTime = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-4">
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 relative overflow-hidden transition-all duration-300 hover:border-red-600/30">
          <div className="w-10 h-10 rounded-xl flex items-center justify-content-center mb-4 bg-gradient-to-br from-red-600 to-red-800">
            <Film className="w-5 h-5 text-white" />
          </div>
          <div className="text-2xl font-extrabold tracking-tight" id="totalMovies">{totalMovies}</div>
          <div className="text-xs text-neutral-400 mt-1">Total Movies</div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-red-600/5 rounded-full filter blur-xl translate-x-4 -translate-y-4"></div>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 relative overflow-hidden transition-all duration-300 hover:border-violet-600/30">
          <div className="w-10 h-10 rounded-xl flex items-center justify-content-center mb-4 bg-gradient-to-br from-violet-600 to-violet-800">
            <Tv className="w-5 h-5 text-white" />
          </div>
          <div className="text-2xl font-extrabold tracking-tight" id="totalSerials">{totalSerials}</div>
          <div className="text-xs text-neutral-400 mt-1">Total Serials</div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-violet-600/5 rounded-full filter blur-xl translate-x-4 -translate-y-4"></div>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 relative overflow-hidden transition-all duration-300 hover:border-emerald-600/30">
          <div className="w-10 h-10 rounded-xl flex items-center justify-content-center mb-4 bg-gradient-to-br from-emerald-600 to-emerald-800">
            <Folder className="w-5 h-5 text-white" />
          </div>
          <div className="text-2xl font-extrabold tracking-tight" id="totalCategories">{totalCategories}</div>
          <div className="text-xs text-neutral-400 mt-1">Categories</div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-600/5 rounded-full filter blur-xl translate-x-4 -translate-y-4"></div>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 relative overflow-hidden transition-all duration-300 hover:border-blue-600/30">
          <div className="w-10 h-10 rounded-xl flex items-center justify-content-center mb-4 bg-gradient-to-br from-blue-600 to-blue-800">
            <Users className="w-5 h-5 text-white" />
          </div>
          <div className="text-2xl font-extrabold tracking-tight" id="totalUsers">{totalUsers}</div>
          <div className="text-xs text-neutral-400 mt-1">Total Users</div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-blue-600/5 rounded-full filter blur-xl translate-x-4 -translate-y-4"></div>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 relative overflow-hidden transition-all duration-300 hover:border-amber-500/30">
          <div className="w-10 h-10 rounded-xl flex items-center justify-content-center mb-4 bg-gradient-to-br from-amber-500 to-yellow-600">
            <Crown className="w-5 h-5 text-white" />
          </div>
          <div className="text-2xl font-extrabold tracking-tight" id="totalVipUsers">{totalVips}</div>
          <div className="text-xs text-neutral-400 mt-1">VIP Users</div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-amber-500/5 rounded-full filter blur-xl translate-x-4 -translate-y-4"></div>
        </div>

        {/* Real-time Online Card */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 relative overflow-hidden transition-all duration-300 hover:border-emerald-500/40">
          <div className="w-10 h-10 rounded-xl flex items-center justify-content-center mb-4 bg-gradient-to-br from-emerald-500 to-teal-600">
            <Activity className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div className="text-2xl font-extrabold tracking-tight text-emerald-400" id="totalOnlineCount">{activeOnline.length}</div>
          <div className="text-xs text-neutral-400 mt-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping inline-block" />
            <span>Online Now</span>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/5 rounded-full filter blur-xl translate-x-4 -translate-y-4"></div>
        </div>

        {/* Real-time Offline Registered Card */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 relative overflow-hidden transition-all duration-300 hover:border-neutral-700">
          <div className="w-10 h-10 rounded-xl flex items-center justify-content-center mb-4 bg-gradient-to-br from-neutral-750 to-neutral-900 border border-neutral-800">
            <Users className="w-5 h-5 text-neutral-400" />
          </div>
          <div className="text-2xl font-extrabold tracking-tight text-neutral-400" id="totalOfflineCount">{registeredOfflineCount}</div>
          <div className="text-xs text-neutral-400 mt-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-neutral-600 inline-block" />
            <span>Offline Users</span>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-neutral-500/5 rounded-full filter blur-xl translate-x-4 -translate-y-4"></div>
        </div>
      </div>

      {/* Ecosystem Management Control panel */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldAlert className={`w-5 h-5 ${maintenanceMode ? 'text-red-500' : 'text-emerald-500'}`} />
            <h2 className="text-sm font-bold tracking-wider uppercase text-white">Ecosystem Maintenance Shield</h2>
          </div>
          <p className="text-xs text-neutral-400 max-w-2xl leading-relaxed">
            Activating maintenance blocks standard client app traffic with a high-fidelity "Under Maintenance" screen. Administrators retain complete console access.
          </p>
          <div className="pt-1 flex items-center gap-2">
            <span className={`inline-block w-2.5 h-2.5 rounded-full ${maintenanceMode ? 'bg-red-500 animate-ping' : 'bg-emerald-500'}`} />
            <span className="text-[11px] font-black tracking-wider uppercase">
              {maintenanceMode ? (
                <span className="text-red-500">Maintenance Active — Clients Locked Out</span>
              ) : (
                <span className="text-emerald-500">System Online — Clients Have Full Access</span>
              )}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleMaintenance?.(!maintenanceMode)}
          className={`shrink-0 w-full md:w-auto h-11 px-5 rounded-xl font-black text-xs uppercase tracking-widest cursor-pointer shadow-lg transition duration-300 flex items-center justify-center gap-2 ${
            maintenanceMode
              ? 'bg-red-600 hover:bg-red-500 text-white hover:shadow-red-500/10'
              : 'bg-neutral-950 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800'
          }`}
        >
          {maintenanceMode ? 'Deactivate Maintenance' : 'Activate Maintenance'}
        </button>
      </div>

      {/* Grid of details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Movies & Serials */}
        <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-5 border-b border-neutral-800 pb-3">
            <Clock className="w-5 h-5 text-red-500" />
            <h2 className="text-lg font-bold tracking-tight">Recent Uploads</h2>
          </div>

          <div className="space-y-3" id="recentMovies">
            {recentItems.length === 0 ? (
              <div className="text-center py-12 text-neutral-500">
                <Film className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm">No items uploaded yet</p>
              </div>
            ) : (
              recentItems.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-neutral-950/50 border border-neutral-800/60 transition-all hover:bg-neutral-900/50"
                >
                  <img
                    src={item.poster || 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="60" viewBox="0 0 40 60"><rect width="100%" height="100%" fill="%23222"/></svg>'}
                    alt={item.title}
                    className="w-10 h-14 rounded-lg object-cover bg-neutral-800 shadow"
                    referrerPolicy="no-referrer"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold truncate text-white">{item.title}</h3>
                    <div className="text-xs text-neutral-400 mt-1 flex items-center gap-2">
                      <span className="bg-neutral-800 px-1.5 py-0.5 rounded text-neutral-300 font-medium">{item.type}</span>
                      <span>•</span>
                      <span>{item.year || 'N/A'}</span>
                      <span>•</span>
                      <span className="truncate max-w-[80px]">{item.category}</span>
                      <span>•</span>
                      <span
                        className={`font-semibold uppercase tracking-wider text-[10px] ${
                          item.access === 'vip' ? 'text-amber-500' : 'text-emerald-500'
                        }`}
                      >
                        {item.access || 'free'}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Pending Payments Dashboard */}
        <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5 border-b border-neutral-800 pb-3">
            <div className="flex items-center gap-3">
              <Crown className="w-5 h-5 text-amber-500" />
              <h2 className="text-lg font-bold tracking-tight">Pending Payments</h2>
            </div>
            {pendingPayments.length > 0 && (
              <span className="bg-amber-500/20 text-amber-500 font-bold px-2.5 py-1 rounded-full text-xs animate-pulse">
                {pendingPayments.length} Active
              </span>
            )}
          </div>

          <div className="space-y-4" id="pendingPaymentsDashboard">
            {pendingPayments.length === 0 ? (
              <div className="text-center py-12 text-neutral-500">
                <CheckCircle className="w-12 h-12 mx-auto mb-3 opacity-20 text-emerald-500" />
                <p className="text-sm">No pending payments to review</p>
              </div>
            ) : (
              pendingPayments.slice(0, 4).map((p, idx) => {
                const userObj = users.find((u) => u.id === p.userId) || {};
                const subPlan = subscriptions.find((s) => s.id === p.subscriptionId) || {};
                return (
                  <div
                    key={p.id || idx}
                    className="p-4 rounded-xl bg-neutral-950/60 border border-neutral-800 space-y-3"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <img
                          src={userObj.profileImage || 'https://www.gravatar.com/avatar/?d=mp'}
                          alt={userObj.name || 'User'}
                          className="w-10 h-10 rounded-xl object-cover bg-neutral-800"
                          referrerPolicy="no-referrer"
                        />
                        <div>
                          <h4 className="text-sm font-semibold text-white">{userObj.name || 'Anonymous'}</h4>
                          <p className="text-xs text-neutral-400 mt-0.5">{userObj.email || 'No email'}</p>
                        </div>
                      </div>
                      <span className="text-[11px] text-neutral-500">{formatTime(p.createdAt)}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-neutral-900/60 p-2.5 rounded-lg border border-neutral-800/80">
                        <div className="text-neutral-500 text-[10px]">Plan Name</div>
                        <div className="font-semibold text-neutral-200 mt-0.5 truncate">{subPlan.name || 'N/A'}</div>
                      </div>
                      <div className="bg-neutral-900/60 p-2.5 rounded-lg border border-neutral-800/80">
                        <div className="text-neutral-500 text-[10px]">Amount Paid</div>
                        <div className="font-semibold text-amber-500 mt-0.5 text-sm">₹{subPlan.price || 0}</div>
                      </div>
                      <div className="bg-neutral-900/60 p-2.5 rounded-lg border border-neutral-800/80">
                        <div className="text-neutral-500 text-[10px]">UTR Number</div>
                        <div className="font-mono font-medium text-neutral-300 mt-0.5 select-all truncate">
                          {p.utrNumber || 'N/A'}
                        </div>
                      </div>
                      <div className="bg-neutral-900/60 p-2.5 rounded-lg border border-neutral-800/80">
                        <div className="text-neutral-500 text-[10px]">Screenshot</div>
                        <div className="mt-0.5">
                          {p.screenshot ? (
                            <button
                              onClick={() => onViewImage(p.screenshot!)}
                              className="text-red-500 hover:text-red-400 font-medium inline-flex items-center gap-1 cursor-pointer"
                            >
                              View Image
                            </button>
                          ) : (
                            <span className="text-neutral-500">None</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-1.5">
                      <button
                        onClick={() => onApprovePayment(p.id!, p.userId, p.subscriptionId)}
                        className="flex-1 h-9 bg-emerald-600 hover:bg-emerald-500 text-black font-bold rounded-lg text-xs transition duration-200 cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        onClick={() => onRejectPayment(p.id!)}
                        className="flex-1 h-9 bg-red-600/20 text-red-500 hover:bg-red-600/30 border border-red-500/30 font-semibold rounded-lg text-xs transition duration-200 cursor-pointer flex items-center justify-center"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })
            )}

            {pendingPayments.length > 4 && (
              <button
                onClick={() => onNavigate('vipUsers')}
                className="w-full py-2.5 text-center text-xs text-neutral-400 hover:text-white border border-dashed border-neutral-800 hover:border-neutral-700 rounded-xl"
              >
                View all {pendingPayments.length} pending payments
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Real-time Presence & Stream Views Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Real-time Live Sessions & Visitors */}
        <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-5 border-b border-neutral-800 pb-3 gap-3">
            <div className="flex items-center gap-3">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
              <h2 className="text-lg font-bold tracking-tight">Ecosystem Presence</h2>
            </div>
            
            <div className="flex bg-neutral-950 p-1 rounded-xl border border-neutral-850 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setPresenceTab('online')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  presenceTab === 'online'
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10'
                    : 'text-neutral-400 hover:text-white border border-transparent'
                }`}
              >
                Online ({activeOnline.length})
              </button>
              <button
                type="button"
                onClick={() => setPresenceTab('offline')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  presenceTab === 'offline'
                    ? 'bg-neutral-800 text-neutral-200 border border-neutral-700'
                    : 'text-neutral-400 hover:text-white border border-transparent'
                }`}
              >
                Offline ({registeredOfflineCount})
              </button>
            </div>
          </div>

          <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1 no-scrollbar">
            {presenceTab === 'online' ? (
              activeOnline.length === 0 ? (
                <div className="text-center py-16 text-neutral-500">
                  <Users className="w-11 h-11 mx-auto mb-3 opacity-20 text-neutral-400 animate-pulse" />
                  <p className="text-sm">No active user sessions online right now</p>
                  <p className="text-[10px] text-neutral-500 mt-1">Sessions expire automatically inside 2 minutes of inactivity</p>
                </div>
              ) : (
                activeOnline.map((u, idx) => {
                  const isRegistered = u.email && u.email !== 'Guest Visitor';
                  return (
                    <div
                      key={u.id || idx}
                      className="flex items-center justify-between p-3 rounded-xl bg-neutral-950/60 border border-neutral-800/80 transition hover:border-neutral-750"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-neutral-800 to-neutral-950 border border-neutral-800 flex items-center justify-center text-xs font-black text-neutral-300">
                          {(u.name || 'G')[0].toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-white truncate max-w-[120px]">{u.name}</span>
                            {u.isVip && (
                              <span className="bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[9px] px-1 py-0.5 rounded-full font-bold uppercase tracking-wider flex items-center gap-0.5">
                                <Crown className="w-2 h-2 fill-amber-500" /> VIP
                              </span>
                            )}
                            {!isRegistered && (
                              <span className="bg-blue-500/10 text-blue-400 border border-blue-500/25 text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
                                Guest
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-neutral-500 truncate block mt-0.5">{u.email}</span>
                        </div>
                      </div>
                      <span className="text-[10px] bg-neutral-900 border border-neutral-850 px-2 py-1 rounded-lg text-emerald-400 font-mono flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
                        Active
                      </span>
                    </div>
                  );
                })
              )
            ) : (
              offlineUsersList.length === 0 ? (
                <div className="text-center py-16 text-neutral-500">
                  <CheckCircle className="w-11 h-11 mx-auto mb-3 opacity-20 text-emerald-500" />
                  <p className="text-sm">Everyone is online! No offline registered users</p>
                </div>
              ) : (
                offlineUsersList.map((u, idx) => (
                  <div
                    key={u.id || idx}
                    className="flex items-center justify-between p-3 rounded-xl bg-neutral-950/40 border border-neutral-900 transition hover:border-neutral-800"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={u.profileImage || 'https://www.gravatar.com/avatar/?d=mp'}
                        alt=""
                        className="w-9 h-9 rounded-xl object-cover bg-neutral-850 opacity-60"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-neutral-300 truncate max-w-[120px]">{u.name || 'Anonymous User'}</span>
                          {u.isVip && (
                            <span className="bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[9px] px-1 py-0.5 rounded-full font-bold uppercase tracking-wider flex items-center gap-0.5">
                              <Crown className="w-2 h-2 fill-amber-500" /> VIP
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-neutral-500 truncate block mt-0.5">{u.email}</span>
                      </div>
                    </div>
                    <span className="text-[10px] bg-neutral-900 border border-neutral-850 px-2 py-1 rounded-lg text-neutral-500">
                      Offline
                    </span>
                  </div>
                ))
              )
            )}
          </div>
        </div>

        {/* Media Stream Views popular panel */}
        <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-5 border-b border-neutral-800 pb-3">
            <Activity className="w-5 h-5 text-red-500" />
            <h2 className="text-lg font-bold tracking-tight">Stream Popularity Leaderboard</h2>
          </div>

          <div className="space-y-3">
            {popularItems.length === 0 ? (
              <div className="text-center py-16 text-neutral-500">
                <Play className="w-12 h-12 mx-auto mb-3 opacity-25 text-red-500" />
                <p className="text-sm">No recorded movie streams recorded yet</p>
              </div>
            ) : (
              popularItems.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3.5 p-2.5 rounded-xl bg-neutral-950/50 border border-neutral-800/60 hover:bg-neutral-900/50 transition duration-200"
                >
                  <div className="w-6 h-6 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-center text-xs font-black text-neutral-400 font-mono">
                    #{idx + 1}
                  </div>
                  <img
                    src={item.poster || 'data:image/svg+xml,<svg fill="%23222"/>'}
                    alt={item.title}
                    className="w-9 h-13 rounded-lg object-cover bg-neutral-850 shadow"
                    referrerPolicy="no-referrer"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="text-xs font-bold text-neutral-200 truncate">{item.title}</h3>
                    <div className="flex items-center gap-1.5 text-[10px] text-neutral-500 mt-1">
                      <span className="bg-neutral-850 px-1 py-0.5 rounded text-neutral-400">{item.type}</span>
                      <span>•</span>
                      <span>{item.category}</span>
                    </div>
                  </div>
                  <div className="bg-neutral-900 border border-neutral-850 px-3 py-1.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold text-red-500">
                    <Eye className="w-3.5 h-3.5 text-red-500" />
                    <span>{item.views.toLocaleString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
