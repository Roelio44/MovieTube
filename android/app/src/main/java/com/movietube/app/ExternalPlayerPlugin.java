package com.movietube.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.text.TextUtils;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ExternalPlayer")
public class ExternalPlayerPlugin extends Plugin {

    private static final String PKG_VLC = "org.videolan.vlc";
    private static final String PKG_MX_PRO = "com.mxtech.videoplayer.pro";
    private static final String PKG_MX_FREE = "com.mxtech.videoplayer.ad";

    @PluginMethod
    public void openPlayer(PluginCall call) {
        String url = call.getString("url", "");
        String title = call.getString("title", "MovieTube");
        String playerType = call.getString("player", "exoplayer");
        String mimeType = call.getString("mimeType", "video/*");

        if (TextUtils.isEmpty(url)) {
            JSObject res = new JSObject();
            res.put("status", "error");
            res.put("player", playerType);
            res.put("message", "Stream URL is empty.");
            call.resolve(res);
            return;
        }

        if (TextUtils.isEmpty(mimeType)) {
            mimeType = "video/*";
        }

        JSObject res = new JSObject();
        res.put("player", playerType);

        try {
            if ("exoplayer".equalsIgnoreCase(playerType)) {
                Intent exoIntent = new Intent(getContext(), ExoPlayerActivity.class);
                exoIntent.putExtra(ExoPlayerActivity.EXTRA_STREAM_URL, url);
                exoIntent.putExtra(ExoPlayerActivity.EXTRA_STREAM_TITLE, title);
                exoIntent.putExtra(ExoPlayerActivity.EXTRA_MIME_TYPE, mimeType);
                getActivity().startActivity(exoIntent);
                res.put("status", "opened");
                call.resolve(res);
                return;
            }

            Uri videoUri = Uri.parse(url);

            if ("vlc".equalsIgnoreCase(playerType)) {
                if (isPackageInstalled(PKG_VLC)) {
                    Intent vlcIntent = new Intent(Intent.ACTION_VIEW);
                    vlcIntent.setDataAndType(videoUri, mimeType);
                    vlcIntent.setPackage(PKG_VLC);
                    vlcIntent.putExtra("title", title);
                    vlcIntent.putExtra("from_start", false);
                    vlcIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(vlcIntent);
                    res.put("status", "opened");
                    call.resolve(res);
                    return;
                }
                openFallbackChooserOrStore(videoUri, mimeType, title, PKG_VLC, "VLC", res);
                call.resolve(res);
                return;
            }

            if ("mxplayer".equalsIgnoreCase(playerType)) {
                String mxPackage = null;
                if (isPackageInstalled(PKG_MX_PRO)) {
                    mxPackage = PKG_MX_PRO;
                } else if (isPackageInstalled(PKG_MX_FREE)) {
                    mxPackage = PKG_MX_FREE;
                }

                if (mxPackage != null) {
                    Intent mxIntent = new Intent(Intent.ACTION_VIEW);
                    mxIntent.setDataAndType(videoUri, mimeType);
                    mxIntent.setPackage(mxPackage);
                    mxIntent.putExtra("title", title);
                    mxIntent.putExtra("decode_mode", (byte) 2);
                    mxIntent.putExtra("return_result", false);
                    mxIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(mxIntent);
                    res.put("status", "opened");
                    call.resolve(res);
                    return;
                }
                openFallbackChooserOrStore(videoUri, mimeType, title, PKG_MX_FREE, "MX Player", res);
                call.resolve(res);
                return;
            }

            res.put("status", "error");
            res.put("message", "Unknown player: " + playerType);
            call.resolve(res);
        } catch (ActivityNotFoundException e) {
            res.put("status", "not_installed");
            res.put("message", "Requested player is not installed on this device.");
            call.resolve(res);
        } catch (Exception e) {
            res.put("status", "error");
            res.put("message", e.getMessage() != null ? e.getMessage() : "Failed to launch video player.");
            call.resolve(res);
        }
    }

    private boolean isPackageInstalled(String packageName) {
        try {
            getContext().getPackageManager().getPackageInfo(packageName, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    private void openFallbackChooserOrStore(
            Uri videoUri,
            String mimeType,
            String title,
            String storePackage,
            String label,
            JSObject res
    ) {
        try {
            Intent generic = new Intent(Intent.ACTION_VIEW);
            generic.setDataAndType(videoUri, mimeType);
            generic.putExtra("title", title);
            Intent chooser = Intent.createChooser(generic, "Play with video player");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            res.put("status", "opened_chooser");
            res.put("message", label + " is not installed — opened player chooser.");
        } catch (Exception ignored) {
            try {
                Intent marketIntent = new Intent(
                        Intent.ACTION_VIEW,
                        Uri.parse("https://play.google.com/store/apps/details?id=" + storePackage)
                );
                marketIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(marketIntent);
            } catch (Exception ignoredStore) {
                // ignore
            }
            res.put("status", "not_installed");
            res.put("message", label + " is not installed. Opening Play Store.");
        }
    }
}
