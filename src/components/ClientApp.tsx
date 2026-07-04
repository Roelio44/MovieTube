import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Film,
  Tv,
  Settings,
  User as UserIcon,
  LogOut,
  Power,
  Search,
  ArrowLeft,
  Star,
  Play,
  PlayCircle,
  Download,
  X,
  Lock,
  Crown,
  ChevronRight,
  Info,
  Shield,
  MessageCircle,
  QrCode,
  Send,
  Upload,
  Moon,
  Sun,
  Unlock,
  Check,
  AlertCircle,
  ShieldAlert,
  Gift,
  Eye,
  Bell,
  BellRing,
  Subtitles,
  Pause,
  Clock,
  Trash2,
  Maximize2,
  Minimize2,
  Sliders,
  Flag,
  Share2
} from 'lucide-react';
import { db, moviesRef, serialsRef, categoriesRef, subscriptionsRef, paymentRequestsRef } from '../firebase';
import { ref, onValue, push, set, get, update, onDisconnect, remove } from 'firebase/database';
import { Movie, Serial, Category, User, SubscriptionPlan, UPIPaymentDetails, AdSettings, PaymentRequest, Coupon, CouponClaim, SubtitleTrack } from '../types';
import { SubtitleTabs, generateSimulatedSubtitles } from './SubtitleTabs';
import { MovieTubeLogo } from './MovieTubeLogo';
import { motion } from 'motion/react';
import { AdSenseAd } from './AdSenseAd';

export const isEmbedUrl = (url: string): boolean => {
  if (!url) return false;
  const lowerUrl = url.toLowerCase();
  if (lowerUrl.includes('youtube.com') || lowerUrl.includes('youtu.be')) return true;
  if (
    lowerUrl.includes('.mp4') || 
    lowerUrl.includes('.m3u8') || 
    lowerUrl.includes('.webm') || 
    lowerUrl.includes('.ogg') || 
    lowerUrl.includes('.mkv') ||
    lowerUrl.includes('.mov')
  ) {
    return false;
  }
  if (
    lowerUrl.includes('embed') || 
    lowerUrl.includes('iframe') || 
    lowerUrl.includes('player') || 
    lowerUrl.includes('vidsrc') || 
    lowerUrl.includes('api') ||
    lowerUrl.includes('vidsrc.me') ||
    lowerUrl.includes('vidsrc.to') ||
    lowerUrl.includes('superembed')
  ) {
    return true;
  }
  if (url.startsWith('/') || url.startsWith('./') || url.startsWith('../')) {
    return false;
  }
  return true;
};

interface ClientAppProps {
  onSwitchToAdmin: () => void;
  isAdmin: boolean;
  adminUserIds?: string[];
}

export const AdsterraRenderer: React.FC<{ html: string }> = ({ html }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || !html) return;
    try {
      containerRef.current.innerHTML = '';
      const range = document.createRange();
      range.selectNode(containerRef.current);
      const documentFragment = range.createContextualFragment(html);
      containerRef.current.appendChild(documentFragment);
    } catch (err) {
      console.error('Error rendering Adsterra snippet', err);
    }
  }, [html]);

  return <div ref={containerRef} className="w-full flex justify-center py-2 overflow-hidden max-w-full" />;
};

interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

interface MediaPlayerProps {
  streamUrl: string;
  isIframe: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onTimeUpdate: (time: number) => void;
  onLoadedMetadata?: (video: HTMLVideoElement) => void;
  onEnded?: () => void;
  convertTrailerEmbeddedUrl: (url: string) => string;
  subtitleTracks?: SubtitleTrack[];
  activeTrackId?: string | null;
}

const MediaPlayer: React.FC<MediaPlayerProps> = React.memo(({ 
  streamUrl, 
  isIframe, 
  videoRef, 
  onTimeUpdate,
  onLoadedMetadata,
  onEnded,
  convertTrailerEmbeddedUrl,
  subtitleTracks = [],
  activeTrackId = null
}) => {
  return (
    <div className="w-full h-full">
      {isIframe ? (
        <iframe
          src={streamUrl.includes('youtube.com') || streamUrl.includes('youtu.be') ? convertTrailerEmbeddedUrl(streamUrl) : streamUrl}
          className="w-full h-full border-none"
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
        />
      ) : (
        <video 
          ref={videoRef}
          controls 
          src={streamUrl} 
          className="w-full h-full" 
          autoPlay 
          playsInline
          webkitPlaysInline={true}
          crossOrigin="anonymous"
          onTimeUpdate={(e) => onTimeUpdate((e.target as HTMLVideoElement).currentTime)}
          onLoadedMetadata={(e) => onLoadedMetadata?.(e.target as HTMLVideoElement)}
          onEnded={onEnded}
        />
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  // Only re-render if the stream URL, activeTrackId or subtitleTracks change!
  return prevProps.streamUrl === nextProps.streamUrl &&
         prevProps.activeTrackId === nextProps.activeTrackId &&
         prevProps.subtitleTracks === prevProps.subtitleTracks; // Note: maintaining identical reference logic
});

export const ClientApp: React.FC<ClientAppProps> = ({ onSwitchToAdmin, isAdmin: propIsAdmin, adminUserIds = [] }) => {
  // Splash & Exit states
  const [isSplashLoading, setIsSplashLoading] = useState(true);
  const [splashProgress, setSplashProgress] = useState(0);
  const [showExitModal, setShowExitModal] = useState(false);
  const [isFarewellScreen, setIsFarewellScreen] = useState(false);

  // Navigation & Page State
  const [activeTab, setActiveTab] = useState<'home' | 'settings' | 'profile'>('home');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Recent Searches Feature state & local persistence
  const [recentSearchQueries, setRecentSearchQueries] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('recent_searches_queries');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [recentMovies, setRecentMovies] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('recent_searches_movies');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const addRecentSearchQuery = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setRecentSearchQueries(prev => {
      const filtered = prev.filter(q => q.toLowerCase() !== trimmed.toLowerCase());
      const next = [trimmed, ...filtered].slice(0, 8);
      localStorage.setItem('recent_searches_queries', JSON.stringify(next));
      return next;
    });
  };

  const removeRecentQuery = (queryToRemove: string) => {
    setRecentSearchQueries(prev => {
      const next = prev.filter(q => q !== queryToRemove);
      localStorage.setItem('recent_searches_queries', JSON.stringify(next));
      return next;
    });
  };

  const clearRecentQueries = () => {
    setRecentSearchQueries([]);
    localStorage.removeItem('recent_searches_queries');
  };

  const addRecentMovie = (item: any) => {
    setRecentMovies(prev => {
      const filtered = prev.filter(m => m.id !== item.id);
      const next = [item, ...filtered].slice(0, 6);
      localStorage.setItem('recent_searches_movies', JSON.stringify(next));
      return next;
    });
  };

  const removeRecentMovie = (idToRemove: string) => {
    setRecentMovies(prev => {
      const next = prev.filter(m => m.id !== idToRemove);
      localStorage.setItem('recent_searches_movies', JSON.stringify(next));
      return next;
    });
  };

  const clearRecentMovies = () => {
    setRecentMovies([]);
    localStorage.removeItem('recent_searches_movies');
  };
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [selectedSerial, setSelectedSerial] = useState<Serial | null>(null);

  // Content Selection Modals
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showTrailerModal, setShowTrailerModal] = useState(false);
  const [trailerUrl, setTrailerUrl] = useState('');
  const [trailerTitle, setTrailerTitle] = useState('');
  const [showCastModal, setShowCastModal] = useState< { name: string; photo: string } | null>(null);
  const [showVipModal, setShowVipModal] = useState(false);
  const [showPaymentPage, setShowPaymentPage] = useState(false);
  const [showPolicyPage, setShowPolicyPage] = useState(false);

  // Playback reporting states
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportIssueType, setReportIssueType] = useState('broken_link');
  const [reportComment, setReportComment] = useState('');

  // Streaming state
  const [activeStreamUrl, setActiveStreamUrl] = useState<string | null>(null);
  const [activeStreamTitle, setActiveStreamTitle] = useState('');

  // Subtitle states
  const [subtitleTracks, setSubtitleTracks] = useState<SubtitleTrack[]>([]);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isSubtitlePlaying, setIsSubtitlePlaying] = useState<boolean>(true);
  const [subtitleSizeMultiplier, setSubtitleSizeMultiplier] = useState<number>(1.0);
  const [subtitleColor, setSubtitleColor] = useState<string>('#FACC15');
  const [subtitleBgOpacity, setSubtitleBgOpacity] = useState<number>(0.65);
  const [activeCues, setActiveCues] = useState<SubtitleCue[]>([]);
  const [currentCueText, setCurrentCueText] = useState<string>('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const hasDeepLinkedRef = useRef(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSubtitleMenu, setShowSubtitleMenu] = useState(false);

  // Media Progress Tracking States & Refs
  const [playingMedia, setPlayingMedia] = useState<{
    id: string;
    type: 'movie' | 'serial';
    title: string;
    seasonNumber?: number;
    episodeNumber?: number;
    episodeTitle?: string;
    introStart?: number;
    introEnd?: number;
  } | null>(null);
  const [showResumePrompt, setShowResumePrompt] = useState(false);
  const [savedProgressTime, setSavedProgressTime] = useState<number>(0);
  const pendingSeekTimeRef = useRef<number | null>(null);
  const lastSavedTimeRef = useRef<number>(0);

  const formatTime = useCallback((secs: number): string => {
    const hours = Math.floor(secs / 3600);
    const minutes = Math.floor((secs % 3600) / 60);
    const seconds = Math.floor(secs % 60);
    
    const pad = (num: number) => num.toString().padStart(2, '0');
    
    if (hours > 0) {
      return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }
    return `${pad(minutes)}:${pad(seconds)}`;
  }, []);

  // Local Sync Database States
  const [moviesList, setMoviesList] = useState<Movie[]>([]);
  const [serialsList, setSerialsList] = useState<Serial[]>([]);
  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [subscriptionsList, setSubscriptionsList] = useState<SubscriptionPlan[]>([]);
  const [paymentDetails, setPaymentDetails] = useState<UPIPaymentDetails | null>(null);
  const [adsSettings, setAdsSettings] = useState<AdSettings | null>(null);

  // Hero Slider
  const [currentSlide, setCurrentSlide] = useState(0);

  // Theme & App Lock Security States
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [appLockPin, setAppLockPin] = useState<string | null>(null);
  const [enteredPin, setEnteredPin] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);

  // User State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const isAdmin = propIsAdmin || !!(currentUser?.id && adminUserIds.includes(currentUser.id));
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'guest'>('guest');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authProfileImg, setAuthProfileImg] = useState('');
  const [authError, setAuthError] = useState('');
  const [confirmDeleteMyProfile, setConfirmDeleteMyProfile] = useState(false);

  // Payment Form States
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [paymentUtr, setPaymentUtr] = useState('');
  const [paymentScreenshot, setPaymentScreenshot] = useState<string | null>(null);
  const [couponInputCode, setCouponInputCode] = useState('');
  const [isClaimingCoupon, setIsClaimingCoupon] = useState(false);

  // TV Serial Browsing State
  const [selectedSeasonNum, setSelectedSeasonNum] = useState<number>(1);

  // Toast System
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Notification Permission, States, and Tracking Refs
  const [notificationPermissionStatus, setNotificationPermissionStatus] = useState<string>('default');
  const knownMovieIdsRef = useRef<Set<string>>(new Set());
  const initialMoviesLoadedRef = useRef<boolean>(false);
  const knownSerialIdsRef = useRef<Set<string>>(new Set());
  const initialSerialsLoadedRef = useRef<boolean>(false);
  const incrementedViewsSessionRef = useRef<Set<string>>(new Set());

  // Comments state
  const [comments, setComments] = useState<{ user: string; text: string; timestamp: number }[]>([]);
  const [newCommentText, setNewCommentText] = useState('');

  // Ad triggers
  const [showAdPopup, setShowAdPopup] = useState(false);

  // Views Map
  const [viewsMap, setViewsMap] = useState<Record<string, number>>({});

  // Dynamic system/support states
  const [ownerLinks, setOwnerLinks] = useState<any>({
    telegramChannel: '',
    telegramSupport: '',
    whatsappGroup: '',
    customWebsite: ''
  });
  const [announcement, setAnnouncement] = useState<any>({
    title: '',
    message: '',
    type: 'banner',
    actionUrl: '',
    active: false
  });
  const [isAnnouncementDismissed, setIsAnnouncementDismissed] = useState(false);

  // Presence system setup
  useEffect(() => {
    // Generate an ephemeral guest/user ID once per device tab life
    const guestSessionKey = (() => {
      let key = sessionStorage.getItem('ephemeral_session_key');
      if (!key) {
        key = 'user_' + (currentUser?.id || Math.floor(1e9 + Math.random() * 9e9).toString(36));
        sessionStorage.setItem('ephemeral_session_key', key);
      }
      return key;
    })();

    const presenceRef = ref(db, `onlineUsers/${guestSessionKey}`);
    const presenceData = {
      id: guestSessionKey,
      name: currentUser?.name || 'Guest User',
      email: currentUser?.email || 'Guest Visitor',
      isVip: !!(currentUser?.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now()),
      lastActive: Date.now()
    };

    // Store in DB
    set(presenceRef, presenceData)
      .catch((err) => console.log('Presence register failed:', err));
    
    // Set onDisconnect handler to automatically clear this node when they close the app
    const presenceDisconnect = onDisconnect(presenceRef);
    presenceDisconnect.remove().catch((e) => console.warn('presence onDisconnect remove registration issue:', e));

    // Pulse every 20 seconds to keep alive
    const interval = setInterval(() => {
      update(presenceRef, { lastActive: Date.now() })
        .catch(() => {});
    }, 20000);

    return () => {
      clearInterval(interval);
      remove(presenceRef).catch(() => {});
      try {
        presenceDisconnect.cancel();
      } catch (e) {}
    };
  }, [currentUser?.id]);

  // Dynamic presence metadata sync
  useEffect(() => {
    const guestSessionKey = sessionStorage.getItem('ephemeral_session_key');
    if (!guestSessionKey) return;
    const presenceRef = ref(db, `onlineUsers/${guestSessionKey}`);
    update(presenceRef, {
      name: currentUser?.name || 'Guest User',
      email: currentUser?.email || 'Guest Visitor',
      isVip: !!(currentUser?.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now())
    }).catch(() => {});
  }, [currentUser?.name, currentUser?.email, currentUser?.isVip, currentUser?.vipExpiry]);

  // Cleanup subtitle blob object URLs on stream change or unmount
  useEffect(() => {
    // Clear subtitles and active track on stream change
    setSubtitleTracks([]);
    setActiveTrackId(null);
    setCurrentTime(0);
    setIsSubtitlePlaying(true);

    return () => {
      subtitleTracks.forEach(track => {
        if (track.src.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(track.src);
          } catch (err) {
            console.warn('Failed to revoke object URL:', err);
          }
        }
      });
    };
  }, [activeStreamUrl]);

  // Automated timer for iframe player subtitles
  useEffect(() => {
    if (!activeStreamUrl || !activeTrackId || !isSubtitlePlaying) return;
    
    // We only need the timer if it's an iframe
    if (!isIframeStreamUrl(activeStreamUrl)) return;

    const interval = setInterval(() => {
      setCurrentTime(prev => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [activeStreamUrl, activeTrackId, isSubtitlePlaying]);

  // Listen to browser-level fullscreen changes to keep isFullscreen state in perfect sync
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!playerContainerRef.current) return;
    
    const container = playerContainerRef.current as any;
    if (!document.fullscreenElement) {
      if (container.requestFullscreen) {
        container.requestFullscreen();
      } else if (container.webkitRequestFullscreen) {
        container.webkitRequestFullscreen();
      } else if (container.mozRequestFullScreen) {
        container.mozRequestFullScreen();
      } else if (container.msRequestFullscreen) {
        container.msRequestFullscreen();
      }
    } else {
      const doc = document as any;
      if (doc.exitFullscreen) {
        doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      } else if (doc.mozCancelFullScreen) {
        doc.mozCancelFullScreen();
      } else if (doc.msExitFullscreen) {
        doc.msExitFullscreen();
      }
    }
  }, []);

  // Fetch and parse current subtitle track into cues
  useEffect(() => {
    if (!activeTrackId) {
      setActiveCues([]);
      setCurrentCueText('');
      return;
    }

    const track = subtitleTracks.find(t => t.id === activeTrackId);
    if (!track) return;

    const parseSubTime = (timeStr: string): number => {
      const cleanStr = timeStr.trim().replace(',', '.');
      const parts = cleanStr.split(':');
      if (parts.length === 3) {
        const hours = parseFloat(parts[0]) || 0;
        const minutes = parseFloat(parts[1]) || 0;
        const seconds = parseFloat(parts[2]) || 0;
        return hours * 3600 + minutes * 60 + seconds;
      } else if (parts.length === 2) {
        const minutes = parseFloat(parts[0]) || 0;
        const seconds = parseFloat(parts[1]) || 0;
        return minutes * 60 + seconds;
      }
      return parseFloat(cleanStr) || 0;
    };

    const parseSubtitles = (text: string): SubtitleCue[] => {
      const cues: SubtitleCue[] = [];
      const cleanText = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      const blocks = cleanText.split(/\n\s*\n/);

      blocks.forEach(block => {
        const lines = block.trim().split('\n');
        let timeLine = '';
        const textLines: string[] = [];

        for (const line of lines) {
          if (line.includes('-->')) {
            timeLine = line;
          } else if (timeLine) {
            textLines.push(line);
          }
        }

        if (timeLine) {
          const parts = timeLine.split('-->');
          if (parts.length === 2) {
            const startSecs = parseSubTime(parts[0]);
            const endSecs = parseSubTime(parts[1]);
            const text = textLines.join('\n').replace(/<[^>]*>/g, '').trim();
            if (text) {
              cues.push({ start: startSecs, end: endSecs, text });
            }
          }
        }
      });

      return cues;
    };

    if (track.src.startsWith('data:')) {
      try {
        const base64Part = track.src.split(',')[1];
        if (base64Part) {
          const decodedText = decodeURIComponent(escape(atob(base64Part)));
          const parsed = parseSubtitles(decodedText);
          setActiveCues(parsed);
        } else {
          throw new Error('Invalid data URI format');
        }
      } catch (err) {
        console.error('Error parsing data URI subtitle directly:', err);
        const fallbackText = generateSimulatedSubtitles(activeStreamTitle, track.label);
        setActiveCues(parseSubtitles(fallbackText));
      }
    } else if (track.src.startsWith('blob:')) {
      fetch(track.src)
        .then(res => res.text())
        .then(text => {
          const parsed = parseSubtitles(text);
          setActiveCues(parsed);
        })
        .catch(err => {
          console.error('Error loading subtitle blob:', err);
          const fallbackText = generateSimulatedSubtitles(activeStreamTitle, track.label);
          setActiveCues(parseSubtitles(fallbackText));
        });
    } else {
      fetch(track.src)
        .then(res => res.text())
        .then(text => {
          const parsed = parseSubtitles(text);
          setActiveCues(parsed);
        })
        .catch(err => {
          console.warn('CORS or fetch error loading remote subtitle, using simulation:', err);
          const fallbackText = generateSimulatedSubtitles(activeStreamTitle, track.label);
          setActiveCues(parseSubtitles(fallbackText));
        });
    }
  }, [activeTrackId, subtitleTracks, activeStreamTitle]);

  // Find active subtitle cue text on currentTime update
  useEffect(() => {
    if (activeCues.length === 0 || !isSubtitlePlaying) {
      setCurrentCueText('');
      return;
    }
    const matchingCue = activeCues.find(cue => currentTime >= cue.start && currentTime <= cue.end);
    setCurrentCueText(matchingCue ? matchingCue.text : '');
  }, [currentTime, activeCues, isSubtitlePlaying]);

  // Splash Screen progress effect (smoothly count to 100% over 3 seconds)
  useEffect(() => {
    let startTimestamp: number | null = null;
    const duration = 3000; // 3 seconds
    
    const animate = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const elapsed = timestamp - startTimestamp;
      const progress = Math.min((elapsed / duration) * 100, 100);
      setSplashProgress(Math.floor(progress));
      
      if (elapsed < duration) {
        requestAnimationFrame(animate);
      } else {
        setIsSplashLoading(false);
      }
    };
    
    const animationFrameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrameId);
  }, []);

  // Service worker registration and Notification permission query on mount
  useEffect(() => {
    if ('Notification' in window) {
      setNotificationPermissionStatus(Notification.permission);
    } else {
      setNotificationPermissionStatus('unsupported');
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then((reg) => {
          console.log('Service Worker registered successfully with scope:', reg.scope);
        })
        .catch((err) => {
          console.error('Service worker registration failed:', err);
        });
    }
  }, []);

  // Request Notification permission
  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      showToast('Notifications are not supported on this browser.', 'error');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setNotificationPermissionStatus(permission);
      if (permission === 'granted') {
        showToast('Notifications enabled successfully! You will get alerts for new releases.', 'success');
        // Trigger a nice test notification using the active service worker or fallback
        if (navigator.serviceWorker && navigator.serviceWorker.controller) {
          navigator.serviceWorker.ready.then((reg) => {
            reg.showNotification('Notifications Enabled! 🔔', {
              body: 'You will now receive alerts even when the app is running in the background.',
              icon: '/favicon.ico',
              badge: '/favicon.ico'
            });
          });
        } else {
          new Notification('Notifications Enabled! 🔔', {
            body: 'You will now receive alerts even when the app is running in the background.',
          });
        }
      } else {
        showToast('Notification permission denied.', 'error');
      }
    } catch (err) {
      console.error('Error requesting notification permission:', err);
    }
  };

  // Helper to trigger system + in-app notification when a new movie/serial is published
  const triggerNewUploadNotification = (item: { title: string; year?: string; poster?: string; type: 'movie' | 'serial' }) => {
    const isMovie = item.type === 'movie';
    const displayTitle = isMovie ? 'New Movie Added! 🎬' : 'New TV Series Added! 📺';
    const body = isMovie 
      ? `"${item.title}" (${item.year || 'N/A'}) is now available to stream!`
      : `New TV show "${item.title}" (${item.year || 'N/A'}) has been published!`;

    // 1. Always show standard in-app toast
    showToast(body, 'success');

    // 2. Show native system notification if user is not active or tab is hidden
    if ('Notification' in window && Notification.permission === 'granted') {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then((registration) => {
          registration.showNotification(displayTitle, {
            body,
            icon: item.poster || undefined,
            badge: '/favicon.ico',
            vibrate: [200, 100, 200],
            tag: item.title, // Prevent duplicates
            data: {
              url: window.location.href
            }
          } as any);
        });
      } else {
        try {
          new Notification(displayTitle, {
            body,
            icon: item.poster || undefined,
            tag: item.title
          });
        } catch (err) {
          console.warn('Notification constructor failed:', err);
        }
      }
    }
  };

  // Detect newly added movies
  useEffect(() => {
    if (moviesList.length === 0) return;

    if (!initialMoviesLoadedRef.current) {
      // First load: just populate the set of existing movie IDs so we don't alert old uploads
      moviesList.forEach(m => {
        if (m.id) knownMovieIdsRef.current.add(m.id);
      });
      initialMoviesLoadedRef.current = true;
      return;
    }

    // Subsequent updates: check for any movie that isn't in our known list
    moviesList.forEach(m => {
      if (m.id && !knownMovieIdsRef.current.has(m.id)) {
        // Double-check if the creation was recent (e.g., within last 5 minutes) to avoid offline sync noise
        const isRecent = !m.createdAt || (Date.now() - m.createdAt < 300000);
        if (isRecent) {
          triggerNewUploadNotification({
            title: m.title,
            year: m.year,
            poster: m.posterUrl,
            type: 'movie'
          });
        }
        knownMovieIdsRef.current.add(m.id);
      }
    });
  }, [moviesList]);

  // Detect newly added serials
  useEffect(() => {
    if (serialsList.length === 0) return;

    if (!initialSerialsLoadedRef.current) {
      // First load: just populate the set of existing serial IDs
      serialsList.forEach(s => {
        if (s.id) knownSerialIdsRef.current.add(s.id);
      });
      initialSerialsLoadedRef.current = true;
      return;
    }

    // Subsequent updates: check for any serial that isn't in our known list
    serialsList.forEach(s => {
      if (s.id && !knownSerialIdsRef.current.has(s.id)) {
        const isRecent = !s.createdAt || (Date.now() - s.createdAt < 300000);
        if (isRecent) {
          triggerNewUploadNotification({
            title: s.title,
            year: s.year,
            poster: s.posterUrl,
            type: 'serial'
          });
        }
        knownSerialIdsRef.current.add(s.id);
      }
    });
  }, [serialsList]);

  // Load database items on startup
  useEffect(() => {
    // Movies
    const unsubMovies = onValue(moviesRef, (snap) => {
      const data = snap.val();
      const list = data 
        ? Object.entries(data)
            .filter(([id]) => !id.startsWith('_') && id !== 'ads_settings' && id !== 'ads' && id !== 'payment_settings' && id !== 'payment' && id !== 'serials')
            .map(([id, m]) => ({ ...(m as Movie), id })) 
        : [];
      setMoviesList(list);
    });

    // Serials across candidate paths to bypass strict permission rules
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
        setSerialsList(Array.from(allSerialsMap.values()));
      }, (err) => {
        console.warn(`Serials subpath ${path} rejected:`, err);
      });
    });

    // Categories
    const unsubCats = onValue(categoriesRef, (snap) => {
      const data = snap.val();
      const list = data 
        ? Object.entries(data)
            .filter(([id]) => !id.startsWith('_') && id !== 'ads_settings' && id !== 'ads' && id !== 'payment_settings' && id !== 'payment')
            .map(([id, c]) => ({ ...(c as Category), id })) 
        : [];
      setCategoriesList(list);
    });

    // Subscriptions
    const unsubSubs = onValue(subscriptionsRef, (snap) => {
      const data = snap.val();
      const list = data 
        ? Object.entries(data)
            .filter(([id]) => !id.startsWith('_') && id !== 'ads_settings' && id !== 'ads' && id !== 'payment_settings' && id !== 'payment')
            .map(([id, s]) => ({ ...(s as SubscriptionPlan), id })) 
        : [];
      setSubscriptionsList(list);
    });

    // UPI Payment/Details candidate path listeners for guaranteed compatibility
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

    // Ads Control across candidate paths due to strict permission rules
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

    // Views listener
    const unsubViews = onValue(ref(db, 'views'), (snap) => {
      const data = snap.val() || {};
      setViewsMap(data);
    });

    // Owner Links listener
    const unsubOwnerLinks = onValue(ref(db, 'settings/ownerLinks'), (snap) => {
      setOwnerLinks(snap.val() || {
        telegramChannel: '',
        telegramSupport: '',
        whatsappGroup: '',
        customWebsite: ''
      });
    });

    // Dynamic Announcement listener
    const unsubAnnouncement = onValue(ref(db, 'settings/announcement'), (snap) => {
      setAnnouncement(snap.val() || {
        title: '',
        message: '',
        type: 'banner',
        actionUrl: '',
        active: false
      });
    });

    return () => {
      unsubMovies();
      unsubCats();
      unsubSubs();
      unsubViews();
      unsubOwnerLinks();
      unsubAnnouncement();
      serialUnsubscribes.forEach(unsub => unsub());
      paymentUnsubscribes.forEach(unsub => unsub());
      adsUnsubscribes.forEach(unsub => unsub());
    };
  }, []);

  // Sync / verify current user state with real-time updates from Firebase
  useEffect(() => {
    if (!currentUser?.id) return;
    const unsubUser = onValue(ref(db, `users/${currentUser.id}`), (snap) => {
      const data = snap.val();
      if (data) {
        const parsed = { id: currentUser.id, ...data } as User;
        setCurrentUser(parsed);
        localStorage.setItem('nhbox_user', JSON.stringify(parsed));
      } else {
        // If data is null (e.g. user was deleted from the administration core), sign them out
        setCurrentUser(null);
        localStorage.removeItem('nhbox_user');
        localStorage.removeItem('nhbox_skip_auth');
        showToast('Your session has expired or your account was removed.');
      }
    });
    return () => unsubUser();
  }, [currentUser?.id]);

  // Handle local user cache and security PIN lock
  useEffect(() => {
    // Theme load
    const cachedTheme = localStorage.getItem('nhbox_theme');
    if (cachedTheme === 'light') {
      setIsDarkMode(false);
    }

    // App Lock Pin Check
    const savedPin = localStorage.getItem('nhbox_app_lock');
    if (savedPin) {
      setAppLockPin(savedPin);
      const isSessionUnlocked = sessionStorage.getItem('nhbox_unlocked') === 'true';
      setIsUnlocked(isSessionUnlocked);
    } else {
      setIsUnlocked(true);
    }

    // Current User Session
    const savedUser = localStorage.getItem('nhbox_user');
    if (savedUser) {
      try {
        setCurrentUser(JSON.parse(savedUser));
        setAuthMode('guest'); // Hide login UI
      } catch (e) {
        localStorage.removeItem('nhbox_user');
      }
    } else {
      const skipAuth = localStorage.getItem('nhbox_skip_auth');
      if (skipAuth) {
        setAuthMode('guest');
      } else {
        setAuthMode('signup');
      }
    }
  }, []);

  // Manage Ads triggering system
  useEffect(() => {
    if (!adsSettings || !adsSettings.popupEnabled || showPaymentPage) return;

    // Check if user is VIP. VIP users bypass ads!
    const isVipUser = currentUser?.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now();
    if (isVipUser) return;

    // Trigger Popup redirect trigger after defined seconds on app enter
    const timer = setTimeout(() => {
      setShowAdPopup(true);
    }, (adsSettings.popupDelay || 5) * 1000);

    return () => clearTimeout(timer);
  }, [adsSettings, currentUser, showPaymentPage]);

  // Home Screen Carousel Slider effect
  useEffect(() => {
    const featuredCount = moviesList.filter(m => m.backdrop).slice(0, 5).length;
    if (featuredCount <= 1) return;

    const interval = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % featuredCount);
    }, 5000);

    return () => clearInterval(interval);
  }, [moviesList]);

  // Handle Deep Linking of shared movies/serials on mount or list update
  useEffect(() => {
    if (hasDeepLinkedRef.current) return;
    if (moviesList.length === 0 && serialsList.length === 0) return;

    const params = new URLSearchParams(window.location.search);
    const movieId = params.get('movie');
    const serialId = params.get('serial') || params.get('show');
    const mediaId = params.get('media') || params.get('id');

    if (movieId) {
      const movie = moviesList.find(m => m.id === movieId);
      if (movie) {
        setSelectedMovie(movie);
        setSelectedSerial(null);
        hasDeepLinkedRef.current = true;
      }
    } else if (serialId) {
      const serial = serialsList.find(s => s.id === serialId);
      if (serial) {
        setSelectedSerial(serial);
        setSelectedMovie(null);
        hasDeepLinkedRef.current = true;
      }
    } else if (mediaId) {
      const movie = moviesList.find(m => m.id === mediaId);
      if (movie) {
        setSelectedMovie(movie);
        setSelectedSerial(null);
        hasDeepLinkedRef.current = true;
      } else {
        const serial = serialsList.find(s => s.id === mediaId);
        if (serial) {
          setSelectedSerial(serial);
          setSelectedMovie(null);
          hasDeepLinkedRef.current = true;
        }
      }
    }
  }, [moviesList, serialsList]);

  // Load comments for active movie or serial
  useEffect(() => {
    const targetId = selectedMovie?.id || selectedSerial?.id;
    if (!targetId) return;

    const unsubComments = onValue(ref(db, `comments/${targetId}`), (snap) => {
      const data = snap.val();
      const list = data ? Object.entries(data).map(([id, c]: any) => ({ ...c })) : [];
      list.sort((a, b) => b.timestamp - a.timestamp);
      setComments(list);
    });

    return () => unsubComments();
  }, [selectedMovie, selectedSerial]);

  // User Actions Helpers
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (authMode === 'signup') {
      if (!authName.trim() || !authEmail.trim() || !authPassword.trim()) {
        setAuthError('All parameters are required!');
        return;
      }

      try {
        const userId = 'user_' + Date.now();
        const userData: User = {
          id: userId,
          name: authName.trim(),
          email: authEmail.trim(),
          isVip: false,
          profileImage: authProfileImg || '',
          createdAt: Date.now()
        };

        // Save password representation in user node
        await set(ref(db, `users/${userId}`), {
          ...userData,
          password: authPassword.trim()
        });

        setCurrentUser(userData);
        localStorage.setItem('nhbox_user', JSON.stringify(userData));
        showToast('Account registered successfully!', 'success');
        setAuthMode('guest');
      } catch (err) {
        setAuthError('Handshake failed creating profile.');
      }
    } else if (authMode === 'login') {
      if (!authEmail.trim() || !authPassword.trim()) {
        setAuthError('Identify credentials first.');
        return;
      }

      try {
        const snap = await get(ref(db, 'users'));
        const allUsersData = snap.val();
        if (allUsersData) {
          const matched = Object.entries(allUsersData).find(([id, u]: any) => u.email === authEmail.trim());
          if (matched) {
            const [id, u]: any = matched;
            if (u.password === authPassword.trim()) {
              const userData: User = {
                id,
                name: u.name,
                email: u.email,
                profileImage: u.profileImage,
                isVip: u.isVip || false,
                vipPlan: u.vipPlan,
                vipExpiry: u.vipExpiry,
                vipStartDate: u.vipStartDate,
                createdAt: u.createdAt
              };
              setCurrentUser(userData);
              localStorage.setItem('nhbox_user', JSON.stringify(userData));
              showToast('Welcome back!', 'success');
              setAuthMode('guest');
            } else {
              setAuthError('Incorrect Password!');
            }
          } else {
            setAuthError('No profile matches this email address.');
          }
        } else {
          setAuthError('No users found in database.');
        }
      } catch (err) {
        setAuthError('Authentication pipeline failure.');
      }
    }
  };

  const skipAuthFlow = () => {
    localStorage.setItem('nhbox_skip_auth', 'true');
    setAuthMode('guest');
  };

  const executeSignOut = () => {
    setCurrentUser(null);
    localStorage.removeItem('nhbox_user');
    localStorage.removeItem('nhbox_skip_auth');
    showToast('Signed out of MovieTube profile.');
    setActiveTab('home');
  };

  const handleProfileImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 180;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxSize) {
            height *= maxSize / width;
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width *= maxSize / height;
            height = maxSize;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.7);
          setAuthProfileImg(compressed);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Pin Keypad mechanics
  const handleKeypadPress = (num: number) => {
    if (enteredPin.length < 4) {
      const newPin = enteredPin + num;
      setEnteredPin(newPin);

      if (newPin.length === 4) {
        if (newPin === appLockPin) {
          setIsUnlocked(true);
          sessionStorage.setItem('nhbox_unlocked', 'true');
          setEnteredPin('');
        } else {
          showToast('Incorrect PIN pattern!', 'error');
          setEnteredPin('');
        }
      }
    }
  };

  const deletePinDigit = () => {
    setEnteredPin(prev => prev.slice(0, -1));
  };

  const handleToggleAppLock = () => {
    if (appLockPin) {
      // Deactivate lock
      localStorage.removeItem('nhbox_app_lock');
      setAppLockPin(null);
      setIsUnlocked(true);
      showToast('App lock disabled successfully.', 'success');
    } else {
      // Activate lock
      const input = prompt('Specify fresh 4-digit PIN access key:');
      if (input && input.length === 4 && /^\d+$/.test(input)) {
        localStorage.setItem('nhbox_app_lock', input);
        setAppLockPin(input);
        setIsUnlocked(true);
        showToast('App lock code successfully initialized.', 'success');
      } else if (input !== null) {
        showToast('Invalid PIN. Code must be 4 digits numeric.', 'error');
      }
    }
  };

  const handleToggleTheme = () => {
    const nextDark = !isDarkMode;
    setIsDarkMode(nextDark);
    localStorage.setItem('nhbox_theme', nextDark ? 'dark' : 'light');
  };

  // Views tracker to prevent multiple increments in same session
  const incrementItemView = (itemId: string) => {
    if (!itemId) return;
    if (incrementedViewsSessionRef.current.has(itemId)) return;
    
    incrementedViewsSessionRef.current.add(itemId);
    const vRef = ref(db, `views/${itemId}`);
    get(vRef).then((snap) => {
      const currentViews = snap.val() || 0;
      set(vRef, currentViews + 1).catch(() => {});
    }).catch(() => {});
  };

  // Detail View Triggers
  const triggerMediaDetails = (item: Movie | Serial) => {
    if ('seasons' in item) {
      setSelectedSerial(item as Serial);
      setSelectedSeasonNum(1);
      setSelectedMovie(null);
    } else {
      setSelectedMovie(item as Movie);
      setSelectedSerial(null);
    }
    // Cancel nested play states
    setActiveStreamUrl(null);

    // Increment views safely on details opening
    if (item.id) {
      incrementItemView(item.id);
    }
  };

  const handleTrailerLaunch = (title: string, url: string) => {
    if (!url) {
      showToast('Trailer link not published yet.', 'error');
      return;
    }
    setTrailerTitle(title);
    setTrailerUrl(url);
    setShowTrailerModal(true);
  };

  const handleCloseDetails = () => {
    setSelectedMovie(null);
    setSelectedSerial(null);
    try {
      const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
      window.history.pushState({ path: newUrl }, '', newUrl);
    } catch (e) {
      console.warn('Failed to clear query parameters:', e);
    }
  };

  const handleShareMedia = () => {
    const item = selectedMovie || selectedSerial;
    if (!item) return;

    const title = item.title;
    const isMovie = !('seasons' in item);
    const paramKey = isMovie ? 'movie' : 'serial';
    const shareUrl = `${window.location.origin}${window.location.pathname}?${paramKey}=${item.id}`;
    const text = `Check out "${title}" on MovieTube!`;

    if (navigator.share) {
      navigator.share({
        title: title,
        text: text,
        url: shareUrl
      })
      .then(() => {
        showToast('Shared successfully!', 'success');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.error('Error sharing:', err);
          showToast('Failed to share.', 'error');
        }
      });
    } else {
      navigator.clipboard.writeText(shareUrl)
        .then(() => {
          showToast('Link copied to clipboard!', 'success');
        })
        .catch((err) => {
          console.error('Copy failed:', err);
          showToast('Failed to copy link.', 'error');
        });
    }
  };

  const evaluateAccessAndLaunchDownload = (item: Movie | Serial) => {
    // Check VIP required
    const isVipReq = item.access === 'vip';
    const hasVipPass = currentUser?.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now();

    if (isVipReq && !hasVipPass) {
      setShowVipModal(true);
    } else {
      // For movie assets, click-to-play directly utilizing the best resolution stream link
      const isMovie = !('seasons' in item);
      if (isMovie) {
        const movieItem = item as Movie;
        const playUrl = movieItem.streamUrl || movieItem.links?.quality1080 || movieItem.links?.quality720 || movieItem.links?.quality480;
        if (playUrl) {
          triggerPlayMediaLink(movieItem.title, playUrl, movieItem.subtitles, { id: movieItem.id || 'unknown', type: 'movie', title: movieItem.title });
          return;
        }
      }
      setShowDownloadModal(true);
    }
  };

  const getProgressUserId = () => {
    if (currentUser?.id) return currentUser.id;
    const savedUser = localStorage.getItem('nhbox_user');
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        if (parsed?.id) return parsed.id;
      } catch (e) {}
    }
    return 'guest_user';
  };

  const getMediaKey = (media: {
    id: string;
    type: 'movie' | 'serial';
    seasonNumber?: number;
    episodeNumber?: number;
  }) => {
    if (media.type === 'movie') {
      return media.id;
    } else {
      return `${media.id}_s${media.seasonNumber || 1}_e${media.episodeNumber || 1}`;
    }
  };

  const formatSecondsToTime = (totalSeconds: number) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = Math.floor(totalSeconds % 60);
    
    if (hrs > 0) {
      return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const saveCurrentProgressImmediately = () => {
    if (videoRef.current && playingMedia) {
      const curTime = videoRef.current.currentTime;
      if (curTime > 0) {
        const userId = getProgressUserId();
        const mediaKey = getMediaKey(playingMedia);
        const progressPath = `users/${userId}/progress/${mediaKey}`;
        
        set(ref(db, progressPath), {
          timestamp: Math.floor(curTime),
          lastUpdated: Date.now(),
          title: playingMedia.title,
          mediaId: playingMedia.id,
          type: playingMedia.type,
          seasonNumber: playingMedia.seasonNumber || null,
          episodeNumber: playingMedia.episodeNumber || null,
          episodeTitle: playingMedia.episodeTitle || null
        }).catch(() => {});
      }
    }
  };

  const handleVideoLoadedMetadata = (video: HTMLVideoElement) => {
    if (pendingSeekTimeRef.current !== null) {
      video.currentTime = pendingSeekTimeRef.current;
      pendingSeekTimeRef.current = null;
    }
  };

  const handleVideoEnded = () => {
    saveCurrentProgressImmediately();
    if (playingMedia && playingMedia.type === 'serial') {
      const serial = serialsList.find(s => s.id === playingMedia.id);
      if (serial) {
        const currentSeason = serial.seasons?.find(s => s.seasonNumber === playingMedia.seasonNumber);
        const nextEp = currentSeason?.episodes.find(e => e.episodeNumber === (playingMedia.episodeNumber || 0) + 1);
        if (nextEp) {
          // Play next episode in the same season
          const isVipReq = serial.access === 'vip';
          const hasVip = currentUser?.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now();
          if (isVipReq && !hasVip) {
            showToast('VIP Subscription required to auto-play next episode.', 'error');
            setShowVipModal?.(true);
            return;
          }
          const nextUrl = nextEp.streamUrl || nextEp.links?.quality1080 || nextEp.links?.quality720 || nextEp.links?.quality480;
          if (nextUrl) {
            showToast(`Auto-playing Episode ${nextEp.episodeNumber}: ${nextEp.title}`, 'success');
            triggerPlayMediaLink(
              `Ep ${nextEp.episodeNumber} - ${nextEp.title}`,
              nextUrl,
              undefined,
              {
                id: serial.id || 'unknown',
                type: 'serial',
                seasonNumber: playingMedia.seasonNumber,
                episodeNumber: nextEp.episodeNumber,
                episodeTitle: nextEp.title,
                title: `${serial.title} - S${playingMedia.seasonNumber}E${nextEp.episodeNumber} - ${nextEp.title}`,
                introStart: nextEp.introStart,
                introEnd: nextEp.introEnd
              }
            );
          }
        } else {
          // Look for the first episode of the next season
          const nextSeasonNum = (playingMedia.seasonNumber || 1) + 1;
          const nextSeason = serial.seasons?.find(s => s.seasonNumber === nextSeasonNum);
          const firstEpOfNextSeason = nextSeason?.episodes.find(e => e.episodeNumber === 1);
          if (firstEpOfNextSeason) {
            const isVipReq = serial.access === 'vip';
            const hasVip = currentUser?.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now();
            if (isVipReq && !hasVip) {
              showToast('VIP Subscription required to auto-play next episode.', 'error');
              setShowVipModal?.(true);
              return;
            }
            const nextUrl = firstEpOfNextSeason.streamUrl || firstEpOfNextSeason.links?.quality1080 || firstEpOfNextSeason.links?.quality720 || firstEpOfNextSeason.links?.quality480;
            if (nextUrl) {
              setSelectedSeasonNum(nextSeasonNum);
              showToast(`Auto-playing Season ${nextSeasonNum} Episode ${firstEpOfNextSeason.episodeNumber}: ${firstEpOfNextSeason.title}`, 'success');
              triggerPlayMediaLink(
                `Ep ${firstEpOfNextSeason.episodeNumber} - ${firstEpOfNextSeason.title}`,
                nextUrl,
                undefined,
                {
                  id: serial.id || 'unknown',
                  type: 'serial',
                  seasonNumber: nextSeasonNum,
                  episodeNumber: firstEpOfNextSeason.episodeNumber,
                  episodeTitle: firstEpOfNextSeason.title,
                  title: `${serial.title} - S${nextSeasonNum}E${firstEpOfNextSeason.episodeNumber} - ${firstEpOfNextSeason.title}`,
                  introStart: firstEpOfNextSeason.introStart,
                  introEnd: firstEpOfNextSeason.introEnd
                }
              );
            }
          } else {
            showToast('You have finished watching the last episode!', 'success');
          }
        }
      }
    }
  };

  // Save progress every 10 seconds
  useEffect(() => {
    if (!activeStreamUrl || !playingMedia) {
      return;
    }

    const interval = setInterval(() => {
      if (!videoRef.current) return;
      const curTime = videoRef.current.currentTime;
      
      if (curTime > 0 && Math.abs(curTime - lastSavedTimeRef.current) > 2) {
        const userId = getProgressUserId();
        const mediaKey = getMediaKey(playingMedia);
        const progressPath = `users/${userId}/progress/${mediaKey}`;
        
        lastSavedTimeRef.current = curTime;
        
        set(ref(db, progressPath), {
          timestamp: Math.floor(curTime),
          lastUpdated: Date.now(),
          title: playingMedia.title,
          mediaId: playingMedia.id,
          type: playingMedia.type,
          seasonNumber: playingMedia.seasonNumber || null,
          episodeNumber: playingMedia.episodeNumber || null,
          episodeTitle: playingMedia.episodeTitle || null
        }).catch((err) => {
          console.error('Error saving progress:', err);
        });
      }
    }, 10000);

    return () => {
      clearInterval(interval);
    };
  }, [activeStreamUrl, playingMedia, currentUser]);

  // Load and check saved progress when media changes
  useEffect(() => {
    if (!playingMedia) {
      setShowResumePrompt(false);
      setSavedProgressTime(0);
      return;
    }

    const checkSavedProgress = async () => {
      try {
        const userId = getProgressUserId();
        const mediaKey = getMediaKey(playingMedia);
        const progressPath = `users/${userId}/progress/${mediaKey}`;
        
        const snapshot = await get(ref(db, progressPath));
        if (snapshot.exists()) {
          const data = snapshot.val();
          if (data && typeof data.timestamp === 'number' && data.timestamp > 5) {
            setSavedProgressTime(data.timestamp);
            setShowResumePrompt(true);
            return;
          }
        }
      } catch (err) {
        console.error('Error loading progress:', err);
      }
      setShowResumePrompt(false);
      setSavedProgressTime(0);
    };

    checkSavedProgress();
  }, [playingMedia, currentUser]);

  const triggerPlayMediaLink = (
    title: string, 
    url: string, 
    preConfiguredSubs?: SubtitleTrack[],
    mediaMeta?: {
      id: string;
      type: 'movie' | 'serial';
      title: string;
      seasonNumber?: number;
      episodeNumber?: number;
      episodeTitle?: string;
      introStart?: number;
      introEnd?: number;
    }
  ) => {
    setActiveStreamTitle(title);
    setActiveStreamUrl(url);
    if (mediaMeta) {
      setPlayingMedia(mediaMeta);
    } else {
      setPlayingMedia(null);
    }
    
    if (preConfiguredSubs && preConfiguredSubs.length > 0) {
      setSubtitleTracks(preConfiguredSubs);
      setActiveTrackId(preConfiguredSubs[0].id);
    } else {
      setSubtitleTracks([]);
      setActiveTrackId(null);
    }

    // Increment active media item views safely in Realtime DB
    const activeId = selectedMovie?.id || selectedSerial?.id;
    if (activeId) {
      incrementItemView(activeId);
    }

    // If Adsterra is active and user is eligible for ads, trigger redirection in background
    if (isAdsEligible() && adsSettings?.adsterraEnabled) {
      const adUrl = adsSettings.adsterraSmartLink || adsSettings.adsterraDirectLink;
      if (adUrl) {
        try {
          window.open(adUrl, '_blank');
        } catch (e) {
          console.error('Adsterra popunder redirect blocked or failed', e);
        }
      }
    }
  };

  // Submit Link Reports
  const submitLinkReport = async () => {
    const activeItem = selectedMovie || selectedSerial;
    if (!activeItem) return;

    try {
      const reportId = push(ref(db, 'linkReports')).key;
      if (!reportId) return;

      const reportPayload = {
        mediaId: activeItem.id,
        mediaTitle: activeItem.title,
        mediaType: selectedMovie ? 'movie' : 'serial',
        issueType: reportIssueType,
        comment: reportComment.trim(),
        userName: currentUser?.name || 'Anonymous Guest',
        userEmail: currentUser?.email || 'visitor@movietube.app',
        createdAt: Date.now(),
        status: 'pending'
      };

      await set(ref(db, `linkReports/${reportId}`), reportPayload);
      showToast('Thank you! The link report has been submitted to the admin team for quick resolution.', 'success');
      setShowReportModal(false);
      setReportComment('');
    } catch (e: any) {
      showToast(`Failed to submit link report: ${e.message}`, 'error');
    }
  };

  // Submit Comments
  const submitNewComment = async () => {
    if (!newCommentText.trim()) return;
    const targetId = selectedMovie?.id || selectedSerial?.id;
    if (!targetId) return;

    const nameStr = currentUser?.name || 'Guest' + Math.floor(100 + Math.random() * 900);
    const commentRecord = {
      user: nameStr,
      text: newCommentText.trim(),
      timestamp: Date.now()
    };

    try {
      await push(ref(db, `comments/${targetId}`), commentRecord);
      setNewCommentText('');
    } catch (e) {
      showToast('Error writing comment record.', 'error');
    }
  };

  // Payment Proof Screenshot compresser
  const handleProofUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const max_size = 500;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > max_size) {
            height *= max_size / width;
            width = max_size;
          }
        } else {
          if (height > max_size) {
            width *= max_size / height;
            height = max_size;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedData = canvas.toDataURL('image/jpeg', 0.7);
          setPaymentScreenshot(compressedData);
          showToast('Payment slip compressed!', 'success');
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const submitPaymentReceiptDraft = async () => {
    if (!currentUser) {
      showToast('Please create account or login first!', 'error');
      return;
    }
    if (!selectedPlanId) {
      showToast('Please highlight a Plan option!', 'error');
      return;
    }
    if (!paymentUtr.trim()) {
      showToast('UTR Transaction reference mandatory!', 'error');
      return;
    }
    if (!paymentScreenshot) {
      showToast('Payment slip screenshot proof required.', 'error');
      return;
    }

    const payload: Omit<PaymentRequest, 'id'> = {
      userId: currentUser.id,
      subscriptionId: selectedPlanId,
      utrNumber: paymentUtr.trim(),
      screenshot: paymentScreenshot,
      status: 'pending',
      createdAt: Date.now()
    };

    try {
      const newRequestRef = push(paymentRequestsRef);
      await set(newRequestRef, payload);
      showToast('Payment proof submitted! Await validation.', 'success');
      setShowPaymentPage(false);
      setPaymentUtr('');
      setPaymentScreenshot(null);
    } catch (e) {
      showToast('Ecosystem synchronization failing.', 'error');
    }
  };

  const handleClaimCoupon = async () => {
    if (!currentUser) {
      showToast('Please create account or login first!', 'error');
      return;
    }
    const cleanCode = couponInputCode.trim().toUpperCase();
    if (!cleanCode) {
      showToast('Please enter a coupon code!', 'error');
      return;
    }

    setIsClaimingCoupon(true);
    try {
      const couponsSnap = await get(ref(db, 'settings/coupons'));
      const couponsData = couponsSnap.val();
      if (!couponsData) {
        showToast('Invalid or expired coupon code!', 'error');
        setIsClaimingCoupon(false);
        return;
      }

      const matchEntry = Object.entries(couponsData).find(([id, c]: any) => c.code?.toUpperCase() === cleanCode);
      if (!matchEntry) {
        showToast('Invalid coupon code!', 'error');
        setIsClaimingCoupon(false);
        return;
      }

      const [couponId, coupon] = matchEntry as [string, Coupon];
      const currentClaims = coupon.claims ? Object.values(coupon.claims) : [];
      
      const alreadyClaimed = currentClaims.some((claim: any) => claim.userId === currentUser.id);
      if (alreadyClaimed) {
        showToast('You have already claimed this coupon!', 'error');
        setIsClaimingCoupon(false);
        return;
      }

      if (currentClaims.length >= coupon.maxClaims) {
        showToast('This coupon limit has been fully claimed by other users!', 'error');
        setIsClaimingCoupon(false);
        return;
      }

      // Add Coupon claim record
      const claimPayload: CouponClaim = {
        userId: currentUser.id,
        userName: currentUser.name || 'User ' + currentUser.id.slice(0, 5),
        userEmail: currentUser.email || 'N/A',
        claimedAt: Date.now()
      };

      try {
        await set(ref(db, `settings/coupons/${couponId}/claims/${currentUser.id}`), claimPayload);
        await set(ref(db, `settings/coupons/${couponId}/claimsCount`), currentClaims.length + 1);
      } catch (err) {
        console.warn('Could not write to settings/coupons claims direct node, continuing...', err);
      }

      // Upgrade client user to VIP
      const daysInMs = coupon.days * 24 * 60 * 60 * 1000;
      const currentExpiry = (currentUser.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now())
        ? currentUser.vipExpiry
        : Date.now();
      const newExpiry = currentExpiry + daysInMs;

      await update(ref(db, `users/${currentUser.id}`), {
        isVip: true,
        vipPlan: `Coupon: ${coupon.code}`,
        vipStartDate: currentUser.vipStartDate || Date.now(),
        vipExpiry: newExpiry
      });

      showToast(`Coupon claimed! You now have ${coupon.days} days of VIP added!`, 'success');
      setCouponInputCode('');
      setShowPaymentPage(false);
    } catch (e: any) {
      showToast(`Database error claiming coupon: ${e.message || e}`, 'error');
    } finally {
      setIsClaimingCoupon(false);
    }
  };

  // Ads Filter Helper (Returns true if ads should show for current viewer)
  const isAdsEligible = () => {
    if (isAdmin) return false;
    if (!adsSettings) return false;
    const isVipUser = currentUser?.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now();
    return !isVipUser;
  };

  // Helper parsing YouTube IDs
  const convertTrailerEmbeddedUrl = (url: string) => {
    if (!url) return '';
    let videoId = '';
    if (url.includes('youtube.com/watch')) {
      videoId = url.split('v=')[1]?.split('&')[0] || '';
    } else if (url.includes('youtu.be/')) {
      videoId = url.split('youtu.be/')[1]?.split('?')[0] || '';
    } else if (url.includes('youtube.com/embed/')) {
      videoId = url.split('youtube.com/embed/')[1]?.split('?')[0] || '';
    }
    return videoId ? `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0` : url;
  };

  // Helper determining if standard HTTP stream URL should render as an Iframe
  const isIframeStreamUrl = (url: string): boolean => {
    if (!url) return false;
    
    // Youtube is always treated as iframe
    if (url.includes('youtube.com') || url.includes('youtu.be')) {
      return true;
    }
    
    const cleanUrl = url.split('?')[0].split('#')[0].toLowerCase();
    
    // Standard direct video format extensions
    const directExtensions = ['.mp4', '.m3u8', '.webm', '.mkv', '.mpd', '.ogg', '.mov', '.3gp'];
    const hasDirectExtension = directExtensions.some(ext => cleanUrl.endsWith(ext));
    
    if (hasDirectExtension) {
      return false;
    }
    
    // Keep local paths, blob URLs, and data URIs in direct <video> element
    if (url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('/') || url.startsWith('./')) {
      return false;
    }
    
    return true;
  };

  // Render Account Suspended block screen if current user is banned
  if (currentUser?.isBanned) {
    return (
      <div className={`min-h-screen flex flex-col justify-center items-center p-6 ${isDarkMode ? 'bg-black text-white' : 'bg-neutral-50 text-neutral-900'}`}>
        <div className="w-16 h-16 bg-red-650/10 border border-red-500/25 text-red-500 rounded-2xl flex items-center justify-center text-2xl shadow-xl shadow-red-950/20 mb-4 animate-pulse">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black font-display tracking-tight text-red-500">Account Suspended</h2>
        <p className="text-xs text-neutral-400 text-center max-w-xs mt-2 leading-relaxed">
          Your account has been banned by an administrator due to activity violating our safety guidelines.
        </p>

        <div className="mt-8 w-full max-w-xs space-y-3">
          <button
            onClick={() => window.open(ownerLinks.telegramSupport || 'https://t.me/MovieTubeFreee', '_blank')}
            className={`w-full h-11 border rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition ${
              isDarkMode 
                ? 'bg-neutral-900 border-neutral-800 text-neutral-200 hover:bg-neutral-850' 
                : 'bg-white border-neutral-250 text-neutral-800 hover:bg-neutral-100'
            }`}
          >
            Contact Support at Telegram
          </button>
          
          <button
            onClick={() => {
              setCurrentUser(null);
              localStorage.removeItem('nhbox_user');
              localStorage.removeItem('nhbox_skip_auth');
            }}
            className="w-full h-11 bg-red-650 hover:bg-red-600 text-white rounded-xl text-xs font-bold cursor-pointer transition"
          >
            Log Out / Switch Account
          </button>
        </div>
      </div>
    );
  }

  // Render Pin Pad Lock screen
  if (appLockPin && !isUnlocked) {
    return (
      <div className={`min-h-screen flex flex-col justify-center items-center p-6 ${isDarkMode ? 'bg-black text-white' : 'bg-neutral-50 text-neutral-900'}`}>
        <div className="w-16 h-16 bg-gradient-to-br from-red-600 to-red-800 text-white rounded-full flex items-center justify-center text-2xl shadow-xl shadow-red-950/20 mb-3">
          <Lock />
        </div>
        <h2 className="text-xl font-black font-display tracking-tight">Access Lock Active</h2>
        <p className="text-xs text-neutral-400 mb-6">Enter secure 4-digit PIN phrase</p>

        <div className="flex gap-4 mb-8">
          {[1, 2, 3, 4].map((index) => (
            <div
              key={index}
              className={`w-4.5 h-4.5 rounded-full border-2 ${
                isDarkMode ? 'border-neutral-800' : 'border-neutral-200'
              } ${enteredPin.length >= index ? 'bg-red-650' : 'bg-transparent'} transition`}
            />
          ))}
        </div>

        <div className="grid grid-cols-3 gap-4.5 max-w-[260px]">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <button
              key={num}
              onClick={() => handleKeypadPress(num)}
              className={`w-14 h-14 rounded-full border flex items-center justify-center font-bold text-xl cursor-pointer ${
                isDarkMode ? 'bg-neutral-900 border-neutral-800 text-white hover:bg-neutral-800' : 'bg-white border-neutral-200 text-neutral-900 hover:bg-neutral-100'
              } active:scale-95 transition`}
            >
              {num}
            </button>
          ))}
          <div className="w-14 h-14" />
          <button
            onClick={() => handleKeypadPress(0)}
            className={`w-14 h-14 rounded-full border flex items-center justify-center font-bold text-xl cursor-pointer ${
              isDarkMode ? 'bg-neutral-900 border-neutral-800 text-white hover:bg-neutral-800' : 'bg-white border-neutral-200 text-neutral-900 hover:bg-neutral-100'
            } active:scale-95 transition`}
          >
            0
          </button>
          <button
            onClick={deletePinDigit}
            className={`w-14 h-14 rounded-full border flex items-center justify-center text-lg cursor-pointer ${
              isDarkMode ? 'bg-neutral-900 border-neutral-800 text-red-500 hover:bg-neutral-800' : 'bg-white border-neutral-200 text-red-500 hover:bg-neutral-100'
            } active:scale-95 transition`}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>
      </div>
    );
  }

  // Auth Overlay login screen
  if (authMode === 'signup' || authMode === 'login') {
    return (
      <div className={`min-h-screen flex flex-col justify-center items-center p-4 ${isDarkMode ? 'bg-black text-white' : 'bg-neutral-50 text-neutral-900'}`}>
        <div className="w-full max-w-sm space-y-5">
          <div className="text-center space-y-2">
            <div className="inline-flex w-14 h-14 bg-gradient-to-br from-red-600 to-red-800 rounded-2xl items-center justify-center text-white shadow-xl shadow-red-950/20">
              <Film className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-black tracking-tight font-display text-white">
              Movie<span className="text-red-550">Tube</span>
            </h1>
            <p className="text-xs text-neutral-400">
              {authMode === 'signup' ? 'Create your visual workspace' : 'Authenticate credentials'}
            </p>
          </div>

          <form onSubmit={handleAuthSubmit} className={`border rounded-3xl p-6 shadow-2xl space-y-4 ${isDarkMode ? 'bg-neutral-900/40 border-neutral-800' : 'bg-white border-neutral-200'}`}>
            {authMode === 'signup' && (
              <div className="flex flex-col items-center">
                <div className="relative w-18 h-18 bg-neutral-950 border border-neutral-800 rounded-full flex items-center justify-center text-neutral-500">
                  {authProfileImg ? (
                    <img src={authProfileImg} className="w-full h-full rounded-full object-cover" />
                  ) : (
                    <UserIcon className="w-6 h-6" />
                  )}
                  <input
                    type="file"
                    id="profileImgInput"
                    accept="image/*"
                    onChange={handleProfileImageUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => document.getElementById('profileImgInput')?.click()}
                    className="absolute -bottom-1 -right-1 w-6 h-6 bg-red-650 text-white rounded-full flex items-center justify-center text-[10px]"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                </div>
                <span className="text-[10px] text-neutral-500 mt-1 block">Set Profile Picture</span>
              </div>
            )}

            {authMode === 'signup' && (
              <div className="space-y-1.5 text-xs">
                <label className="font-semibold block">Full Name</label>
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="E.g. John Doe"
                  className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 text-white rounded-xl text-sm focus:outline-none"
                />
              </div>
            )}

            <div className="space-y-1.5 text-xs">
              <label className="font-semibold block">Email Address</label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="yourAddress@domain.com"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 text-white rounded-xl text-sm focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="font-semibold block">Secret Key Password</label>
              <input
                type="password"
                required
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 text-white rounded-xl text-sm focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full h-11 bg-red-600 hover:bg-red-500 hover:shadow-red-500/10 text-white font-bold rounded-xl text-xs tracking-wider transition cursor-pointer"
            >
              {authMode === 'signup' ? 'Create Account' : 'Authenticate Profiler'}
            </button>

            <button
              type="button"
              onClick={skipAuthFlow}
              className="w-full h-11 bg-transparent hover:bg-neutral-800/10 border border-neutral-800 text-neutral-400 font-semibold rounded-xl text-xs tracking-wider transition cursor-pointer"
            >
              Skip configuration for now
            </button>

            {authError && (
              <p className="text-[11px] text-red-500 leading-normal animate-pulse text-center">
                {authError}
              </p>
            )}

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setAuthMode(authMode === 'signup' ? 'login' : 'signup')}
                className="text-[11px] text-neutral-500 hover:text-neutral-400 cursor-pointer"
              >
                {authMode === 'signup' ? 'Already have credentials? Login' : 'New to app? Sign up'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Filtered Search Results
  const getSearchResults = () => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    const movieMatches = moviesList.filter(m => m.title?.toLowerCase().includes(q) || m.category?.toLowerCase().includes(q));
    const serialMatches = serialsList.filter(s => s.title?.toLowerCase().includes(q) || s.category?.toLowerCase().includes(q));
    return [...movieMatches, ...serialMatches];
  };

  // Carousel Slider Selection Featured
  const featuredMedia = [...moviesList, ...serialsList]
    .filter(item => item.backdrop)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 5);

  const activeSlideItem = featuredMedia[currentSlide];

  if (isSplashLoading) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center font-sans relative overflow-hidden select-none">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-neutral-900/40 via-black to-black z-0 pointer-events-none" />
        <div className="absolute w-72 h-72 rounded-full bg-red-600/10 blur-[100px] z-0" />

        <div className="relative z-10 flex flex-col items-center max-w-sm px-6 text-center space-y-6">
          <div className="relative w-36 h-36">
            <div className="absolute inset-0 bg-red-650/20 rounded-full blur-2xl animate-pulse" />
            <div className="relative w-full h-full flex items-center justify-center animate-bounce">
              <MovieTubeLogo className="w-24 h-24 text-red-500 drop-shadow-[0_0_15px_rgba(239,68,68,0.7)]" />
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-4xl font-black tracking-widest text-white uppercase font-display drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]">
              MOVIE TUBE
            </h1>
            <p className="text-xs text-neutral-500 font-mono tracking-wider">
              YOUR PREMIUM MEDIA STATION
            </p>
          </div>

          <div className="w-48 h-1.5 bg-neutral-900 rounded-full overflow-hidden relative border border-neutral-800">
            <div 
              className="h-full bg-gradient-to-r from-red-600 to-red-800 transition-all duration-100 ease-out rounded-full shadow-[0_0_8px_rgba(239,68,68,0.6)]" 
              style={{ width: `${splashProgress}%` }}
            />
          </div>

          <div className="text-[10px] text-neutral-500 font-mono tracking-widest uppercase">
            Synchronizing database... {splashProgress}%
          </div>
        </div>
      </div>
    );
  }

  if (isFarewellScreen) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center font-sans relative overflow-hidden select-none">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-red-950/20 via-black to-black z-0 pointer-events-none" />
        <div className="absolute w-72 h-72 rounded-full bg-red-600/5 blur-[120px] z-0" />

        <div className="relative z-10 flex flex-col items-center max-w-sm px-6 text-center space-y-6">
          <div className="relative w-28 h-28 flex items-center justify-center">
            <div className="absolute inset-0 bg-red-600/10 rounded-full blur-xl animate-ping" />
            <Power className="w-16 h-16 text-neutral-600 animate-pulse drop-shadow-[0_0_8px_rgba(239,68,68,0.2)]" />
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-black tracking-wider text-white uppercase font-display">
              See You Soon
            </h2>
            <p className="text-xs text-neutral-500 leading-relaxed">
              Thank you for choosing <span className="text-red-500 font-bold">Movie Tube</span>. Your session has been safely closed.
            </p>
          </div>

          <div className="text-[10px] text-neutral-500 font-mono uppercase tracking-widest mt-8 animate-pulse">
            Shutting down container node...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen pb-24 ${isDarkMode ? 'bg-[#000000] text-white' : 'bg-neutral-50 text-neutral-900'}`}>
      
      {/* Dynamic top Ad banner! */}
      {isAdsEligible() && adsSettings?.bannerEnabled && adsSettings.bannerImageUrl && (
        <a
          href={adsSettings.bannerTargetUrl}
          target="_blank"
          rel="noreferrer"
          className="block w-full max-w-7xl mx-auto h-12 md:h-16 relative overflow-hidden bg-neutral-950 border-b border-neutral-905"
        >
          <img src={adsSettings.bannerImageUrl} className="w-full h-full object-cover opacity-85 hover:opacity-100 transition" />
          <span className="absolute top-1 right-2 bg-black/60 text-[9px] text-neutral-400 px-1 rounded">Sponsored Ad</span>
        </a>
      )}

      {/* Adsterra script execution & placements for free tiers */}
      {isAdsEligible() && adsSettings?.adsterraEnabled && (
        <>
          {adsSettings.adsterraScriptSnippet && (
            <div className="w-full max-w-7xl mx-auto bg-neutral-950/20 border-b border-neutral-900/10">
              <AdsterraRenderer html={adsSettings.adsterraScriptSnippet} />
            </div>
          )}
          {adsSettings.adsterraNativeBannerCode && (
            <div className="w-full max-w-7xl mx-auto p-3 bg-neutral-950/20 border-b border-neutral-900/10 flex justify-center">
              <AdsterraRenderer html={adsSettings.adsterraNativeBannerCode} />
            </div>
          )}
        </>
      )}

      {/* Google AdSense placements for free tiers (Top Header) */}
      {isAdsEligible() && adsSettings?.adsenseEnabled && adsSettings?.adsenseShowTopHeader && (
        <AdSenseAd
          client={adsSettings.adsenseClient}
          slot={adsSettings.adsenseSlot}
          rawCode={adsSettings.adsenseCode}
          placementName="top-header"
        />
      )}

      {/* Header element */}
      <header className={`h-14 px-4 sticky top-0 z-40 flex items-center justify-between border-b ${isDarkMode ? 'bg-black/90 border-neutral-900 backdrop-blur-sm' : 'bg-white/90 border-neutral-200 backdrop-blur-sm'}`}>
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 bg-gradient-to-br from-red-650 to-red-850 rounded-xl flex items-center justify-center text-white text-sm shadow shadow-red-950/20">
            <Film className="w-4.5 h-4.5" />
          </div>
          <span className="font-extrabold text-base tracking-tight font-display">
            Movie<span className="text-red-550">Tube</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSearchOpen(true)}
            className={`w-9.5 h-9.5 rounded-full flex items-center justify-center border transition hover:border-red-600/30 cursor-pointer ${isDarkMode ? 'bg-neutral-900 border-neutral-800 text-white' : 'bg-neutral-100 border-neutral-250 text-neutral-800'}`}
          >
            <Search className="w-4 h-4" />
          </button>
          
          {isAdmin && (
            <button
              onClick={onSwitchToAdmin}
              className="h-8.5 px-3 bg-red-650/15 border border-red-600/20 hover:bg-red-650/25 text-red-500 font-bold rounded-lg text-[11px] uppercase tracking-wide cursor-pointer flex items-center gap-1.5"
            >
              <Shield className="w-3.5 h-3.5" /> Admin Panel
            </button>
          )}
        </div>
      </header>

      {/* Notification activation banner */}
      {notificationPermissionStatus === 'default' && (
        <div className={`w-full border-b px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs z-30 relative transition-all duration-300 ${
          isDarkMode 
            ? 'bg-gradient-to-r from-red-950/30 via-red-900/10 to-black border-red-900/30 text-neutral-300' 
            : 'bg-gradient-to-r from-red-50 via-neutral-100 to-white border-neutral-200 text-neutral-800'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-red-550/15 flex items-center justify-center text-red-500 shrink-0">
              <BellRing className="w-4 h-4 animate-bounce" />
            </div>
            <div>
              <p className="font-semibold text-xs text-red-500">Enable Desktop Notifications!</p>
              <p className="text-neutral-400 text-[11px] mt-0.5">
                Get notified instantly on your device when new movies or episodes are uploaded, even when you're not active on the app.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={requestNotificationPermission}
              className="bg-red-650 hover:bg-red-750 text-white font-bold px-3 py-1.5 rounded-lg transition text-[11px] cursor-pointer shadow flex items-center gap-1"
            >
              <Bell className="w-3.5 h-3.5" /> Enable Alerts
            </button>
            <button
              onClick={() => setNotificationPermissionStatus('dismissed')}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                isDarkMode ? 'hover:bg-neutral-800 text-neutral-400' : 'hover:bg-neutral-200 text-neutral-500'
              }`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Global Search Overlay overlay drawer */}
      {searchOpen && (
        <div className="fixed inset-0 bg-black/95 z-50 p-4 overflow-y-auto">
          <div className="flex items-center gap-3 mb-6 max-w-3xl mx-auto">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim()) {
                  addRecentSearchQuery(searchQuery.trim());
                }
              }}
              placeholder="Search Movies, Genres, or TV Serials..."
              className="flex-1 h-12 px-4 bg-neutral-900 text-white border border-neutral-800 rounded-2xl focus:outline-none focus:border-red-550 text-sm"
            />
            <button
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery('');
              }}
              className="w-12 h-12 bg-red-650 text-white rounded-2xl flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* AdSense inside search overlay */}
          {isAdsEligible() && adsSettings?.adsenseEnabled && adsSettings?.adsenseShowSearchOverlay && (
            <div className="mb-6 max-w-3xl mx-auto">
              <AdSenseAd
                client={adsSettings.adsenseClient}
                slot={adsSettings.adsenseSlot}
                rawCode={adsSettings.adsenseCode}
                placementName="search-overlay"
              />
            </div>
          )}

          {!searchQuery.trim() ? (
            <div className="max-w-3xl mx-auto w-full space-y-8 animate-fade-in">
              {/* Recent Search Terms */}
              {recentSearchQueries.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-neutral-500" />
                      Recent Searches
                    </h3>
                    <button
                      onClick={clearRecentQueries}
                      className="text-xs text-neutral-500 hover:text-red-550 flex items-center gap-1 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear All
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearchQueries.map((query) => (
                      <div
                        key={query}
                        className="flex items-center gap-1.5 bg-neutral-900 hover:bg-neutral-850 border border-neutral-800 rounded-xl pl-3 pr-2 py-1.5 transition text-sm text-neutral-200 cursor-pointer"
                        onClick={() => setSearchQuery(query)}
                      >
                        <span>{query}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeRecentQuery(query);
                          }}
                          className="p-0.5 rounded-md text-neutral-500 hover:text-white hover:bg-neutral-800 transition"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recently Viewed Movies */}
              {recentMovies.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-2">
                      <Film className="w-4 h-4 text-neutral-500" />
                      Recently Looked For
                    </h3>
                    <button
                      onClick={clearRecentMovies}
                      className="text-xs text-neutral-500 hover:text-red-550 flex items-center gap-1 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear All
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                    {recentMovies.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => {
                          addRecentMovie(item); // bump to top
                          triggerMediaDetails(item);
                          setSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="group flex flex-col bg-neutral-900 border border-neutral-800/80 rounded-2xl overflow-hidden cursor-pointer hover:border-neutral-700 transition relative"
                      >
                        <div className="aspect-[2/3] relative w-full overflow-hidden">
                          <img
                            src={item.poster}
                            alt={item.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                            referrerPolicy="no-referrer"
                          />
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeRecentMovie(item.id);
                            }}
                            className="absolute top-2 right-2 p-1.5 bg-black/80 hover:bg-red-650 rounded-xl text-neutral-400 hover:text-white transition shadow z-10"
                            title="Remove from history"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          {item.access === 'vip' && (
                            <span className="absolute bottom-2 left-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white text-[8px] px-1.5 py-0.5 rounded-md font-extrabold flex items-center gap-0.5">
                              <Crown className="w-2.5 h-2.5" /> VIP
                            </span>
                          )}
                        </div>
                        <div className="p-2.5 flex-1 min-w-0">
                          <div className="font-bold text-xs text-neutral-200 truncate group-hover:text-white transition">
                            {item.title}
                          </div>
                          <div className="text-[10px] text-neutral-500 mt-0.5 flex items-center gap-1 capitalize">
                            <span>{item.year}</span>
                            <span>•</span>
                            <span>{item.category}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* If both are empty */}
              {recentSearchQueries.length === 0 && recentMovies.length === 0 && (
                <div className="py-24 text-center text-neutral-600 space-y-2">
                  <Search className="w-10 h-10 mx-auto opacity-30 animate-pulse text-neutral-500" />
                  <p className="text-sm font-medium">Type a search query above to get started</p>
                  <p className="text-xs text-neutral-600">Your recent searches and clicked movies will show up here</p>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-3xl mx-auto">
              {getSearchResults().map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    if (searchQuery.trim()) {
                      addRecentSearchQuery(searchQuery.trim());
                    }
                    addRecentMovie(item);
                    triggerMediaDetails(item);
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  className="flex items-center gap-3.5 p-3 bg-neutral-900/60 border border-neutral-800 rounded-2xl cursor-pointer hover:border-neutral-700 active:scale-98 transition"
                >
                  <img src={item.poster} className="w-14 h-20 object-cover rounded-xl border border-neutral-800" referrerPolicy="no-referrer" />
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-sm text-white truncate">{item.title}</div>
                    <div className="text-xs text-neutral-400 mt-1 flex items-center gap-1.5">
                      <span>{item.year}</span>
                      <span>•</span>
                      <span className="capitalize">{item.category}</span>
                      <span>•</span>
                      {'seasons' in item ? <Tv className="w-3.5 h-3.5 text-violet-500 inline-block" /> : <Film className="w-3.5 h-3.5 text-red-500 inline-block" />}
                    </div>
                  </div>
                  {item.access === 'vip' && (
                    <span className="bg-gradient-to-r from-amber-500 to-orange-600 text-white text-[9px] px-1.5 py-0.5 rounded-md font-extrabold flex items-center gap-0.5">
                      <Crown className="w-2.5 h-2.5" /> VIP
                    </span>
                  )}
                </div>
              ))}

              {getSearchResults().length === 0 && (
                <div className="col-span-full py-16 text-center text-neutral-500 space-y-1.5">
                  <Film className="w-12 h-12 mx-auto opacity-30" />
                  <p className="text-sm">No matches found for "{searchQuery}"</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* MAIN NAVIGATION TAB WORKSPACE */}
      
      {/* ---------------- 1. HOME SCREEN ---------------- */}
      {activeTab === 'home' && (
        <div className="space-y-6 animate-fade-in">
          {/* Dynamic Global Announcement alert Notice Banner */}
          {announcement.active && announcement.title && !isAnnouncementDismissed && (
            <div className={`p-5 rounded-3xl border relative transition-all duration-300 ${
              announcement.type === 'popup'
                ? 'bg-gradient-to-r from-red-950/75 to-orange-950/75 border-red-500/35 text-white'
                : 'bg-neutral-900 border-neutral-850 text-neutral-300'
            }`}>
              <button
                onClick={() => setIsAnnouncementDismissed(true)}
                className="absolute top-4 right-4 w-6 h-6 bg-black/40 hover:bg-black/60 rounded-full flex items-center justify-center text-white text-xs cursor-pointer transition"
                title="Dismiss Alert"
              >
                <X className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-start gap-3.5 pr-6">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 ${
                  announcement.type === 'popup' ? 'bg-red-650' : 'bg-neutral-800'
                }`}>
                  <Bell className="w-5 h-5 animate-bounce" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-extrabold text-sm text-white flex items-center gap-2">
                    {announcement.title}
                  </h3>
                  <p className="text-xs leading-relaxed opacity-90">{announcement.message}</p>
                  {announcement.actionUrl && (
                    <div className="pt-2">
                      <a
                        href={announcement.actionUrl}
                        target="_blank"
                        referrerPolicy="no-referrer"
                        className={`inline-flex items-center gap-1.5 h-8 px-4 rounded-lg font-black text-[11px] uppercase tracking-wider transition ${
                          announcement.type === 'popup' 
                            ? 'bg-white text-red-700 hover:bg-neutral-100' 
                            : 'bg-red-650 text-white hover:bg-red-600'
                        }`}
                      >
                        Learn More <ChevronRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Featured Hero Slides */}
          {featuredMedia.length > 0 && activeSlideItem && (
            <div
              onClick={() => triggerMediaDetails(activeSlideItem)}
              className="relative w-full aspect-video md:max-h-[360px] bg-neutral-900 overflow-hidden cursor-pointer"
            >
              <img
                src={activeSlideItem.backdrop || activeSlideItem.poster}
                alt={activeSlideItem.title}
                className="w-full h-full object-cover opacity-85 hover:opacity-100 transition duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/15 to-transparent" />
              
              <div className="absolute bottom-4 left-4 right-4 z-10 space-y-2">
                <h1 className="text-lg md:text-2xl font-black text-white drop-shadow">{activeSlideItem.title}</h1>
                <div className="flex items-center gap-3 text-xs text-neutral-300 drop-shadow">
                  <span className="font-bold flex items-center gap-1 text-amber-400">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {activeSlideItem.rating || 'N/A'}
                  </span>
                  <span>{activeSlideItem.year}</span>
                  <span className="bg-neutral-850 px-2 py-0.5 rounded text-[10px] uppercase font-bold text-neutral-400">
                    {activeSlideItem.language}
                  </span>
                  {activeSlideItem.access === 'vip' && (
                    <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[9px] px-2 py-0.5 rounded font-black flex items-center gap-0.5 shadow-md shadow-orange-950/20">
                      <Crown className="w-2.5 h-2.5" /> VIP
                    </span>
                  )}
                </div>
              </div>

              {/* Slider Dots indicators */}
              <div className="absolute bottom-4 right-4 flex gap-1.5">
                {featuredMedia.map((_, i) => (
                  <div
                    key={i}
                    className={`h-2 rounded-full transition-all duration-300 ${i === currentSlide ? 'w-5 bg-red-650' : 'w-2 bg-neutral-600/50'}`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Dynamic Category Scrolling Rows (Combined Movies and Serials) */}
          <div className="space-y-6">
            {categoriesList.map((cat) => {
              const catMovies = moviesList.filter((m) => m.category === cat.name);
              const catSerials = serialsList.filter((s) => s.category === cat.name);
              const combinedList = [...catMovies, ...catSerials].sort((a, b) => b.createdAt - a.createdAt);

              if (combinedList.length === 0) return null;

              return (
                <div key={cat.id} className="space-y-3">
                  <div className="px-4 flex items-center justify-between">
                    <h2 className="font-extrabold text-sm md:text-base flex items-center gap-1.5">
                      <span className="w-1.5 h-5 bg-red-650 rounded-full" />
                      {cat.name}
                    </h2>
                  </div>

                  <div className="flex gap-4 overflow-x-auto px-4 pb-2 scroll-smooth no-scrollbar select-none">
                    {combinedList.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => triggerMediaDetails(item)}
                        className="w-28 md:w-34 flex-shrink-0 cursor-pointer relative"
                      >
                        <div className="aspect-[2/3] bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-md group relative">
                          <img src={item.poster} className="w-full h-full object-cover group-hover:scale-105 transition" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition" />
                        </div>
                        <div className="mt-1.5 text-xs font-bold line-clamp-1">{item.title}</div>
                        <div className="text-[10px] text-neutral-500 mt-0.5 flex items-center gap-1.5">
                          <span>{item.year || item.language}</span>
                          <span>•</span>
                          {'seasons' in item ? <Tv className="w-3 h-3 text-violet-500 inline-block" /> : <Film className="w-3 h-3 text-red-500 inline-block" />}
                        </div>

                        {item.access === 'vip' && (
                          <span className="absolute top-1.5 right-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[8px] px-1.5 py-0.5 rounded-md font-extrabold flex items-center gap-0.5 shadow">
                            <Crown className="w-2 h-2" /> VIP
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* All Movies Grid */}
          <div className="space-y-3 px-4">
            <h2 className="font-extrabold text-sm md:text-base flex items-center gap-1.5">
              <span className="w-1.5 h-5 bg-red-650 rounded-full" />
              All Movies Catalog
            </h2>

            {moviesList.length === 0 ? (
              <div className="py-12 text-center text-neutral-500">
                <Film className="w-10 h-10 mx-auto opacity-30 mb-2" />
                <p className="text-xs">No movies yet configured in DB.</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
                {moviesList.map((movie) => (
                  <div
                    key={movie.id}
                    onClick={() => triggerMediaDetails(movie)}
                    className="cursor-pointer space-y-1.5 relative group"
                  >
                    <div className="aspect-[2/3] bg-neutral-950 border border-neutral-800 rounded-2xl overflow-hidden shadow">
                      <img src={movie.poster} className="w-full h-full object-cover group-hover:scale-105 transition" />
                    </div>
                    <div className="text-xs font-bold line-clamp-1">{movie.title}</div>
                    <div className="text-[10px] text-neutral-500">{movie.year} • {movie.language}</div>

                    {movie.access === 'vip' && (
                      <span className="absolute top-1.5 right-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[8px] px-1.5 py-0.5 rounded-md font-black flex items-center gap-0.5">
                        <Crown className="w-2 h-2" /> VIP
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* All TV Serials Grid */}
          <div className="space-y-3 px-4 pb-12">
            <h2 className="font-extrabold text-sm md:text-base flex items-center gap-1.5">
              <span className="w-1.5 h-5 bg-violet-650 rounded-full" />
              All TV Serials
            </h2>

            {serialsList.length === 0 ? (
              <div className="py-12 text-center text-neutral-500">
                <Tv className="w-10 h-10 mx-auto opacity-30 mb-2" />
                <p className="text-xs">No TV serials yet configured in DB.</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
                {serialsList.map((serial) => (
                  <div
                    key={serial.id}
                    onClick={() => triggerMediaDetails(serial)}
                    className="cursor-pointer space-y-1.5 relative group"
                  >
                    <div className="aspect-[2/3] bg-neutral-950 border border-neutral-800 rounded-2xl overflow-hidden shadow">
                      <img src={serial.poster} className="w-full h-full object-cover group-hover:scale-105 transition" />
                    </div>
                    <div className="text-xs font-bold line-clamp-1">{serial.title}</div>
                    <div className="text-[10px] text-neutral-500">{serial.year} • S{(serial.seasons || []).length} Seasons</div>

                    {serial.access === 'vip' && (
                      <span className="absolute top-1.5 right-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[8px] px-1.5 py-0.5 rounded-md font-black flex items-center gap-0.5">
                        <Crown className="w-2 h-2" /> VIP
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      )}


      {/* ---------------- 2. SETTINGS SCREEN ---------------- */}
      {activeTab === 'settings' && (
        <div className="max-w-2xl mx-auto p-4 space-y-6">
          <div className="space-y-1">
            <h1 className="text-xl font-extrabold tracking-tight">Ecosystem Settings</h1>
            <p className="text-xs text-neutral-400">Configure visual themes and account constraints</p>
          </div>

          {/* Theme card */}
          <div className={`border rounded-2xl p-4 space-y-4 ${isDarkMode ? 'bg-neutral-900/40 border-neutral-850' : 'bg-white border-neutral-250 shadow-sm'}`}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 pb-1 border-b border-neutral-850/10">Appearance</h3>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isDarkMode ? 'bg-indigo-650/10 text-indigo-400' : 'bg-indigo-50 text-indigo-600'}`}>
                  {isDarkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                </div>
                <div>
                  <div className="font-bold text-sm">Dark Theme Mode</div>
                  <div className="text-[11px] text-neutral-500">Render night ambient color grades</div>
                </div>
              </div>
              <button
                onClick={handleToggleTheme}
                className="w-13 h-7 bg-neutral-950 border border-neutral-800 rounded-full p-1 relative transition flex items-center cursor-pointer"
              >
                <div className={`w-5 h-5 rounded-full bg-red-600 shadow transition-all ${isDarkMode ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>
          </div>

          {/* Security App Lock */}
          <div className={`border rounded-2xl p-4 space-y-4 ${isDarkMode ? 'bg-neutral-900/40 border-neutral-850' : 'bg-white border-neutral-250 shadow-sm'}`}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 pb-1 border-b border-neutral-850/10">Security Guard</h3>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${appLockPin ? 'bg-red-650/10 text-red-500' : 'bg-neutral-850 text-neutral-500'}`}>
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-sm">PIN Authentication Gate</div>
                  <div className="text-[11px] text-neutral-500">Require 4-digit PIN lock on launcher</div>
                </div>
              </div>
              <button
                onClick={handleToggleAppLock}
                className={`text-[10px] font-bold px-3 py-1.5 rounded-lg border cursor-pointer transition ${
                  appLockPin
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500'
                    : 'border-neutral-800 bg-neutral-950 text-neutral-400'
                }`}
              >
                {appLockPin ? 'ACTIVE' : 'INACTIVE'}
              </button>
            </div>
          </div>

          {/* Policies & Dev info */}
          <div className={`border rounded-2xl p-4 space-y-4.5 ${isDarkMode ? 'bg-neutral-900/40 border-neutral-850' : 'bg-white border-neutral-250 shadow-sm'}`}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 pb-1 border-b border-neutral-850/10">Information</h3>
            
            <div
              onClick={() => setShowPolicyPage(true)}
              className="flex items-center justify-between cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-500/10 text-emerald-500 rounded-xl flex items-center justify-center">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-sm">Privacy Policy</div>
                  <div className="text-[11px] text-neutral-500">Review security integrity commitments</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:translate-x-0.5 transition" />
            </div>

            {/* Developer Card (Mandated Telegram Link preserved exact!) */}
            <div
              onClick={() => window.open(ownerLinks.telegramChannel || 'https://t.me/MovieTubeFreee', '_blank')}
              className="flex items-center justify-between cursor-pointer group pt-1"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-neutral-950 border border-neutral-800 text-white rounded-xl flex items-center justify-center">
                  <span className="font-black text-sm italic">MT</span>
                </div>
                <div>
                  <div className="font-bold text-sm">Developer Channel</div>
                  <div className="text-[11px] text-neutral-500">{ownerLinks.telegramChannel || 'https://t.me/MovieTubeFreee'}</div>
                </div>
              </div>
              <MessageCircle className="w-4.5 h-4.5 text-blue-500" />
            </div>
          </div>
        </div>
      )}


      {/* ---------------- 3. PROFILE SCREEN ---------------- */}
      {activeTab === 'profile' && (
        <div className="max-w-md mx-auto p-4 space-y-6">
          <div className={`border rounded-3xl p-6 text-center space-y-4 shadow ${isDarkMode ? 'bg-neutral-900/40 border-neutral-800' : 'bg-white border-neutral-200'}`}>
            <div className="relative w-20 h-20 mx-auto rounded-full bg-neutral-950 border-2 border-red-600/30 flex items-center justify-center text-neutral-400">
              {currentUser?.profileImage ? (
                <img src={currentUser.profileImage} className="w-full h-full rounded-full object-cover" />
              ) : (
                <UserIcon className="w-7 h-7" />
              )}
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-extrabold tracking-tight">{currentUser?.name || 'Guest User'}</h2>
              <p className="text-xs text-neutral-400">{currentUser?.email || 'Standalone Sandbox Access'}</p>
            </div>

            <div className="pt-2 flex justify-center">
              {currentUser?.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now() ? (
                <span className="inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-500 to-orange-600 text-white text-xs px-4 py-1.5 rounded-full font-bold shadow-md shadow-orange-950/20 animate-pulse">
                  <Crown className="w-4 h-4" /> VIP PREMIUM ACTIVE
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-4 py-1.5 bg-neutral-950 border border-neutral-800 text-neutral-400 text-xs rounded-full font-bold tracking-wide uppercase">
                  FREE TIERS PLAN
                </span>
              )}
            </div>
          </div>

          {/* VIP Days Stat */}
          {currentUser?.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now() && (
            <div className="grid grid-cols-2 gap-3.5">
              <div className="p-4 rounded-2xl bg-neutral-900/40 border border-neutral-800 text-center">
                <div className="text-2xl font-black text-amber-500">
                  {Math.max(0, Math.ceil((currentUser.vipExpiry - Date.now()) / (1000 * 60 * 60 * 24)))}
                </div>
                <div className="text-[10px] text-neutral-500 font-semibold uppercase tracking-wider mt-1">Days Remaining</div>
              </div>
              <div className="p-4 rounded-2xl bg-neutral-900/40 border border-neutral-800 text-center">
                <div className="text-2xl font-black text-rose-500 truncate px-1">
                  {currentUser.vipPlan || 'VIP Pass'}
                </div>
                <div className="text-[10px] text-neutral-500 font-semibold uppercase tracking-wider mt-1">Program tier</div>
              </div>
            </div>
          )}

          {/* Navigation/Action items list */}
          <div className="space-y-4">
            <button
              onClick={() => {
                setShowPaymentPage(true);
              }}
              className="w-full h-12.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 tracking-wide cursor-pointer shadow-lg shadow-orange-950/20"
            >
              <Crown className="w-4.5 h-4.5" /> Upgrade to VIP Premium
            </button>

            {/* Promo Code Claim Box directly inside Profile */}
            <div className={`p-5.5 border rounded-2xl space-y-3.5 shadow-sm ${isDarkMode ? 'bg-neutral-950 border-neutral-850' : 'bg-neutral-50/50 border-neutral-200'}`}>
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-500 uppercase tracking-wider">
                <Gift className="w-4 h-4 text-amber-500 animate-pulse" />
                <span>Claim Promo / Gift Coupon</span>
              </div>
              <p className="text-[10px] text-neutral-400 leading-normal">
                If you have a VIP promotional code, redeem it below to activate passive premium features immediately.
              </p>
              
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInputCode}
                  onChange={(e) => setCouponInputCode(e.target.value)}
                  placeholder="e.g. ULTRA50"
                  className="flex-1 h-10 px-3.5 bg-neutral-950 border border-neutral-800 focus:border-amber-500/40 rounded-xl text-white text-xs uppercase font-mono tracking-wider focus:outline-none placeholder:text-neutral-600"
                />
                <button
                  type="button"
                  onClick={handleClaimCoupon}
                  disabled={isClaimingCoupon}
                  className="px-4 h-10 bg-amber-500 hover:bg-amber-600 disabled:bg-neutral-850 text-black font-extrabold text-xs rounded-xl cursor-pointer transition flex items-center justify-center min-w-[80px]"
                >
                  {isClaimingCoupon ? (
                    <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></span>
                  ) : (
                    'Claim'
                  )}
                </button>
              </div>
            </div>

            {currentUser ? (
              <div className="space-y-3">
                <button
                  onClick={executeSignOut}
                  className="w-full h-11 bg-red-650/10 hover:bg-red-650/15 border border-red-500/10 text-red-500 font-bold rounded-2xl text-xs tracking-wider transition cursor-pointer"
                >
                  Logout from application profile
                </button>

                {/* Self Account Deletion Core Option */}
                <div className="pt-2 border-t border-neutral-800/40 space-y-2">
                  {!confirmDeleteMyProfile ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteMyProfile(true)}
                      className="w-full h-11 bg-red-600/5 hover:bg-red-600/10 border border-red-500/10 hover:border-red-500/20 text-red-500/80 font-bold rounded-2xl text-xs tracking-wider transition cursor-pointer"
                    >
                      Delete My Account Permanently
                    </button>
                  ) : (
                    <div className="bg-red-950/25 border border-red-500/20 rounded-2xl p-3.5 text-center space-y-3 animate-fade-in">
                      <p className="text-[11px] text-red-400 font-medium leading-relaxed">
                        Are you absolutely sure? All subscriptions and activity details will be wiped out forever! This action is non-reversible.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await set(ref(db, `users/${currentUser.id}`), null);
                              localStorage.removeItem('nhbox_user');
                              localStorage.removeItem('nhbox_skip_auth');
                              setCurrentUser(null);
                              setConfirmDeleteMyProfile(false);
                              showToast('Your account was successfully deleted permanently.', 'success');
                            } catch (e) {
                              showToast('Error deleting account.', 'error');
                            }
                          }}
                          className="flex-1 h-9 bg-red-650 hover:bg-red-600 text-white font-extrabold text-[11px] rounded-xl transition cursor-pointer"
                        >
                          Yes, Delete Account
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMyProfile(false)}
                          className="flex-1 h-9 bg-neutral-800 hover:bg-neutral-750 text-neutral-300 font-bold text-[11px] rounded-xl transition cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <button
                onClick={() => setAuthMode('login')}
                className="w-full h-11 bg-red-600 hover:bg-red-500 text-white font-bold rounded-2xl text-xs tracking-wider transition cursor-pointer"
              >
                Authenticate Profile
              </button>
            )}
          </div>
        </div>
      )}


      {/* ---------------- DETAIL VIEW EXPAND FULL DRAWER ---------------- */}
      {(selectedMovie || selectedSerial) && (
        <div className={`fixed inset-0 z-50 overflow-y-auto ${isDarkMode ? 'bg-black text-white' : 'bg-white text-neutral-900'}`}>
          {/* Backdrop Header */}
          <div className="relative w-full aspect-video md:max-h-[380px] bg-neutral-950">
            <img src={(selectedMovie ? selectedMovie.backdrop : selectedSerial?.backdrop) || (selectedMovie ? selectedMovie.poster : selectedSerial?.poster)} className="w-full h-full object-cover opacity-80" />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
            
            <button
              onClick={handleCloseDetails}
              className="absolute top-4 left-4 w-10 h-10 bg-black/60 border border-white/10 rounded-full flex items-center justify-center text-white text-lg cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <motion.button
              onClick={handleShareMedia}
              animate={{ scale: [1, 1.15, 1] }}
              transition={{
                repeat: 3,
                duration: 1.5,
                ease: "easeInOut"
              }}
              className="absolute top-4 right-4 w-10 h-10 bg-black/60 border border-white/10 rounded-full flex items-center justify-center text-white text-lg cursor-pointer hover:bg-black/80 transition"
              title="Share Media"
            >
              <Share2 className="w-5 h-5" />
            </motion.button>
          </div>

          {/* Details Poster Card */}
          <div className="max-w-4xl mx-auto px-4 -mt-16 md:-mt-24 relative z-10 space-y-6 pb-24">
            <div className="flex gap-4.5 items-end">
              <img src={(selectedMovie ? selectedMovie.poster : selectedSerial?.poster)} className="w-28 md:w-36 aspect-[2/3] object-cover rounded-2xl border-2 border-white/10 shadow-2xl bg-neutral-900" />
              <div className="flex-1 pb-1">
                {(selectedMovie ? selectedMovie.logo : selectedSerial?.logo) ? (
                  <img src={selectedMovie ? selectedMovie.logo : selectedSerial?.logo} className="max-h-12 md:max-h-16 object-contain mb-2" />
                ) : (
                  <h1 className="text-xl md:text-3xl font-black mb-1.5 leading-tight">{(selectedMovie ? selectedMovie.title : selectedSerial?.title)}</h1>
                )}
                
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400 mt-2">
                  <span className="bg-red-650/15 text-red-500 font-extrabold px-2 py-0.5 rounded uppercase">{(selectedMovie ? selectedMovie.language : selectedSerial?.language)}</span>
                  <span>{(selectedMovie ? selectedMovie.year : selectedSerial?.year)}</span>
                  <span>{(selectedMovie ? selectedMovie.category : selectedSerial?.category)}</span>
                  <span className="flex items-center gap-0.5 text-amber-400 font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                    {(selectedMovie ? selectedMovie.rating : selectedSerial?.rating)}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-neutral-400 font-medium bg-neutral-900 px-2 py-0.5 rounded">
                    <Eye className="w-3.5 h-3.5 text-neutral-400" />
                    {viewsMap[selectedMovie?.id || selectedSerial?.id || ''] || 0} cumulative streams
                  </span>
                </div>
              </div>
            </div>

            {/* General Primary Action Buttons */}
            <div className="grid grid-cols-2 gap-3.5">
              <button
                onClick={() => handleTrailerLaunch(selectedMovie ? selectedMovie.title : selectedSerial?.title || '', selectedMovie ? selectedMovie.trailer : selectedSerial?.trailer || '')}
                className="h-12 bg-red-600 hover:bg-red-500 hover:shadow-red-500/10 text-white font-bold rounded-2xl text-xs uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2 shadow"
              >
                <PlayCircle className="w-5 h-5" /> Play Trailer Presentation
              </button>

              <button
                onClick={() => evaluateAccessAndLaunchDownload(selectedMovie || selectedSerial!)}
                className="h-12 bg-neutral-900 hover:bg-neutral-805 border border-neutral-800 text-neutral-300 font-bold rounded-2xl text-xs uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2"
              >
                <PlayCircle className="w-4.5 h-4.5" /> Watch / Stream Online
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <motion.button
                onClick={handleShareMedia}
                animate={{ scale: [1, 1.04, 1] }}
                transition={{
                  repeat: 3,
                  duration: 1.5,
                  ease: "easeInOut"
                }}
                className="h-11 border border-neutral-800 hover:border-violet-500/35 bg-neutral-900/40 hover:bg-violet-650/5 text-neutral-400 hover:text-violet-400 font-bold rounded-2xl text-xs uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2 transition shadow-lg shadow-violet-500/5"
              >
                <Share2 className="w-4.5 h-4.5 text-violet-500 animate-pulse" /> Share This Media Link
              </motion.button>

              <button
                onClick={() => setShowReportModal(true)}
                className="h-11 border border-neutral-800 hover:border-red-500/35 bg-neutral-900/40 hover:bg-red-650/5 text-neutral-400 hover:text-red-500 font-bold rounded-2xl text-xs uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2 transition"
              >
                <Flag className="w-4 h-4 text-red-500 animate-pulse" /> Report Stream Issues
              </button>
            </div>

            {/* DYNAMIC TV SERIAL EPISODE SELECTION VIEWS (TV Shows/Series update) */}
            {selectedSerial && selectedSerial.seasons && (
              <div className="border border-neutral-800 rounded-3xl bg-neutral-900/15 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-sm flex items-center gap-2">
                    <Tv className="w-4.5 h-4.5 text-violet-500" /> TV Episode Browser
                  </h3>

                  {/* Season list selection */}
                  <select
                    value={selectedSeasonNum}
                    onChange={(e) => setSelectedSeasonNum(Number(e.target.value))}
                    className="h-9 px-3 bg-neutral-950 border border-neutral-800 text-white rounded-lg text-xs"
                  >
                    {selectedSerial.seasons.map((s) => (
                      <option key={s.seasonNumber} value={s.seasonNumber}>
                        Season {s.seasonNumber}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Grid of episodes in chosen season */}
                <div className="space-y-3">
                  {((selectedSerial.seasons.find(s => s.seasonNumber === selectedSeasonNum))?.episodes || []).length === 0 ? (
                    <div className="text-center text-xs text-neutral-500 py-6">This season contains no episodes yet.</div>
                  ) : (
                    ((selectedSerial.seasons.find(s => s.seasonNumber === selectedSeasonNum))?.episodes || []).map((ep) => (
                      <div
                        key={ep.episodeNumber}
                        className="p-3.5 rounded-2xl bg-black border border-neutral-850 flex items-center justify-between gap-3.5 group"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] text-violet-500 font-black block uppercase tracking-wider">Episode {ep.episodeNumber}</span>
                          <div className="font-bold text-xs text-white mt-0.5 truncate">{ep.title}</div>
                          {ep.overview && <p className="text-[11px] text-neutral-550 mt-1 line-clamp-1">{ep.overview}</p>}
                        </div>

                         {/* Stream and Download Actions */}
                        <div className="flex gap-2">
                          {ep.streamUrl && (
                            <button
                              onClick={() => triggerPlayMediaLink(`Ep ${ep.episodeNumber} - ${ep.title}`, ep.streamUrl!, undefined, {
                                id: selectedSerial.id || 'unknown',
                                type: 'serial',
                                seasonNumber: selectedSeasonNum,
                                episodeNumber: ep.episodeNumber,
                                episodeTitle: ep.title,
                                title: `${selectedSerial.title} - S${selectedSeasonNum}E${ep.episodeNumber} - ${ep.title}`,
                                introStart: ep.introStart,
                                introEnd: ep.introEnd
                              })}
                              className="w-8.5 h-8.5 bg-violet-600 text-white rounded-full flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer"
                              title="Stream Direct"
                            >
                              <Play className="w-3.5 h-3.5 ml-0.5" />
                            </button>
                          )}
                          {ep.links && (
                            <button
                              onClick={() => {
                                const isVipReq = selectedSerial.access === 'vip';
                                const hasVip = currentUser?.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now();
                                if (isVipReq && !hasVip) {
                                  setShowVipModal(true);
                                } else {
                                  const url = ep.links!.quality1080 || ep.links!.quality720 || ep.links!.quality480;
                                  if (url) {
                                    triggerPlayMediaLink(`Ep ${ep.episodeNumber} - ${ep.title}`, url, undefined, {
                                      id: selectedSerial.id || 'unknown',
                                      type: 'serial',
                                      seasonNumber: selectedSeasonNum,
                                      episodeNumber: ep.episodeNumber,
                                      episodeTitle: ep.title,
                                      title: `${selectedSerial.title} - S${selectedSeasonNum}E${ep.episodeNumber} - ${ep.title}`,
                                      introStart: ep.introStart,
                                      introEnd: ep.introEnd
                                    });
                                  }
                                }
                              }}
                              className="w-8.5 h-8.5 bg-neutral-900 border border-neutral-800 text-neutral-400 rounded-full flex items-center justify-center hover:text-white cursor-pointer"
                              title="Stream Episode"
                            >
                              <Play className="w-3.5 h-3.5 ml-0.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Embedded Active Video Player Presentation stream */}
            {activeStreamUrl && isAdsEligible() && adsSettings?.adsenseEnabled && adsSettings?.adsenseShowAbovePlayer && (
              <div className="mb-4">
                <AdSenseAd
                  client={adsSettings.adsenseClient}
                  slot={adsSettings.adsenseSlot}
                  rawCode={adsSettings.adsenseCode}
                  placementName="above-player"
                />
              </div>
            )}

            {activeStreamUrl && (
              <div 
                ref={playerContainerRef} 
                className={`border border-neutral-800 bg-neutral-950 shadow-2xl relative flex flex-col transition-all duration-300 ${
                  isFullscreen 
                    ? 'fixed inset-0 w-full h-full md:w-screen md:h-screen h-[100dvh] w-[100dvw] z-[9999] rounded-none border-none bg-black overflow-hidden' 
                    : 'rounded-3xl overflow-y-auto z-20'
                }`}
              >
                <div className="p-3 bg-neutral-900 border-b border-neutral-850 flex items-center justify-between shrink-0">
                  <span className="text-xs font-bold truncate pr-3">{activeStreamTitle}</span>
                  <div className="flex items-center gap-2">
                    {/* Subtitle toggle button with icon - always visible to allow choices */}
                    <button
                      onClick={() => setShowSubtitleMenu(!showSubtitleMenu)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                        showSubtitleMenu 
                          ? 'bg-red-650 text-white font-black' 
                          : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white'
                      }`}
                      title="Subtitles & Closed Captions"
                    >
                      <Subtitles className="w-3.5 h-3.5 text-red-500" />
                      <span>Subtitles</span>
                    </button>

                    {/* Fullscreen Button */}
                    <button
                      onClick={toggleFullscreen}
                      className="px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white"
                      title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                    >
                      {isFullscreen ? (
                        <>
                          <Minimize2 className="w-3.5 h-3.5 text-red-500" />
                          <span>Exit Fullscreen</span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-3.5 h-3.5 text-red-500" />
                          <span>Fullscreen</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => {
                        saveCurrentProgressImmediately();
                        setActiveStreamUrl(null);
                        setPlayingMedia(null);
                        setShowSubtitleMenu(false);
                        setIsFullscreen(false);
                        if (document.fullscreenElement) {
                          document.exitFullscreen().catch(() => {});
                        }
                      }}
                      className="w-7 h-7 bg-red-650 hover:bg-red-750 text-white rounded-full flex items-center justify-center text-xs transition cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className={`bg-black relative ${isFullscreen ? 'flex-1 h-0 w-full' : 'aspect-video'}`}>
                  <MediaPlayer 
                    streamUrl={activeStreamUrl}
                    isIframe={isIframeStreamUrl(activeStreamUrl)}
                    videoRef={videoRef}
                    onTimeUpdate={(time) => setCurrentTime(time)}
                    onLoadedMetadata={handleVideoLoadedMetadata}
                    onEnded={handleVideoEnded}
                    convertTrailerEmbeddedUrl={convertTrailerEmbeddedUrl}
                    subtitleTracks={subtitleTracks}
                    activeTrackId={activeTrackId}
                  />

                  {/* Resume Playback Prompt Overlay */}
                  {showResumePrompt && savedProgressTime > 0 && !isIframeStreamUrl(activeStreamUrl) && (
                    <div className="absolute inset-0 bg-black/95 flex flex-col items-center justify-center p-6 z-40 animate-fade-in">
                      <div className="max-w-xs w-full bg-neutral-900 border border-neutral-800 rounded-3xl p-5 text-center shadow-2xl space-y-4">
                        <div className="w-11 h-11 bg-violet-600/10 border border-violet-500/20 text-violet-400 rounded-full flex items-center justify-center mx-auto text-xl">
                          <Play className="w-4 h-4 ml-0.5 animate-pulse" />
                        </div>
                        <div>
                          <h3 className="text-xs font-black text-white uppercase tracking-wider">Resume Playback?</h3>
                          <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                            Would you like to resume watching this media from where you left off?
                          </p>
                        </div>
                        <div className="bg-neutral-950/50 rounded-2xl p-2.5 border border-neutral-850 font-mono text-[10px] text-neutral-300">
                          Saved Position: <span className="text-violet-400 font-bold">{formatSecondsToTime(savedProgressTime)}</span>
                        </div>
                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => {
                              if (videoRef.current) {
                                videoRef.current.currentTime = savedProgressTime;
                                videoRef.current.play().catch(() => {});
                              } else {
                                pendingSeekTimeRef.current = savedProgressTime;
                              }
                              setShowResumePrompt(false);
                            }}
                            className="flex-1 h-8 bg-violet-600 hover:bg-violet-500 text-white font-bold rounded-xl text-[10px] uppercase tracking-wider cursor-pointer transition"
                          >
                            Resume
                          </button>
                          <button
                            onClick={() => {
                              pendingSeekTimeRef.current = null;
                              if (videoRef.current) {
                                videoRef.current.currentTime = 0;
                                videoRef.current.play().catch(() => {});
                              }
                              setShowResumePrompt(false);
                            }}
                            className="flex-1 h-8 bg-neutral-800 hover:bg-neutral-700 text-neutral-350 hover:text-white font-bold rounded-xl text-[10px] uppercase tracking-wider cursor-pointer transition border border-neutral-750"
                          >
                            Start Over
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Skip Intro Prompt overlay */}
                  {playingMedia &&
                    playingMedia.type === 'serial' &&
                    playingMedia.introStart !== undefined &&
                    playingMedia.introStart !== null &&
                    playingMedia.introEnd !== undefined &&
                    playingMedia.introEnd !== null &&
                    currentTime >= playingMedia.introStart &&
                    currentTime < playingMedia.introEnd &&
                    !isIframeStreamUrl(activeStreamUrl) && (
                      <button
                        onClick={() => {
                          if (videoRef.current) {
                            videoRef.current.currentTime = playingMedia.introEnd!;
                            showToast('Skipped Intro', 'success');
                          }
                        }}
                        className="absolute bottom-16 right-6 bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-xl text-[10px] font-bold tracking-wider uppercase shadow-2xl flex items-center gap-1.5 transition duration-200 z-40 cursor-pointer hover:scale-105 active:scale-95"
                      >
                        <Play className="w-3 h-3 text-white fill-current" />
                        <span>Skip Intro</span>
                      </button>
                    )}

                  {/* Custom HTML5 Subtitles Overlay positioned over all stream players */}
                  {currentCueText && (
                    <div 
                      className="absolute left-1/2 -translate-x-1/2 backdrop-blur-md rounded-3xl text-center max-w-[90%] pointer-events-none z-30 border border-neutral-700/50 leading-relaxed transition-all duration-200"
                      style={{
                        bottom: isFullscreen ? '60px' : '48px',
                        padding: isFullscreen ? '14px 40px' : '10px 28px',
                        fontSize: `${30 * subtitleSizeMultiplier}px`,
                        fontWeight: '650',
                        color: subtitleColor,
                        backgroundColor: `rgba(0, 0, 0, ${subtitleBgOpacity})`
                      }}
                    >
                      {currentCueText.split('\n').map((line, idx) => (
                        <p key={idx} className="tracking-wide">{line}</p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Subtitles & Captions Controls */}
                {showSubtitleMenu && (
                  <div className="p-4 bg-neutral-900/60 border-t border-neutral-850/80 space-y-3">
                    {/* Header */}
                    <div className="flex items-center justify-between border-b border-neutral-850/80 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                        <span className="text-[11px] font-black uppercase tracking-widest text-neutral-300">
                          Subtitles & Captions (OpenSubtitles)
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {subtitleTracks.length > 0 && (
                          <span className="text-[10px] font-bold bg-neutral-800 px-2 py-0.5 rounded-full text-red-400">
                            {subtitleTracks.length} tracks loaded
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Active Tracks Selection list - available for both native and iframe */}
                    {subtitleTracks.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 bg-black/40 p-2 rounded-xl border border-neutral-850">
                        <button
                          onClick={() => {
                            setActiveTrackId(null);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                            activeTrackId === null
                              ? 'bg-red-650 text-white font-extrabold'
                              : 'bg-neutral-800 text-neutral-400 hover:text-white'
                          }`}
                        >
                          Off
                        </button>
                        {subtitleTracks.map((track) => (
                          <button
                            key={track.id}
                            onClick={() => {
                              setActiveTrackId(track.id);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1 ${
                              activeTrackId === track.id
                                ? 'bg-red-650 text-white font-extrabold'
                                : 'bg-neutral-800 text-neutral-400 hover:text-white'
                            }`}
                          >
                            <span className="uppercase">{track.srclang}</span> - {track.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Subtitle Appearance Customizer - Visible whenever subtitles are selected */}
                    {activeTrackId && (
                      <div className="bg-neutral-950/60 p-3 rounded-2xl border border-neutral-800 space-y-3">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-300 pb-2 border-b border-neutral-900/40">
                          <Sliders className="w-3.5 h-3.5 text-red-500" />
                          <span>Subtitle Customizer: Make text smaller or bigger</span>
                        </div>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          {/* Size Customizer */}
                          <div className="space-y-1.5">
                            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wide block">Text Size:</span>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => setSubtitleSizeMultiplier(prev => Math.max(0.5, Number((prev - 0.1).toFixed(1))))}
                                className="w-8 h-8 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 flex items-center justify-center text-xs font-bold text-white transition cursor-pointer"
                                title="Smaller"
                              >
                                A-
                              </button>
                              <span className="text-xs font-mono font-bold bg-neutral-900 px-2.5 py-1.5 rounded-lg border border-neutral-850 min-w-[50px] text-center text-white">
                                {Math.round(subtitleSizeMultiplier * 100)}%
                              </span>
                              <button
                                onClick={() => setSubtitleSizeMultiplier(prev => Math.min(2.5, Number((prev + 0.1).toFixed(1))))}
                                className="w-8 h-8 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 flex items-center justify-center text-xs font-bold text-white transition cursor-pointer"
                                title="Bigger"
                              >
                                A+
                              </button>
                            </div>
                          </div>

                          {/* Color Customizer */}
                          <div className="space-y-1.5">
                            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wide block">Text Color:</span>
                            <div className="flex items-center gap-1.5">
                              {[
                                { label: 'White', value: '#FFFFFF', bg: 'bg-white' },
                                { label: 'Yellow', value: '#FACC15', bg: 'bg-yellow-400' },
                                { label: 'Cyan', value: '#22D3EE', bg: 'bg-cyan-400' },
                                { label: 'Green', value: '#4ADE80', bg: 'bg-green-400' },
                              ].map((c) => (
                                <button
                                  key={c.value}
                                  onClick={() => setSubtitleColor(c.value)}
                                  className={`w-6 h-6 rounded-full ${c.bg} transition border-2 cursor-pointer ${
                                    subtitleColor === c.value ? 'border-red-500 scale-110 shadow-lg' : 'border-transparent hover:scale-105'
                                  }`}
                                  title={c.label}
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Opacity Customizer */}
                        <div className="space-y-1.5 pt-1">
                          <div className="flex justify-between text-[10px] font-bold text-neutral-400 uppercase tracking-wide">
                            <span>Background Box Opacity:</span>
                            <span className="font-mono text-red-400">{Math.round(subtitleBgOpacity * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={subtitleBgOpacity}
                            onChange={(e) => setSubtitleBgOpacity(parseFloat(e.target.value))}
                            className="w-full h-1 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-red-650"
                          />
                        </div>
                      </div>
                    )}

                    {/* Subtitle Manual Time Syncer for Iframe Players */}
                    {isIframeStreamUrl(activeStreamUrl) && activeTrackId && (
                      <div className="bg-neutral-950/60 p-3 rounded-2xl border border-neutral-800 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-900 pb-2">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-300">
                            <Clock className="w-3.5 h-3.5 text-red-500 shrink-0" />
                            <span>Subtitle Playback Position:</span>
                            <span className="font-mono bg-neutral-900 text-white px-2 py-0.5 rounded text-xs border border-neutral-800">
                              {formatTime(currentTime)}
                            </span>
                          </div>
                          <button
                            onClick={() => setIsSubtitlePlaying(!isSubtitlePlaying)}
                            className={`px-3 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center justify-center gap-1.5 self-start sm:self-auto ${
                              isSubtitlePlaying 
                                ? 'bg-amber-600/30 text-amber-300 border border-amber-500/30 hover:bg-amber-600/50' 
                                : 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/50'
                            }`}
                          >
                            {isSubtitlePlaying ? (
                              <>
                                <Pause className="w-3 h-3 text-amber-500" />
                                <span>Pause Subtitles</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3 text-emerald-500" />
                                <span>Start Subtitles</span>
                              </>
                            )}
                          </button>
                        </div>

                        {/* Quick Seek adjustments */}
                        <div className="grid grid-cols-4 gap-1.5">
                          <button
                            onClick={() => setCurrentTime(prev => Math.max(0, prev - 30))}
                            className="bg-neutral-900 border border-neutral-850 hover:border-neutral-700 hover:text-white py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer"
                          >
                            -30s
                          </button>
                          <button
                            onClick={() => setCurrentTime(prev => Math.max(0, prev - 5))}
                            className="bg-neutral-900 border border-neutral-850 hover:border-neutral-700 hover:text-white py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer"
                          >
                            -5s
                          </button>
                          <button
                            onClick={() => setCurrentTime(prev => prev + 5)}
                            className="bg-neutral-900 border border-neutral-850 hover:border-neutral-700 hover:text-white py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer"
                          >
                            +5s
                          </button>
                          <button
                            onClick={() => setCurrentTime(prev => prev + 30)}
                            className="bg-neutral-900 border border-neutral-850 hover:border-neutral-700 hover:text-white py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer"
                          >
                            +30s
                          </button>
                        </div>

                        {/* Duration Time Slider */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[9px] font-bold text-neutral-500 uppercase tracking-wide">
                            <span>Start (00:00)</span>
                            <span>Slide to synchronize subtitle track</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={activeCues.length > 0 ? Math.ceil(activeCues[activeCues.length - 1].end) : 7200}
                            value={currentTime}
                            onChange={(e) => {
                              setCurrentTime(parseInt(e.target.value));
                            }}
                            className="w-full h-1 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-red-650"
                          />
                        </div>

                        <p className="text-[10px] text-neutral-400 leading-normal bg-amber-950/10 p-2.5 rounded-xl border border-amber-900/30">
                          ⚠️ <span className="text-amber-300 font-bold">Iframe Synchronization Tip:</span> This stream is playing from an external host. Pause the subtitles if the video buffers, and use the slider or <span className="font-extrabold text-white">-30s / +5s</span> buttons to align lines perfectly with the dialog!
                        </p>
                      </div>
                    )}

                    {/* Subtitle source selection tabs - ALWAYS ACTIVE */}
                    <SubtitleTabs 
                      activeStreamTitle={activeStreamTitle}
                      onAddTrack={(label, srclang, src) => {
                        const newTrack = {
                          id: `${srclang}-${Date.now()}`,
                          label,
                          srclang,
                          src,
                        };
                        setSubtitleTracks(prev => [...prev, newTrack]);
                        setActiveTrackId(newTrack.id);
                        showToast(`Successfully loaded ${label} subtitle track!`, 'success');
                      }}
                      showToast={showToast}
                    />
                  </div>
                )}
              </div>
            )}

            {activeStreamUrl && isAdsEligible() && adsSettings?.adsenseEnabled && adsSettings?.adsenseShowBelowPlayer && (
              <div className="mt-4 mb-4">
                <AdSenseAd
                  client={adsSettings.adsenseClient}
                  slot={adsSettings.adsenseSlot}
                  rawCode={adsSettings.adsenseCode}
                  placementName="below-player"
                />
              </div>
            )}

            {/* Storyline Text section */}
            <div className="space-y-2">
              <h3 className="font-extrabold text-sm flex items-center gap-1.5">
                <span className="w-1.5 h-4 bg-red-650 rounded-full" />
                Storyline Overview
              </h3>
              <p className="text-xs leading-relaxed text-neutral-400">
                {(selectedMovie ? selectedMovie.storyline : selectedSerial?.storyline) || 'No storyline synopsis currently published.'}
              </p>
            </div>

            {/* Cast Member presentation block */}
            <div className="space-y-3">
              <h3 className="font-extrabold text-sm flex items-center gap-1.5">
                <span className="w-1.5 h-4 bg-red-650 rounded-full" />
                Top Billed Cast
              </h3>
              
              {((selectedMovie ? selectedMovie.cast : selectedSerial?.cast) || []).length === 0 ? (
                <div className="text-xs text-neutral-500 italic pb-2">No cast credentials uploaded.</div>
              ) : (
                <div className="flex gap-4 overflow-x-auto no-scrollbar pb-1">
                  {((selectedMovie ? selectedMovie.cast : selectedSerial?.cast) || []).map((c, i) => (
                    <div
                      key={i}
                      onClick={() => setShowCastModal(c)}
                      className="w-18 text-center flex-shrink-0 cursor-pointer"
                    >
                      <img src={c.photo} className="w-16 h-16 rounded-full object-cover mx-auto border border-neutral-800 hover:border-red-600/30 transition shadow-inner bg-neutral-900" />
                      <div className="text-[10px] text-neutral-400 mt-1.5 font-bold truncate">{c.name}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Similar Content suggestions */}
            <div className="space-y-3">
              <h3 className="font-extrabold text-sm flex items-center gap-1.5">
                <span className="w-1.5 h-4 bg-red-650 rounded-full" />
                Similar Releases
              </h3>

              <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
                {[...moviesList, ...serialsList]
                  .filter(m => m.category === (selectedMovie ? selectedMovie.category : selectedSerial?.category) && m.id !== (selectedMovie ? selectedMovie.id : selectedSerial?.id))
                  .slice(0, 10)
                  .map((sim) => (
                    <div
                      key={sim.id}
                      onClick={() => triggerMediaDetails(sim)}
                      className="w-24 flex-shrink-0 cursor-pointer space-y-1.5"
                    >
                      <img src={sim.poster} className="w-full aspect-[2/3] object-cover rounded-xl border border-neutral-800" />
                      <div className="text-[11px] font-bold truncate">{sim.title}</div>
                    </div>
                  ))}

                {[...moviesList, ...serialsList]
                  .filter(m => m.category === (selectedMovie ? selectedMovie.category : selectedSerial?.category) && m.id !== (selectedMovie ? selectedMovie.id : selectedSerial?.id))
                  .length === 0 && (
                  <div className="text-xs text-neutral-500">No matching same category titles loaded yet.</div>
                )}
              </div>
            </div>

            {/* Dynamic Real-time Commenting space */}
            <div className="space-y-3 border-t border-neutral-900 pt-5">
              <h3 className="font-extrabold text-sm flex items-center gap-1.5">
                <span className="w-1.5 h-4 bg-red-650 rounded-full" />
                Discussion Board
              </h3>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCommentText}
                  onChange={(e) => setNewCommentText(e.target.value)}
                  placeholder="Share your thoughts about this story..."
                  className="flex-1 h-11 px-3 bg-neutral-950 border border-neutral-800 text-white text-xs rounded-xl focus:outline-none focus:border-red-650"
                />
                <button
                  onClick={submitNewComment}
                  className="w-11 h-11 bg-red-600 text-white rounded-xl flex items-center justify-center cursor-pointer hover:bg-red-505"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>

              {/* Feed board */}
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                {comments.map((co, i) => (
                  <div key={i} className="p-3 rounded-2xl bg-neutral-950 border border-neutral-900 text-xs space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-red-500">{co.user}</span>
                      <span className="text-neutral-500">
                        {new Date(co.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-neutral-300 leading-relaxed text-[11px] font-medium">{co.text}</p>
                  </div>
                ))}

                {comments.length === 0 && (
                  <div className="text-center text-xs text-neutral-500 py-4">No discussions recorded. Starter comments!</div>
                )}
              </div>
            </div>

          </div>
        </div>
      )}


      {/* ---------------- DOWNLOAD MODAL OPTIONS DIALOG (Movie play selection details) ---------------- */}
      {showDownloadModal && (selectedMovie || selectedSerial) && (
        <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-neutral-900 border border-neutral-800 overflow-hidden shadow-2xl relative">
            <div className="p-4 bg-gradient-to-r from-red-600 to-red-800 text-white flex items-center justify-between">
              <span className="font-bold text-sm truncate">Stream Quality Selector</span>
              <button
                onClick={() => setShowDownloadModal(false)}
                className="w-7 h-7 bg-black/30 rounded-full flex items-center justify-center hover:bg-black/50 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Poster Info */}
            <div className="p-4 space-y-4">
              <div className="flex gap-3 bg-black/40 border border-neutral-850 p-3 rounded-2xl">
                <img src={selectedMovie ? selectedMovie.poster : selectedSerial?.poster} className="w-13 h-19 object-cover rounded-xl" />
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-xs text-white truncate">{selectedMovie ? selectedMovie.title : selectedSerial?.title}</div>
                  <div className="text-[11px] text-neutral-400 mt-1">
                    {selectedMovie ? selectedMovie.year : selectedSerial?.year} • {selectedMovie ? selectedMovie.category : selectedSerial?.category}
                  </div>
                </div>
              </div>

              {/* Dynamic Video Qualities (Mandated!) */}
              <div className="space-y-2.5">
                {/* Optional Adsterra Smart Link premium routing */}
                {isAdsEligible() && adsSettings?.adsterraEnabled && adsSettings?.adsterraSmartLink && (
                  <div
                    onClick={() => {
                      try {
                        window.open(adsSettings.adsterraSmartLink, '_blank');
                      } catch (e) {
                        console.error('Smart link failed', e);
                      }
                    }}
                    className="p-3.5 rounded-2xl bg-emerald-950/20 hover:bg-emerald-950/35 border border-emerald-500/20 hover:border-emerald-500/40 flex items-center justify-between cursor-pointer group transition duration-300"
                  >
                    <div className="flex items-center gap-3">
                      <span className="inline-block px-2 py-0.5 rounded bg-emerald-500 text-[9px] text-black font-extrabold uppercase tracking-wider animate-pulse">
                        SPEED
                      </span>
                      <div>
                        <span className="text-xs text-emerald-400 font-bold block">Adsterra Smart Server Mirror</span>
                        <span className="text-[10px] text-neutral-400 block mt-0.5">Instant speed streaming without buffers</span>
                      </div>
                    </div>
                    <Play className="w-4 h-4 text-emerald-400 group-hover:scale-105 transition-transform" />
                  </div>
                )}

                {/* 1080p */}
                {(selectedMovie?.links?.quality1080 || selectedMovie?.streamUrl) && (
                  <div className="p-3 rounded-2xl bg-black border border-neutral-850 flex items-center justify-between">
                    <div>
                      <span className="inline-block px-1.5 py-0.5 rounded bg-red-600 text-[10px] text-white font-extrabold uppercase">1080p</span>
                      <span className="text-xs text-white font-bold ml-2">Full High Definition</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => triggerPlayMediaLink(selectedMovie!.title + ' [1080p]', selectedMovie!.links?.quality1080 || selectedMovie!.streamUrl!, selectedMovie!.subtitles, { id: selectedMovie!.id || 'unknown', type: 'movie', title: selectedMovie!.title })}
                        className="w-8.5 h-8.5 bg-red-600 text-white rounded-full flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer"
                        title="Stream 1080p"
                      >
                        <Play className="w-3.5 h-3.5 ml-0.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* 720p */}
                {selectedMovie?.links?.quality720 && (
                  <div className="p-3 rounded-2xl bg-black border border-neutral-850 flex items-center justify-between">
                    <div>
                      <span className="inline-block px-1.5 py-0.5 rounded bg-orange-600 text-[10px] text-white font-extrabold uppercase">720p</span>
                      <span className="text-xs text-white font-bold ml-2">High Definition Standard</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => triggerPlayMediaLink(selectedMovie!.title + ' [720p]', selectedMovie!.links!.quality720!, selectedMovie!.subtitles, { id: selectedMovie!.id || 'unknown', type: 'movie', title: selectedMovie!.title })}
                        className="w-8.5 h-8.5 bg-cyan-600 text-white rounded-full flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer"
                        title="Stream 720p"
                      >
                        <Play className="w-3.5 h-3.5 ml-0.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* 480p */}
                {selectedMovie?.links?.quality480 && (
                  <div className="p-3 rounded-2xl bg-black border border-neutral-850 flex items-center justify-between">
                    <div>
                      <span className="inline-block px-1.5 py-0.5 rounded bg-yellow-600 text-[10px] text-white font-extrabold uppercase">480p</span>
                      <span className="text-xs text-white font-bold ml-2">Mobile Data Saver Quality</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => triggerPlayMediaLink(selectedMovie!.title + ' [480p]', selectedMovie!.links!.quality480!, selectedMovie!.subtitles, { id: selectedMovie!.id || 'unknown', type: 'movie', title: selectedMovie!.title })}
                        className="w-8.5 h-8.5 bg-teal-600 text-white rounded-full flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer"
                        title="Stream 480p"
                      >
                        <Play className="w-3.5 h-3.5 ml-0.5" />
                      </button>
                    </div>
                  </div>
                )}

                {!selectedMovie?.links?.quality1080 && !selectedMovie?.links?.quality720 && !selectedMovie?.links?.quality480 && !selectedMovie?.streamUrl && (
                  <div className="text-center text-xs text-neutral-500 py-10 space-y-1.5">
                    <AlertCircle className="w-10 h-10 mx-auto text-neutral-600" />
                    <div>No quality stream paths published.</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}


      {/* ---------------- TRAILER PRESENTATION LIGHTBOX ---------------- */}
      {showTrailerModal && (
        <div className="fixed inset-0 z-[120] bg-black bg-opacity-95 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-neutral-900 rounded-3xl border border-neutral-800 overflow-hidden shadow-2xl">
            <div className="p-3.5 bg-neutral-950 border-b border-neutral-850 flex items-center justify-between text-xs font-bold text-white">
              <span>{trailerTitle} - official presentation preview</span>
              <button
                onClick={() => setShowTrailerModal(false)}
                className="w-7 h-7 bg-red-650 text-white rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              <iframe
                src={convertTrailerEmbeddedUrl(trailerUrl)}
                className="w-full h-full border-none"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}


      {/* ---------------- CAST AVATAR ZOOM MODAL ---------------- */}
      {showCastModal && (
        <div
          onClick={() => setShowCastModal(null)}
          className="fixed inset-0 z-[130] bg-black/90 backdrop-blur-xs flex flex-col justify-center items-center p-4"
        >
          <div className="text-center space-y-4 max-w-sm">
            <img src={showCastModal.photo} className="w-56 h-56 rounded-3xl object-cover mx-auto border-3 border-red-650 shadow-2xl" />
            <h3 className="font-extrabold text-white text-base leading-snug">{showCastModal.name}</h3>
            <span className="text-[10px] text-neutral-500 font-semibold uppercase tracking-wider block">Tap anywhere to close details</span>
          </div>
        </div>
      )}


      {/* ---------------- VIP NOTIFICATION OVERLAY DIALOG ---------------- */}
      {showVipModal && (
        <div className="fixed inset-0 z-[105] bg-black/90 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-neutral-900 border border-neutral-800 rounded-3xl p-6 text-center space-y-5 shadow-2xl animate-bounce">
            <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-orange-600 rounded-full flex items-center justify-center text-white text-xl mx-auto shadow shadow-orange-950/40">
              <Crown />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-black tracking-tight text-white uppercase">Premium VIP Area</h3>
              <p className="text-[11px] text-neutral-400 leading-normal">
                This media access is restricted to VIP accounts. Upgrade now to get extreme validity passes!
              </p>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => {
                  setShowVipModal(false);
                  setShowPaymentPage(true);
                  setActiveTab('profile');
                }}
                className="w-full h-11 bg-gradient-to-r from-amber-500 to-orange-600 text-white font-extrabold text-xs rounded-xl tracking-wider uppercase cursor-pointer shadow"
              >
                Become VIP Champion
              </button>
              <button
                onClick={() => setShowVipModal(false)}
                className="w-full h-10 bg-transparent text-neutral-400 font-semibold text-xs rounded-xl cursor-pointer"
              >
                Cancel presentation
              </button>
            </div>
          </div>
        </div>
      )}


      {/* ---------------- REPORT PLAYBACK ISSUES DIALOG ---------------- */}
      {showReportModal && (
        <div className="fixed inset-0 z-[105] bg-black/90 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-sm bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-red-650/10 border border-red-500/20 text-red-500 rounded-xl flex items-center justify-center">
                <Flag className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm font-black tracking-tight text-white uppercase">Report Link Issue</h3>
                <p className="text-[11px] text-neutral-400 mt-0.5">Let our admins fix this playback link instantly!</p>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] text-neutral-500 font-extrabold uppercase tracking-widest block">What is the problem?</label>
              <select
                value={reportIssueType}
                onChange={(e) => setReportIssueType(e.target.value)}
                className="w-full h-11 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white font-semibold"
              >
                <option value="broken_link">Broken / Stream doesn't play or load</option>
                <option value="wrong_video">Wrong video file is playing</option>
                <option value="poor_quality">Lagging, heavy buffering or poor resolution</option>
                <option value="subtitle_issue">Missing or completely desynced subtitles</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] text-neutral-500 font-extrabold uppercase tracking-widest block">Add Details (Optional)</label>
              <textarea
                value={reportComment}
                onChange={(e) => setReportComment(e.target.value)}
                placeholder="e.g. Subtitles mismatch around 12:05..."
                rows={3}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs text-white"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowReportModal(false)}
                className="flex-1 h-11 bg-transparent border border-neutral-800 hover:bg-neutral-800 text-neutral-400 font-bold text-xs tracking-wider rounded-xl cursor-pointer transition"
              >
                Cancel
              </button>
              <button
                onClick={submitLinkReport}
                className="flex-1 h-11 bg-red-650 hover:bg-red-600 text-white font-extrabold text-xs tracking-wider rounded-xl cursor-pointer transition shadow shadow-red-950/40"
              >
                Submit Report
              </button>
            </div>
          </div>
        </div>
      )}


      {/* ---------------- 4. PAYMENT / UPGRADE FORM PAGE ---------------- */}
      {showPaymentPage && (
        <div className="fixed inset-0 z-[100] bg-black overflow-y-auto p-4 pb-20">
          <div className="max-w-md mx-auto space-y-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowPaymentPage(false)}
                className="w-9 h-9 bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-center text-white cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h1 className="text-base font-extrabold text-white">Upgrade to Premium Channel Pass</h1>
            </div>

            {/* Gift/Promo Coupon Claim Form */}
            <div className="p-5 rounded-3xl bg-gradient-to-br from-amber-500/10 to-orange-500/5 border border-amber-500/20 space-y-3.5 shadow-xl">
              <h3 className="font-extrabold text-xs text-amber-500 flex items-center gap-2">
                <Crown className="w-4.5 h-4.5 text-amber-500 animate-pulse" /> Have a Promo/Gift Coupon?
              </h3>
              <p className="text-[10px] text-neutral-400 leading-relaxed">
                Unlock instant premium access immediately by claiming a promotional gift coupon.
              </p>
              
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInputCode}
                  onChange={(e) => setCouponInputCode(e.target.value)}
                  placeholder="Enter coupon code (e.g. VIP100)"
                  className="flex-1 h-11 px-3.5 bg-neutral-950 border border-neutral-800 focus:border-amber-500/40 rounded-xl text-white text-xs uppercase font-mono tracking-wider focus:outline-none placeholder:text-neutral-600"
                />
                <button
                  type="button"
                  onClick={handleClaimCoupon}
                  disabled={isClaimingCoupon}
                  className="px-5 h-11 bg-amber-500 hover:bg-amber-600 disabled:bg-neutral-850 text-black font-extrabold text-xs rounded-xl cursor-pointer transition flex items-center justify-center min-w-[90px] shadow-lg shadow-amber-950/25"
                >
                  {isClaimingCoupon ? (
                    <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></span>
                  ) : (
                    'Redeem'
                  )}
                </button>
              </div>
            </div>

            {/* Dynamic Plans cards */}
            <div className="space-y-3">
              {subscriptionsList.map((plan) => (
                <div
                  key={plan.id}
                  onClick={() => setSelectedPlanId(plan.id!)}
                  className={`p-4 rounded-3xl border cursor-pointer transition ${
                    selectedPlanId === plan.id
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-neutral-800 bg-neutral-900/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-xs text-white">{plan.name}</span>
                    <span className="font-extrabold text-sm text-amber-500">₹{plan.price}</span>
                  </div>
                  <div className="text-[10px] text-neutral-400 font-bold block pb-2">{plan.duration} Days VIP Validity</div>
                  
                  <div className="space-y-1">
                    {plan.features.map((feat, index) => (
                      <div key={index} className="text-[10px] text-neutral-400 flex items-center gap-1.5">
                        <span className="text-emerald-500">•</span> {feat}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Merchant Scan QR Node */}
            <div className="p-5 rounded-3xl bg-neutral-900/60 border border-neutral-800 text-center space-y-4">
              <h3 className="font-extrabold text-xs text-white flex items-center justify-center gap-1.5">
                <QrCode className="w-4 h-4 text-amber-500" /> Pay using Merchant UPI App
              </h3>

              {paymentDetails?.qrCode ? (
                <div className="w-40 h-40 mx-auto bg-white p-2 rounded-2xl flex items-center justify-center border border-neutral-800/20">
                  <img src={paymentDetails.qrCode} className="max-w-full max-h-full object-contain" />
                </div>
              ) : (
                <div className="w-40 h-40 mx-auto bg-neutral-950 border border-dashed border-neutral-800 rounded-2xl flex items-center justify-center text-neutral-500 text-2xl">
                  <QrCode />
                </div>
              )}

              <div className="text-xs space-y-1.5">
                <span className="text-neutral-500 block text-[10px] uppercase font-bold tracking-wider">UPI ID Reference Address</span>
                <span className="font-mono text-xs font-bold text-white bg-neutral-950 px-3 py-1 rounded-lg border border-neutral-800 break-all pointer-events-all select-all">
                  {paymentDetails?.upiId || 'Not Configured yet'}
                </span>
                <span className="text-[10px] text-neutral-400 block font-semibold mt-1">Merchant: {paymentDetails?.upiName || 'Pending'}</span>
              </div>
            </div>

            {/* Proof Upload form */}
            <div className="p-5 rounded-3xl bg-neutral-900/60 border border-neutral-800 space-y-4">
              <h3 className="font-extrabold text-xs text-white pb-2 border-b border-neutral-805">Submit Verification Slip</h3>

              <div className="space-y-1.5 text-xs">
                <label className="font-semibold text-neutral-400">Transaction Reference UTR Number</label>
                <input
                  type="text"
                  value={paymentUtr}
                  onChange={(e) => setPaymentUtr(e.target.value)}
                  placeholder="Digit UTR from Paytm/GPay/PhonePe"
                  className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-sm focus:outline-none"
                />
              </div>

              <div className="space-y-1.5 text-xs">
                <label className="font-semibold text-neutral-400">Payment Screenshot image slip</label>
                <input
                  type="file"
                  id="screenshotFile"
                  accept="image/*"
                  onChange={handleProofUpload}
                  className="hidden"
                />
                
                {paymentScreenshot ? (
                  <div className="relative rounded-2xl border border-neutral-800 bg-neutral-950 p-2 text-center">
                    <img src={paymentScreenshot} className="max-h-40 mx-auto rounded-lg object-contain" />
                    <button
                      type="button"
                      onClick={() => setPaymentScreenshot(null)}
                      className="absolute top-4 right-4 w-7 h-7 bg-red-650 text-white rounded-full flex items-center justify-center"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => document.getElementById('screenshotFile')?.click()}
                    className="w-full h-24 border-2 border-dashed border-neutral-800 hover:border-amber-500/30 rounded-2xl flex flex-col items-center justify-center text-neutral-500 transition cursor-pointer"
                  >
                    <Upload className="w-6 h-6 mb-1 text-neutral-600" />
                    <span className="text-[10px] font-bold">Pick payment screenshot from device</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={submitPaymentReceiptDraft}
                className="w-full h-12 bg-gradient-to-r from-amber-500 to-orange-600 text-white font-extrabold text-xs tracking-wider rounded-xl uppercase hover:opacity-90 cursor-pointer shadow flex items-center justify-center gap-1.5"
              >
                <Send className="w-4 h-4" /> Submit Proof For validation
              </button>
            </div>

            {/* Helpline contact buttons */}
            <div className="space-y-2.5">
              <span className="text-[9px] text-neutral-500 block uppercase font-bold tracking-wider text-center">Need instant support? Chat directly</span>
              <div className="grid grid-cols-2 gap-3 pb-6">
                <a
                  href={paymentDetails?.whatsapp ? `https://wa.me/${paymentDetails.whatsapp.replace(/\D/g, '')}` : '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="h-11 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[11px] flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4.5 h-4.5" /> WhatsApp Help
                </a>
                <a
                  href={paymentDetails?.telegram || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="h-11 bg-blue-500 hover:bg-blue-400 text-white font-bold rounded-xl text-[11px] flex items-center justify-center gap-2"
                >
                  <Send className="w-4.5 h-4.5" /> Telegram Channel
                </a>
              </div>
            </div>
          </div>
        </div>
      )}


      {/* ---------------- 5. PRIVACY POLICY MODAL PAGE ---------------- */}
      {showPolicyPage && (
        <div className="fixed inset-0 z-[140] bg-black overflow-y-auto p-4">
          <div className="max-w-md mx-auto space-y-6">
            <div className="flex items-center gap-3 border-b border-neutral-850 pb-3">
              <button
                onClick={() => setShowPolicyPage(false)}
                className="w-9 h-9 bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-center text-white cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h1 className="text-base font-extrabold text-white">MovieTube Privacy Policy</h1>
            </div>

            <div className="space-y-4 text-xs leading-relaxed text-neutral-400 font-sans">
              <div className="space-y-1.5">
                <h3 className="font-extrabold text-sm text-red-500">1. Data Storage Integrity</h3>
                <p>We process profile identities, credentials, custom names, and proof slips encrypted under Firebase security layers.</p>
              </div>

              <div className="space-y-1.5 animate-pulse">
                <h3 className="font-extrabold text-sm text-red-500">2. Free VIP Coverage exceptions</h3>
                <p>We reserve absolute control of hiding static custom target banners configurations for accounts validated under VIP tiers expiration status logs.</p>
              </div>
            </div>
          </div>
        </div>
      )}


      {/* Dynamic Popups Redirect Ads (triggered after delay) */}
      {showAdPopup && isAdsEligible() && adsSettings?.popupEnabled && adsSettings.popupUrl && (
        <div className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-neutral-900 border border-neutral-850 rounded-3xl p-5 text-center space-y-4.5">
            <div className="w-12 h-12 bg-red-650/10 text-red-500 rounded-full flex items-center justify-center mx-auto text-xl animate-pulse">
              <Star />
            </div>
            <div className="space-y-1">
              <span className="text-[10px] font-black tracking-wider text-red-500 uppercase">Special campaign launch</span>
              <h3 className="text-sm font-bold text-white uppercase">Exclusive Promo Content</h3>
              <p className="text-[11px] text-neutral-400">Unlock special discounts and downloads on partner networks!</p>
            </div>
            
            <div className="grid grid-cols-2 gap-2">
              <a
                href={adsSettings.popupUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => setShowAdPopup(false)}
                className="h-10 bg-red-650 hover:bg-red-500 text-white font-bold rounded-xl text-[10px] uppercase flex items-center justify-center shadow cursor-pointer"
              >
                VISIT LINK
              </a>
              <button
                onClick={() => setShowAdPopup(false)}
                className="h-10 bg-neutral-950 border border-neutral-800 text-neutral-400 font-semibold rounded-xl text-[10px]"
              >
                No, Skip Ad
              </button>
            </div>
          </div>
        </div>
      )}


      {/* Global Toast notifications */}
      {toast && (
        <div className={`fixed top-4 left-4 right-4 p-3 rounded-xl border z-[300] text-center font-bold text-[11px] leading-tight flex items-center justify-center gap-1.5 shadow-2xl animate-pulse ${
          toast.type === 'error'
            ? 'bg-gradient-to-r from-red-650 to-red-800 text-white border-red-500/10'
            : 'bg-emerald-650 text-black border-emerald-500/10'
        }`}>
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4 text-white" /> : <Check className="w-4 h-4 text-black" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* BOTTOM CONTROL NAVIGATION BAR */}
      <nav className={`fixed bottom-0 left-0 right-0 h-18 p-2 z-40 flex items-center justify-center border-t ${
        isDarkMode ? 'bg-[#050505]/95 border-neutral-900/40 backdrop-blur-sm' : 'bg-white/95 border-neutral-200 backdrop-blur-sm shadow'
      }`}>
        <div className={`w-full max-w-sm flex justify-around items-center h-12.5 rounded-2xl border p-1 ${isDarkMode ? 'bg-neutral-950 border-neutral-900/60' : 'bg-neutral-100 border-neutral-250'}`}>
          <button
            onClick={() => {
              setActiveTab('home');
              handleCloseDetails();
            }}
            className={`flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-xl cursor-pointer transition ${
              activeTab === 'home' && !selectedMovie && !selectedSerial
                ? 'bg-red-605/10 text-red-500'
                : 'text-neutral-500 hover:text-neutral-400'
            }`}
          >
            <Film className="w-4.5 h-4.5" />
            <span className="text-[9px] font-black uppercase tracking-wider">Home</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-xl cursor-pointer transition ${
              activeTab === 'settings'
                ? 'bg-red-655/10 text-red-500'
                : 'text-neutral-500 hover:text-neutral-400'
            }`}
          >
            <Settings className="w-4.5 h-4.5" />
            <span className="text-[9px] font-black uppercase tracking-wider">Settings</span>
          </button>

          <button
            onClick={() => setActiveTab('profile')}
            className={`flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-xl cursor-pointer transition ${
              activeTab === 'profile'
                ? 'bg-red-660/10 text-red-500'
                : 'text-neutral-500 hover:text-neutral-400'
            }`}
          >
            <UserIcon className="w-4.5 h-4.5" />
            <span className="text-[9px] font-black uppercase tracking-wider">Profile</span>
          </button>

          <button
            onClick={() => setShowExitModal(true)}
            className="flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-xl cursor-pointer transition text-neutral-500 hover:text-red-500"
          >
            <Power className="w-4.5 h-4.5" />
            <span className="text-[9px] font-black uppercase tracking-wider">Exit</span>
          </button>
        </div>
      </nav>

      {/* Google AdSense placements for free tiers (Bottom Footer) */}
      {isAdsEligible() && adsSettings?.adsenseEnabled && adsSettings?.adsenseShowBottomFooter && (
        <div className="w-full max-w-7xl mx-auto py-6 flex justify-center">
          <AdSenseAd
            client={adsSettings.adsenseClient}
            slot={adsSettings.adsenseSlot}
            rawCode={adsSettings.adsenseCode}
            placementName="bottom-footer"
          />
        </div>
      )}

      {/* ---------------- EXIT CONFIRMATION DIALOG ---------------- */}
      {showExitModal && (
        <div className="fixed inset-0 z-[110] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-3xl bg-neutral-900 border border-neutral-800 overflow-hidden shadow-2xl relative p-5.5 space-y-4 text-center">
            <div className="w-12 h-12 bg-red-650/10 border border-red-500/25 text-red-500 rounded-2xl flex items-center justify-center text-xl mx-auto">
              <Power className="w-6 h-6 animate-pulse" />
            </div>
            
            <div className="space-y-1.5">
              <h3 className="text-sm font-black text-white uppercase tracking-wider">Leave Movie Tube?</h3>
              <p className="text-[11px] text-neutral-400 leading-normal">
                Are you sure you want to exit the application and terminate your streaming session?
              </p>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowExitModal(false);
                  setIsFarewellScreen(true);
                  setTimeout(() => {
                    try {
                      window.close();
                    } catch (e) {
                      console.log("Could not native close window tab:", e);
                    }
                  }, 2500);
                }}
                className="flex-1 h-9.5 bg-red-650 hover:bg-red-600 active:scale-95 text-white font-extrabold text-xs rounded-xl transition cursor-pointer"
              >
                Yes, Exit
              </button>
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="flex-1 h-9.5 bg-neutral-800 hover:bg-neutral-750 active:scale-95 text-neutral-300 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Adsterra background script injections for non-VIP clients */}
      {isAdsEligible() && adsSettings?.adsterraEnabled && (
        <>
          {adsSettings.adsterraPopunderCode && (
            <div className="hidden" data-ad-type="adsterra-popunder">
              <AdsterraRenderer html={adsSettings.adsterraPopunderCode} />
            </div>
          )}
          {adsSettings.adsterraSocialBarCode && (
            <div className="hidden" data-ad-type="adsterra-socialbar">
              <AdsterraRenderer html={adsSettings.adsterraSocialBarCode} />
            </div>
          )}
        </>
      )}

    </div>
  );
};
