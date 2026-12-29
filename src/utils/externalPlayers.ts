import { Capacitor, registerPlugin } from '@capacitor/core';

export type ExternalPlayerType = 'exoplayer' | 'vlc' | 'mxplayer';
export type PreferredPlayerType = 'builtin' | ExternalPlayerType;

interface ExternalPlayerResult {
  status: 'opened' | 'opened_chooser' | 'not_installed' | 'error';
  player: string;
  message?: string;
}

interface ExternalPlayerNativePlugin {
  openPlayer(options: {
    url: string;
    title: string;
    player: ExternalPlayerType;
    mimeType: string;
  }): Promise<ExternalPlayerResult>;
}

const ExternalPlayerNative = registerPlugin<ExternalPlayerNativePlugin>('ExternalPlayer');

const PREFERRED_PLAYER_KEY = 'movietube_preferred_player';

export const PLAYER_LABELS: Record<PreferredPlayerType, string> = {
  builtin: 'In-App Player',
  exoplayer: 'ExoPlayer',
  vlc: 'VLC',
  mxplayer: 'MX Player',
};

export const PLAY_STORE_URLS: Record<'vlc' | 'mxplayer', string> = {
  vlc: 'https://play.google.com/store/apps/details?id=org.videolan.vlc',
  mxplayer: 'https://play.google.com/store/apps/details?id=com.mxtech.videoplayer.ad',
};

export const getPreferredPlayer = (): PreferredPlayerType => {
  try {
    const saved = localStorage.getItem(PREFERRED_PLAYER_KEY);
    if (saved === 'builtin' || saved === 'exoplayer' || saved === 'vlc' || saved === 'mxplayer') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'builtin';
};

export const setPreferredPlayer = (player: PreferredPlayerType): void => {
  try {
    localStorage.setItem(PREFERRED_PLAYER_KEY, player);
  } catch {
    // ignore storage errors
  }
};

export const detectMimeType = (url: string): string => {
  const lower = (url || '').toLowerCase();
  const clean = lower.split('?')[0].split('#')[0];

  if (clean.endsWith('.m3u8')) return 'application/x-mpegURL';
  if (clean.endsWith('.mpd')) return 'application/dash+xml';
  if (clean.endsWith('.webm')) return 'video/webm';
  if (clean.endsWith('.mkv')) return 'video/x-matroska';
  if (clean.endsWith('.3gp')) return 'video/3gpp';
  if (clean.endsWith('.avi')) return 'video/x-msvideo';
  if (clean.endsWith('.mov')) return 'video/quicktime';
  if (clean.endsWith('.ogg') || clean.endsWith('.ogv')) return 'video/ogg';
  if (
    clean.endsWith('.mp4') ||
    lower.includes('.workers.dev/v/') ||
    lower.includes('nhcdn.') ||
    lower.includes('videoplayback')
  ) {
    return 'video/mp4';
  }
  return 'video/*';
};

export const isAndroidBrowser = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent || '');
};

export const isNativeAndroid = (): boolean => {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
};

/**
 * Builds an Android intent:// URI that Chrome and other Android browsers can use
 * to launch VLC or MX Player directly with the video URL, title, and Play Store fallback.
 */
export const buildAndroidIntentUrl = (
  url: string,
  title: string,
  player: 'vlc' | 'mxplayer'
): string => {
  const trimmed = url.trim();
  let scheme = 'https';
  let withoutScheme = trimmed;

  const schemeMatch = trimmed.match(/^(https?):\/\//i);
  if (schemeMatch) {
    scheme = schemeMatch[1].toLowerCase();
    withoutScheme = trimmed.slice(schemeMatch[0].length);
  }

  const pkg = player === 'vlc' ? 'org.videolan.vlc' : 'com.mxtech.videoplayer.ad';
  const mimeType = detectMimeType(trimmed);
  const encodedTitle = encodeURIComponent(title || 'MovieTube');
  const encodedFallback = encodeURIComponent(PLAY_STORE_URLS[player]);

  return `intent://${withoutScheme}#Intent;scheme=${scheme};action=android.intent.action.VIEW;type=${mimeType};package=${pkg};S.title=${encodedTitle};S.browser_fallback_url=${encodedFallback};end`;
};

export interface LaunchStreamResult {
  ok: boolean;
  fallbackToInApp?: boolean;
  message: string;
  severity: 'success' | 'info' | 'error';
}

/**
 * Launches a direct video stream in ExoPlayer (native Android Media3), VLC, or MX Player.
 */
export const launchStreamPlayer = async (
  player: ExternalPlayerType,
  url: string,
  title: string
): Promise<LaunchStreamResult> => {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
    return {
      ok: false,
      message: 'This player requires a direct http/https video link (MP4, M3U8, MKV, or CDN stream).',
      severity: 'error',
    };
  }

  const safeTitle = (title || 'MovieTube Stream').trim();
  const mimeType = detectMimeType(cleanUrl);

  // 1. Inside the MovieTube Android APK: use the real native Capacitor plugin
  if (isNativeAndroid()) {
    try {
      const result = await ExternalPlayerNative.openPlayer({
        url: cleanUrl,
        title: safeTitle,
        player,
        mimeType,
      });

      if (result.status === 'opened') {
        return {
          ok: true,
          message:
            player === 'exoplayer'
              ? `Opened in native ExoPlayer`
              : `Launched in ${PLAYER_LABELS[player]}`,
          severity: 'success',
        };
      }

      if (result.status === 'opened_chooser') {
        return {
          ok: true,
          message: `${PLAYER_LABELS[player]} not found — opened Android video player chooser.`,
          severity: 'info',
        };
      }

      if (result.status === 'not_installed') {
        return {
          ok: false,
          fallbackToInApp: player === 'exoplayer',
          message:
            result.message ||
            `${PLAYER_LABELS[player]} is not installed. Please install it from the Play Store or use ExoPlayer.`,
          severity: 'error',
        };
      }

      return {
        ok: false,
        fallbackToInApp: player === 'exoplayer',
        message: result.message || `Could not open ${PLAYER_LABELS[player]}.`,
        severity: 'error',
      };
    } catch (err) {
      console.error('Native ExternalPlayer error:', err);
      return {
        ok: false,
        fallbackToInApp: true,
        message:
          player === 'exoplayer'
            ? 'Native ExoPlayer is unavailable — playing in built-in player.'
            : `Could not launch ${PLAYER_LABELS[player]}. Make sure the APK is rebuilt with the latest update.`,
        severity: 'error',
      };
    }
  }

  // 2. On Android mobile browsers (Chrome, Samsung Internet, etc.)
  if (isAndroidBrowser()) {
    if (player === 'exoplayer') {
      return {
        ok: true,
        fallbackToInApp: true,
        message: 'Playing in In-App player (full native ExoPlayer runs inside the MovieTube Android APK).',
        severity: 'info',
      };
    }

    try {
      const intentUrl = buildAndroidIntentUrl(cleanUrl, safeTitle, player);
      const anchor = document.createElement('a');
      anchor.href = intentUrl;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      setTimeout(() => {
        if (anchor.parentNode) {
          anchor.parentNode.removeChild(anchor);
        }
      }, 500);

      return {
        ok: true,
        message: `Opening stream in ${PLAYER_LABELS[player]}...`,
        severity: 'success',
      };
    } catch (err) {
      console.error('Failed to trigger Android intent URL:', err);
      return {
        ok: false,
        message: `Could not launch ${PLAYER_LABELS[player]}. Try copying the stream link and opening it manually.`,
        severity: 'error',
      };
    }
  }

  // 3. Desktop / iOS browsers
  if (player === 'exoplayer') {
    return {
      ok: true,
      fallbackToInApp: true,
      message: 'Playing with built-in HTML5 player (native ExoPlayer runs inside the MovieTube Android APK).',
      severity: 'info',
    };
  }

  // Copy link as convenience on desktop/iOS where Android intents aren't supported
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(cleanUrl);
      return {
        ok: false,
        message: `${PLAYER_LABELS[player]} direct launch is supported on Android / APK. Stream link copied to clipboard!`,
        severity: 'info',
      };
    }
  } catch {
    // ignore clipboard errors
  }

  return {
    ok: false,
    message: `${PLAYER_LABELS[player]} direct launch is supported on Android / APK. Use the Copy Link button to open it manually.`,
    severity: 'info',
  };
};
