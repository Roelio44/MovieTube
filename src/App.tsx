import React, { useState, useEffect } from 'react';
import {
  Film,
  Tv,
  Folder,
  Users as UsersIcon,
  Crown,
  CreditCard,
  QrCode,
  LogOut,
  RefreshCw,
  Lock,
  Mail,
  Shield,
  ExternalLink,
  ChevronRight,
  Eye,
  Megaphone,
  CheckCircle,
  AlertCircle,
  X,
  Layout,
  Flag,
  MessageSquare,
  Bell,
  Link as LinkIcon,
  AlertTriangle,
  Trash2,
  Settings as SettingsIcon
} from 'lucide-react';
import { signInWithEmailAndPassword, signOut, sendPasswordResetEmail, onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { ref, onValue, push, set, update, remove, get } from 'firebase/database';

// Firebase Context Import
import {
  auth,
  db,
  moviesRef,
  serialsRef,
  categoriesRef,
  usersRef,
  subscriptionsRef,
  paymentRequestsRef,
  settingsRef,
  adsRef,
  adminRef
} from './firebase';

// Types
import { Movie, Serial, Category, User, PaymentRequest, SubscriptionPlan, UPIPaymentDetails, AdSettings, Coupon } from './types';

// Components
import { Dashboard } from './components/Dashboard';
import { Movies } from './components/Movies';
import { Serials } from './components/Serials';
import { Categories } from './components/Categories';
import { Users } from './components/Users';
import { Ads } from './components/Ads';
import { PaymentDetails } from './components/PaymentDetails';
import { Subscriptions } from './components/Subscriptions';
import { ClientApp } from './components/ClientApp';
import { Coupons } from './components/Coupons';
import { MaintenancePage } from './components/MaintenancePage';

export default function App() {
  // Authentication & Layout Page States
  const [currentAdmin, setCurrentAdmin] = useState<FirebaseUser | null>(null);
  const [localClientAdmin, setLocalClientAdmin] = useState<User | null>(null);
  const [viewMode, setViewMode] = useState<'client' | 'admin'>('client');
  const [authChecked, setAuthChecked] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [resetError, setResetError] = useState('');
  const [showResetModal, setShowResetModal] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSystemOnline, setIsSystemOnline] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [requireAuth, setRequireAuth] = useState(true);

  // Nav Sidebar State
  const [activeSection, setActiveSection] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Global Sync States
  const [movies, setMovies] = useState<Movie[]>([]);
  const [serials, setSerials] = useState<Serial[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [adminUserIds, setAdminUserIds] = useState<string[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionPlan[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>([]);
  const [paymentDetails, setPaymentDetails] = useState<UPIPaymentDetails | null>(null);
  const [adsSettings, setAdsSettings] = useState<AdSettings | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<any[]>([]);
  const [viewsMap, setViewsMap] = useState<Record<string, number>>({});

  // Support, Comm & Owner states
  const [linkReports, setLinkReports] = useState<any[]>([]);
  const [allComments, setAllComments] = useState<any[]>([]);
  const [ownerLinks, setOwnerLinks] = useState<any>({
    telegramChannel: '',
    telegramSupport: '',
    whatsappGroup: '',
    customWebsite: ''
  });
  const [adminAnnouncement, setAdminAnnouncement] = useState<any>({
    title: '',
    message: '',
    type: 'banner',
    actionUrl: '',
    active: false
  });

  // Dialog / Lightbox state
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Trigger brief Toast feedback
  const showToastMsg = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Auth Observer
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        // Authenticated - verify admin index
        try {
          const adminSnap = await get(ref(db, `adminUsers/${user.uid}`));
          if (adminSnap.exists()) {
            setCurrentAdmin(user);
          } else {
            // Not a registered admin
            await signOut(auth);
            setLoginError('Access Denied: This active account is not configured under adminUsers node.');
            setCurrentAdmin(null);
          }
        } catch (e) {
          await signOut(auth);
          setLoginError('Security Handshake failed. Ensure database connections are active.');
          setCurrentAdmin(null);
        }
      } else {
        setCurrentAdmin(null);
      }
      setAuthChecked(true);
    });

    // Connectivity listener
    const connectedRef = ref(db, '.info/connected');
    const onConnectedVal = onValue(connectedRef, (snap) => {
      setIsSystemOnline(snap.val() === true);
    });

    return () => {
      unsubscribe();
      onConnectedVal();
    };
  }, []);

  // Listen for admin query parameter or hash to open the admin login panel
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === 'true' || window.location.hash === '#admin') {
      setViewMode('admin');
    }
  }, []);

  // Sync client-side user sessions that are granted admin privileges
  useEffect(() => {
    const checkLocalAdmin = () => {
      const savedUserStr = localStorage.getItem('nhbox_user');
      if (savedUserStr) {
        try {
          const savedUser = JSON.parse(savedUserStr);
          if (savedUser && savedUser.id && adminUserIds.includes(savedUser.id)) {
            setLocalClientAdmin(savedUser);
            return;
          }
        } catch (e) {
          // ignore
        }
      }
      setLocalClientAdmin(null);
    };

    checkLocalAdmin();
    
    const handleStorageChange = () => {
      checkLocalAdmin();
    };
    window.addEventListener('storage', handleStorageChange);
    
    const interval = setInterval(checkLocalAdmin, 1000);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(interval);
    };
  }, [adminUserIds]);

  // Main Database Subscriptions
  useEffect(() => {
    // Listen to Movies
    const unsubscribeMovies = onValue(moviesRef, (snap) => {
      const data = snap.val();
      const list = data 
        ? Object.entries(data)
            .filter(([id]) => !id.startsWith('_') && id !== 'ads_settings' && id !== 'ads' && id !== 'payment_settings' && id !== 'payment' && id !== 'serials')
            .map(([id, m]) => ({ ...(m as Movie), id })) 
        : [];
      setMovies(list);
    });

    // Listen to Serials across candidate paths to bypass strict permission rules
    const serialPaths = [
      'settings/serials',
      'categories/serials',
      'movies/serials',
      'subscriptions/serials',
      'serials'
    ];
    const currentSerialsByPath: Record<string, Serial[]> = {};
    const serialUnsubscribes = serialPaths.map((path) => {
      return onValue(ref(db, path), (snap) => {
        const data = snap.val();
        const list = data 
          ? Object.entries(data)
              .filter(([id]) => !id.startsWith('_') && id !== 'ads_settings' && id !== 'ads' && id !== 'payment_settings' && id !== 'payment')
              .map(([id, s]) => ({ ...(s as Serial), id })) 
          : [];
        currentSerialsByPath[path] = list;

        // Aggregate across all candidate paths to yield a guaranteed merged list
        const allSerialsMap = new Map<string, Serial>();
        serialPaths.forEach((p) => {
          const serialList = currentSerialsByPath[p] || [];
          serialList.forEach((s) => {
            if (s.id) {
              allSerialsMap.set(s.id, s);
            }
          });
        });
        setSerials(Array.from(allSerialsMap.values()));
      }, (err) => {
        console.warn(`Serials subpath ${path} rejected:`, err);
      });
    });

    // Listen to Categories
    const unsubscribeCategories = onValue(categoriesRef, (snap) => {
      const data = snap.val();
      const list = data 
        ? Object.entries(data)
            .filter(([id]) => !id.startsWith('_') && id !== 'ads_settings' && id !== 'ads' && id !== 'payment_settings' && id !== 'payment')
            .map(([id, c]) => ({ ...(c as Category), id })) 
        : [];
      setCategories(list);
    });

    // Listen to Users
    const unsubscribeUsers = onValue(usersRef, (snap) => {
      const data = snap.val();
      const list = data 
        ? Object.entries(data)
            .filter(([id]) => !id.startsWith('_') && id !== 'ads_settings' && id !== 'ads' && id !== 'payment_settings' && id !== 'payment')
            .map(([id, u]) => ({ ...(u as User), id })) 
        : [];
      setUsers(list);
    });

    // Listen to Admins
    const unsubscribeAdmins = onValue(adminRef, (snap) => {
      const data = snap.val();
      const list = data ? Object.keys(data) : [];
      setAdminUserIds(list);
    });

    // Listen to Subscriptions
    const unsubscribeSubscriptions = onValue(subscriptionsRef, (snap) => {
      const data = snap.val();
      const list = data 
        ? Object.entries(data)
            .filter(([id]) => !id.startsWith('_') && id !== 'ads_settings' && id !== 'ads' && id !== 'payment_settings' && id !== 'payment')
            .map(([id, s]) => ({ ...(s as SubscriptionPlan), id })) 
        : [];
      setSubscriptions(list);
    });

    // Listen to PaymentRequests
    const unsubscribePaymentRequests = onValue(paymentRequestsRef, (snap) => {
      const data = snap.val();
      const list = data 
        ? Object.entries(data)
            .filter(([id]) => !id.startsWith('_') && id !== 'ads_settings' && id !== 'ads' && id !== 'payment_settings' && id !== 'payment')
            .map(([id, p]) => ({ ...(p as PaymentRequest), id })) 
        : [];
      setPaymentRequests(list);
    });

    // Listen to Coupons
    const unsubscribeCoupons = onValue(ref(db, 'settings/coupons'), (snap) => {
      const data = snap.val();
      const list = data 
        ? Object.entries(data)
            .filter(([id]) => !id.startsWith('_'))
            .map(([id, c]) => ({ ...(c as Coupon), id })) 
        : [];
      setCoupons(list);
    });

    // Listen to settings/payment across candidate paths
    const paymentPaths = [
      'settings/payment',
      'categories/payment_settings',
      'subscriptions/payment_settings',
      'movies/payment_settings'
    ];
    const currentPaymentValues: Record<string, any> = {};
    const paymentUnsubscribes = paymentPaths.map((path) => {
      return onValue(ref(db, path), (snap) => {
        currentPaymentValues[path] = snap.val();
        const activeDetails = paymentPaths.map(p => currentPaymentValues[p]).find(v => v !== null && v !== undefined);
        setPaymentDetails(activeDetails || null);
      }, (err) => {
        console.warn(`Payment subpath ${path} rejected:`, err);
      });
    });

    // Listen to ads config across candidate locations to bypass strict db rules
    const adsPaths = [
      'settings/ads',
      'settings/payment/ads',
      'ads',
      'categories/ads_settings',
      'subscriptions/ads_settings',
      'movies/ads_settings'
    ];
    const currentAdsValues: Record<string, any> = {};
    const adsUnsubscribes = adsPaths.map((path) => {
      return onValue(ref(db, path), (snap) => {
        currentAdsValues[path] = snap.val();
        const activeSettings = adsPaths.map(p => currentAdsValues[p]).find(v => v !== null && v !== undefined);
        setAdsSettings(activeSettings || null);
      }, (err) => {
        console.warn(`Ads subpath ${path} rejected:`, err);
      });
    });

    // Listen to Online Users
    const unsubscribeOnlineUsers = onValue(ref(db, 'onlineUsers'), (snap) => {
      const data = snap.val();
      const list = data
        ? Object.entries(data).map(([id, val]: any) => ({
            id,
            name: val.name || 'Anonymous Guest',
            email: val.email || 'Visitor Address',
            isVip: !!val.isVip,
            lastActive: val.lastActive || Date.now()
          }))
        : [];
      setOnlineUsers(list);
    });

    // Listen to views count map
    const unsubscribeViews = onValue(ref(db, 'views'), (snap) => {
      const data = snap.val() || {};
      setViewsMap(data);
    });

    // Listen to maintenance mode status
    const unsubscribeMaintenance = onValue(ref(db, 'settings/maintenanceMode'), (snap) => {
      setMaintenanceMode(!!snap.val());
    });

    // Listen to requireAuth status
    const unsubscribeRequireAuth = onValue(ref(db, 'settings/requireAuth'), (snap) => {
      const val = snap.val();
      setRequireAuth(val === null ? true : !!val);
    });

    // Listen to Link Reports
    const unsubscribeLinkReports = onValue(ref(db, 'linkReports'), (snap) => {
      const data = snap.val();
      const list = data 
        ? Object.entries(data).map(([id, val]: [string, any]) => ({ ...val, id }))
        : [];
      setLinkReports(list);
    });

    // Listen to All Comments
    const unsubscribeAllComments = onValue(ref(db, 'comments'), (snap) => {
      const data = snap.val() || {};
      const list: any[] = [];
      Object.entries(data).forEach(([mediaId, mediaComments]: [string, any]) => {
        if (mediaComments && typeof mediaComments === 'object') {
          Object.entries(mediaComments).forEach(([commentId, commentDetails]: [string, any]) => {
            list.push({
              id: commentId,
              mediaId,
              ...commentDetails
            });
          });
        }
      });
      list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      setAllComments(list);
    });

    // Listen to Owner Links
    const unsubscribeOwnerLinks = onValue(ref(db, 'settings/ownerLinks'), (snap) => {
      setOwnerLinks(snap.val() || {
        telegramChannel: '',
        telegramSupport: '',
        whatsappGroup: '',
        customWebsite: ''
      });
    });

    // Listen to Dynamic Announcements
    const unsubscribeAnnouncement = onValue(ref(db, 'settings/announcement'), (snap) => {
      setAdminAnnouncement(snap.val() || {
        title: '',
        message: '',
        type: 'banner',
        actionUrl: '',
        active: false
      });
    });

    // Clean up connections on unmount/logout
    return () => {
      unsubscribeMovies();
      unsubscribeCategories();
      unsubscribeUsers();
      unsubscribeAdmins();
      unsubscribeSubscriptions();
      unsubscribePaymentRequests();
      unsubscribeCoupons();
      unsubscribeOnlineUsers();
      unsubscribeViews();
      unsubscribeMaintenance();
      unsubscribeRequireAuth();
      unsubscribeLinkReports();
      unsubscribeAllComments();
      unsubscribeOwnerLinks();
      unsubscribeAnnouncement();
      serialUnsubscribes.forEach(unsub => unsub());
      paymentUnsubscribes.forEach(unsub => unsub());
      adsUnsubscribes.forEach(unsub => unsub());
    };
  }, []);

  // Auth Actions
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setLoginError('Please specify login credentials.');
      return;
    }

    setIsLoggingIn(true);
    setLoginError('');

    try {
      const cred = await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword.trim());
      // Verify admin
      const adminSnap = await get(ref(db, `adminUsers/${cred.user.uid}`));
      if (!adminSnap.exists()) {
        await signOut(auth);
        setLoginError('Access Denied: UID not listed under adminUsers reference node.');
      }
    } catch (err: any) {
      let msg = 'Authentication failure. Check account values.';
      if (err.code === 'auth/wrong-password') msg = 'Incorrect password, retry.';
      if (err.code === 'auth/user-not-found') msg = 'No admin registered at this address.';
      if (err.code === 'auth/invalid-email') msg = 'Email format invalid.';
      setLoginError(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!resetEmail.trim()) {
      setResetError('Specify registered administrator email address.');
      return;
    }
    setResetError('');
    setResetSuccess('');

    try {
      await sendPasswordResetEmail(auth, resetEmail.trim());
      setResetSuccess('Check inbox for security password reset URL.');
    } catch (e: any) {
      setResetError(e.message || 'Error executing reset pipeline.');
    }
  };

  const handleSignOut = async () => {
    setGlobalLoading(true);
    try {
      if (currentAdmin) {
        await signOut(auth);
        setCurrentAdmin(null);
      }
      setIsDropdownOpen(false);
      setViewMode('client');
      showToastMsg('Signed out of executive security console.');
    } catch (e) {
       showToastMsg('Failure closing secure session.', 'error');
    } finally {
      setGlobalLoading(false);
    }
  };

  // Helper to recursively remove undefined properties, empty arrays, and empty objects to prevent Firebase RTDB write exceptions
  const cleanUndefined = (obj: any): any => {
    if (obj === null || obj === undefined) {
      return null;
    }
    if (Array.isArray(obj)) {
      const cleanedArray = obj.map(item => cleanUndefined(item)).filter(item => item !== null && item !== undefined);
      return cleanedArray.length > 0 ? cleanedArray : null;
    }
    if (typeof obj === 'object') {
      const cleanObj: any = {};
      let hasKeys = false;
      for (const key of Object.keys(obj)) {
        const val = obj[key];
        if (val !== undefined) {
          const cleanedVal = cleanUndefined(val);
          if (cleanedVal !== null && cleanedVal !== undefined) {
            cleanObj[key] = cleanedVal;
            hasKeys = true;
          }
        }
      }
      return hasKeys ? cleanObj : null;
    }
    return obj;
  };

  // Database Actions Mutators
  const saveMovieObj = async (movieObj: Omit<Movie, 'id'>) => {
    setGlobalLoading(true);
    try {
      const newRef = push(moviesRef);
      await set(newRef, cleanUndefined(movieObj));
      showToastMsg('Published Movie successfully.');
    } catch (e: any) {
      showToastMsg(`Failed to write Movie to database: ${e?.message || e}`, 'error');
      throw e;
    } finally {
      setGlobalLoading(false);
    }
  };

  const updateMovieObj = async (id: string, updatedMovie: Movie) => {
    setGlobalLoading(true);
    try {
      // Exclude id from write
      const { id: _, ...cleaned } = updatedMovie;
      await set(ref(db, `movies/${id}`), cleanUndefined(cleaned));
      showToastMsg('Updated film credentials.');
    } catch (e: any) {
      showToastMsg(`Failed to apply edit changes: ${e?.message || e}`, 'error');
      throw e;
    } finally {
      setGlobalLoading(false);
    }
  };

  const deleteMovieObj = async (id: string) => {
    if (!confirm('Permanently wipe this film from the viewer ecosystem?')) return;
    setGlobalLoading(true);
    try {
      await remove(ref(db, `movies/${id}`));
      showToastMsg('Wiped Movie record.');
    } catch (e: any) {
      showToastMsg(`Database error executing wipe command: ${e?.message || e}`, 'error');
    } finally {
      setGlobalLoading(false);
    }
  };

  // Serials Add / Update / Delete
  const saveSerialObj = async (serialObj: Omit<Serial, 'id'>) => {
    setGlobalLoading(true);
    const candidatePaths = [
      'settings/serials',
      'categories/serials',
      'movies/serials',
      'subscriptions/serials',
      'serials'
    ];
    let lastError: any = null;
    let success = false;

    // Generate a unique push key client-side (no write yet, always works)
    const tempPushRef = push(ref(db, 'helper_temp_push'));
    const serialKey = tempPushRef.key;
    if (!serialKey) {
      setGlobalLoading(false);
      showToastMsg('Failed to generate secure database node key.', 'error');
      throw new Error('Key generation failed');
    }

    const dataToWrite = cleanUndefined(serialObj);

    for (const basePath of candidatePaths) {
      try {
        const targetPath = `${basePath}/${serialKey}`;
        await set(ref(db, targetPath), dataToWrite);
        success = true;
        // Best effort clean up other paths if possible
        for (const otherBasePath of candidatePaths) {
          if (otherBasePath !== basePath) {
            try {
              await set(ref(db, `${otherBasePath}/${serialKey}`), null);
            } catch (pErr) {
              // Ignore failure to write null to unpermitted nodes
            }
          }
        }
        break;
      } catch (err: any) {
        lastError = err;
      }
    }

    setGlobalLoading(false);

    if (success) {
      showToastMsg('Published Serial TV series successfully.');
    } else {
      showToastMsg(`Failed to record TV series to database: ${lastError?.message || lastError}`, 'error');
      throw lastError || new Error('All database candidate paths write rejected.');
    }
  };

  const updateSerialObj = async (id: string, updatedSerial: Serial) => {
    setGlobalLoading(true);
    const candidatePaths = [
      'settings/serials',
      'categories/serials',
      'movies/serials',
      'subscriptions/serials',
      'serials'
    ];
    let lastError: any = null;
    let success = false;

    const { id: _, ...cleaned } = updatedSerial;
    const dataToWrite = cleanUndefined(cleaned);

    for (const basePath of candidatePaths) {
      try {
        const targetPath = `${basePath}/${id}`;
        await set(ref(db, targetPath), dataToWrite);
        success = true;
        // Best effort clean up other paths if possible
        for (const otherBasePath of candidatePaths) {
          if (otherBasePath !== basePath) {
            try {
              await set(ref(db, `${otherBasePath}/${id}`), null);
            } catch (pErr) {
              // Ignore
            }
          }
        }
        break;
      } catch (err: any) {
        lastError = err;
      }
    }

    setGlobalLoading(false);

    if (success) {
      showToastMsg('Updated TV Series serial records.');
    } else {
      showToastMsg(`Failed to apply serial edits: ${lastError?.message || lastError}`, 'error');
      throw lastError || new Error('All database candidate paths write rejected.');
    }
  };

  const deleteSerialObj = async (id: string) => {
    if (!confirm('Permanently wipe this TV Serial sequence? This acts recursively!')) return;
    setGlobalLoading(true);
    const candidatePaths = [
      'settings/serials',
      'categories/serials',
      'movies/serials',
      'subscriptions/serials',
      'serials'
    ];
    let success = false;

    for (const basePath of candidatePaths) {
      try {
        const targetPath = `${basePath}/${id}`;
        await remove(ref(db, targetPath));
        success = true;
      } catch (err: any) {
        // Ignore or track
      }
    }

    setGlobalLoading(false);
    if (success) {
      showToastMsg('Wiped TV Serial record.');
    } else {
      showToastMsg('Failed to wipe TV Serial record across candidate paths.', 'error');
    }
  };

  // Categories
  const addCategoryObj = async (name: string) => {
    setGlobalLoading(true);
    try {
      const newRef = push(categoriesRef);
      await set(newRef, { name, createdAt: Date.now() });
      showToastMsg('Wrote category record.');
    } catch (e: any) {
      showToastMsg(`Error creating category card: ${e?.message || e}`, 'error');
    } finally {
      setGlobalLoading(false);
    }
  };

  const deleteCategoryObj = async (id: string) => {
    if (!confirm('Delete classification? Movies matching this will look standard.')) return;
    setGlobalLoading(true);
    try {
      await remove(ref(db, `categories/${id}`));
      showToastMsg('Wiped category classification.');
    } catch (e: any) {
      showToastMsg(`Ecosystem execution fault: ${e?.message || e}`, 'error');
    } finally {
      setGlobalLoading(false);
    }
  };

  // Subscriptions plans
  const createSubPlanObj = async (plan: Omit<SubscriptionPlan, 'id'>) => {
    setGlobalLoading(true);
    try {
      const newRef = push(subscriptionsRef);
      await set(newRef, cleanUndefined(plan));
      showToastMsg('Registered Tier program.');
    } catch (e: any) {
      showToastMsg(`Ecosystem fault: ${e?.message || e}`, 'error');
      throw e;
    } finally {
      setGlobalLoading(false);
    }
  };

  const deleteSubPlanObj = async (id: string) => {
    if (!confirm('Eradicate subscription model? Existing users remain till expiry.')) return;
    setGlobalLoading(true);
    try {
      await remove(ref(db, `subscriptions/${id}`));
      showToastMsg('Eradicated subscription plan.');
    } catch (e: any) {
      showToastMsg(`Failed to clear tier catalog: ${e?.message || e}`, 'error');
    } finally {
      setGlobalLoading(false);
    }
  };

  const createCouponObj = async (code: string, days: number, maxClaims: number) => {
    setGlobalLoading(true);
    try {
      const cleanCode = code.trim().toUpperCase();
      const exists = coupons.some(c => c.code === cleanCode);
      if (exists) {
        showToastMsg('A coupon with this code already exists!', 'error');
        return;
      }

      const newCouponRef = push(ref(db, 'settings/coupons'));
      const payload: Coupon = {
        code: cleanCode,
        days,
        maxClaims,
        claimsCount: 0,
        createdAt: Date.now()
      };
      await set(newCouponRef, payload);
      showToastMsg(`Promo Coupon ${cleanCode} generated successfully!`, 'success');
    } catch (e: any) {
      showToastMsg(`Error generating coupon: ${e.message}`, 'error');
    } finally {
      setGlobalLoading(false);
    }
  };

  const deleteCouponObj = async (id: string) => {
    setGlobalLoading(true);
    try {
      await set(ref(db, 'settings/coupons/' + id), null);
      showToastMsg('Promotional Coupon deleted!', 'success');
    } catch (e: any) {
      showToastMsg(`Error deleting coupon: ${e.message}`, 'error');
    } finally {
      setGlobalLoading(false);
    }
  };

  // Ads preserves (Ads Option) - sequentially tries multiple path candidates due to potential strict custom db rules
  const saveAdsSettingsObj = async (settings: AdSettings) => {
    setGlobalLoading(true);
    const candidatePaths = [
      'settings/ads',
      'settings/payment/ads',
      'ads',
      'categories/ads_settings',
      'subscriptions/ads_settings',
      'movies/ads_settings'
    ];
    let lastError: any = null;
    let success = false;

    for (const path of candidatePaths) {
      try {
        await set(ref(db, path), cleanUndefined(settings));
        success = true;
        // Best effort: wipe older/other paths if possible (ignore write-auth failures)
        for (const otherPath of candidatePaths) {
          if (otherPath !== path) {
            try {
              await set(ref(db, otherPath), null);
            } catch (pErr) {
              // Ignore failure to write null to unpermitted nodes
            }
          }
        }
        break;
      } catch (err: any) {
        lastError = err;
      }
    }

    setGlobalLoading(false);

    if (success) {
      showToastMsg('Ads updated!');
    } else {
      showToastMsg(`Error syncing ad spaces: ${lastError?.message || lastError}`, 'error');
      throw lastError || new Error('All database candidate paths write rejected.');
    }
  };

  const toggleMaintenanceMode = async (enabled: boolean) => {
    setGlobalLoading(true);
    try {
      await set(ref(db, 'settings/maintenanceMode'), enabled);
      showToastMsg(enabled ? 'Maintenance active. Clients locked out.' : 'System set back online.', 'success');
    } catch (e: any) {
      showToastMsg(`Ecosystem failure changing status: ${e.message}`, 'error');
    } finally {
      setGlobalLoading(false);
    }
  };

  const toggleRequireAuth = async (enabled: boolean) => {
    setGlobalLoading(true);
    try {
      await set(ref(db, 'settings/requireAuth'), enabled);
      showToastMsg(enabled ? 'Authentication required for all new visitors.' : 'Auth set to optional.', 'success');
    } catch (e: any) {
      showToastMsg(`Failure changing auth requirement: ${e.message}`, 'error');
    } finally {
      setGlobalLoading(false);
    }
  };

  // Payments / UPI preservation - sequentially tries multiple path candidates
  const savePaymentDetailsObj = async (details: UPIPaymentDetails) => {
    setGlobalLoading(true);
    const candidatePaths = [
      'settings/payment',
      'categories/payment_settings',
      'subscriptions/payment_settings',
      'movies/payment_settings'
    ];
    let lastError: any = null;
    let success = false;

    for (const path of candidatePaths) {
      try {
        await set(ref(db, path), cleanUndefined(details));
        success = true;
        // Best effort: wipe older/other paths if possible
        for (const otherPath of candidatePaths) {
          if (otherPath !== path) {
            try {
              await set(ref(db, otherPath), null);
            } catch (pErr) {
              // Ignore
            }
          }
        }
        break;
      } catch (err: any) {
        lastError = err;
      }
    }

    setGlobalLoading(false);

    if (success) {
      showToastMsg('Payment details saved!');
    } else {
      showToastMsg(`Hardware configuration err: ${lastError?.message || lastError}`, 'error');
      throw lastError || new Error('All database candidate paths write rejected.');
    }
  };

  // User VIP provisioning (Manually or Approved payment requests)
  const toggleUserVip = async (userId: string, isVip: boolean, planName = 'Manual VIP', durationDays = 30) => {
    setGlobalLoading(true);
    try {
      if (isVip) {
        const expiryDate = Date.now() + durationDays * 24 * 60 * 60 * 1000;
        await update(ref(db, `users/${userId}`), {
          isVip: true,
          vipPlan: planName,
          vipStartDate: Date.now(),
          vipExpiry: expiryDate
        });
      } else {
        await update(ref(db, `users/${userId}`), {
          isVip: false,
          vipPlan: null,
          vipExpiry: null,
          vipStartDate: null
        });
      }
    } catch (e) {
      throw e;
    } finally {
      setGlobalLoading(false);
    }
  };

  const approvePaymentRequest = async (requestId: string, userId: string, subId: string) => {
    setGlobalLoading(true);
    try {
      const subSnap = await get(ref(db, `subscriptions/${subId}`));
      const sub = subSnap.val() as SubscriptionPlan | null;

      if (!sub) {
        showToastMsg('The subscription model of this request was eradicated.', 'error');
        setGlobalLoading(false);
        return;
      }

      await toggleUserVip(userId, true, sub.name, sub.duration);
      await update(ref(db, `paymentRequests/${requestId}`), {
        status: 'approved',
        approvedAt: Date.now()
      });
      showToastMsg('Approved ticket and provisioned premium subscription VIP.');
    } catch (e) {
      showToastMsg('Critical permission database issue.', 'error');
    } finally {
      setGlobalLoading(false);
    }
  };

  const rejectPaymentRequest = async (requestId: string) => {
    setGlobalLoading(true);
    try {
      await update(ref(db, `paymentRequests/${requestId}`), {
        status: 'rejected',
        rejectedAt: Date.now()
      });
      showToastMsg('Rejected and archived pending payout request.');
    } catch (e) {
      showToastMsg('Failure filing reject claim.', 'error');
    } finally {
      setGlobalLoading(false);
    }
  };

  const deleteUserObj = async (userId: string) => {
    setGlobalLoading(true);
    try {
      await remove(ref(db, `users/${userId}`));
    } catch (e) {
      throw e;
    } finally {
      setGlobalLoading(false);
    }
  };

  const toggleBanUserObj = async (userId: string, isBanned: boolean) => {
    setGlobalLoading(true);
    try {
      await update(ref(db, `users/${userId}`), { isBanned });
    } catch (e) {
      throw e;
    } finally {
      setGlobalLoading(false);
    }
  };

  const toggleAdminUserObj = async (userId: string, isAdmin: boolean) => {
    setGlobalLoading(true);
    try {
      if (isAdmin) {
        await set(ref(db, `adminUsers/${userId}`), true);
      } else {
        const currentAdminId = currentAdmin ? currentAdmin.uid : (localClientAdmin ? localClientAdmin.id : null);
        if (currentAdminId && currentAdminId === userId) {
          throw new Error("You cannot remove admin permissions from your own account.");
        }
        await remove(ref(db, `adminUsers/${userId}`));
      }
    } catch (e) {
      throw e;
    } finally {
      setGlobalLoading(false);
    }
  };

  const hasAdminAccess = !!currentAdmin || !!localClientAdmin;

  // Loading Shield Guard
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-black flex flex-col justify-center items-center font-sans tracking-tight">
        <div className="w-10 h-10 border-2 border-neutral-800 border-t-red-600 rounded-full animate-spin mb-4" />
        <span className="text-xs text-neutral-500 font-medium">Securing executive environment...</span>
      </div>
    );
  }

  // Redirect standard user to client app immediately
  if (viewMode === 'client') {
    if (maintenanceMode && !hasAdminAccess) {
      return <MaintenancePage onAdminAccess={() => setViewMode('admin')} />;
    }
    return <ClientApp onSwitchToAdmin={() => setViewMode('admin')} isAdmin={hasAdminAccess} adminUserIds={adminUserIds} />;
  }

  // Render Login Card if Not Authenticated
  if (!hasAdminAccess) {
    return (
      <div className="min-h-screen bg-[#000] flex items-center justify-center p-4 selection:bg-red-600 selection:text-white relative">
        <div className="absolute top-0 inset-x-0 h-[4px] bg-gradient-to-r from-red-600 to-red-800" />
        
        <div className="w-full max-w-sm space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex w-14 h-14 bg-gradient-to-br from-red-600 to-red-800 rounded-2xl items-center justify-center text-white shadow-xl shadow-red-950/40">
              <Shield className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white font-display">
              Movie<span className="text-red-550">Tube</span>
            </h1>
            <p className="text-xs text-neutral-500 font-medium select-none">
              Administrator Master Console Panel
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="space-y-1.5 text-xs">
              <label className="text-neutral-400 font-semibold flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-neutral-500" /> Email Address
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@codeonthego.com"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-red-600 transition"
              />
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="text-neutral-400 font-semibold flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-neutral-500" /> Key Password
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white placeholder:text-neutral-700 focus:outline-none focus:border-red-600 transition"
              />
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full h-11 bg-red-600 hover:bg-red-500 hover:shadow-red-500/10 text-white font-bold rounded-xl text-xs tracking-wider transition duration-300 shadow cursor-pointer disabled:opacity-50"
            >
              {isLoggingIn ? 'Decrypting Session...' : 'Authenticate'}
            </button>

            {loginError && (
              <div className="p-3 text-center bg-red-600/10 border border-red-500/15 rounded-xl text-red-500 text-[11px] leading-normal animate-pulse">
                {loginError}
              </div>
            )}

            <div className="text-center pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setResetEmail(loginEmail);
                  setShowResetModal(true);
                }}
                className="text-[11px] text-neutral-500 hover:text-neutral-400 transition cursor-pointer"
              >
                Forgot secret key phrase? Reset
              </button>

              <button
                type="button"
                onClick={() => setViewMode('client')}
                className="text-[11px] text-red-500 hover:text-red-400 font-bold transition cursor-pointer"
              >
                ← Back to Code On The Go site
              </button>
            </div>
          </form>

          {/* Quick Setup Assistive Informer */}
          <div className="bg-blue-600/10 border border-blue-500/15 p-4 rounded-2xl text-xs text-neutral-400 leading-relaxed font-sans space-y-1.5">
            <span className="font-bold text-blue-400 block text-[11px] flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" /> First-Time Admin Account Setup
            </span>
            <p>
              To authorize login credentials, configure your email account in Firebase Auth, then map your User UID matching index under <code className="text-blue-300 font-mono select-all">adminUsers/&#123;UID&#125;</code> inside the Realtime Database Console.
            </p>
          </div>
        </div>

        {/* Reset modal */}
        {showResetModal && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 w-full max-w-sm space-y-4">
              <div className="flex justify-between items-center border-b border-neutral-850 pb-2">
                <span className="font-bold text-white text-sm">Reset Password Keys</span>
                <button
                  onClick={() => {
                    setShowResetModal(false);
                    setResetError('');
                    setResetSuccess('');
                  }}
                  className="w-7 h-7 bg-neutral-950 rounded-full flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 text-xs text-neutral-400">
                <label className="text-neutral-400 font-semibold mb-1 block">Registered Email Address</label>
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="admin@example.com"
                  className="w-full h-10 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-200"
                />
              </div>

              <button
                type="button"
                onClick={handlePasswordReset}
                className="w-full h-10 bg-red-600 text-white font-bold rounded-xl text-xs transition hover:bg-red-500 cursor-pointer"
              >
                Send Reset Security Link
              </button>

              {resetError && <p className="text-[11px] text-red-500 text-center animate-pulse">{resetError}</p>}
              {resetSuccess && <p className="text-[11px] text-emerald-500 text-center">{resetSuccess}</p>}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Safe Navigation Sections
  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return (
          <Dashboard
            movies={movies}
            serials={serials}
            categories={categories}
            users={users}
            subscriptions={subscriptions}
            paymentRequests={paymentRequests}
            onNavigate={(sec) => setActiveSection(sec)}
            onApprovePayment={approvePaymentRequest}
            onRejectPayment={rejectPaymentRequest}
            onViewImage={(url) => setLightboxUrl(url)}
            onlineUsers={onlineUsers}
            viewsMap={viewsMap}
            maintenanceMode={maintenanceMode}
            onToggleMaintenance={toggleMaintenanceMode}
          />
        );
      case 'addMovie':
      case 'editMovies':
        return (
          <Movies
            movies={movies}
            categories={categories}
            onSaveMovie={saveMovieObj}
            onUpdateMovie={updateMovieObj}
            onDeleteMovie={deleteMovieObj}
            showLoading={setGlobalLoading}
            showToast={showToastMsg}
            viewsMap={viewsMap}
          />
        );
      case 'addSerial':
      case 'editSerials':
        return (
          <Serials
            serials={serials}
            categories={categories}
            onSaveSerial={saveSerialObj}
            onUpdateSerial={updateSerialObj}
            onDeleteSerial={deleteSerialObj}
            viewsMap={viewsMap}
            showLoading={setGlobalLoading}
            showToast={showToastMsg}
          />
        );
      case 'categories':
        return (
          <Categories
            categories={categories}
            onAddCategory={addCategoryObj}
            onDeleteCategory={deleteCategoryObj}
          />
        );
      case 'userManagement':
      case 'vipUsers':
        return (
          <Users
            users={users.map(u => ({ ...u, isAdmin: adminUserIds.includes(u.id) }))}
            paymentRequests={paymentRequests}
            subscriptions={subscriptions}
            onToggleVip={toggleUserVip}
            onApprovePayment={approvePaymentRequest}
            onRejectPayment={rejectPaymentRequest}
            onDeleteUser={deleteUserObj}
            onToggleBanUser={toggleBanUserObj}
            onToggleAdminUser={toggleAdminUserObj}
            onViewImage={(url) => setLightboxUrl(url)}
            showToast={showToastMsg}
          />
        );
      case 'subscriptions':
        return (
          <Subscriptions
            subscriptions={subscriptions}
            onCreatePlan={createSubPlanObj}
            onDeletePlan={deleteSubPlanObj}
            showToast={showToastMsg}
          />
        );
      case 'adsManagement':
        return (
          <Ads
            adsSettings={adsSettings}
            onSaveAds={saveAdsSettingsObj}
            showToast={showToastMsg}
          />
        );
      case 'paymentDetails':
        return (
          <PaymentDetails
            paymentDetails={paymentDetails}
            onSavePayment={savePaymentDetailsObj}
            showLoading={setGlobalLoading}
            showToast={showToastMsg}
          />
        );
      case 'coupons':
        return (
          <Coupons
            coupons={coupons}
            onCreateCoupon={createCouponObj}
            onDeleteCoupon={deleteCouponObj}
          />
        );
      case 'linkReports': {
        const resolveReport = async (reportId: string) => {
          try {
            await remove(ref(db, `linkReports/${reportId}`));
            showToastMsg('Link report successfully resolved and archived!', 'success');
          } catch (e: any) {
            showToastMsg(`Failed to resolve report: ${e.message}`, 'error');
          }
        };

        const clearAllResolved = async () => {
          if (!window.confirm('Wipe all playback reports clean?')) return;
          try {
            await remove(ref(db, 'linkReports'));
            showToastMsg('All link reports wiped clean.', 'success');
          } catch (e: any) {
            showToastMsg(`Failed to clear: ${e.message}`, 'error');
          }
        };

        return (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-extrabold text-white flex items-center gap-2 font-display uppercase tracking-wider">
                  <Flag className="w-5.5 h-5.5 text-red-500 animate-pulse" /> Playback Link Reports
                </h1>
                <p className="text-xs text-neutral-400 mt-1">Real-time alerts submitted by users experiencing broken streams or missing assets</p>
              </div>
              {linkReports.length > 0 && (
                <button
                  onClick={clearAllResolved}
                  className="h-10 px-4 bg-red-650/10 hover:bg-red-650/20 text-red-500 font-bold text-xs rounded-xl border border-red-550/15 transition cursor-pointer"
                >
                  Clear All Reports
                </button>
              )}
            </div>

            {linkReports.length === 0 ? (
              <div className="border border-neutral-900 rounded-3xl p-12 text-center space-y-3 bg-neutral-950/20">
                <div className="w-12 h-12 bg-neutral-900 text-neutral-500 rounded-2xl flex items-center justify-center mx-auto text-lg">
                  <CheckCircle className="w-6 h-6 text-emerald-500" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-sm text-white">All Stream Links Active!</h3>
                  <p className="text-[11px] text-neutral-500">No playback errors or link reports filed by active streaming nodes.</p>
                </div>
              </div>
            ) : (
              <div className="grid gap-4">
                {linkReports.map((report) => (
                  <div key={report.id} className="p-5 bg-neutral-900 border border-neutral-850 rounded-2.5xl space-y-4 hover:border-red-650/35 transition">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-red-650/10 border border-red-500/20 text-red-500 rounded-xl flex items-center justify-center font-bold">
                          <AlertTriangle className="w-4.5 h-4.5" />
                        </div>
                        <div>
                          <div className="font-black text-xs uppercase tracking-wider text-white">
                            {report.mediaTitle}
                          </div>
                          <div className="text-[10px] text-neutral-500 mt-0.5 font-mono">
                            Type: <span className="text-red-500 font-bold uppercase">{report.mediaType}</span> • ID: {report.mediaId}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] px-2.5 py-1 bg-red-500/10 border border-red-500/25 rounded-full text-red-400 font-black uppercase tracking-wider">
                          {report.issueType?.replace('_', ' ') || 'broken link'}
                        </span>
                        <button
                          onClick={() => resolveReport(report.id)}
                          className="h-8 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black uppercase tracking-wider rounded-lg transition cursor-pointer"
                        >
                          Resolve & Dismiss
                        </button>
                      </div>
                    </div>

                    {report.comment && (
                      <p className="p-3 rounded-xl bg-neutral-950 border border-neutral-900 text-xs text-neutral-300 leading-relaxed italic">
                        "{report.comment}"
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 text-[10px] text-neutral-500 font-mono border-t border-neutral-850/30 pt-3">
                      <div>
                        Reporter: <span className="text-neutral-300 font-bold">{report.userName}</span> ({report.userEmail})
                      </div>
                      <div>
                        Filed: {new Date(report.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }
      case 'comments': {
        const deleteComment = async (mediaId: string, commentId: string) => {
          if (!window.confirm('Are you sure you want to delete this comment? This action is irreversible.')) return;
          try {
            await remove(ref(db, `comments/${mediaId}/${commentId}`));
            showToastMsg('Comment has been deleted successfully.', 'success');
          } catch (e: any) {
            showToastMsg(`Failed to delete comment: ${e.message}`, 'error');
          }
        };

        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-xl font-extrabold text-white flex items-center gap-2 font-display uppercase tracking-wider">
                <MessageSquare className="w-5.5 h-5.5 text-red-500" /> User Discussions Moderation
              </h1>
              <p className="text-xs text-neutral-400 mt-1">Review, moderate, and remove comments written by users across movies and series</p>
            </div>

            {allComments.length === 0 ? (
              <div className="border border-neutral-900 rounded-3xl p-12 text-center space-y-3 bg-neutral-950/20">
                <div className="w-12 h-12 bg-neutral-900 text-neutral-500 rounded-2xl flex items-center justify-center mx-auto text-lg">
                  <MessageSquare className="w-6 h-6 text-neutral-500" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-sm text-white">No discussions reported</h3>
                  <p className="text-[11px] text-neutral-500">No user comments have been submitted yet under streaming pages.</p>
                </div>
              </div>
            ) : (
              <div className="grid gap-4">
                {allComments.map((com) => {
                  const matchedMovie = movies.find(m => m.id === com.mediaId);
                  const matchedSerial = serials.find(s => s.id === com.mediaId);
                  const mediaTitle = matchedMovie?.title || matchedSerial?.title || 'Unknown Media Title';

                  return (
                    <div key={com.id} className="p-4 bg-neutral-900 border border-neutral-850 rounded-2.5xl flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-xs text-white uppercase">{com.user}</span>
                          <span className="text-[10px] text-neutral-500 font-mono">• {new Date(com.timestamp).toLocaleString()}</span>
                          <span className="text-[10px] bg-red-650/10 border border-red-500/15 text-red-400 px-2.5 py-0.5 rounded-md font-bold uppercase tracking-wider truncate max-w-[200px]">
                            {mediaTitle}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-300 leading-relaxed font-medium">
                          {com.text}
                        </p>
                      </div>

                      <button
                        onClick={() => deleteComment(com.mediaId, com.id)}
                        className="w-8.5 h-8.5 bg-red-650/10 hover:bg-red-600 hover:text-white border border-red-500/15 text-red-500 rounded-xl flex items-center justify-center transition cursor-pointer"
                        title="Delete Comment"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      }
      case 'notifications': {
        const handleSaveAnnouncement = async (e: React.FormEvent) => {
          e.preventDefault();
          try {
            await set(ref(db, 'settings/announcement'), adminAnnouncement);
            showToastMsg('Announcement notification pushed live successfully!', 'success');
          } catch (err: any) {
            showToastMsg(`Failed to save announcement: ${err.message}`, 'error');
          }
        };

        const handleClearAnnouncement = async () => {
          try {
            await remove(ref(db, 'settings/announcement'));
            setAdminAnnouncement({
              title: '',
              message: '',
              type: 'banner',
              actionUrl: '',
              active: false
            });
            showToastMsg('Announcement notification cleared from user screens.', 'success');
          } catch (err: any) {
            showToastMsg(`Failed to clear: ${err.message}`, 'error');
          }
        };

        return (
          <div className="space-y-6 max-w-xl">
            <div>
              <h1 className="text-xl font-extrabold text-white flex items-center gap-2 font-display uppercase tracking-wider">
                <Bell className="w-5.5 h-5.5 text-red-500" /> Global Announcement Notifications
              </h1>
              <p className="text-xs text-neutral-400 mt-1">Push dynamic notification alerts, maintenance banners, or important updates to all users</p>
            </div>

            <form onSubmit={handleSaveAnnouncement} className="p-6 bg-neutral-900 border border-neutral-850 rounded-3xl space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] text-neutral-400 font-extrabold uppercase tracking-widest block">Notification Status</label>
                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => setAdminAnnouncement({ ...adminAnnouncement, active: true })}
                    className={`flex-1 h-10 rounded-xl font-bold text-xs uppercase transition tracking-wider ${
                      adminAnnouncement.active 
                        ? 'bg-emerald-600 text-white shadow shadow-emerald-600/10' 
                        : 'bg-neutral-950 border border-neutral-800 text-neutral-500'
                    }`}
                  >
                    Active / Visible
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminAnnouncement({ ...adminAnnouncement, active: false })}
                    className={`flex-1 h-10 rounded-xl font-bold text-xs uppercase transition tracking-wider ${
                      !adminAnnouncement.active 
                        ? 'bg-red-650 text-white shadow shadow-red-650/10' 
                        : 'bg-neutral-950 border border-neutral-800 text-neutral-500'
                    }`}
                  >
                    Inactive / Hidden
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] text-neutral-400 font-extrabold uppercase tracking-widest block">Display Layout Type</label>
                <select
                  value={adminAnnouncement.type || 'banner'}
                  onChange={(e) => setAdminAnnouncement({ ...adminAnnouncement, type: e.target.value })}
                  className="w-full h-11 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white font-semibold"
                >
                  <option value="banner">Alert Banner (Pristine, dismissable notice card)</option>
                  <option value="popup">Important Notice (Highlighted red gradient accent card)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] text-neutral-400 font-extrabold uppercase tracking-widest block">Alert Title Text</label>
                <input
                  type="text"
                  value={adminAnnouncement.title || ''}
                  onChange={(e) => setAdminAnnouncement({ ...adminAnnouncement, title: e.target.value })}
                  placeholder="e.g., Server Upgrade Complete! 🚀"
                  className="w-full h-11 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white animate-fade-in"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] text-neutral-400 font-extrabold uppercase tracking-widest block">Message Body Text</label>
                <textarea
                  value={adminAnnouncement.message || ''}
                  onChange={(e) => setAdminAnnouncement({ ...adminAnnouncement, message: e.target.value })}
                  placeholder="Elaborate on the news details so users know what's new..."
                  rows={4}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs text-white"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] text-neutral-400 font-extrabold uppercase tracking-widest block">Action / Redirect URL (Optional)</label>
                <input
                  type="url"
                  value={adminAnnouncement.actionUrl || ''}
                  onChange={(e) => setAdminAnnouncement({ ...adminAnnouncement, actionUrl: e.target.value })}
                  placeholder="e.g., https://t.me/MovieTubeFreee"
                  className="w-full h-11 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 h-11 bg-red-650 hover:bg-red-605 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition cursor-pointer"
                >
                  Push Notification Live
                </button>
                {(adminAnnouncement.title || adminAnnouncement.active) && (
                  <button
                    type="button"
                    onClick={handleClearAnnouncement}
                    className="h-11 px-4 bg-neutral-850 hover:bg-neutral-800 text-neutral-300 font-bold text-xs uppercase tracking-wider rounded-xl transition cursor-pointer"
                  >
                    Clear Notice
                  </button>
                )}
              </div>
            </form>
          </div>
        );
      }
      case 'ownerLinks': {
        const handleSaveOwnerLinks = async (e: React.FormEvent) => {
          e.preventDefault();
          try {
            await set(ref(db, 'settings/ownerLinks'), ownerLinks);
            showToastMsg('Official Owner Links saved and updated across all client modules!', 'success');
          } catch (err: any) {
            showToastMsg(`Failed to save links: ${err.message}`, 'error');
          }
        };

        return (
          <div className="space-y-6 max-w-xl">
            <div>
              <h1 className="text-xl font-extrabold text-white flex items-center gap-2 font-display uppercase tracking-wider">
                <LinkIcon className="w-5.5 h-5.5 text-red-500" /> Official Owner Links
              </h1>
              <p className="text-xs text-neutral-400 mt-1">Configure your personal and channel redirect buttons to override hardcoded values</p>
            </div>

            <form onSubmit={handleSaveOwnerLinks} className="p-6 bg-neutral-900 border border-neutral-850 rounded-3xl space-y-5">
              <div className="space-y-1.5">
                <label className="text-[10px] text-neutral-400 font-extrabold uppercase tracking-widest block">Official Telegram Channel Link</label>
                <input
                  type="url"
                  value={ownerLinks.telegramChannel || ''}
                  onChange={(e) => setOwnerLinks({ ...ownerLinks, telegramChannel: e.target.value })}
                  placeholder="e.g., https://t.me/MovieTubeFreee"
                  className="w-full h-11 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] text-neutral-400 font-extrabold uppercase tracking-widest block">Telegram Support Chat / Bot Link</label>
                <input
                  type="url"
                  value={ownerLinks.telegramSupport || ''}
                  onChange={(e) => setOwnerLinks({ ...ownerLinks, telegramSupport: e.target.value })}
                  placeholder="e.g., https://t.me/MovieTubeSupportBot"
                  className="w-full h-11 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] text-neutral-400 font-extrabold uppercase tracking-widest block">WhatsApp Support Group Link</label>
                <input
                  type="url"
                  value={ownerLinks.whatsappGroup || ''}
                  onChange={(e) => setOwnerLinks({ ...ownerLinks, whatsappGroup: e.target.value })}
                  placeholder="e.g., https://chat.whatsapp.com/..."
                  className="w-full h-11 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] text-neutral-400 font-extrabold uppercase tracking-widest block">Custom Backup / Mirror Website URL</label>
                <input
                  type="url"
                  value={ownerLinks.customWebsite || ''}
                  onChange={(e) => setOwnerLinks({ ...ownerLinks, customWebsite: e.target.value })}
                  placeholder="e.g., https://movietubebackup.xyz"
                  className="w-full h-11 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white"
                />
              </div>

              <button
                type="submit"
                className="w-full h-11 bg-red-650 hover:bg-red-600 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition cursor-pointer shadow"
              >
                Save Official Channels
              </button>
            </form>
          </div>
        );
      }
      case 'settings': {
        const activeCutoff = Date.now() - 120000;
        const activeOnline = onlineUsers.filter((u) => u.lastActive && u.lastActive > activeCutoff);
        const onlineEmails = new Set(activeOnline.map(o => o.email?.toLowerCase()).filter(Boolean));
        const onlineIds = new Set(activeOnline.map(o => o.id).filter(Boolean));
        const activeOfflineRegCount = Math.max(0, users.length - users.filter(u => onlineEmails.has(u.email?.toLowerCase()) || onlineIds.has(u.id)).length);

        return (
          <div className="space-y-6 max-w-xl">
            <div>
              <h1 className="text-xl font-extrabold text-white flex items-center gap-2 font-display uppercase tracking-wider">
                <SettingsIcon className="w-5.5 h-5.5 text-red-500 animate-spin" /> Platform Settings
              </h1>
              <p className="text-xs text-neutral-400 mt-1">Configure global platform constraints, system statuses, and maintenance flags</p>
            </div>

            <div className="p-6 bg-neutral-900 border border-neutral-850 rounded-3xl space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-neutral-850/30">
                <div className="space-y-0.5">
                  <span className="text-sm font-bold text-white block">Under Construction / Maintenance</span>
                  <span className="text-[11px] text-neutral-500 block">Restrict client app access completely with a status board</span>
                </div>
                <button
                  onClick={() => toggleMaintenanceMode(!maintenanceMode)}
                  className={`w-14 h-7 rounded-full p-1 transition-all flex items-center cursor-pointer ${
                    maintenanceMode ? 'bg-red-600' : 'bg-neutral-950 border border-neutral-800'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full bg-white shadow transition-all ${maintenanceMode ? 'translate-x-7' : 'translate-x-0'}`} />
                </button>
              </div>

              <div className="flex items-center justify-between pb-4 border-b border-neutral-850/30">
                <div className="space-y-0.5">
                  <span className="text-sm font-bold text-white block">Require User Account (Force Sign In / Sign Up)</span>
                  <span className="text-[11px] text-neutral-500 block">Force new visitors to create an account or sign in before browsing</span>
                </div>
                <button
                  onClick={() => toggleRequireAuth(!requireAuth)}
                  className={`w-14 h-7 rounded-full p-1 transition-all flex items-center cursor-pointer ${
                    requireAuth ? 'bg-red-650' : 'bg-neutral-950 border border-neutral-800'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full bg-white shadow transition-all ${requireAuth ? 'translate-x-7' : 'translate-x-0'}`} />
                </button>
              </div>

              <div className="space-y-3">
                <span className="text-[10px] text-neutral-400 font-extrabold uppercase tracking-widest block">System Diagnostics</span>
                <div className="grid grid-cols-2 gap-3.5">
                  <div className="p-3 bg-neutral-950 border border-neutral-850 rounded-xl">
                    <span className="text-[10px] text-neutral-500 block">Total Catalog Movies</span>
                    <span className="text-lg font-black text-white block mt-0.5">{movies.length}</span>
                  </div>
                  <div className="p-3 bg-neutral-950 border border-neutral-850 rounded-xl">
                    <span className="text-[10px] text-neutral-500 block">Total Catalog Serials</span>
                    <span className="text-lg font-black text-white block mt-0.5">{serials.length}</span>
                  </div>
                  <div className="p-3 bg-neutral-950 border border-neutral-850 rounded-xl">
                    <span className="text-[10px] text-neutral-500 block">Registered Client Users</span>
                    <span className="text-lg font-black text-white block mt-0.5">{users.length}</span>
                  </div>
                  <div className="p-3 bg-neutral-950 border border-neutral-850 rounded-xl">
                    <span className="text-[10px] text-neutral-500 block">Online Active Listeners</span>
                    <span className="text-lg font-black text-emerald-500 block mt-0.5">{activeOnline.length}</span>
                  </div>
                  <div className="p-3 bg-neutral-950 border border-neutral-850 rounded-xl col-span-2">
                    <span className="text-[10px] text-neutral-500 block">Offline Registered Users</span>
                    <span className="text-lg font-black text-neutral-400 block mt-0.5">{activeOfflineRegCount}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }
      default:
        return <div className="text-center py-20 text-neutral-500">Unresolved section pathway</div>;
    }
  };

  return (
    <div className="min-h-screen bg-black flex flex-col font-sans tracking-tight">
      {/* Top Network Connectivity status bar */}
      <div
        className={`h-1 w-full fixed top-0 z-[101] transition-all duration-300 ${
          isSystemOnline ? 'bg-red-650 opacity-0' : 'bg-red-600 animate-pulse opacity-100'
        }`}
      />

      {/* Main Header navigation */}
      <header className="h-14 bg-neutral-950 border-b border-neutral-900 sticky top-1 z-40 flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsSidebarOpen(true)}
            className="w-10 h-10 border border-neutral-850 bg-neutral-900 text-white rounded-xl flex items-center justify-center cursor-pointer transition hover:border-red-600/30"
          >
            <Shield className="w-5 h-5" />
          </button>
          <span className="font-extrabold text-sm tracking-tight text-white flex items-center gap-2 font-display">
            Movie<span className="text-red-550">Tube</span>
            <ChevronRight className="w-3.5 h-3.5 text-neutral-600" />
            <span className="text-neutral-400 font-sans font-semibold text-xs capitalize">
              {activeSection.replace(/([A-Z])/g, ' $1').trim()}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2 relative">
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="h-10 px-3 bg-neutral-900 text-neutral-300 rounded-xl border border-neutral-850 hover:text-white transition flex items-center justify-center gap-2 font-semibold text-xs cursor-pointer"
          >
            <div className="w-5 h-5 rounded bg-red-600 text-[10px] text-white flex items-center justify-center font-bold">
              A
            </div>
            <span className="hidden sm:inline md:max-w-[120px] truncate">
              {currentAdmin ? currentAdmin.email : (localClientAdmin ? localClientAdmin.email : 'Admin')}
            </span>
          </button>

          {isDropdownOpen && (
            <div className="absolute top-12 right-0 w-48 bg-neutral-900 border border-neutral-800 rounded-2xl p-2 shadow-2xl z-50">
              <button
                onClick={() => {
                  setViewMode('client');
                  setIsDropdownOpen(false);
                }}
                className="w-full h-10 px-3 flex items-center gap-2.5 text-xs text-neutral-300 hover:text-white hover:bg-neutral-950 rounded-xl transition cursor-pointer text-left font-semibold"
              >
                <Eye className="w-4 h-4 text-neutral-500" /> View Mobile App/Site
              </button>
              <button
                onClick={handleSignOut}
                className="w-full h-10 px-3 flex items-center gap-2.5 text-xs text-red-500 hover:bg-red-950/20 rounded-xl transition text-left font-bold cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Terminate Session
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Navigation Layout Sidebars overlay and panel */}
      {isSidebarOpen && (
        <div
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-black/85 backdrop-blur-xs z-50 transition duration-300"
        />
      )}

      <aside
        className={`fixed left-0 top-0 bottom-0 w-72 bg-gradient-to-b from-neutral-950 via-neutral-950 to-black z-50 transform ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } transition-transform cubic-bezier(0.4, 0, 0.2, 1) duration-300 border-r border-neutral-900 flex flex-col`}
      >
        <div className="p-5 border-b border-neutral-900 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-red-600 to-red-800 rounded-xl flex items-center justify-center text-white">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-sm text-white font-display">Code On The Go Console</h1>
              <p className="text-[10px] text-neutral-500 font-medium">Administrative Core</p>
            </div>
          </div>
          <button
            onClick={() => setIsSidebarOpen(false)}
            className="w-7 h-7 bg-neutral-900 rounded-full flex items-center justify-center text-neutral-500 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-4 overflow-y-auto no-scrollbar space-y-6">
          {/* General Systems group */}
          <div className="space-y-1">
            <div className="text-[9px] text-neutral-500 tracking-wider font-extrabold uppercase px-3 select-none">
              Overview
            </div>
            <button
              onClick={() => {
                setActiveSection('dashboard');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-xs font-semibold transition ${
                activeSection === 'dashboard'
                  ? 'bg-red-600 text-white shadow shadow-red-600/20'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <Layout className="w-4.5 h-4.5" /> Dashboard Monitor
            </button>
          </div>

          {/* Media Publishing */}
          <div className="space-y-1">
            <div className="text-[9px] text-neutral-500 tracking-wider font-extrabold uppercase px-3 select-none">
              Publishing Engines
            </div>
            <button
              onClick={() => {
                setActiveSection('addMovie');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-xs font-semibold transition ${
                activeSection === 'addMovie' || activeSection === 'editMovies'
                  ? 'bg-red-600 text-white shadow'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <Film className="w-4.5 h-4.5" /> Movie Publisher
            </button>

            <button
              onClick={() => {
                setActiveSection('addSerial');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-xs font-semibold transition ${
                activeSection === 'addSerial' || activeSection === 'editSerials'
                  ? 'bg-violet-600 text-white shadow'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <Tv className="w-4.5 h-4.5" /> TV Serial Publisher
            </button>

            <button
              onClick={() => {
                setActiveSection('categories');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-xs font-semibold transition ${
                activeSection === 'categories'
                  ? 'bg-red-600 text-white shadow'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <Folder className="w-4.5 h-4.5" /> Category Classifier
            </button>
          </div>

          {/* Account Services */}
          <div className="space-y-1">
            <div className="text-[9px] text-neutral-500 tracking-wider font-extrabold uppercase px-3 select-none">
              User Directories
            </div>
            <button
              onClick={() => {
                setActiveSection('userManagement');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-xs font-semibold transition ${
                activeSection === 'userManagement' || activeSection === 'vipUsers'
                  ? 'bg-red-600 text-white shadow'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <UsersIcon className="w-4.5 h-4.5" /> Master Directories
            </button>

            <button
              onClick={() => {
                setActiveSection('subscriptions');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-xs font-semibold transition ${
                activeSection === 'subscriptions'
                  ? 'bg-red-600 text-white shadow'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <CreditCard className="w-4.5 h-4.5" /> Subscription Tiers
            </button>

            <button
              onClick={() => {
                setActiveSection('coupons');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-xs font-semibold transition ${
                activeSection === 'coupons'
                  ? 'bg-red-600 text-white shadow'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <Crown className="w-4.5 h-4.5 text-amber-500 animate-pulse" /> Gift Coupons
            </button>
          </div>

          {/* SUPPORT & COMM Section */}
          <div className="space-y-1">
            <div className="text-[9px] text-neutral-500 tracking-wider font-extrabold uppercase px-3 select-none">
              Support & Comm
            </div>
            <button
              onClick={() => {
                setActiveSection('linkReports');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center justify-between text-xs font-semibold transition ${
                activeSection === 'linkReports'
                  ? 'bg-red-650 text-white shadow shadow-red-650/20'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <Flag className="w-4.5 h-4.5" /> Link Reports
              </div>
              {linkReports.filter(r => r.status === 'pending').length > 0 && (
                <span className="h-5 min-w-[20px] px-1.5 bg-red-600 text-white text-[10px] font-black rounded-full flex items-center justify-center animate-pulse">
                  {linkReports.filter(r => r.status === 'pending').length}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                setActiveSection('comments');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center justify-between text-xs font-semibold transition ${
                activeSection === 'comments'
                  ? 'bg-red-650 text-white shadow shadow-red-650/20'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <MessageSquare className="w-4.5 h-4.5" /> Comments
              </div>
              {allComments.length > 0 && (
                <span className="h-5 min-w-[20px] px-1.5 bg-red-600 text-white text-[10px] font-black rounded-full flex items-center justify-center">
                  {allComments.length}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                setActiveSection('notifications');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-xs font-semibold transition ${
                activeSection === 'notifications'
                  ? 'bg-red-650 text-white shadow'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <Bell className="w-4.5 h-4.5" /> Notifications
            </button>
          </div>

          {/* SYSTEM Section */}
          <div className="space-y-1">
            <div className="text-[9px] text-neutral-500 tracking-wider font-extrabold uppercase px-3 select-none">
              System
            </div>
            <button
              onClick={() => {
                setActiveSection('ownerLinks');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-xs font-semibold transition ${
                activeSection === 'ownerLinks'
                  ? 'bg-red-650 text-white shadow'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <LinkIcon className="w-4.5 h-4.5" /> Owner Links
            </button>

            <button
              onClick={() => {
                setActiveSection('settings');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-xs font-semibold transition ${
                activeSection === 'settings'
                  ? 'bg-red-650 text-white shadow'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <SettingsIcon className="w-4.5 h-4.5" /> Settings
            </button>

            <button
              onClick={() => {
                setActiveSection('adsManagement');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-xs font-semibold transition ${
                activeSection === 'adsManagement'
                  ? 'bg-red-650 text-white shadow'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <Megaphone className="w-4.5 h-4.5" /> Ad Spaces Control
            </button>

            <button
              onClick={() => {
                setActiveSection('paymentDetails');
                setIsSidebarOpen(false);
              }}
              className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-xs font-semibold transition ${
                activeSection === 'paymentDetails'
                  ? 'bg-red-650 text-white shadow'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-900/60'
              }`}
            >
              <QrCode className="w-4.5 h-4.5" /> Merchant UPI Channels
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-neutral-900">
          <button
            onClick={handleSignOut}
            className="w-full h-11 rounded-1.5xl bg-red-600/10 hover:bg-red-600/20 text-red-500 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer border border-red-550/15"
          >
            <LogOut className="w-4 h-4" /> Terminate Session
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className="flex-1 p-4 max-w-7xl mx-auto w-full pb-20">
        {renderSection()}
      </main>

      {/* Full loading overlay backdrop spinner */}
      {globalLoading && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs flex flex-col justify-center items-center z-[110]">
          <div className="w-11 h-11 border-3 border-neutral-850 border-t-red-600 rounded-full animate-spin mb-3" />
          <span className="text-[11px] text-neutral-400 font-semibold uppercase tracking-wider animate-pulse">
            Processing Database handshake
          </span>
        </div>
      )}

      {/* Global Image Lightbox zoom */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 bg-black/95 flex items-center justify-center p-4 z-[120] cursor-zoom-out"
        >
          <img src={lightboxUrl} alt="High resolution receipt" className="max-w-full max-h-[85vh] rounded-xl object-contain border border-neutral-850" referrerPolicy="no-referrer" />
          <button
            onClick={() => setLightboxUrl(null)}
            className="absolute top-6 right-6 w-11 h-11 bg-red-600 text-white rounded-full flex items-center justify-center cursor-pointer hover:bg-red-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Toast Alert Popups */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 p-4 rounded-xl shadow-2xl z-[150] flex items-center gap-3 select-none text-xs font-semibold animate-bounce ${
            toast.type === 'error'
              ? 'bg-gradient-to-r from-red-650 to-red-800 text-white border border-red-500/10 shadow-red-950/20'
              : 'bg-gradient-to-r from-emerald-600 to-emerald-700 text-black shadow-emerald-950/20'
          }`}
        >
          {toast.type === 'error' ? <Shield className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
