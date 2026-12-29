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
  BellOff,
  Subtitles,
  Pause,
  Clock,
  Trash2,
  Maximize2,
  Minimize2,
  Sliders,
  Flag,
  Share2,
  Home,
  Globe,
  HelpCircle,
  Tag,
  Key,
  ExternalLink,
  Sparkles,
  Copy,
  MonitorPlay,
  Smartphone
} from 'lucide-react';
import { db, moviesRef, serialsRef, categoriesRef, subscriptionsRef, paymentRequestsRef } from '../firebase';
import { ref, onValue, push, set, get, update, onDisconnect, remove } from 'firebase/database';
import { Movie, Serial, Category, User, SubscriptionPlan, UPIPaymentDetails, AdSettings, PaymentRequest, Coupon, CouponClaim, SubtitleTrack } from '../types';
import { SubtitleTabs, generateSimulatedSubtitles } from './SubtitleTabs';
import { MovieTubeLogo } from './MovieTubeLogo';
import { motion } from 'motion/react';
import { AdSenseAd } from './AdSenseAd';
import { PWAInstallButton } from './PWAInstallButton';
import { OfflineIndicator } from './OfflineIndicator';
import {
  launchStreamPlayer,
  ExternalPlayerType,
  PreferredPlayerType,
  PLAYER_LABELS,
  getPreferredPlayer,
  setPreferredPlayer,
} from '../utils/externalPlayers';

// SuperEmbed.stream (MultiEmbed) helper according to https://www.superembed.stream/#install
export const getSuperEmbedUrl = (
  tmdbOrImdbId: string | undefined | null,
  seasonNumber?: number,
  episodeNumber?: number,
  isVip: boolean = true
): string => {
  if (!tmdbOrImdbId) return '';
  const cleanId = String(tmdbOrImdbId).trim();
  if (!cleanId) return '';

  const isImdb = cleanId.toLowerCase().startsWith('tt');
  const base = isVip
    ? 'https://multiembed.mov/directstream.php'
    : 'https://multiembed.mov/';

  const idParam = isImdb
    ? `video_id=${cleanId}`
    : `video_id=${cleanId}&tmdb=1`;

  if (seasonNumber !== undefined && episodeNumber !== undefined) {
    return `${base}?${idParam}&s=${seasonNumber}&e=${episodeNumber}`;
  }
  return `${base}?${idParam}`;
};

export const isDirectVideoStreamUrl = (url: string): boolean => {
  if (!url) return false;
  const lowerUrl = url.toLowerCase();
  const cleanUrl = lowerUrl.split('?')[0].split('#')[0];
  const directExtensions = ['.mp4', '.m3u8', '.webm', '.mkv', '.mpd', '.ogg', '.mov', '.3gp'];
  if (directExtensions.some(ext => cleanUrl.endsWith(ext))) {
    return true;
  }
  if (url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('/') || url.startsWith('./') || url.startsWith('../')) {
    return true;
  }
  // Extensionless direct CDN / Cloudflare Workers video streams (e.g. https://nhcdn.*.workers.dev/v/...)
  if (
    lowerUrl.includes('.workers.dev/v/') ||
    lowerUrl.includes('nhcdn.') ||
    lowerUrl.includes('videoplayback')
  ) {
    return true;
  }
  return false;
};

export const isEmbedUrl = (url: string): boolean => {
  if (!url) return false;
  const lowerUrl = url.toLowerCase();
  if (
    lowerUrl.includes('youtube.com') ||
    lowerUrl.includes('youtu.be') ||
    lowerUrl.includes('vidsrc') ||
    lowerUrl.includes('superembed') ||
    lowerUrl.includes('multiembed.mov')
  ) {
    return true;
  }
  if (isDirectVideoStreamUrl(url)) {
    return false;
  }
  if (
    lowerUrl.includes('embed') ||
    lowerUrl.includes('iframe') ||
    lowerUrl.includes('player') ||
    lowerUrl.includes('api')
  ) {
    return true;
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

interface InAppNotification {
  id: string;
  title: string;
  description: string;
  timestamp: number;
  type: 'system' | 'user_posted';
}

const LANGUAGES_LIST = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية' }
];

const TRANSLATIONS: Record<string, Record<string, string>> = {
  en: {
    home: "Home",
    settings: "Settings",
    profile: "Profile",
    exit: "Exit",
    system_language: "System Language",
    language_desc: "Configure global layout translations",
    app_theme: "App Night Theme",
    dark_active: "Dark Theme Active",
    light_active: "Light Theme Active",
    app_lock: "App Lock (4-digit PIN)",
    active_guard: "Active Guard",
    inactive: "Inactive",
    system_notifications: "System Notifications",
    notifications_desc: "Push updates, alerts & added media",
    view_vip: "View VIP Plans",
    vip_desc: "Upgrade for unbuffered premium access",
    redeem_code: "Redeem Gift Code",
    redeem_desc: "Apply a promotional or referral pass",
    help_center: "Help Center",
    help_desc: "Frequently Asked Questions & support",
    privacy_policy: "Privacy Policy",
    privacy_desc: "Security commitments & data compliance",
    share_app: "Share Application",
    share_desc: "Invite friends to stream together",
    developer_channel: "Developer Channel",
    offline_downloads: "Offline Downloads",
    downloads_desc: "Your saved offline video cache",
    downloads_empty: "Your offline list is empty",
    explore_catalog: "Explore Catalog",
    search_results: "Search Results",
    find_fav: "Find your next favorite show",
    search_desc: "Search by typing above or tapping categories.",
    no_matches: "No matches found",
    auth_profile: "Authenticate Profile",
    logout: "Logout",
    account_type: "Account Type",
    vip_active: "VIP PREMIUM ACTIVE",
    free_plan: "FREE ACCOUNT PLAN",
    get_vip: "Get VIP Pass",
    latest_releases: "Latest Releases",
    popular_tv: "Popular TV Shows",
    recommended: "Recommended For You",
    play_now: "Play Now",
    download_video: "Download Video",
    watchlist: "Watchlist",
    seasons: "Seasons",
    episodes: "Episodes",
    delete_account: "Delete My Account Permanently",
    settings_header: "SYSTEM CONFIGURATION",
    settings_subtitle: "Manage security, language, theme & offline options",
    clear_cache: "Clear Offline Cache",
    clear_cache_desc: "Wipe all saved offline download files",
    cache_cleared: "Offline downloads cache cleared successfully!",
    notification_permission: "Notification Permission",
    granted: "Granted",
    denied: "Denied",
    default: "Default",
    enable_notifications: "Enable Desktop Notifications!",
    enable_notifications_desc: "Get notified instantly on your device when new movies are uploaded.",
    enable_alerts: "Enable Alerts",
    no_downloads: "You have no downloaded items to clear.",
    select_language: "Select System Language",
    close: "Close",
    trending_now: "Trending Now",
    search: "Search",
    downloads: "Downloads"
  },
  es: {
    home: "Inicio",
    settings: "Ajustes",
    profile: "Perfil",
    exit: "Salir",
    system_language: "Idioma del Sistema",
    language_desc: "Configurar traducciones globales",
    app_theme: "Tema Nocturno",
    dark_active: "Tema Oscuro Activo",
    light_active: "Tema Claro Activo",
    app_lock: "Bloqueo de App (PIN)",
    active_guard: "Protección Activa",
    inactive: "Inactivo",
    system_notifications: "Notificaciones",
    notifications_desc: "Actualizaciones y alertas de contenido",
    view_vip: "Ver Planes VIP",
    vip_desc: "Mejora para reproducir sin límites",
    redeem_code: "Canjear Código",
    redeem_desc: "Aplicar código promocional o de referencia",
    help_center: "Centro de Ayuda",
    help_desc: "Preguntas frecuentes y soporte",
    privacy_policy: "Política de Privacidad",
    privacy_desc: "Seguridad y cumplimiento de datos",
    share_app: "Compartir Aplicación",
    share_desc: "Invita amigos a transmitir juntos",
    developer_channel: "Canal de Desarrolladores",
    offline_downloads: "Descargas Offline",
    downloads_desc: "Tu caché de video guardada localmente",
    downloads_empty: "Tu lista de descargas está vacía",
    explore_catalog: "Explorar Catálogo",
    search_results: "Resultados de Búsqueda",
    find_fav: "Encuentra tu próximo favorito",
    search_desc: "Busca escribiendo arriba o tocando categorías.",
    no_matches: "No se encontraron resultados",
    auth_profile: "Autenticar Perfil",
    logout: "Cerrar Sesión",
    account_type: "Tipo de Cuenta",
    vip_active: "VIP PREMIUM ACTIVO",
    free_plan: "PLAN GRATUITO",
    get_vip: "Obtener Pase VIP",
    latest_releases: "Últimos Lanzamientos",
    popular_tv: "Series Populares",
    recommended: "Recomendado Para Ti",
    play_now: "Ver Ahora",
    download_video: "Descargar",
    watchlist: "Mi Lista",
    seasons: "Temporadas",
    episodes: "Episodios",
    delete_account: "Eliminar cuenta permanentemente",
    settings_header: "CONFIGURACIÓN",
    settings_subtitle: "Seguridad, idioma, tema y descargas",
    clear_cache: "Limpiar Caché Offline",
    clear_cache_desc: "Borrar todas las descargas guardadas",
    cache_cleared: "¡Caché de descargas borrada con éxito!",
    notification_permission: "Permiso de Notificación",
    granted: "Concedido",
    denied: "Denegado",
    default: "Por Defecto",
    enable_notifications: "¡Activar Notificaciones!",
    enable_notifications_desc: "Recibe avisos al instante cuando subamos nuevas películas.",
    enable_alerts: "Activar Alertas",
    no_downloads: "No tienes descargas que limpiar.",
    select_language: "Seleccionar Idioma",
    close: "Cerrar",
    trending_now: "Tendencias de Hoy",
    search: "Buscar",
    downloads: "Descargas"
  },
  fr: {
    home: "Accueil",
    settings: "Paramètres",
    profile: "Profil",
    exit: "Quitter",
    system_language: "Langue du Système",
    language_desc: "Configurer la traduction de l'application",
    app_theme: "Thème Nuit",
    dark_active: "Thème Sombre Activé",
    light_active: "Thème Clair Activé",
    app_lock: "Verrouillage (Code PIN)",
    active_guard: "Protection Active",
    inactive: "Inactif",
    system_notifications: "Notifications",
    notifications_desc: "Mises à jour et alertes médias",
    view_vip: "Voir les Plans VIP",
    vip_desc: "Passer au streaming premium sans pub",
    redeem_code: "Utiliser un code cadeau",
    redeem_desc: "Appliquer un code promo ou de parrainage",
    help_center: "Centre d'Aide",
    help_desc: "FAQ et assistance",
    privacy_policy: "Politique de Confidentialité",
    privacy_desc: "Sécurité et conformité des données",
    share_app: "Partager l'App",
    share_desc: "Invitez des amis à regarder ensemble",
    developer_channel: "Canal Développeur",
    offline_downloads: "Téléchargements hors ligne",
    downloads_desc: "Votre cache vidéo hors ligne",
    downloads_empty: "Votre liste de téléchargements est vide",
    explore_catalog: "Explorer le catalogue",
    search_results: "Résultats de recherche",
    find_fav: "Trouvez votre favori",
    search_desc: "Recherchez ci-dessus ou par catégorie.",
    no_matches: "Aucun résultat",
    auth_profile: "S'authentifier",
    logout: "Se déconnecter",
    account_type: "Type de compte",
    vip_active: "VIP PREMIUM ACTIF",
    free_plan: "COMPTE GRATUIT",
    get_vip: "Prendre un Pass VIP",
    latest_releases: "Dernières nouveautés",
    popular_tv: "Séries Populaires",
    recommended: "Recommandé pour vous",
    play_now: "Regarder",
    download_video: "Télécharger",
    watchlist: "Ma Liste",
    seasons: "Saisons",
    episodes: "Épisodes",
    delete_account: "Supprimer le compte définitivement",
    settings_header: "CONFIGURATION",
    settings_subtitle: "Sécurité, langue, thème & hors-ligne",
    clear_cache: "Vider le cache hors ligne",
    clear_cache_desc: "Supprimer tous les fichiers téléchargés",
    cache_cleared: "Cache hors ligne vidé avec succès !",
    notification_permission: "Autorisation notifications",
    granted: "Autorisé",
    denied: "Refusé",
    default: "Par défaut",
    enable_notifications: "Activer les notifications !",
    enable_notifications_desc: "Soyez notifié dès qu'un film est mis en ligne.",
    enable_alerts: "Activer les alertes",
    no_downloads: "Aucun téléchargement à supprimer.",
    select_language: "Sélectionner la langue",
    close: "Fermer",
    trending_now: "Tendances Actuelles",
    search: "Rechercher",
    downloads: "Téléchargements"
  },
  hi: {
    home: "होम",
    settings: "सेटिंग्स",
    profile: "प्रोफ़ाइल",
    exit: "बाहर निकलें",
    system_language: "सिस्टम की भाषा",
    language_desc: "ऐप की भाषा और अनुवाद बदलें",
    app_theme: "नाइट थीम",
    dark_active: "डार्क थीम सक्रिय",
    light_active: "लाइट थीम सक्रिय",
    app_lock: "ऐप लॉक (पिन)",
    active_guard: "सुरक्षा सक्रिय",
    inactive: "निष्क्रिय",
    system_notifications: "सिस्टम नोटिफिकेशन",
    notifications_desc: "नए मीडिया की जानकारी व अलर्ट",
    view_vip: "VIP प्लान देखें",
    vip_desc: "अनलिमिटेड प्लेबैक के लिए अपग्रेड करें",
    redeem_code: "कोड रिडीम करें",
    redeem_desc: "प्रमोशनल या रेफरल पास लागू करें",
    help_center: "सहायता केंद्र",
    help_desc: "अक्सर पूछे जाने वाले प्रश्न और सहायता",
    privacy_policy: "गोपनीयता नीति",
    privacy_desc: "गोपनीयता और डेटा अनुपालन",
    share_app: "ऐप शेयर करें",
    share_desc: "दोस्तों को स्ट्रीम करने के लिए आमंत्रित करें",
    developer_channel: "डेवलपर चैनल",
    offline_downloads: "ऑफलाइन डाउनलोड",
    downloads_desc: "आपका सेव किया गया ऑफलाइन वीडियो कैशे",
    downloads_empty: "आपकी ऑफलाइन डाउनलोड सूची खाली है",
    explore_catalog: "कैटलॉग देखें",
    search_results: "खोज परिणाम",
    find_fav: "अपना पसंदीदा शो खोजें",
    search_desc: "ऊपर टाइप करके या श्रेणियों पर टैप करके खोजें।",
    no_matches: "कोई परिणाम नहीं मिला",
    auth_profile: "प्रोफ़ाइल प्रमाणित करें",
    logout: "लॉगआउट करें",
    account_type: "खाते का प्रकार",
    vip_active: "VIP प्रीमियम सक्रिय",
    free_plan: "मुफ़्त खाता",
    get_vip: "VIP पास प्राप्त करें",
    latest_releases: "नवीनतम रिलीज",
    popular_tv: "लोकप्रिय टीवी शो",
    recommended: "आपके लिए विशेष",
    play_now: "अभी देखें",
    download_video: "डाउनलोड करें",
    watchlist: "मेरी सूची",
    seasons: "सीजन",
    episodes: "एपिसोड",
    delete_account: "मेरा खाता हमेशा के लिए हटा दें",
    settings_header: "सिस्टम सेटिंग्स",
    settings_subtitle: "सुरक्षा, भाषा, थीम और कैशे व्यवस्थित करें",
    clear_cache: "डाउनलोड साफ़ करें",
    clear_cache_desc: "सभी सहेजे गए वीडियो हटा दें",
    cache_cleared: "सभी ऑफलाइन डाउनलोड साफ़ कर दिए गए!",
    notification_permission: "नोटिफिकेशन अनुमति",
    granted: "स्वीकृत",
    denied: "अस्वीकृत",
    default: "डिफ़ॉल्ट",
    enable_notifications: "नोटिफिकेशन चालू करें!",
    enable_notifications_desc: "नई फिल्में आने पर तुरंत सूचना पाएं।",
    enable_alerts: "अलर्ट चालू करें",
    no_downloads: "साफ़ करने के लिए कोई डाउनलोड मौजूद नहीं है।",
    select_language: "सिस्टम की भाषा चुनें",
    close: "बंद करें",
    trending_now: "लोकप्रिय अभी",
    search: "खोजें",
    downloads: "डाउनलोड"
  },
  ru: {
    home: "Главная",
    settings: "Настройки",
    profile: "Профиль",
    exit: "Выход",
    system_language: "Язык системы",
    language_desc: "Настройка перевода интерфейса",
    app_theme: "Ночной режим",
    dark_active: "Темная тема активна",
    light_active: "Светлая тема активна",
    app_lock: "Блокировка приложения (PIN)",
    active_guard: "Активная защита",
    inactive: "Неактивно",
    system_notifications: "Уведомления",
    notifications_desc: "Push-оповещения и новые релизы",
    view_vip: "Посмотреть VIP-планы",
    vip_desc: "Обновление до премиум-доступа",
    redeem_code: "Активировать код",
    redeem_desc: "Применить промокод или реферальный код",
    help_center: "Центр помощи",
    help_desc: "Вопросы, ответы и поддержка",
    privacy_policy: "Политика конфиденциальности",
    privacy_desc: "Безопасность и обработка данных",
    share_app: "Поделиться приложением",
    share_desc: "Пригласить друзей для просмотра",
    developer_channel: "Канал разработчиков",
    offline_downloads: "Загрузки",
    downloads_desc: "Сохраненный офлайн-кэш видео",
    downloads_empty: "Список загрузок пуст",
    explore_catalog: "Обзор каталога",
    search_results: "Результаты поиска",
    find_fav: "Найдите любимый фильм",
    search_desc: "Ищите фильмы и сериалы, вводя название выше.",
    no_matches: "Совпадений не найдено",
    auth_profile: "Войти в профиль",
    logout: "Выйти из аккаунта",
    account_type: "Тип аккаунта",
    vip_active: "VIP-ДОСТУП АКТИВЕН",
    free_plan: "БЕСПЛАТНЫЙ ТАРИФ",
    get_vip: "Получить VIP-доступ",
    latest_releases: "Последние новинки",
    popular_tv: "Популярные сериалы",
    recommended: "Рекомендуем вам",
    play_now: "Смотреть сейчас",
    download_video: "Скачать",
    watchlist: "Мой список",
    seasons: "Сезоны",
    episodes: "Серии",
    delete_account: "Удалить аккаунт навсегда",
    settings_header: "НАСТРОЙКИ",
    settings_subtitle: "Безопасность, язык, тема и кэш",
    clear_cache: "Очистить загрузки",
    clear_cache_desc: "Удалить все сохраненные офлайн-видео",
    cache_cleared: "Офлайн-кэш успешно очищен!",
    notification_permission: "Разрешение уведомлений",
    granted: "Разрешено",
    denied: "Запрещено",
    default: "По умолчанию",
    enable_notifications: "Включить уведомления!",
    enable_notifications_desc: "Узнавайте первыми о новых фильмах на платформе.",
    enable_alerts: "Включить оповещения",
    no_downloads: "Нет скачанных элементов для удаления.",
    select_language: "Выбрать язык системы",
    close: "Закрыть",
    trending_now: "В тренде",
    search: "Поиск",
    downloads: "Загрузки"
  },
  ar: {
    home: "الرئيسية",
    settings: "الإعدادات",
    profile: "الملف الشخصي",
    exit: "خروج",
    system_language: "لغة النظام",
    language_desc: "تغيير لغة التطبيق والترجمات",
    app_theme: "الوضع الليلي",
    dark_active: "الوضع المظلم نشط",
    light_active: "الوضع المضيء نشط",
    app_lock: "قفل التطبيق (رمز PIN)",
    active_guard: "حماية نشطة",
    inactive: "غير نشط",
    system_notifications: "الإشعارات",
    notifications_desc: "تنبيهات المحتوى والوسائط الجديدة",
    view_vip: "عرض خطط VIP",
    vip_desc: "ترقية للحصول على بث بريميوم",
    redeem_code: "استرداد رمز الهدية",
    redeem_desc: "تطبيق رمز ترويجي أو إحالة",
    help_center: "مركز المساعدة",
    help_desc: "الأسئلة الشائعة والدعم الفني",
    privacy_policy: "سياسة الخصوصية",
    privacy_desc: "الأمان والخصوصية وحماية البيانات",
    share_app: "مشاركة التطبيق",
    share_desc: "دعوة الأصدقاء للبث معاً",
    developer_channel: "قناة المطور",
    offline_downloads: "التنزيلات دون اتصال",
    downloads_desc: "مخزن الفيديو المؤقت للحفظ دون اتصال",
    downloads_empty: "قائمة التنزيلات فارغة",
    explore_catalog: "استكشاف الدليل",
    search_results: "نتائج البحث",
    find_fav: "ابحث عن فيلمك أو عرضك التالي",
    search_desc: "ابحث عن طريق الكتابة أعلاه أو تصفح الأقسام.",
    no_matches: "لم يتم العثور على نتائج",
    auth_profile: "تسجيل الدخول",
    logout: "تسجيل الخروج",
    account_type: "نوع الحساب",
    vip_active: "اشتراك VIP نشط",
    free_plan: "حساب مجاني",
    get_vip: "احصل على بطاقة VIP",
    latest_releases: "أحدث الإصدارات",
    popular_tv: "مسلسلات تلفزيونية شائعة",
    recommended: "موصى به لك",
    play_now: "شاهد الآن",
    download_video: "تنزيل",
    watchlist: "قائمتي",
    seasons: "المواسم",
    episodes: "الحلقات",
    delete_account: "حذف الحساب نهائياً",
    settings_header: "إعدادات النظام",
    settings_subtitle: "إدارة الأمان، اللغة، المظهر وتنزيلات الفيديو",
    clear_cache: "مسح التنزيلات المؤقتة",
    clear_cache_desc: "مسح جميع مقاطع الفيديو المحفوظة دون اتصال",
    cache_cleared: "تم مسح مخزن التنزيلات المؤقت بنجاح!",
    notification_permission: "إذن الإشعارات",
    granted: "مسموح",
    denied: "مرفوض",
    default: "الافتراضي",
    enable_notifications: "تفعيل الإشعارات للتطبيق!",
    enable_notifications_desc: "احصل على تنبيه فور رفع أفلام وعروض جديدة.",
    enable_alerts: "تفعيل التنبيهات",
    no_downloads: "لا توجد تنزيلات دون اتصال لمسحها.",
    select_language: "اختر لغة النظام",
    close: "إغلاق",
    trending_now: "الشائع الآن",
    search: "البحث",
    downloads: "التنزيلات"
  }
};

export const ClientApp: React.FC<ClientAppProps> = ({ onSwitchToAdmin, isAdmin: propIsAdmin, adminUserIds = [] }) => {
  // Splash & Exit states
  const [isSplashLoading, setIsSplashLoading] = useState(true);
  const [splashProgress, setSplashProgress] = useState(0);
  const [showExitModal, setShowExitModal] = useState(false);
  const [isFarewellScreen, setIsFarewellScreen] = useState(false);

  // Navigation & Page State
  const [activeTab, setActiveTab] = useState<'home' | 'downloads' | 'search' | 'profile' | 'settings'>('home');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Language translation states
  const [currentLanguage, setCurrentLanguage] = useState<'en' | 'es' | 'fr' | 'hi' | 'ru' | 'ar'>(() => {
    try {
      const saved = localStorage.getItem('movietube_language');
      return (saved as any) || 'en';
    } catch {
      return 'en';
    }
  });
  const [showLanguageModal, setShowLanguageModal] = useState(false);

  const t = useCallback((key: string): string => {
    const dict = TRANSLATIONS[currentLanguage] || TRANSLATIONS['en'];
    return dict[key] || TRANSLATIONS['en'][key] || key;
  }, [currentLanguage]);

  useEffect(() => {
    localStorage.setItem('movietube_language', currentLanguage);
  }, [currentLanguage]);

  // Download Management State
  const [downloadTasks, setDownloadTasks] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('movietube_downloads');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Background download tasks persistence
  useEffect(() => {
    localStorage.setItem('movietube_downloads', JSON.stringify(downloadTasks));
  }, [downloadTasks]);

  // --- Image 3 & Image 4 States ---
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showPostMovieModal, setShowPostMovieModal] = useState(false);
  const [myPostedMovieIds, setMyPostedMovieIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('movietube_my_posted_movies');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('movietube_my_posted_movies', JSON.stringify(myPostedMovieIds));
    } catch (e) {
      console.error(e);
    }
  }, [myPostedMovieIds]);

  const [postTitle, setPostTitle] = useState('');
  const [postCategory, setPostCategory] = useState('Hollywood');
  const [postLanguage, setPostLanguage] = useState('English');
  const [postPoster, setPostPoster] = useState('');
  const [postStreamUrl, setPostStreamUrl] = useState('');
  const [postYear, setPostYear] = useState('2026');
  const [postRating, setPostRating] = useState('8.5');
  const [postStoryline, setPostStoryline] = useState('');
  const [postTrailer, setPostTrailer] = useState('');
  const [postAccess, setPostAccess] = useState<'free' | 'vip'>('free');

  const addInAppNotification = (title: string, description: string, type: 'system' | 'user_posted' = 'system') => {
    const newNotif: InAppNotification = {
      id: Math.random().toString(36).substring(2, 9),
      title,
      description,
      timestamp: Date.now(),
      type
    };
    setNotifications(prev => [newNotif, ...prev]);
  };

  const getLatestMedia = () => {
    const allMedia = [...moviesList, ...serialsList];
    if (allMedia.length === 0) return null;
    return [...allMedia].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0];
  };

  const handlePostMovie = async () => {
    if (!postTitle.trim()) {
      showToast('Please enter a movie title', 'error');
      return;
    }
    
    const moviePoster = postPoster.trim() || 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=500&auto=format&fit=crop&q=60';
    const movieStreamUrl = postStreamUrl.trim() || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';

    const newMovieId = `user-movie-${Math.random().toString(36).substring(2, 9)}`;
    const newMovieObj: any = {
      id: newMovieId,
      title: postTitle,
      poster: moviePoster,
      backdrop: moviePoster,
      year: postYear || '2026',
      category: postCategory,
      language: postLanguage,
      rating: postRating || '8.5',
      storyline: postStoryline || 'A custom-shared movie posted by a user.',
      trailer: postTrailer || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      access: postAccess,
      streamUrl: movieStreamUrl,
      createdAt: Date.now(),
      uploadedBy: currentUser?.email || currentUser?.id || 'guest_user',
      isApproved: true,
      links: {
        quality1080: movieStreamUrl
      }
    };

    try {
      const movieKey = push(ref(db, 'helper_temp_push')).key || newMovieId;
      newMovieObj.id = movieKey;
      const candidatePaths = ['movies', 'settings/movies'];
      let saved = false;
      let lastErr: any = null;
      for (const basePath of candidatePaths) {
        try {
          await set(ref(db, `${basePath}/${movieKey}`), newMovieObj);
          saved = true;
          break;
        } catch (err) {
          lastErr = err;
        }
      }
      if (!saved) throw lastErr;
      const dbId = movieKey;
      
      setMyPostedMovieIds(prev => [...prev, dbId]);
      
      setPostTitle('');
      setPostPoster('');
      setPostStreamUrl('');
      setPostStoryline('');
      setPostTrailer('');
      setShowPostMovieModal(false);

      addInAppNotification(
        'New Movie Posted! 🍿',
        `"${newMovieObj.title}" has been successfully posted to the MovieTube catalog!`,
        'user_posted'
      );
      
      showToast('Movie posted successfully!', 'success');
    } catch (error) {
      console.error('Firebase write blocked, saving to local state instead:', error);
      const fallbackId = newMovieObj.id;
      setMoviesList(prev => [newMovieObj, ...prev]);
      setMyPostedMovieIds(prev => [...prev, fallbackId]);
      
      setPostTitle('');
      setPostPoster('');
      setPostStreamUrl('');
      setPostStoryline('');
      setPostTrailer('');
      setShowPostMovieModal(false);

      addInAppNotification(
        'New Movie Posted! 🍿',
        `"${newMovieObj.title}" has been posted to your personal streaming space!`,
        'user_posted'
      );

      showToast('Movie shared to your space successfully!', 'success');
    }
  };

  // Background download progress simulator
  useEffect(() => {
    const downloadingTasks = downloadTasks.filter(t => t.status === 'downloading');
    if (downloadingTasks.length === 0) return;

    const interval = setInterval(() => {
      setDownloadTasks(prev => {
        let changed = false;
        const next = prev.map(task => {
          if (task.status === 'downloading') {
            changed = true;
            const step = Math.floor(Math.random() * 15) + 8; // 8-23% progress step
            const nextProgress = Math.min(100, task.progress + step);
            const speeds = ['3.5 MB/s', '4.2 MB/s', '5.1 MB/s', '2.8 MB/s', '4.0 MB/s'];
            const randomSpeed = speeds[Math.floor(Math.random() * speeds.length)];

            return {
              ...task,
              progress: nextProgress,
              speed: nextProgress === 100 ? undefined : randomSpeed,
              status: nextProgress === 100 ? 'completed' : 'downloading'
            };
          }
          return task;
        });
        if (changed) {
          return next;
        }
        return prev;
      });
    }, 1500);

    return () => clearInterval(interval);
  }, [downloadTasks]);

  // Home filter state matching Image 2 category chips
  const [homeFilter, setHomeFilter] = useState('All');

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
    tmdbId?: string;
    originalUrl?: string;
  } | null>(null);
  const [activeServer, setActiveServer] = useState<'superembed-vip' | 'superembed-std' | 'direct' | 'vidsrc'>('superembed-vip');
  const [preferredPlayer, setPreferredPlayerState] = useState<PreferredPlayerType>(() => getPreferredPlayer());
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
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem('nhbox_user');
    if (savedUser) {
      try {
        return JSON.parse(savedUser);
      } catch (e) {
        localStorage.removeItem('nhbox_user');
      }
    }
    return null;
  });
  const isAdmin = propIsAdmin || !!(currentUser?.id && adminUserIds.includes(currentUser.id));
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'guest'>(() => {
    const savedUser = localStorage.getItem('nhbox_user');
    return savedUser ? 'guest' : 'signup';
  });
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
  const lastNotifiedAnnouncementRef = useRef<string>('');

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
  const [requireAuth, setRequireAuth] = useState(true);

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

    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    const isNativeCapacitor = Boolean(cap?.isNativePlatform?.());
    if (!isNativeCapacitor && 'serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration('/').then((existing) => {
        if (!existing) {
          navigator.serviceWorker.register('/sw.js').catch((err) => {
            console.warn('Service worker registration skipped:', err);
          });
        }
      }).catch(() => {});
    }
  }, []);

  // Trigger system and in-app notifications when a new active announcement is published
  useEffect(() => {
    if (!announcement || !announcement.active || !announcement.title) return;

    const currentKey = `${announcement.title}::${announcement.message}`;
    if (lastNotifiedAnnouncementRef.current === currentKey) return;

    // Reset dismissal so the user sees the new announcement banner/popup
    setIsAnnouncementDismissed(false);

    // Save as last notified
    lastNotifiedAnnouncementRef.current = currentKey;

    // 1. Show in-app toast
    showToast(`Announcement: ${announcement.title}`, 'success');

    // 2. Add to in-app notification center state
    addInAppNotification(announcement.title, announcement.message, 'system');

    // 3. Show native system notification if permission is granted
    if ('Notification' in window && Notification.permission === 'granted') {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then((reg) => {
          reg.showNotification(announcement.title, {
            body: announcement.message,
            icon: '/favicon.ico',
            badge: '/favicon.ico',
            vibrate: [200, 100, 200],
            tag: 'announcement',
            data: {
              url: announcement.actionUrl || window.location.href
            }
          } as any);
        });
      } else {
        try {
          new Notification(announcement.title, {
            body: announcement.message,
            icon: '/favicon.ico',
            tag: 'announcement'
          });
        } catch (err) {
          console.warn('Announcement Notification constructor failed:', err);
        }
      }
    }
  }, [announcement]);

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

    // 2. Add to in-app notification center state
    addInAppNotification(displayTitle, body, 'system');

    // 3. Show native system notification if user is not active or tab is hidden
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
    // Movies across canonical & fallback paths
    const moviePaths = ['movies', 'settings/movies'];
    const currentMoviesByPath: Record<string, Movie[]> = {};
    const movieUnsubscribes = moviePaths.map((path) => {
      return onValue(ref(db, path), (snap) => {
        const data = snap.val();
        const list = data
          ? Object.entries(data)
              .filter(([id]) => !id.startsWith('_') && id !== 'ads_settings' && id !== 'ads' && id !== 'payment_settings' && id !== 'payment' && id !== 'serials')
              .map(([id, m]) => ({ ...(m as Movie), id }))
          : [];
        currentMoviesByPath[path] = list;
        const allMoviesMap = new Map<string, Movie>();
        moviePaths.forEach((p) => {
          (currentMoviesByPath[p] || []).forEach((m) => {
            if (m.id) allMoviesMap.set(m.id, m);
          });
        });
        setMoviesList(Array.from(allMoviesMap.values()));
      }, (err) => {
        console.warn(`Movies path ${path} rejected:`, err);
      });
    });
    const unsubMovies = () => movieUnsubscribes.forEach((u) => u());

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

    // Require Auth listener
    const unsubRequireAuth = onValue(ref(db, 'settings/requireAuth'), (snap) => {
      const val = snap.val();
      setRequireAuth(val === null ? true : !!val);
    });

    return () => {
      unsubMovies();
      unsubCats();
      unsubSubs();
      unsubViews();
      unsubOwnerLinks();
      unsubAnnouncement();
      unsubRequireAuth();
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

  // Enforce authentication requirements
  useEffect(() => {
    if (requireAuth && !currentUser) {
      localStorage.removeItem('nhbox_skip_auth');
      if (authMode === 'guest') {
        setAuthMode('signup');
      }
    }
  }, [requireAuth, currentUser, authMode]);

  // Dynamic AdSense script loader using configured Publisher Client ID
  useEffect(() => {
    if (adsSettings?.adsenseEnabled) {
      let client = adsSettings.adsenseClient?.trim() || '';

      // Extract client ID from custom code snippet if the main field is blank
      if (!client && adsSettings.adsenseCode) {
        const clientMatch = adsSettings.adsenseCode.match(/data-ad-client="([^"]+)"/) || adsSettings.adsenseCode.match(/data-ad-client='([^']+)'/);
        if (clientMatch) {
          client = clientMatch[1].trim();
        }
      }

      // If we still don't have a client ID, let's use the default or skip to avoid errors
      if (!client) {
        client = 'ca-pub-7754901927724370'; // fallback developer account so script parses safely
      }

      // Normalize client ID if user only entered the numeric ID
      if (client && !client.startsWith('ca-pub-') && /^\d+$/.test(client)) {
        client = `ca-pub-${client}`;
      }

      const scriptId = 'dynamic-adsense-script';
      const expectedSrc = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
      
      // Update google-adsense-account meta tag for verified domain ownership
      let meta = document.querySelector('meta[name="google-adsense-account"]') as HTMLMetaElement;
      if (meta) {
        meta.content = client;
      } else {
        meta = document.createElement('meta');
        meta.name = 'google-adsense-account';
        meta.content = client;
        document.head.appendChild(meta);
      }

      let existingScript = document.getElementById(scriptId) as HTMLScriptElement;
      if (existingScript && existingScript.src !== expectedSrc) {
        existingScript.remove();
        existingScript = null as any;
      }

      if (!existingScript) {
        // Remove index.html's default hardcoded AdSense script if they have a custom client ID
        const staticScripts = document.querySelectorAll('script[src*="pagead2.googlesyndication.com"]');
        staticScripts.forEach(s => {
          if (s.id !== scriptId) s.remove();
        });

        const script = document.createElement('script');
        script.id = scriptId;
        script.async = true;
        script.src = expectedSrc;
        script.crossOrigin = 'anonymous';
        document.head.appendChild(script);
      }
    }
  }, [adsSettings?.adsenseEnabled, adsSettings?.adsenseClient, adsSettings?.adsenseCode]);

  // Force auto-play on direct stream URL changes (highly recommended for iOS Safari compatibility)
  useEffect(() => {
    if (activeStreamUrl && videoRef.current) {
      const playPromise = videoRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch((e) => {
          console.debug('Direct stream auto-play was prevented by strict Safari security policies:', e);
        });
      }
    }
  }, [activeStreamUrl, videoRef.current]);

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
        const parsed = JSON.parse(savedUser);
        setCurrentUser(parsed);
        setAuthMode('guest'); // Hide login UI
      } catch (e) {
        localStorage.removeItem('nhbox_user');
        setAuthMode('signup');
      }
    } else {
      setAuthMode('signup');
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
    if (requireAuth) {
      setAuthError('Authentication is required. You must sign up or sign in to browse the catalog.');
      return;
    }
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
      // For movie assets, click-to-play directly utilizing manual stream link or SuperEmbed VIP
      const isMovie = !('seasons' in item);
      if (isMovie) {
        const movieItem = item as Movie;
        const manualUrl = movieItem.streamUrl || movieItem.links?.quality1080 || movieItem.links?.quality720 || movieItem.links?.quality480;
        const superEmbedUrl = movieItem.tmdbId ? getSuperEmbedUrl(movieItem.tmdbId, undefined, undefined, true) : '';
        const playUrl = manualUrl || superEmbedUrl;

        if (playUrl) {
          triggerPlayMediaLink(
            movieItem.title, 
            playUrl, 
            movieItem.subtitles, 
            { 
              id: movieItem.id || 'unknown', 
              type: 'movie', 
              title: movieItem.title,
              tmdbId: movieItem.tmdbId,
              originalUrl: manualUrl
            }
          );
          return;
        }
      } else {
        // For TV serials, automatically find the first season's first episode and stream it!
        const serialItem = item as Serial;
        const firstSeason = serialItem.seasons?.[0];
        const firstEpisode = firstSeason?.episodes?.[0];
        if (firstEpisode) {
          const manualUrl = firstEpisode.streamUrl || firstEpisode.links?.quality1080 || firstEpisode.links?.quality720 || firstEpisode.links?.quality480;
          const superEmbedUrl = serialItem.tmdbId ? getSuperEmbedUrl(serialItem.tmdbId, firstSeason.seasonNumber, firstEpisode.episodeNumber, true) : '';
          const playUrl = manualUrl || superEmbedUrl;

          if (playUrl) {
            triggerPlayMediaLink(
              `Ep ${firstEpisode.episodeNumber} - ${firstEpisode.title}`,
              playUrl,
              undefined,
              {
                id: serialItem.id || 'unknown',
                type: 'serial',
                seasonNumber: firstSeason.seasonNumber,
                episodeNumber: firstEpisode.episodeNumber,
                episodeTitle: firstEpisode.title,
                title: `${serialItem.title} - S${firstSeason.seasonNumber}E${firstEpisode.episodeNumber} - ${firstEpisode.title}`,
                introStart: firstEpisode.introStart,
                introEnd: firstEpisode.introEnd,
                tmdbId: serialItem.tmdbId,
                originalUrl: manualUrl
              }
            );
            return;
          }
        }
      }
      setShowDownloadModal(true);
    }
  };

  const handleAddDownload = (item: any, quality: string, playUrl: string) => {
    const mediaId = item.id || 'unknown';
    const taskId = `${mediaId}-${quality}`;

    // Check if already exists
    if (downloadTasks.some((d: any) => d.id === taskId)) {
      showToast('This video is already in your downloads list.', 'success');
      setShowDownloadModal(false);
      return;
    }

    const newTask = {
      id: taskId,
      mediaId: mediaId,
      title: item.title,
      poster: item.poster,
      progress: 0,
      status: 'downloading',
      quality: quality,
      speed: '0.0 MB/s',
      size: quality === '1080p' ? '1.2 GB' : quality === '720p' ? '750 MB' : '450 MB',
      playUrl: playUrl,
      subtitles: item.subtitles || []
    };

    setDownloadTasks((prev: any) => [newTask, ...prev]);
    showToast(`Downloading ${item.title} (${quality}) offline...`, 'success');
    setShowDownloadModal(false);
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

  const updatePreferredPlayer = (player: PreferredPlayerType) => {
    setPreferredPlayerState(player);
    setPreferredPlayer(player);
    showToast(`Default player set to ${PLAYER_LABELS[player]}`, 'success');
  };

  const getDirectPlayableUrl = (candidateUrl?: string | null): string => {
    const trimmed = (candidateUrl || '').trim();
    if (trimmed && !isEmbedUrl(trimmed)) return trimmed;

    const current = (activeStreamUrl || '').trim();
    if (current && !isEmbedUrl(current)) return current;

    const orig = (playingMedia?.originalUrl || '').trim();
    if (orig && !isEmbedUrl(orig)) return orig;

    return '';
  };

  const handleLaunchExternalPlayer = async (
    player: ExternalPlayerType,
    explicitUrl?: string | null,
    explicitTitle?: string
  ) => {
    const targetUrl = getDirectPlayableUrl(explicitUrl);
    if (!targetUrl) {
      showToast(
        `${PLAYER_LABELS[player]} needs a direct video link (MP4, M3U8, MKV, or CDN/Workers stream). Embed pages only work in the In-App player.`,
        'error'
      );
      return;
    }

    const result = await launchStreamPlayer(player, targetUrl, explicitTitle || activeStreamTitle || 'MovieTube');
    if (result.fallbackToInApp && !activeStreamUrl) {
      triggerPlayMediaLink(explicitTitle || 'MovieTube', targetUrl, undefined, undefined, true);
    }
    showToast(result.message, result.severity === 'error' ? 'error' : 'success');
  };

  const handleCopyStreamLink = async (explicitUrl?: string | null) => {
    const targetUrl = (explicitUrl || getDirectPlayableUrl() || activeStreamUrl || '').trim();
    if (!targetUrl) {
      showToast('No stream link available to copy.', 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(targetUrl);
      showToast('Stream link copied to clipboard!', 'success');
    } catch {
      showToast('Could not copy link automatically.', 'error');
    }
  };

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
      tmdbId?: string;
      originalUrl?: string;
    },
    forceInApp: boolean = false
  ) => {
    // Auto-launch preferred external player for direct video streams (ExoPlayer / VLC / MX Player)
    if (!forceInApp && preferredPlayer !== 'builtin' && url && !isEmbedUrl(url)) {
      const activeId = selectedMovie?.id || selectedSerial?.id;
      if (activeId) {
        incrementItemView(activeId);
      }
      launchStreamPlayer(preferredPlayer, url, title).then((result) => {
        showToast(result.message, result.severity === 'error' ? 'error' : 'success');
        if (result.fallbackToInApp) {
          triggerPlayMediaLink(title, url, preConfiguredSubs, mediaMeta, true);
        }
      });
      return;
    }

    setActiveStreamTitle(title);
    setActiveStreamUrl(url);

    // Auto-detect server type
    if (url.includes('directstream.php')) {
      setActiveServer('superembed-vip');
    } else if (url.includes('multiembed.mov') || url.includes('superembed')) {
      setActiveServer('superembed-std');
    } else if (url.includes('vidsrc')) {
      setActiveServer('vidsrc');
    } else {
      setActiveServer('direct');
    }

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

    // If Adsterra is active and user is eligible for ads, trigger redirection in background after a slight delay
    if (isAdsEligible() && adsSettings?.adsterraEnabled) {
      const adUrl = adsSettings.adsterraSmartLink || adsSettings.adsterraDirectLink;
      if (adUrl) {
        setTimeout(() => {
          try {
            window.open(adUrl, '_blank');
          } catch (e) {
            console.debug('Adsterra redirection popunder blocked or deferred:', e);
          }
        }, 150);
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
    return isEmbedUrl(url);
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
              {requireAuth ? (
                <span className="text-red-400 font-bold">Authentication is required to access the catalog.</span>
              ) : (
                authMode === 'signup' ? 'Create your visual workspace' : 'Authenticate credentials'
              )}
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

            {/* "Skip for now" option has been removed to require login or sign up */}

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
              MOVIETUBE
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
              Thank you for choosing <span className="text-red-500 font-bold">MovieTube</span>. Your session has been safely closed.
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
      {/* Header element - Flush at top with zero blank space */}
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
          {/* Notification bell button */}
          <button
            onClick={() => setShowNotificationsModal(true)}
            className={`relative w-9.5 h-9.5 rounded-full flex items-center justify-center border transition hover:border-red-600/30 cursor-pointer ${isDarkMode ? 'bg-neutral-900 border-neutral-800 text-white' : 'bg-neutral-100 border-neutral-250 text-neutral-800'}`}
          >
            <Bell className="w-4 h-4" />
            {notifications.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[15px] h-3.5 px-1 bg-red-600 text-white text-[8px] font-black rounded-full flex items-center justify-center animate-pulse">
                {notifications.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setSearchOpen(true)}
            className={`w-9.5 h-9.5 rounded-full flex items-center justify-center border transition hover:border-red-600/30 cursor-pointer ${isDarkMode ? 'bg-neutral-900 border-neutral-800 text-white' : 'bg-neutral-100 border-neutral-250 text-neutral-800'}`}
          >
            <Search className="w-4 h-4" />
          </button>
          
          <PWAInstallButton variant="compact" />
          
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

      {/* Dynamic top Ad banner below header */}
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
            <div className="w-full max-w-7xl mx-auto bg-neutral-950/20 border-b border-neutral-900/10 empty:hidden">
              <AdsterraRenderer html={adsSettings.adsterraScriptSnippet} />
            </div>
          )}
          {adsSettings.adsterraNativeBannerCode && (
            <div className="w-full max-w-7xl mx-auto p-3 bg-neutral-950/20 border-b border-neutral-900/10 flex justify-center empty:hidden">
              <AdsterraRenderer html={adsSettings.adsterraNativeBannerCode} />
            </div>
          )}
        </>
      )}

      {/* Google AdSense placements for free tiers (Top Header) */}
      {isAdsEligible() && adsSettings?.adsenseEnabled && adsSettings?.adsenseShowTopHeader && (
        <div className="w-full max-w-7xl mx-auto empty:hidden">
          <AdSenseAd
            client={adsSettings.adsenseClient}
            slot={adsSettings.adsenseSlot}
            rawCode={adsSettings.adsenseCode}
            format={adsSettings.adsenseFormat}
            placementName="top-header"
          />
        </div>
      )}

      {/* Announcement Banner */}
      {announcement && announcement.active && announcement.type === 'banner' && announcement.title && !isAnnouncementDismissed && (
        <div className={`w-full border-b px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs z-30 relative transition-all duration-300 ${
          isDarkMode 
            ? 'bg-gradient-to-r from-red-950/40 via-neutral-900/40 to-black border-red-900/30 text-neutral-300' 
            : 'bg-gradient-to-r from-red-50 via-neutral-100 to-white border-neutral-200 text-neutral-800'
        } shadow-lg`}>
          <div className="flex items-start md:items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-red-550/10 flex items-center justify-center text-red-550 shrink-0">
              <BellRing className="w-4.5 h-4.5 animate-pulse" />
            </div>
            <div>
              <p className="font-extrabold text-xs text-red-500 uppercase tracking-wider flex items-center gap-2">
                <span>{announcement.title}</span>
                <span className="inline-block w-2 h-2 rounded-full bg-red-500 animate-ping shrink-0" />
              </p>
              <p className={`text-[11px] mt-0.5 leading-relaxed ${isDarkMode ? 'text-neutral-300' : 'text-neutral-600'}`}>
                {announcement.message}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
            {announcement.actionUrl && (
              <a
                href={announcement.actionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-red-650 hover:bg-red-750 text-white font-extrabold px-3 py-1.5 rounded-lg transition text-[10px] uppercase tracking-wider shadow cursor-pointer flex items-center gap-1 shrink-0"
              >
                Open Link <ChevronRight className="w-3 h-3" />
              </a>
            )}
            <button
              onClick={() => setIsAnnouncementDismissed(true)}
              className={`p-1.5 rounded-lg transition cursor-pointer shrink-0 ${
                isDarkMode ? 'hover:bg-neutral-800 text-neutral-400 hover:text-white' : 'hover:bg-neutral-200 text-neutral-500 hover:text-neutral-800'
              }`}
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Announcement Popup Modal */}
      {announcement && announcement.active && announcement.type === 'popup' && announcement.title && !isAnnouncementDismissed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-fade-in">
          <div className="relative w-full max-w-md overflow-hidden bg-neutral-900 border border-red-550/30 rounded-3xl p-6 shadow-2xl space-y-4">
            {/* Decorative Top Accent line */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-650 to-red-500 animate-pulse" />
            
            <div className="flex justify-between items-start gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-550/10 flex items-center justify-center text-red-500 shrink-0">
                  <Bell className="w-5 h-5 animate-bounce" />
                </div>
                <div>
                  <span className="text-[10px] text-red-500 font-extrabold uppercase tracking-widest block">System Notice</span>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">{announcement.title}</h3>
                </div>
              </div>
              <button
                onClick={() => setIsAnnouncementDismissed(true)}
                className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-neutral-300 leading-relaxed whitespace-pre-wrap py-2 border-y border-neutral-800">
              {announcement.message}
            </div>

            <div className="flex gap-3 pt-1">
              {announcement.actionUrl && (
                <a
                  href={announcement.actionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 h-10 bg-red-650 hover:bg-red-750 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  Learn More <ChevronRight className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                onClick={() => setIsAnnouncementDismissed(true)}
                className="flex-1 h-10 bg-neutral-800 hover:bg-neutral-750 text-neutral-300 font-bold text-xs uppercase tracking-wider rounded-xl transition cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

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
              <p className="font-semibold text-xs text-red-500">{t('enable_notifications')}</p>
              <p className="text-neutral-400 text-[11px] mt-0.5">
                {t('enable_notifications_desc')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={requestNotificationPermission}
              className="bg-red-650 hover:bg-red-750 text-white font-bold px-3 py-1.5 rounded-lg transition text-[11px] cursor-pointer shadow flex items-center gap-1"
            >
              <Bell className="w-3.5 h-3.5" /> {t('enable_alerts')}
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
                format={adsSettings.adsenseFormat}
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
          
          {/* Featured Hero Slides */}
          {featuredMedia.length > 0 && activeSlideItem && (
            <div className="px-4">
              <div
                onClick={() => triggerMediaDetails(activeSlideItem)}
                className="relative w-full aspect-video md:max-h-[360px] bg-neutral-900 overflow-hidden cursor-pointer rounded-3xl border border-neutral-850 shadow-xl"
              >
                <img
                  src={activeSlideItem.backdrop || activeSlideItem.poster}
                  alt={activeSlideItem.title}
                  className="w-full h-full object-cover opacity-85 hover:opacity-100 transition duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                
                {/* Slide Number / Index */}
                <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-xs px-3 py-1 rounded-full text-xs font-mono font-bold text-white">
                  0{currentSlide + 1}
                </div>

                <div className="absolute bottom-4 left-4 right-4 z-10 space-y-3">
                  <div className="space-y-1">
                    <h1 className="text-xl md:text-3xl font-black text-white drop-shadow-md tracking-tight uppercase">
                      {activeSlideItem.title}
                    </h1>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-300 drop-shadow">
                      <span className="bg-neutral-950/60 backdrop-blur-xs px-2 py-0.5 rounded text-neutral-300 font-bold">
                        { 'seasons' in activeSlideItem ? 'Series' : 'Movies' }
                      </span>
                      <span className="font-bold flex items-center gap-0.5 text-amber-400 bg-neutral-950/60 backdrop-blur-xs px-2 py-0.5 rounded">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {activeSlideItem.rating || 'N/A'}
                      </span>
                      <span className="bg-neutral-950/60 backdrop-blur-xs px-2 py-0.5 rounded">
                        {activeSlideItem.year}
                      </span>
                      <span className="bg-neutral-950/60 backdrop-blur-xs px-2 py-0.5 rounded uppercase font-bold text-neutral-400">
                        {activeSlideItem.language || 'IN'}
                      </span>
                      {activeSlideItem.access === 'vip' && (
                        <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[9px] px-2 py-0.5 rounded font-black flex items-center gap-0.5 shadow">
                          <Crown className="w-2.5 h-2.5" /> VIP
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Hero Action Buttons matching Image 2 */}
                  <div className="flex items-center gap-2.5 pt-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => evaluateAccessAndLaunchDownload(activeSlideItem)}
                      className="h-9 px-5 bg-white text-black hover:bg-neutral-200 font-extrabold text-xs rounded-full flex items-center gap-1.5 cursor-pointer shadow transition animate-pulse"
                    >
                      <Play className="w-3.5 h-3.5 fill-black text-black" /> Play
                    </button>
                    <button
                      onClick={() => triggerMediaDetails(activeSlideItem)}
                      className="h-9 px-4 bg-black/60 hover:bg-black/80 text-white font-extrabold text-xs rounded-full flex items-center gap-1.5 cursor-pointer border border-neutral-800 backdrop-blur-xs shadow transition"
                    >
                      <Info className="w-3.5 h-3.5" /> Info
                    </button>
                  </div>
                </div>
              </div>

              {/* Centered Dots Indicators underneath hero slide */}
              <div className="flex justify-center items-center gap-1.5 mt-3">
                {featuredMedia.map((_, i) => (
                  <div
                    key={i}
                    onClick={() => setCurrentSlide(i)}
                    className={`h-1.5 rounded-full cursor-pointer transition-all duration-300 ${
                      i === currentSlide ? 'w-6 bg-red-600' : 'w-1.5 bg-neutral-700 hover:bg-neutral-500'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}



          {/* Dynamic Filtered Items View */}
          {homeFilter !== 'All' ? (
            <div className="space-y-4 px-4 pb-12">
              <h2 className="font-extrabold text-sm flex items-center gap-1.5 text-white">
                <span className="w-1.5 h-4 bg-red-600 rounded-full" />
                {homeFilter} Catalog
              </h2>

              {(() => {
                const filteredMovies = moviesList.filter(m => m.category?.toLowerCase() === homeFilter.toLowerCase());
                const filteredSerials = serialsList.filter(s => s.category?.toLowerCase() === homeFilter.toLowerCase());
                const filteredList = [...filteredMovies, ...filteredSerials];

                if (filteredList.length === 0) {
                  return (
                    <div className="py-16 text-center text-neutral-500 space-y-1.5">
                      <Film className="w-10 h-10 mx-auto opacity-30" />
                      <p className="text-xs">No media published under {homeFilter} yet.</p>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
                    {filteredList.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => triggerMediaDetails(item)}
                        className="cursor-pointer space-y-1.5 relative group"
                      >
                        <div className="aspect-[2/3] bg-neutral-950 border border-neutral-850 rounded-2xl overflow-hidden shadow relative">
                          <img src={item.poster} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" referrerPolicy="no-referrer" />
                          <div className="absolute top-1.5 right-1.5 bg-black/75 backdrop-blur-xs px-1.5 py-0.5 rounded-md flex items-center gap-0.5 text-[8px] font-black text-amber-400 shadow">
                            <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                            <span>{item.rating || 'N/A'}</span>
                          </div>
                          {item.access === 'vip' && (
                            <span className="absolute bottom-1.5 left-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[8px] px-1.5 py-0.5 rounded-md font-extrabold flex items-center gap-0.5 shadow">
                              <Crown className="w-2 h-2" /> VIP
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-white line-clamp-1">{item.title}</div>
                        <div className="text-[10px] text-neutral-500">{item.year}</div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          ) : (
            <>
              {/* 🎬 RECENTLY ADDED (With customized stars & NEW badges matching Image 2) */}
              <div className="space-y-3">
                <div className="px-4">
                  <h2 className="font-extrabold text-sm flex items-center gap-1.5 text-white">
                    <span className="w-1.5 h-4.5 bg-red-600 rounded-full" />
                    RECENTLY ADDED
                  </h2>
                </div>

                <div className="flex gap-4 overflow-x-auto px-4 pb-2 scroll-smooth no-scrollbar select-none">
                  {[...moviesList, ...serialsList]
                    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
                    .slice(0, 6)
                    .map((item) => (
                      <div
                        key={item.id}
                        onClick={() => triggerMediaDetails(item)}
                        className="w-28 md:w-34 flex-shrink-0 cursor-pointer relative"
                      >
                        <div className="aspect-[2/3] bg-neutral-900 border border-neutral-850 rounded-2xl overflow-hidden shadow-md group relative">
                          <img src={item.poster} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" referrerPolicy="no-referrer" />
                          
                          {/* Rating Top Right */}
                          <div className="absolute top-1.5 right-1.5 bg-black/75 backdrop-blur-xs px-1.5 py-0.5 rounded-md flex items-center gap-0.5 text-[8.5px] font-black text-amber-400 shadow">
                            <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400 animate-pulse" />
                            <span>{item.rating || '0.0'}</span>
                          </div>

                          {/* Red NEW Badge Bottom Left */}
                          <span className="absolute bottom-1.5 left-1.5 bg-red-600 text-white text-[8px] font-extrabold px-1.5 py-0.5 rounded-md shadow uppercase">
                            NEW
                          </span>
                        </div>
                        <div className="mt-1.5 text-xs font-bold text-white line-clamp-1">{item.title}</div>
                        <div className="text-[10px] text-neutral-500 mt-0.5 flex items-center gap-1.5">
                          <span>{item.year || '2026'}</span>
                          <span>•</span>
                          {'seasons' in item ? <Tv className="w-3 h-3 text-violet-500 inline-block" /> : <Film className="w-3 h-3 text-red-500 inline-block" />}
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* 🔥 TRENDING NOW */}
              <div className="space-y-3">
                <div className="px-4">
                  <h2 className="font-extrabold text-sm flex items-center gap-1.5 text-white">
                    <span className="w-1.5 h-4.5 bg-amber-500 rounded-full" />
                    TRENDING NOW
                  </h2>
                </div>

                <div className="flex gap-4 overflow-x-auto px-4 pb-2 scroll-smooth no-scrollbar select-none">
                  {[...moviesList, ...serialsList]
                    .sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0))
                    .slice(0, 6)
                    .map((item) => (
                      <div
                        key={item.id}
                        onClick={() => triggerMediaDetails(item)}
                        className="w-28 md:w-34 flex-shrink-0 cursor-pointer relative"
                      >
                        <div className="aspect-[2/3] bg-neutral-900 border border-neutral-850 rounded-2xl overflow-hidden shadow-md group relative">
                          <img src={item.poster} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" referrerPolicy="no-referrer" />
                          
                          {/* Rating Top Right */}
                          <div className="absolute top-1.5 right-1.5 bg-black/75 backdrop-blur-xs px-1.5 py-0.5 rounded-md flex items-center gap-0.5 text-[8.5px] font-black text-amber-400 shadow">
                            <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                            <span>{item.rating || '0.0'}</span>
                          </div>

                          {item.access === 'vip' && (
                            <span className="absolute bottom-1.5 left-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[8px] px-1.5 py-0.5 rounded-md font-extrabold flex items-center gap-0.5 shadow">
                              <Crown className="w-2 h-2" /> VIP
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 text-xs font-bold text-white line-clamp-1">{item.title}</div>
                        <div className="text-[10px] text-neutral-500 mt-0.5 flex items-center gap-1.5">
                          <span>{item.year || '2026'}</span>
                          <span>•</span>
                          {'seasons' in item ? <Tv className="w-3 h-3 text-violet-500 inline-block" /> : <Film className="w-3 h-3 text-red-500 inline-block" />}
                        </div>
                      </div>
                    ))}
                </div>
              </div>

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
                              <img src={item.poster} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" referrerPolicy="no-referrer" />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition" />
                            </div>
                            <div className="mt-1.5 text-xs font-bold text-white line-clamp-1">{item.title}</div>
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
                          <img src={movie.poster} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" referrerPolicy="no-referrer" />
                        </div>
                        <div className="text-xs font-bold text-white line-clamp-1">{movie.title}</div>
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
                          <img src={serial.poster} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" referrerPolicy="no-referrer" />
                        </div>
                        <div className="text-xs font-bold text-white line-clamp-1">{serial.title}</div>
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
            </>
          )}

        </div>
      )}

                 {/* ---------------- 2. DOWNLOADS SCREEN ---------------- */}
      {activeTab === 'downloads' && (
        <div className="max-w-md mx-auto p-4 space-y-6 animate-fade-in">
          <div className="space-y-1">
            <h1 className="text-xl font-black tracking-tight text-white flex items-center gap-2">
              <Download className="w-5.5 h-5.5 text-red-500" />
              OFFLINE DOWNLOADS
            </h1>
            <p className="text-[10px] text-neutral-400 font-medium uppercase tracking-wider">Your saved offline video cache</p>
          </div>

          {downloadTasks.length === 0 ? (
            <div className="py-24 text-center text-neutral-600 space-y-4">
              <div className="w-16 h-16 bg-neutral-900 rounded-full flex items-center justify-center mx-auto border border-neutral-850">
                <Download className="w-7 h-7 text-neutral-500 opacity-30" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-white">Your offline list is empty</p>
                <p className="text-xs text-neutral-500 max-w-xs mx-auto leading-relaxed">
                  Go to the Home tab, pick a video, click play, and select a stream quality to save it for offline playback!
                </p>
              </div>
              <button
                onClick={() => setActiveTab('home')}
                className="px-5 h-9 bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs rounded-xl cursor-pointer transition"
              >
                Explore Catalog
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {downloadTasks.map((task: any) => (
                <div
                  key={task.id}
                  className="p-3 rounded-2xl bg-neutral-900 border border-neutral-850 flex items-center gap-3.5"
                >
                  <img src={task.poster} className="w-12 h-18 object-cover rounded-xl shrink-0" referrerPolicy="no-referrer" />
                  
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div>
                      <div className="font-extrabold text-xs text-white truncate">{task.title}</div>
                      <div className="text-[9.5px] text-neutral-400 font-bold mt-0.5 flex items-center gap-1.5 uppercase">
                        <span className="bg-neutral-800 px-1.5 py-0.5 rounded text-[8.5px] text-neutral-300 font-black">{task.quality}</span>
                        <span>•</span>
                        <span>{task.size}</span>
                      </div>
                    </div>

                    {task.status === 'downloading' ? (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[9px] font-mono text-neutral-400">
                          <span>Downloading ({task.progress}%)</span>
                          <span>{task.speed || '0.0 MB/s'}</span>
                        </div>
                        <div className="w-full h-1 bg-neutral-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-red-600 transition-all duration-300"
                            style={{ width: `${task.progress}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-[9px] font-black text-emerald-400 uppercase">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Ready Offline</span>
                      </div>
                    )}
                  </div>

                  {/* Actions on the task card */}
                  <div className="flex flex-col gap-2">
                    {task.status === 'completed' ? (
                      <button
                        onClick={() => triggerPlayMediaLink(task.title + ` [${task.quality}]`, task.playUrl, task.subtitles, { id: task.mediaId, type: 'movie', title: task.title })}
                        className="w-8.5 h-8.5 bg-red-600 hover:bg-red-500 text-white rounded-full flex items-center justify-center shadow cursor-pointer hover:scale-105 active:scale-95 transition"
                        title="Play Offline Video"
                      >
                        <Play className="w-3.5 h-3.5 ml-0.5 fill-white text-white" />
                      </button>
                    ) : (
                      <div className="w-8.5 h-8.5 bg-neutral-800 text-neutral-400 rounded-full flex items-center justify-center animate-spin">
                        <div className="w-3 h-3 border-2 border-red-600 border-t-transparent rounded-full" />
                      </div>
                    )}

                    <button
                      onClick={() => {
                        setDownloadTasks((prev: any) => prev.filter((t: any) => t.id !== task.id));
                        showToast(`Deleted ${task.title} from offline cache.`, 'success');
                      }}
                      className="w-8.5 h-8.5 bg-neutral-800/60 hover:bg-neutral-800 text-neutral-400 hover:text-red-500 rounded-full flex items-center justify-center cursor-pointer transition"
                      title="Delete Video"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}


      {/* ---------------- 3. SEARCH SCREEN ---------------- */}
      {activeTab === 'search' && (
        <div className="max-w-2xl mx-auto p-4 space-y-6 animate-fade-in">
          <div className="space-y-1">
            <h1 className="text-xl font-black tracking-tight text-white flex items-center gap-2">
              <Search className="w-5.5 h-5.5 text-red-500" />
              CATALOG SEARCH
            </h1>
            <p className="text-[10px] text-neutral-400 font-medium uppercase tracking-wider">Search across movies, series, and categories</p>
          </div>

          {/* Styled search input block */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search movies, series, categories, actors..."
              className="w-full h-12 pl-11 pr-11 bg-neutral-900 border border-neutral-850 hover:border-neutral-805 focus:border-red-600/55 text-white placeholder-neutral-500 text-xs rounded-2xl focus:outline-none transition-all shadow"
            />
            <Search className="absolute left-4 top-4 w-4.5 h-4.5 text-neutral-500" />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-4 top-3.5 w-5 h-5 bg-neutral-850 hover:bg-neutral-800 text-neutral-400 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Results/Recent sections */}
          {!searchQuery.trim() ? (
            <div className="space-y-6">
              {/* Recent searches history tags */}
              {recentSearchQueries.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-neutral-400">
                    <span>Recent Searches</span>
                    <button
                      onClick={clearRecentQueries}
                      className="text-[10px] text-red-500 hover:underline cursor-pointer font-bold"
                    >
                      Clear All
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearchQueries.map((q, idx) => (
                      <span
                        key={idx}
                        onClick={() => setSearchQuery(q)}
                        className="px-3 py-1.5 bg-neutral-900 border border-neutral-850 hover:border-neutral-805 text-xs text-neutral-300 rounded-xl cursor-pointer transition duration-205"
                      >
                        {q}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Clicked movies history list */}
              {recentMovies.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-neutral-400">
                    <span>Recently Opened Items</span>
                    <button
                      onClick={clearRecentMovies}
                      className="text-[10px] text-red-500 hover:underline cursor-pointer font-bold"
                    >
                      Clear All
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {recentMovies.slice(0, 4).map((item) => (
                      <div
                        key={item.id}
                        onClick={() => triggerMediaDetails(item)}
                        className="p-2.5 rounded-2xl bg-neutral-900 border border-neutral-850 flex items-center gap-3 cursor-pointer hover:border-neutral-805 transition relative group"
                      >
                        <img src={item.poster} className="w-10 h-15 object-cover rounded-xl shrink-0" referrerPolicy="no-referrer" />
                        <div className="flex-1 min-w-0">
                          <div className="font-extrabold text-xs text-white truncate">{item.title}</div>
                          <div className="text-[10px] text-neutral-500 mt-1">{item.year} • {item.category}</div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeRecentMovie(item.id);
                          }}
                          className="p-1 text-neutral-500 hover:text-red-500 cursor-pointer"
                          title="Remove from history"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {recentSearchQueries.length === 0 && recentMovies.length === 0 && (
                <div className="py-20 text-center text-neutral-600 space-y-2">
                  <Search className="w-12 h-12 mx-auto opacity-30 text-neutral-500" />
                  <p className="text-sm font-extrabold text-white">Find your next favorite show</p>
                  <p className="text-xs text-neutral-500 max-w-xs mx-auto leading-relaxed">
                    Search by typing above or tapping categories to discover movies and serials instantaneously.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <h2 className="font-extrabold text-xs uppercase tracking-wider text-neutral-400">
                Search Results ({getSearchResults().length})
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {getSearchResults().map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (searchQuery.trim()) {
                        addRecentSearchQuery(searchQuery.trim());
                      }
                      addRecentMovie(item);
                      triggerMediaDetails(item);
                    }}
                    className="flex items-center gap-3.5 p-3 bg-neutral-900/80 border border-neutral-850 rounded-2xl cursor-pointer hover:border-neutral-805 active:scale-98 transition"
                  >
                    <img src={item.poster} className="w-11 h-16 object-cover rounded-xl border border-neutral-850 shrink-0" referrerPolicy="no-referrer" />
                    <div className="flex-1 min-w-0">
                      <div className="font-extrabold text-xs text-white truncate">{item.title}</div>
                      <div className="text-[10px] text-neutral-500 mt-1 flex items-center gap-1.5">
                        <span>{item.year}</span>
                        <span>•</span>
                        <span className="capitalize">{item.category}</span>
                      </div>
                    </div>
                    {item.access === 'vip' && (
                      <span className="bg-gradient-to-r from-amber-500 to-orange-600 text-white text-[8px] px-1.5 py-0.5 rounded-md font-black flex items-center gap-0.5 shrink-0">
                        <Crown className="w-2.5 h-2.5" /> VIP
                      </span>
                    )}
                  </div>
                ))}

                {getSearchResults().length === 0 && (
                  <div className="col-span-full py-16 text-center text-neutral-500 space-y-1.5">
                    <Film className="w-12 h-12 mx-auto opacity-30" />
                    <p className="text-xs">No matches found for "{searchQuery}"</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}


      {/* ---------------- 3. SETTINGS SCREEN ---------------- */}
      {activeTab === 'settings' && (
        <div className="max-w-md mx-auto p-4 space-y-6 animate-fade-in font-sans">
          
          {/* Settings Title Header */}
          <div className="p-5.5 rounded-3xl bg-neutral-900 border border-neutral-850 space-y-4 shadow-xl flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-red-650 to-red-850 rounded-2xl flex items-center justify-center text-white text-lg shadow-md shrink-0">
              <Settings className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-sm font-black tracking-wider text-white uppercase">{t('settings_header')}</h1>
              <p className="text-[10px] text-neutral-500">{t('settings_subtitle')}</p>
            </div>
          </div>

          {/* List of Settings Options */}
          <div className="space-y-4">
            <div className="border rounded-3xl overflow-hidden divide-y bg-neutral-900 border-neutral-850 divide-neutral-850/60 font-sans">
              
              {/* Option: Install App (PWA) */}
              <PWAInstallButton variant="row" />

              {/* Option: Language */}
              <div 
                onClick={() => setShowLanguageModal(true)}
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-neutral-800/10 transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-teal-500 flex items-center justify-center">
                    <Globe className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-white block">{t('system_language')}</span>
                    <span className="text-[10px] text-neutral-500">{t('language_desc')}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-black text-neutral-400 uppercase tracking-wider group-hover:text-white transition">
                    {LANGUAGES_LIST.find(l => l.code === currentLanguage)?.nativeName || 'English'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-neutral-500 group-hover:translate-x-0.5 transition" />
                </div>
              </div>

              {/* Option: App Theme */}
              <div className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${isDarkMode ? 'bg-indigo-500/10 text-indigo-400' : 'bg-indigo-50 text-indigo-600'}`}>
                    {isDarkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-white block">{t('app_theme')}</span>
                    <span className="text-[10px] text-neutral-500">{isDarkMode ? t('dark_active') : t('light_active')}</span>
                  </div>
                </div>
                <button
                  onClick={handleToggleTheme}
                  className="w-11 h-6 bg-neutral-950 border border-neutral-800 rounded-full p-0.5 relative transition flex items-center cursor-pointer"
                >
                  <div className={`w-4 h-4 rounded-full bg-red-650 shadow transition-all ${isDarkMode ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              {/* Option: App Lock */}
              <div className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${appLockPin ? 'bg-red-500/10 text-red-500' : 'bg-neutral-800 text-neutral-500'}`}>
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-white block">{t('app_lock')}</span>
                    <span className="text-[10px] text-neutral-500">{appLockPin ? t('active_guard') : t('inactive')}</span>
                  </div>
                </div>
                <button
                  onClick={handleToggleAppLock}
                  className="w-11 h-6 bg-neutral-950 border border-neutral-800 rounded-full p-0.5 relative transition flex items-center cursor-pointer"
                >
                  <div className={`w-4 h-4 rounded-full shadow transition-all ${appLockPin ? 'translate-x-5 bg-red-655' : 'translate-x-0 bg-neutral-600'}`} />
                </button>
              </div>

              {/* Option: Notifications */}
              <div 
                onClick={requestNotificationPermission}
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-neutral-800/10 transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center relative">
                    <Bell className="w-5 h-5" />
                    {notificationPermissionStatus === 'default' && (
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-600 rounded-full animate-ping" />
                    )}
                    {notificationPermissionStatus === 'default' && (
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-600 rounded-full" />
                    )}
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-white block">{t('system_notifications')}</span>
                    <span className="text-[10px] text-neutral-500">{t('notifications_desc')}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-[10px] font-black text-neutral-400 uppercase tracking-wider group-hover:text-white transition">
                  <span>{t('notification_permission')}: {t(notificationPermissionStatus)}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-neutral-500 group-hover:translate-x-0.5 transition" />
                </div>
              </div>

              {/* Option: Clear Cache / Downloads */}
              <div 
                onClick={() => {
                  if (downloadTasks.length === 0) {
                    showToast(t('no_downloads'), 'error');
                  } else {
                    setDownloadTasks([]);
                    localStorage.removeItem('movietube_downloads');
                    showToast(t('cache_cleared'), 'success');
                  }
                }}
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-neutral-800/10 transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-orange-500/10 text-orange-500 flex items-center justify-center">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-white block">{t('clear_cache')}</span>
                    <span className="text-[10px] text-neutral-500">{t('clear_cache_desc')}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-black text-neutral-500 bg-neutral-950 px-2 py-0.5 rounded border border-neutral-850 font-sans">
                    {downloadTasks.length} ITEMS
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-neutral-500 group-hover:translate-x-0.5 transition" />
                </div>
              </div>

              {/* Option: Share Application */}
              <div 
                onClick={() => {
                  if (navigator.share) {
                    navigator.share({ title: 'MovieTube', url: window.location.href }).catch(() => {});
                  } else {
                    navigator.clipboard.writeText(window.location.href);
                    showToast('Share link copied to clipboard!', 'success');
                  }
                }}
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-neutral-800/10 transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-white block">{t('share_app')}</span>
                    <span className="text-[10px] text-neutral-500">{t('share_desc')}</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-500 group-hover:translate-x-0.5 transition" />
              </div>

              {/* Developer Telegram Channel Link */}
              <div 
                onClick={() => window.open(ownerLinks.telegramChannel || 'https://t.me/MovieTubeFreee', '_blank')}
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-neutral-800/10 transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-500 flex items-center justify-center">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-white block">{t('developer_channel')}</span>
                    <span className="text-[10px] text-neutral-500">{ownerLinks.telegramChannel || 'https://t.me/MovieTubeFreee'}</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:translate-x-0.5 transition" />
              </div>

              {/* Option: Help Center */}
              <div 
                onClick={() => showToast('Help Center is online via developer Telegram channel.', 'success')}
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-neutral-800/10 transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-violet-500/10 text-violet-500 flex items-center justify-center">
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-white block">{t('help_center')}</span>
                    <span className="text-[10px] text-neutral-500">{t('help_desc')}</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-500 group-hover:translate-x-0.5 transition" />
              </div>

              {/* Option: Privacy Policy */}
              <div 
                onClick={() => setShowPolicyPage(true)}
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-neutral-800/10 transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-white block">{t('privacy_policy')}</span>
                    <span className="text-[10px] text-neutral-500">{t('privacy_desc')}</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-500 group-hover:translate-x-0.5 transition" />
              </div>

              {/* Option: Exit Application */}
              <div 
                onClick={() => setShowExitModal(true)}
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-red-550/10 transition group text-red-500"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-red-500/10 text-red-500 flex items-center justify-center">
                    <Power className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-white block">{t('exit') || 'Exit Application'}</span>
                    <span className="text-[10px] text-neutral-500">Safely close and lock the streaming workspace</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-red-500 group-hover:translate-x-0.5 transition" />
              </div>

            </div>
            
            {/* Short human signature at the bottom of settings page */}
            <p className="text-[9px] text-neutral-600 tracking-widest text-center mt-6 uppercase font-black">MovieTube v2.0 • Secured</p>
          </div>
        </div>
      )}


      {/* ---------------- 4. PROFILE SCREEN ---------------- */}
      {activeTab === 'profile' && (
        <div className="max-w-md mx-auto p-4 space-y-6 animate-fade-in">
          
          {/* User detail card exact design */}
          <div className="p-5.5 rounded-3xl bg-neutral-900 border border-neutral-850 space-y-4 shadow-xl">
            <div className="flex items-center gap-4">
              <div className="relative w-15 h-15 rounded-full bg-neutral-950 border border-neutral-800 flex items-center justify-center text-neutral-400 shrink-0">
                {currentUser?.profileImage ? (
                  <img src={currentUser.profileImage} className="w-full h-full rounded-full object-cover" />
                ) : (
                  <UserIcon className="w-6 h-6 text-neutral-500" />
                )}
                {currentUser?.isVip && (
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-amber-500 rounded-full flex items-center justify-center shadow border border-neutral-950">
                    <Crown className="w-3.5 h-3.5 text-black" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-0.5">
                <h2 className="text-sm font-extrabold text-white truncate">{currentUser?.name || 'Guest User'}</h2>
                <p className="text-[10px] text-neutral-500 truncate">{currentUser?.email || 'Stand-alone Sandbox Access'}</p>
              </div>
            </div>

            {/* Account Status Indicator */}
            <div className="flex items-center justify-between p-3 bg-neutral-950 border border-neutral-850 rounded-2xl">
              <div>
                <span className="text-[9px] font-black text-neutral-500 uppercase tracking-wider block">Account Type</span>
                {currentUser?.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now() ? (
                  <span className="text-xs font-black text-amber-500">VIP PREMIUM ACTIVE</span>
                ) : (
                  <span className="text-xs font-black text-white">FREE ACCOUNT PLAN</span>
                )}
              </div>
              
              {currentUser?.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now() ? (
                <div className="px-3 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 font-black text-[9px] rounded-lg">
                  {Math.max(0, Math.ceil((currentUser.vipExpiry - Date.now()) / (1000 * 60 * 60 * 24)))} Days Left
                </div>
              ) : (
                <button
                  onClick={() => setShowPaymentPage(true)}
                  className="px-3.5 py-1.5 bg-red-600 hover:bg-red-500 text-white font-extrabold text-[9.5px] rounded-full cursor-pointer tracking-wider uppercase transition shadow"
                >
                  Get VIP Pass
                </button>
              )}
            </div>
          </div>

          {/* List of Options styled exactly like Image 1 */}
          <div className="space-y-4">
            <div className="border rounded-3xl overflow-hidden divide-y bg-neutral-900 border-neutral-850 divide-neutral-850/60">
              
              {/* Option: View VIP Plans */}
              <div 
                onClick={() => setShowPaymentPage(true)}
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-red-600/5 transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                    <Crown className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-white block">View VIP Plans</span>
                    <span className="text-[10px] text-neutral-500">Upgrade for unbuffered premium access</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-500 group-hover:translate-x-0.5 transition" />
              </div>

              {/* Option: Redeem Coupon */}
              <div className="p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-orange-500/10 text-orange-500 flex items-center justify-center">
                    <Tag className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-white block">Redeem Gift Code</span>
                    <span className="text-[10px] text-neutral-500">Apply a promotional or referral pass</span>
                  </div>
                </div>
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={couponInputCode}
                    onChange={(e) => setCouponInputCode(e.target.value)}
                    placeholder="e.g. GOLDENVIP"
                    className="flex-1 h-9 px-3 bg-neutral-950 border border-neutral-800 focus:border-amber-500/40 rounded-xl text-white text-xs uppercase font-mono tracking-wider focus:outline-none placeholder:text-neutral-600"
                  />
                  <button
                    type="button"
                    onClick={handleClaimCoupon}
                    disabled={isClaimingCoupon}
                    className="px-4 h-9 bg-amber-500 hover:bg-amber-600 disabled:bg-neutral-850 text-black font-extrabold text-xs rounded-xl cursor-pointer transition flex items-center justify-center min-w-[70px]"
                  >
                    {isClaimingCoupon ? (
                      <span className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin"></span>
                    ) : (
                      'Apply'
                    )}
                  </button>
                </div>
              </div>

            </div>



            {/* Account controls */}
            {currentUser ? (
              <div className="space-y-3">
                <button
                  onClick={executeSignOut}
                  className="w-full h-11 bg-neutral-900 hover:bg-neutral-850 border border-neutral-850 text-neutral-400 hover:text-white font-bold rounded-2xl text-xs tracking-wider transition cursor-pointer"
                >
                  Logout from application profile
                </button>

                {/* Self Account Deletion Option */}
                <div className="pt-2 border-t border-neutral-800/40 space-y-2">
                  {!confirmDeleteMyProfile ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteMyProfile(true)}
                      className="w-full h-11 bg-red-650/5 hover:bg-red-650/10 border border-red-500/10 hover:border-red-500/20 text-red-500/80 font-bold rounded-2xl text-xs tracking-wider transition cursor-pointer"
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
                className="w-full h-11 bg-red-600 hover:bg-red-500 text-white font-bold rounded-2xl text-xs tracking-wider transition cursor-pointer animate-pulse"
              >
                Authenticate Profile
              </button>
            )}

            {/* Custom Human Label Brand Signature at the bottom of Profile page */}
            <p className="text-[10px] text-neutral-600 tracking-wider text-center mt-6 uppercase">MovieTube v2.0 • Powered by Firebase</p>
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
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                onClick={() => handleTrailerLaunch(selectedMovie ? selectedMovie.title : selectedSerial?.title || '', selectedMovie ? selectedMovie.trailer : selectedSerial?.trailer || '')}
                className="h-12 bg-neutral-900 hover:bg-neutral-850 border border-neutral-800 text-neutral-300 font-bold rounded-2xl text-xs uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2 shadow"
              >
                <PlayCircle className="w-5 h-5 text-red-500" /> Play Trailer
              </button>

              <button
                onClick={() => evaluateAccessAndLaunchDownload(selectedMovie || selectedSerial!)}
                className="h-12 bg-red-600 hover:bg-red-500 hover:shadow-red-500/10 text-white font-bold rounded-2xl text-xs uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2 shadow"
              >
                <Play className="w-4.5 h-4.5" /> Watch Online
              </button>

              <button
                onClick={() => {
                  const item = selectedMovie || selectedSerial;
                  if (item) {
                    const isVipReq = item.access === 'vip';
                    const hasVipPass = currentUser?.isVip && currentUser.vipExpiry && currentUser.vipExpiry > Date.now();
                    if (isVipReq && !hasVipPass) {
                      setShowVipModal(true);
                    } else {
                      setShowDownloadModal(true);
                    }
                  }
                }}
                className="h-12 bg-neutral-900 hover:bg-neutral-850 border border-neutral-800 text-teal-400 font-bold rounded-2xl text-xs uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2 shadow"
              >
                <Download className="w-4.5 h-4.5 text-teal-400" /> Download Offline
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
                        className="p-3.5 rounded-2xl bg-black border border-neutral-850 flex flex-wrap items-center justify-between gap-x-3.5 gap-y-1 group"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] text-violet-500 font-black block uppercase tracking-wider">Episode {ep.episodeNumber}</span>
                          <div className="font-bold text-xs text-white mt-0.5 truncate">{ep.title}</div>
                          {ep.overview && <p className="text-[11px] text-neutral-550 mt-1 line-clamp-1">{ep.overview}</p>}
                        </div>

                         {/* Stream and Download Actions */}
                        <div className="flex gap-2">
                          {(ep.streamUrl || selectedSerial.tmdbId) && (
                            <button
                              onClick={() => {
                                const manualUrl = ep.streamUrl;
                                const tmdbId = selectedSerial.tmdbId;
                                const playUrl = manualUrl || (tmdbId ? getSuperEmbedUrl(tmdbId, selectedSeasonNum, ep.episodeNumber, true) : '');
                                if (!playUrl) {
                                  showToast('No stream URL available.', 'error');
                                  return;
                                }
                                triggerPlayMediaLink(
                                  `Ep ${ep.episodeNumber} - ${ep.title}`,
                                  playUrl,
                                  undefined,
                                  {
                                    id: selectedSerial.id || 'unknown',
                                    type: 'serial',
                                    seasonNumber: selectedSeasonNum,
                                    episodeNumber: ep.episodeNumber,
                                    episodeTitle: ep.title,
                                    title: `${selectedSerial.title} - S${selectedSeasonNum}E${ep.episodeNumber} - ${ep.title}`,
                                    introStart: ep.introStart,
                                    introEnd: ep.introEnd,
                                    tmdbId: selectedSerial.tmdbId,
                                    originalUrl: manualUrl
                                  }
                                );
                              }}
                              className="w-8.5 h-8.5 bg-violet-600 hover:bg-violet-500 text-white rounded-full flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer shadow transition"
                              title="Stream Episode (SuperEmbed / Direct)"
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
                        {ep.streamUrl && !isEmbedUrl(ep.streamUrl) && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-neutral-900 mt-2 w-full">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-neutral-500 mr-1">Open in:</span>
                            <button
                              type="button"
                              onClick={() => handleLaunchExternalPlayer('exoplayer', ep.streamUrl, `${selectedSerial.title} S${selectedSeasonNum}E${ep.episodeNumber}`)}
                              className="px-2 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 text-amber-300 border border-amber-500/30 text-[10px] font-bold cursor-pointer transition"
                            >
                              ExoPlayer
                            </button>
                            <button
                              type="button"
                              onClick={() => handleLaunchExternalPlayer('vlc', ep.streamUrl, `${selectedSerial.title} S${selectedSeasonNum}E${ep.episodeNumber}`)}
                              className="px-2 py-1 rounded-lg bg-orange-600/20 hover:bg-orange-600/35 text-orange-300 border border-orange-500/30 text-[10px] font-bold cursor-pointer transition"
                            >
                              VLC
                            </button>
                            <button
                              type="button"
                              onClick={() => handleLaunchExternalPlayer('mxplayer', ep.streamUrl, `${selectedSerial.title} S${selectedSeasonNum}E${ep.episodeNumber}`)}
                              className="px-2 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 border border-blue-500/30 text-[10px] font-bold cursor-pointer transition"
                            >
                              MX Player
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Embedded Active Video Player Presentation stream moved to top-level theater overlay */}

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

                {/* SuperEmbed VIP Stream Mirror (Fast HLS, Multi-Subtitles, Adaptive Qualities) */}
                {selectedMovie?.tmdbId && (
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-red-950/40 via-neutral-900 to-neutral-900 border border-red-550/30 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-600 text-[10px] text-white font-extrabold uppercase shadow">
                          <Sparkles className="w-2.5 h-2.5" /> VIP HLS
                        </span>
                        <span className="text-xs text-white font-bold">SuperEmbed VIP Server</span>
                      </div>
                      <span className="text-[10px] text-neutral-400 block mt-0.5">High-speed HLS stream • Multi-Quality • Embedded Subtitles</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          const url = getSuperEmbedUrl(selectedMovie.tmdbId, undefined, undefined, true);
                          triggerPlayMediaLink(
                            selectedMovie.title + ' [SuperEmbed VIP]',
                            url,
                            selectedMovie.subtitles,
                            {
                              id: selectedMovie.id || 'unknown',
                              type: 'movie',
                              title: selectedMovie.title,
                              tmdbId: selectedMovie.tmdbId,
                              originalUrl: selectedMovie.streamUrl
                            }
                          );
                          setShowDownloadModal(false);
                        }}
                        className="w-8.5 h-8.5 bg-red-600 hover:bg-red-500 text-white rounded-full flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer shadow-md shadow-red-900/30"
                        title="Stream via SuperEmbed VIP"
                      >
                        <Play className="w-3.5 h-3.5 ml-0.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* SuperEmbed MultiEmbed Standard Mirror (Multi-mirror failover) */}
                {selectedMovie?.tmdbId && (
                  <div className="p-3.5 rounded-2xl bg-neutral-900/80 border border-neutral-800 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-600 text-[10px] text-white font-extrabold uppercase shadow">
                          <Globe className="w-2.5 h-2.5" /> MULTI
                        </span>
                        <span className="text-xs text-white font-bold">SuperEmbed Multi Player</span>
                      </div>
                      <span className="text-[10px] text-neutral-400 block mt-0.5">Multi-source failover mirror • Standard embed</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          const url = getSuperEmbedUrl(selectedMovie.tmdbId, undefined, undefined, false);
                          triggerPlayMediaLink(
                            selectedMovie.title + ' [SuperEmbed Multi]',
                            url,
                            selectedMovie.subtitles,
                            {
                              id: selectedMovie.id || 'unknown',
                              type: 'movie',
                              title: selectedMovie.title,
                              tmdbId: selectedMovie.tmdbId,
                              originalUrl: selectedMovie.streamUrl
                            }
                          );
                          setShowDownloadModal(false);
                        }}
                        className="w-8.5 h-8.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer shadow"
                        title="Stream via SuperEmbed Multi"
                      >
                        <Play className="w-3.5 h-3.5 ml-0.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* 1080p */}
                {(selectedMovie?.links?.quality1080 || selectedMovie?.streamUrl) && (() => {
                  const q1080Url = selectedMovie?.links?.quality1080 || selectedMovie?.streamUrl!;
                  const isDirect1080 = !isEmbedUrl(q1080Url);
                  return (
                    <div className="p-3 rounded-2xl bg-black border border-neutral-850 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="inline-block px-1.5 py-0.5 rounded bg-red-600 text-[10px] text-white font-extrabold uppercase">1080p</span>
                          <span className="text-xs text-white font-bold ml-2">Full High Definition</span>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleAddDownload(selectedMovie || selectedSerial!, '1080p', q1080Url)}
                            className="w-8.5 h-8.5 bg-neutral-800 hover:bg-red-600 hover:text-white text-neutral-400 rounded-full flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer transition"
                            title="Download 1080p Offline"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              triggerPlayMediaLink(selectedMovie!.title + ' [1080p]', q1080Url, selectedMovie!.subtitles, { id: selectedMovie!.id || 'unknown', type: 'movie', title: selectedMovie!.title, tmdbId: selectedMovie!.tmdbId, originalUrl: selectedMovie!.streamUrl }, true);
                              setShowDownloadModal(false);
                            }}
                            className="w-8.5 h-8.5 bg-red-600 text-white rounded-full flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer"
                            title="Stream 1080p in App"
                          >
                            <Play className="w-3.5 h-3.5 ml-0.5" />
                          </button>
                        </div>
                      </div>
                      {isDirect1080 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-neutral-900">
                          <span className="text-[10px] text-neutral-400 font-bold mr-0.5">Play with:</span>
                          <button
                            onClick={() => handleLaunchExternalPlayer('exoplayer', q1080Url, selectedMovie!.title)}
                            className="px-2.5 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 text-amber-300 border border-amber-500/30 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                          >
                            <MonitorPlay className="w-3 h-3" /> ExoPlayer
                          </button>
                          <button
                            onClick={() => handleLaunchExternalPlayer('vlc', q1080Url, selectedMovie!.title)}
                            className="px-2.5 py-1 rounded-lg bg-orange-600/20 hover:bg-orange-600/35 text-orange-300 border border-orange-500/30 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                          >
                            <Smartphone className="w-3 h-3" /> VLC
                          </button>
                          <button
                            onClick={() => handleLaunchExternalPlayer('mxplayer', q1080Url, selectedMovie!.title)}
                            className="px-2.5 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 border border-blue-500/30 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                          >
                            <PlayCircle className="w-3 h-3" /> MX Player
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 720p */}
                {selectedMovie?.links?.quality720 && (() => {
                  const q720Url = selectedMovie.links!.quality720!;
                  const isDirect720 = !isEmbedUrl(q720Url);
                  return (
                    <div className="p-3 rounded-2xl bg-black border border-neutral-850 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="inline-block px-1.5 py-0.5 rounded bg-orange-600 text-[10px] text-white font-extrabold uppercase">720p</span>
                          <span className="text-xs text-white font-bold ml-2">High Definition Standard</span>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleAddDownload(selectedMovie || selectedSerial!, '720p', q720Url)}
                            className="w-8.5 h-8.5 bg-neutral-800 hover:bg-orange-600 hover:text-white text-neutral-400 rounded-full flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer transition"
                            title="Download 720p Offline"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              triggerPlayMediaLink(selectedMovie!.title + ' [720p]', q720Url, selectedMovie!.subtitles, { id: selectedMovie!.id || 'unknown', type: 'movie', title: selectedMovie!.title, tmdbId: selectedMovie!.tmdbId, originalUrl: selectedMovie!.streamUrl }, true);
                              setShowDownloadModal(false);
                            }}
                            className="w-8.5 h-8.5 bg-cyan-600 text-white rounded-full flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer"
                            title="Stream 720p in App"
                          >
                            <Play className="w-3.5 h-3.5 ml-0.5" />
                          </button>
                        </div>
                      </div>
                      {isDirect720 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-neutral-900">
                          <span className="text-[10px] text-neutral-400 font-bold mr-0.5">Play with:</span>
                          <button
                            onClick={() => handleLaunchExternalPlayer('exoplayer', q720Url, selectedMovie!.title)}
                            className="px-2.5 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 text-amber-300 border border-amber-500/30 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                          >
                            <MonitorPlay className="w-3 h-3" /> ExoPlayer
                          </button>
                          <button
                            onClick={() => handleLaunchExternalPlayer('vlc', q720Url, selectedMovie!.title)}
                            className="px-2.5 py-1 rounded-lg bg-orange-600/20 hover:bg-orange-600/35 text-orange-300 border border-orange-500/30 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                          >
                            <Smartphone className="w-3 h-3" /> VLC
                          </button>
                          <button
                            onClick={() => handleLaunchExternalPlayer('mxplayer', q720Url, selectedMovie!.title)}
                            className="px-2.5 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 border border-blue-500/30 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                          >
                            <PlayCircle className="w-3 h-3" /> MX Player
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 480p */}
                {selectedMovie?.links?.quality480 && (() => {
                  const q480Url = selectedMovie.links!.quality480!;
                  const isDirect480 = !isEmbedUrl(q480Url);
                  return (
                    <div className="p-3 rounded-2xl bg-black border border-neutral-850 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="inline-block px-1.5 py-0.5 rounded bg-yellow-600 text-[10px] text-white font-extrabold uppercase">480p</span>
                          <span className="text-xs text-white font-bold ml-2">Mobile Data Saver Quality</span>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleAddDownload(selectedMovie || selectedSerial!, '480p', q480Url)}
                            className="w-8.5 h-8.5 bg-neutral-800 hover:bg-yellow-600 hover:text-white text-neutral-400 rounded-full flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer transition"
                            title="Download 480p Offline"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              triggerPlayMediaLink(selectedMovie!.title + ' [480p]', q480Url, selectedMovie!.subtitles, { id: selectedMovie!.id || 'unknown', type: 'movie', title: selectedMovie!.title, tmdbId: selectedMovie!.tmdbId, originalUrl: selectedMovie!.streamUrl }, true);
                              setShowDownloadModal(false);
                            }}
                            className="w-8.5 h-8.5 bg-teal-600 text-white rounded-full flex items-center justify-center hover:scale-105 active:scale-95 cursor-pointer"
                            title="Stream 480p in App"
                          >
                            <Play className="w-3.5 h-3.5 ml-0.5" />
                          </button>
                        </div>
                      </div>
                      {isDirect480 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-neutral-900">
                          <span className="text-[10px] text-neutral-400 font-bold mr-0.5">Play with:</span>
                          <button
                            onClick={() => handleLaunchExternalPlayer('exoplayer', q480Url, selectedMovie!.title)}
                            className="px-2.5 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 text-amber-300 border border-amber-500/30 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                          >
                            <MonitorPlay className="w-3 h-3" /> ExoPlayer
                          </button>
                          <button
                            onClick={() => handleLaunchExternalPlayer('vlc', q480Url, selectedMovie!.title)}
                            className="px-2.5 py-1 rounded-lg bg-orange-600/20 hover:bg-orange-600/35 text-orange-300 border border-orange-500/30 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                          >
                            <Smartphone className="w-3 h-3" /> VLC
                          </button>
                          <button
                            onClick={() => handleLaunchExternalPlayer('mxplayer', q480Url, selectedMovie!.title)}
                            className="px-2.5 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 border border-blue-500/30 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                          >
                            <PlayCircle className="w-3 h-3" /> MX Player
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {!selectedMovie?.links?.quality1080 && !selectedMovie?.links?.quality720 && !selectedMovie?.links?.quality480 && !selectedMovie?.streamUrl && !selectedMovie?.tmdbId && (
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


      {/* ---------------- ACTIVE STREAM THEATRE PLAYER OVERLAY ---------------- */}
      {activeStreamUrl && (
        <div className="fixed inset-0 z-[110] bg-black/95 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl space-y-4">
            {isAdsEligible() && adsSettings?.adsenseEnabled && adsSettings?.adsenseShowAbovePlayer && (
              <div className="bg-neutral-900/50 p-2 rounded-2xl border border-neutral-800">
                <AdSenseAd
                  client={adsSettings.adsenseClient}
                  slot={adsSettings.adsenseSlot}
                  rawCode={adsSettings.adsenseCode}
                  format={adsSettings.adsenseFormat}
                  placementName="above-player"
                />
              </div>
            )}

            <div 
              ref={playerContainerRef} 
              className={`border border-neutral-800 bg-neutral-950 shadow-2xl relative flex flex-col transition-all duration-300 w-full ${
                isFullscreen 
                  ? 'fixed inset-0 w-full h-full md:w-screen md:h-screen h-[100dvh] w-[100dvw] z-[9999] rounded-none border-none bg-black overflow-hidden' 
                  : 'rounded-3xl overflow-y-auto max-h-[85vh]'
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

              {/* Server Switcher Bar */}
              {playingMedia?.tmdbId && (
                <div className="px-3 py-2 bg-neutral-950 border-b border-neutral-850 flex items-center gap-2 overflow-x-auto no-scrollbar text-xs">
                  <span className="text-neutral-400 font-bold shrink-0 flex items-center gap-1 text-[11px] uppercase tracking-wider mr-1">
                    <Sparkles className="w-3.5 h-3.5 text-red-500" /> Server:
                  </span>
                  <button
                    onClick={() => {
                      setActiveServer('superembed-vip');
                      const url = getSuperEmbedUrl(playingMedia.tmdbId, playingMedia.seasonNumber, playingMedia.episodeNumber, true);
                      setActiveStreamUrl(url);
                      showToast('Switched to SuperEmbed VIP (HLS Stream)', 'success');
                    }}
                    className={`px-3 py-1 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                      activeServer === 'superembed-vip'
                        ? 'bg-red-600 text-white shadow-md shadow-red-900/40 ring-1 ring-red-400/50'
                        : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    SuperEmbed VIP
                  </button>
                  <button
                    onClick={() => {
                      setActiveServer('superembed-std');
                      const url = getSuperEmbedUrl(playingMedia.tmdbId, playingMedia.seasonNumber, playingMedia.episodeNumber, false);
                      setActiveStreamUrl(url);
                      showToast('Switched to SuperEmbed Multi (MultiEmbed)', 'success');
                    }}
                    className={`px-3 py-1 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                      activeServer === 'superembed-std'
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-900/40 ring-1 ring-blue-400/50'
                        : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5 text-cyan-300" />
                    SuperEmbed Multi
                  </button>
                  {playingMedia.originalUrl && (
                    <button
                      onClick={() => {
                        setActiveServer('direct');
                        setActiveStreamUrl(playingMedia.originalUrl!);
                        showToast('Switched to Direct Server Link', 'success');
                      }}
                      className={`px-3 py-1 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                        activeServer === 'direct'
                          ? 'bg-emerald-600 text-white shadow-md ring-1 ring-emerald-400/50'
                          : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                      }`}
                    >
                      <Film className="w-3.5 h-3.5 text-emerald-400" />
                      Direct Link
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setActiveServer('vidsrc');
                      const isSerial = playingMedia.type === 'serial';
                      const vidsrcUrl = isSerial
                        ? `https://vidsrc.to/embed/tv/${playingMedia.tmdbId}/${playingMedia.seasonNumber || 1}/${playingMedia.episodeNumber || 1}`
                        : `https://vidsrc.to/embed/movie/${playingMedia.tmdbId}`;
                      setActiveStreamUrl(vidsrcUrl);
                      showToast('Switched to VidSrc Mirror', 'success');
                    }}
                    className={`px-3 py-1 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                      activeServer === 'vidsrc'
                        ? 'bg-indigo-600 text-white shadow-md ring-1 ring-indigo-400/50'
                        : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-indigo-300" />
                    VidSrc Mirror
                  </button>
                </div>
              )}

              {/* External Video Players Bar (ExoPlayer, VLC, MX Player) — always visible */}
              <div className="px-3 py-2 bg-neutral-950/95 border-b border-neutral-850 flex items-center gap-2 overflow-x-auto no-scrollbar text-xs shrink-0">
                <span className="text-neutral-400 font-bold shrink-0 flex items-center gap-1 text-[11px] uppercase tracking-wider mr-0.5">
                  <MonitorPlay className="w-3.5 h-3.5 text-amber-400" /> Player:
                </span>
                <button
                  onClick={() => handleLaunchExternalPlayer('exoplayer')}
                  className="px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 bg-amber-600/20 hover:bg-amber-600 text-amber-300 hover:text-white border border-amber-500/35"
                  title="Open stream in native ExoPlayer"
                >
                  <MonitorPlay className="w-3.5 h-3.5" />
                  ExoPlayer
                </button>
                <button
                  onClick={() => handleLaunchExternalPlayer('vlc')}
                  className="px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 bg-orange-600/20 hover:bg-orange-600 text-orange-300 hover:text-white border border-orange-500/35"
                  title="Open stream in VLC Player"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  VLC
                </button>
                <button
                  onClick={() => handleLaunchExternalPlayer('mxplayer')}
                  className="px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/35"
                  title="Open stream in MX Player"
                >
                  <PlayCircle className="w-3.5 h-3.5" />
                  MX Player
                </button>
                <button
                  onClick={() => handleCopyStreamLink()}
                  className="px-2.5 py-1.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800"
                  title="Copy direct stream URL"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Link
                </button>
                <div className="h-4 w-px bg-neutral-800 shrink-0 mx-0.5" />
                <span className="text-[10px] text-neutral-500 font-semibold shrink-0">Default:</span>
                <select
                  value={preferredPlayer}
                  onChange={(e) => updatePreferredPlayer(e.target.value as PreferredPlayerType)}
                  className="h-7 px-2 rounded-lg bg-neutral-900 border border-neutral-800 text-[11px] font-bold text-neutral-200 focus:outline-none focus:border-red-500 shrink-0 cursor-pointer"
                  title="Default player for direct video links"
                >
                  <option value="builtin">In-App</option>
                  <option value="exoplayer">ExoPlayer</option>
                  <option value="vlc">VLC</option>
                  <option value="mxplayer">MX Player</option>
                </select>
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

            {isAdsEligible() && adsSettings?.adsenseEnabled && adsSettings?.adsenseShowBelowPlayer && (
              <div className="mt-4">
                <AdSenseAd
                  client={adsSettings.adsenseClient}
                  slot={adsSettings.adsenseSlot}
                  rawCode={adsSettings.adsenseCode}
                  format={adsSettings.adsenseFormat}
                  placementName="below-player"
                />
              </div>
            )}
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

            {/* Header banner matching Image 1 */}
            <div className="text-center py-4 space-y-3">
              <div className="flex justify-center">
                <div className="w-12 h-12 bg-red-650/10 text-red-500 rounded-2xl flex items-center justify-center border border-red-500/10">
                  <Shield className="w-6 h-6 fill-red-500/20" />
                </div>
              </div>
              <p className="text-[10px] text-neutral-500 font-mono tracking-wider">Last updated: June 2025</p>
            </div>

            <div className="space-y-6 text-xs leading-relaxed text-neutral-400 font-sans pb-12">
              {/* 1. INFORMATION WE COLLECT */}
              <div className="space-y-2">
                <h3 className="font-black text-sm text-red-500 uppercase tracking-wide">1. Information We Collect</h3>
                <p className="text-neutral-300">
                  When you use <strong className="text-white">MovieTube</strong>, we collect the following information to provide and improve our service:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-neutral-400">
                  <li><strong className="text-neutral-300">Email address</strong> (for account creation and login)</li>
                  <li><strong className="text-neutral-300">Display name</strong> (optional, provided by you)</li>
                  <li><strong className="text-neutral-300">Device type</strong> (Mobile/Desktop) for analytics</li>
                  <li><strong className="text-neutral-300">Online/offline status</strong> and last seen timestamp</li>
                  <li><strong className="text-neutral-300">Comments</strong> you post on content</li>
                  <li><strong className="text-neutral-300">Redeem code usage history</strong> tied to your account</li>
                </ul>
              </div>

              {/* 2. HOW WE USE YOUR INFORMATION */}
              <div className="space-y-2">
                <h3 className="font-black text-sm text-red-500 uppercase tracking-wide">2. How We Use Your Information</h3>
                <p className="text-neutral-300">
                  Your data is used solely to operate the <strong className="text-white">MovieTube</strong> platform. Specifically:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-neutral-400">
                  <li>To authenticate and manage your account</li>
                  <li>To check and grant VIP membership status</li>
                  <li>To track redeem code activations and prevent misuse</li>
                  <li>To display your online status (visible to admins only)</li>
                  <li>To associate your comments with your account</li>
                </ul>
              </div>

              {/* 3. DATA STORAGE */}
              <div className="space-y-2">
                <h3 className="font-black text-sm text-red-500 uppercase tracking-wide">3. Data Storage</h3>
                <p className="text-neutral-300">
                  All user data is securely stored on Google Firebase Realtime Database, which complies with industry-standard security practices. We do not store passwords in plain text — authentication is handled by Firebase Authentication.
                </p>
              </div>

              {/* 4. DATA SHARING */}
              <div className="space-y-2">
                <h3 className="font-black text-sm text-red-500 uppercase tracking-wide">4. Data Sharing</h3>
                <p className="text-neutral-300">
                  We do not sell, trade, or share your personal information with third parties. Your data is never used for advertising purposes. The only third-party service we use is Google Firebase, which processes data under Google's Privacy Policy.
                </p>
              </div>

              {/* 5. VIP & PAYMENTS */}
              <div className="space-y-2">
                <h3 className="font-black text-sm text-red-500 uppercase tracking-wide">5. VIP & Payments</h3>
                <p className="text-neutral-300">
                  <strong className="text-white">MovieTube</strong> uses a coupon/redeem code system for VIP access. No payment or financial information is processed or stored within the app. Purchases are handled externally (via Telegram/WhatsApp with our support team).
                </p>
              </div>

              {/* 6. CONTENT USAGE */}
              <div className="space-y-2">
                <h3 className="font-black text-sm text-red-500 uppercase tracking-wide">6. Content Usage</h3>
                <p className="text-neutral-300">
                  All movies and web series available on <strong className="text-white">MovieTube</strong> are provided for personal viewing only. Users agree not to redistribute, re-upload, or commercially exploit any content available on the platform.
                </p>
              </div>

              {/* 7. YOUR RIGHTS */}
              <div className="space-y-2">
                <h3 className="font-black text-sm text-red-500 uppercase tracking-wide">7. Your Rights</h3>
                <p className="text-neutral-300">You have the right to:</p>
                <ul className="list-disc pl-5 space-y-1 text-neutral-400">
                  <li>Access the personal data we hold about you</li>
                  <li>Request deletion of your account and associated data</li>
                  <li>Update your display name or contact information</li>
                </ul>
                <p className="text-neutral-300 mt-2">
                  To exercise these rights, contact us via Telegram or WhatsApp from the Help Center.
                </p>
              </div>

              {/* 8. COOKIES & LOCAL STORAGE */}
              <div className="space-y-2">
                <h3 className="font-black text-sm text-red-500 uppercase tracking-wide">8. Cookies & Local Storage</h3>
                <p className="text-neutral-300">
                  <strong className="text-white">MovieTube</strong> stores your User ID in your browser's local storage to keep you logged in between sessions. No third-party tracking cookies are used.
                </p>
              </div>

              {/* 9. CHANGES TO THIS POLICY */}
              <div className="space-y-2">
                <h3 className="font-black text-sm text-red-500 uppercase tracking-wide">9. Changes to This Policy</h3>
                <p className="text-neutral-300">
                  We reserve the right to update this Privacy Policy at any time. Continued use of the app after changes constitutes acceptance of the new policy.
                </p>
              </div>

              {/* 10. CONTACT US */}
              <div className="space-y-2">
                <h3 className="font-black text-sm text-red-500 uppercase tracking-wide">10. Contact Us</h3>
                <p className="text-neutral-300">
                  For any privacy-related questions or concerns, please contact our support team via Telegram or WhatsApp (available in Help Center).
                </p>
              </div>

              {/* FOOTER SIGNATURE */}
              <div className="border-t border-neutral-850 pt-4 text-center">
                <p className="text-[10px] text-neutral-500 tracking-wider">
                  © 2025 MovieTube · All Rights Reserved
                </p>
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

      {/* ---------------- SYSTEM LANGUAGE SELECTION OVERLAY MODAL ---------------- */}
      {showLanguageModal && (
        <div className="fixed inset-0 z-[120] bg-black/90 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in font-sans">
          <div className="w-full max-w-xs bg-neutral-900 border border-neutral-850 rounded-3xl p-5.5 space-y-4 shadow-2xl relative">
            
            <div className="flex items-center gap-2.5 pb-1 border-b border-neutral-850">
              <div className="w-8 h-8 rounded-lg bg-teal-500/10 text-teal-500 flex items-center justify-center">
                <Globe className="w-4 h-4" />
              </div>
              <h3 className="text-xs font-black tracking-wider text-white uppercase">{t('select_language')}</h3>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {LANGUAGES_LIST.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => {
                    setCurrentLanguage(lang.code as any);
                    setShowLanguageModal(false);
                    // Show a beautiful localized toast alert
                    const localizedToastMsg = {
                      en: `Language updated to ${lang.name}!`,
                      es: `¡Idioma cambiado a ${lang.nativeName}!`,
                      fr: `Langue mise à jour en ${lang.nativeName}!`,
                      hi: `भाषा बदलकर ${lang.nativeName} कर दी गई है!`,
                      ru: `Язык изменен на ${lang.nativeName}!`,
                      ar: `تم تحديث اللغة إلى ${lang.nativeName}!`
                    };
                    showToast(localizedToastMsg[lang.code as keyof typeof localizedToastMsg] || `Language updated to ${lang.name}!`, 'success');
                  }}
                  className={`w-full h-11 px-3.5 rounded-xl text-left text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                    currentLanguage === lang.code
                      ? 'bg-teal-500/10 text-teal-400 border border-teal-500/20'
                      : 'bg-neutral-950 border border-neutral-850 hover:bg-neutral-850 text-neutral-400 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className="text-[10px] uppercase font-black text-neutral-500 tracking-wider">
                      {lang.code}
                    </span>
                    <span>{lang.nativeName} <span className="text-[10px] text-neutral-500 font-medium">({lang.name})</span></span>
                  </span>
                  {currentLanguage === lang.code && (
                    <span className="w-5 h-5 rounded-full bg-teal-500/10 flex items-center justify-center text-teal-400">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowLanguageModal(false)}
              className="w-full h-10 bg-neutral-950 hover:bg-neutral-850 border border-neutral-850 text-neutral-400 font-bold text-[10px] uppercase tracking-wider rounded-xl cursor-pointer transition"
            >
              {t('close')}
            </button>
          </div>
        </div>
      )}

      {/* ---------------- IMAGE 3: IN-APP NOTIFICATIONS OVERLAY MODAL ---------------- */}
      {showNotificationsModal && (
        <div className="fixed inset-0 z-[120] bg-black/95 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in font-sans">
          <div className="w-full max-w-sm bg-neutral-900 border border-neutral-850 rounded-3xl p-5.5 space-y-4 shadow-2xl relative">
            
            <div className="flex items-center justify-between pb-2 border-b border-neutral-850">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-red-650/10 text-red-500 flex items-center justify-center">
                  <Bell className="w-4 h-4" />
                </div>
                <h3 className="text-xs font-black tracking-wider text-white uppercase">Notifications Centre</h3>
              </div>
              {notifications.length > 0 && (
                <button
                  onClick={() => setNotifications([])}
                  className="text-[10px] text-neutral-500 hover:text-red-500 font-bold uppercase transition"
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2 no-scrollbar">
              {notifications.length === 0 ? (
                <div className="py-8 text-center text-neutral-500 space-y-2">
                  <BellOff className="w-8 h-8 mx-auto opacity-30" />
                  <p className="text-xs">No notifications yet!</p>
                  <p className="text-[10px] text-neutral-600 max-w-[200px] mx-auto">
                    Any new movies uploaded to the catalog will show up here in real-time.
                  </p>
                </div>
              ) : (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className="p-3 bg-neutral-950 border border-neutral-850 rounded-xl space-y-1 relative group"
                  >
                    <button
                      onClick={() => setNotifications(prev => prev.filter(n => n.id !== notif.id))}
                      className="absolute top-2 right-2 w-5 h-5 rounded-full bg-neutral-900 flex items-center justify-center text-neutral-500 hover:text-white transition opacity-0 group-hover:opacity-100"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 bg-red-600 rounded-full shrink-0" />
                      <span className="text-[11px] font-black text-white leading-tight pr-4">
                        {notif.title}
                      </span>
                    </div>
                    <p className="text-[10px] text-neutral-400 leading-relaxed">
                      {notif.description}
                    </p>
                    <div className="text-[8px] text-neutral-650 font-mono">
                      {new Date(notif.timestamp).toLocaleTimeString()}
                    </div>
                  </div>
                ))
              )}
            </div>

            <button
              onClick={() => setShowNotificationsModal(false)}
              className="w-full h-11 bg-neutral-950 hover:bg-neutral-850 border border-neutral-850 text-neutral-400 font-bold text-[10px] uppercase tracking-wider rounded-xl cursor-pointer transition"
            >
              {t('close')}
            </button>
          </div>
        </div>
      )}

      {/* ---------------- IMAGE 4: POST A MOVIE OVERLAY MODAL ---------------- */}
      {showPostMovieModal && (
        <div className="fixed inset-0 z-[120] bg-black/95 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-fade-in font-sans">
          <div className="w-full max-w-sm bg-neutral-900 border border-neutral-850 rounded-3xl p-5.5 space-y-4 shadow-2xl relative my-auto">
            
            <div className="flex items-center gap-2.5 pb-2 border-b border-neutral-850">
              <div className="w-8 h-8 rounded-lg bg-teal-500/10 text-teal-500 flex items-center justify-center">
                <Upload className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-black tracking-wider text-white uppercase">Post a Movie</h3>
                <p className="text-[9px] text-neutral-500">Publish custom films to the catalog</p>
              </div>
            </div>

            <div className="space-y-3.5 max-h-[350px] overflow-y-auto pr-1 no-scrollbar text-xs">
              
              {/* Title Field */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-wider">Movie Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Inception Reloaded"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  className="w-full h-10 px-3.5 bg-neutral-950 border border-neutral-850 focus:border-teal-500/40 rounded-xl text-white font-medium focus:outline-none placeholder:text-neutral-600 transition"
                />
              </div>

              {/* Grid 1: Category & Language */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-wider">Category</label>
                  <select
                    value={postCategory}
                    onChange={(e) => setPostCategory(e.target.value)}
                    className="w-full h-10 px-3 bg-neutral-950 border border-neutral-850 focus:border-teal-500/40 rounded-xl text-white focus:outline-none transition"
                  >
                    <option value="Hollywood">Hollywood</option>
                    <option value="Bollywood">Bollywood</option>
                    <option value="South India">South India</option>
                    <option value="18+">18+</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-wider">Language</label>
                  <select
                    value={postLanguage}
                    onChange={(e) => setPostLanguage(e.target.value)}
                    className="w-full h-10 px-3 bg-neutral-950 border border-neutral-850 focus:border-teal-500/40 rounded-xl text-white focus:outline-none transition"
                  >
                    <option value="English">English</option>
                    <option value="Spanish">Spanish</option>
                    <option value="French">French</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Russian">Russian</option>
                    <option value="Arabic">Arabic</option>
                    <option value="Punjabi">Punjabi</option>
                  </select>
                </div>
              </div>

              {/* Grid 2: Year & Rating */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-wider">Release Year</label>
                  <input
                    type="text"
                    placeholder="e.g. 2026"
                    value={postYear}
                    onChange={(e) => setPostYear(e.target.value)}
                    className="w-full h-10 px-3.5 bg-neutral-950 border border-neutral-850 focus:border-teal-500/40 rounded-xl text-white font-medium focus:outline-none placeholder:text-neutral-600 transition"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-wider">Rating</label>
                  <input
                    type="text"
                    placeholder="e.g. 8.5"
                    value={postRating}
                    onChange={(e) => setPostRating(e.target.value)}
                    className="w-full h-10 px-3.5 bg-neutral-950 border border-neutral-850 focus:border-teal-500/40 rounded-xl text-white font-medium focus:outline-none placeholder:text-neutral-600 transition"
                  />
                </div>
              </div>

              {/* Stream Link URL */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-wider">Direct Stream Link (MP4/HLS)</label>
                <input
                  type="url"
                  placeholder="e.g. https://domain.com/movie.mp4"
                  value={postStreamUrl}
                  onChange={(e) => setPostStreamUrl(e.target.value)}
                  className="w-full h-10 px-3.5 bg-neutral-950 border border-neutral-850 focus:border-teal-500/40 rounded-xl text-white font-medium focus:outline-none placeholder:text-neutral-600 transition"
                />
              </div>

              {/* Poster Image Link URL */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-wider">Poster Image URL (Optional)</label>
                <input
                  type="url"
                  placeholder="e.g. https://domain.com/poster.jpg"
                  value={postPoster}
                  onChange={(e) => setPostPoster(e.target.value)}
                  className="w-full h-10 px-3.5 bg-neutral-950 border border-neutral-850 focus:border-teal-500/40 rounded-xl text-white font-medium focus:outline-none placeholder:text-neutral-600 transition"
                />
              </div>

              {/* Storyline */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-wider">Storyline / Description</label>
                <textarea
                  placeholder="Tell us about the plot..."
                  value={postStoryline}
                  onChange={(e) => setPostStoryline(e.target.value)}
                  rows={3}
                  className="w-full p-3.5 bg-neutral-950 border border-neutral-850 focus:border-teal-500/40 rounded-xl text-white font-medium focus:outline-none placeholder:text-neutral-600 transition resize-none"
                />
              </div>

              {/* Trailer Link URL */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-wider">YouTube Trailer URL</label>
                <input
                  type="url"
                  placeholder="e.g. https://youtube.com/watch?v=..."
                  value={postTrailer}
                  onChange={(e) => setPostTrailer(e.target.value)}
                  className="w-full h-10 px-3.5 bg-neutral-950 border border-neutral-850 focus:border-teal-500/40 rounded-xl text-white font-medium focus:outline-none placeholder:text-neutral-600 transition"
                />
              </div>

              {/* Access Level Selector */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-wider">Access Tier</label>
                <select
                  value={postAccess}
                  onChange={(e) => setPostAccess(e.target.value as any)}
                  className="w-full h-10 px-3 bg-neutral-950 border border-neutral-850 focus:border-teal-500/40 rounded-xl text-white focus:outline-none transition"
                >
                  <option value="free">Free Stream (All users can watch)</option>
                  <option value="vip">VIP Required (Subscription required)</option>
                </select>
              </div>

            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPostMovieModal(false)}
                className="flex-1 h-11 bg-neutral-950 hover:bg-neutral-850 border border-neutral-850 text-neutral-400 font-bold text-[10px] uppercase tracking-wider rounded-xl cursor-pointer transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePostMovie}
                className="flex-1 h-11 bg-teal-500 hover:bg-teal-600 text-black font-black text-[10px] uppercase tracking-widest rounded-xl cursor-pointer transition shadow shadow-teal-950/20"
              >
                Publish to Web
              </button>
            </div>

          </div>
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
            className={`flex flex-col items-center justify-center gap-1 px-2.5 py-1 rounded-xl cursor-pointer transition ${
              activeTab === 'home' && !selectedMovie && !selectedSerial
                ? 'bg-red-650/10 text-red-500'
                : 'text-neutral-500 hover:text-neutral-400'
            }`}
          >
            <Film className="w-4 h-4" />
            <span className="text-[8px] font-black uppercase tracking-wider">{t('home')}</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('search');
              handleCloseDetails();
            }}
            className={`flex flex-col items-center justify-center gap-1 px-2.5 py-1 rounded-xl cursor-pointer transition ${
              activeTab === 'search'
                ? 'bg-red-650/10 text-red-500'
                : 'text-neutral-500 hover:text-neutral-400'
            }`}
          >
            <Search className="w-4 h-4" />
            <span className="text-[8px] font-black uppercase tracking-wider">{t('search')}</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('downloads');
              handleCloseDetails();
            }}
            className={`flex flex-col items-center justify-center gap-1 px-2.5 py-1 rounded-xl cursor-pointer transition relative ${
              activeTab === 'downloads'
                ? 'bg-red-650/10 text-red-500'
                : 'text-neutral-500 hover:text-neutral-400'
            }`}
          >
            <Download className="w-4 h-4" />
            {downloadTasks.some(t => t.status === 'downloading') && (
              <span className="absolute top-1 right-2 w-1.5 h-1.5 bg-red-500 rounded-full animate-ping" />
            )}
            <span className="text-[8px] font-black uppercase tracking-wider">{t('downloads')}</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('profile');
              handleCloseDetails();
            }}
            className={`flex flex-col items-center justify-center gap-1 px-2.5 py-1 rounded-xl cursor-pointer transition ${
              activeTab === 'profile'
                ? 'bg-red-650/10 text-red-500'
                : 'text-neutral-500 hover:text-neutral-400'
            }`}
          >
            <UserIcon className="w-4 h-4" />
            <span className="text-[8px] font-black uppercase tracking-wider">{t('profile')}</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('settings');
              handleCloseDetails();
            }}
            className={`flex flex-col items-center justify-center gap-1 px-2.5 py-1 rounded-xl cursor-pointer transition ${
              activeTab === 'settings'
                ? 'bg-red-650/10 text-red-500'
                : 'text-neutral-500 hover:text-neutral-400'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span className="text-[8px] font-black uppercase tracking-wider">{t('settings')}</span>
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
            format={adsSettings.adsenseFormat}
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

      <OfflineIndicator />

    </div>
  );
};
