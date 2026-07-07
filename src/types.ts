export interface CastMember {
  name: string;
  photo: string;
}

export interface VideoLinks {
  quality1080?: string;
  quality720?: string;
  quality480?: string;
}

export interface SubtitleTrack {
  id: string;
  label: string;
  srclang: string;
  src: string;
}

export interface Movie {
  id?: string;
  tmdbId: string;
  title: string;
  poster: string;
  backdrop: string;
  logo: string;
  year: string;
  rating: string;
  storyline: string;
  trailer: string;
  language: string;
  category: string;
  access: 'free' | 'vip';
  cast: CastMember[];
  streamUrl?: string; // Standard watch/embed URL (optional play link)
  links?: VideoLinks;  // Optional download links
  subtitles?: SubtitleTrack[]; // Pre-configured subtitle tracks from OpenSubtitles
  createdAt: number;
  updatedAt?: number;
}

export interface Episode {
  episodeNumber: number;
  title: string;
  overview?: string;
  airDate?: string;
  streamUrl?: string; // Episode play/stream URL
  links?: VideoLinks;  // Episode optional download links
  introStart?: number; // Start of intro in seconds
  introEnd?: number;   // End of intro in seconds
}

export interface Season {
  seasonNumber: number;
  episodes: Episode[];
}

export interface Serial {
  id?: string;
  tmdbId: string;
  title: string;
  poster: string;
  backdrop: string;
  logo: string;
  year: string;
  rating: string;
  storyline: string;
  trailer: string;
  language: string;
  category: string;
  access: 'free' | 'vip';
  cast: CastMember[];
  seasons?: Season[];
  createdAt: number;
  updatedAt?: number;
}

export interface AdSettings {
  bannerEnabled: boolean;
  bannerImageUrl: string;
  bannerTargetUrl: string;
  popupEnabled: boolean;
  popupUrl: string;
  popupDelay: number;
  admobEnabled: boolean;
  admobBannerId: string;
  admobInterstitialId: string;
  admobPublisherId?: string;
  adsterraEnabled?: boolean;
  adsterraDirectLink?: string;
  adsterraScriptSnippet?: string;
  adsterraSmartLink?: string;
  adsterraPopunderCode?: string;
  adsterraNativeBannerCode?: string;
  adsterraSocialBarCode?: string;
  // Google AdSense settings
  adsenseEnabled?: boolean;
  adsenseClient?: string;
  adsenseSlot?: string;
  adsenseCode?: string;
  adsenseShowTopHeader?: boolean;
  adsenseShowAbovePlayer?: boolean;
  adsenseShowBelowPlayer?: boolean;
  adsenseShowSearchOverlay?: boolean;
  adsenseShowBottomFooter?: boolean;
  adsenseFormat?: 'display' | 'in-feed' | 'in-article' | 'multiplex';
}

export interface UPIPaymentDetails {
  qrCode?: string;
  upiId: string;
  upiName: string;
  whatsapp: string;
  telegram: string;
  email: string;
}

export interface Category {
  id?: string;
  name: string;
  createdAt: number;
}

export interface SubscriptionPlan {
  id?: string;
  name: string;
  price: number;
  duration: number;
  features: string[];
  createdAt: number;
}

export interface User {
  id: string;
  name?: string;
  email?: string;
  profileImage?: string;
  isVip: boolean;
  vipPlan?: string;
  vipExpiry?: number;
  vipStartDate?: number;
  createdAt: number;
  isBanned?: boolean;
  isAdmin?: boolean;
}

export interface PaymentRequest {
  id?: string;
  userId: string;
  subscriptionId: string;
  screenshot?: string;
  utrNumber: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: number;
  approvedAt?: number;
  rejectedAt?: number;
}

export interface CouponClaim {
  userId: string;
  userName: string;
  userEmail: string;
  claimedAt: number;
}

export interface Coupon {
  id?: string;
  code: string;
  days: number;
  maxClaims: number;
  claimsCount: number;
  createdAt: number;
  claims?: Record<string, CouponClaim>;
}

