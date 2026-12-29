# Building MovieTube as an Android APK

MovieTube is fully configured to build an installable **Android APK** in three ways: via **GitHub Actions** (automatic cloud build — no PC needed), **Android Studio** (local native build), or **PWABuilder** (from the deployed web URL).

---

## Method 1: GitHub Actions (Automatic Cloud Build — Recommended)

1. Push this project to your GitHub repository (branch `main`).
2. GitHub automatically runs the **Build MovieTube Android APK** workflow (`.github/workflows/build-apk.yml`).
3. You can also trigger it manually anytime:
   - Open your repo → **Actions** tab → **Build MovieTube Android APK** → **Run workflow**.
4. When the job finishes, download either:
   - **MovieTube-Debug-APK** (`app-debug.apk`)
   - **MovieTube-Release-APK** (`app-release.apk`) — installable directly on Android even without a custom keystore (automatically signed with a fallback key if no secret is set).

### Creating a GitHub Release with APK attached
```bash
git tag v1.0.0
git push origin v1.0.0
```
The workflow builds both APKs and attaches them to a new GitHub Release automatically.

### Optional: Custom Play Store Release Signing
To sign release APKs with your own `.jks` keystore, add these GitHub Repository Secrets under **Settings → Secrets and variables → Actions**:
- `ANDROID_KEYSTORE_BASE64` — Base64-encoded contents of your `.jks` keystore file
- `ANDROID_KEYSTORE_PASSWORD` — Keystore password
- `ANDROID_KEY_ALIAS` — Key alias name
- `ANDROID_KEY_PASSWORD` — Key password

---

## Method 2: Build Locally with Android Studio

Requirements: **Node.js 22+**, **JDK 21**, and **Android Studio** (Android SDK API 36).

```bash
# 1. Install dependencies
npm install

# 2. Build the web app and sync into /android
npm run build:mobile

# 3. Open the native Android project in Android Studio
npm run cap:open
```

In Android Studio:
- **Test APK**: Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
- **Signed Release APK**: Click **Build → Generate Signed Bundle / APK... → APK**.

Or via command line:
```bash
cd android
./gradlew assembleDebug
# Output: android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Method 3: PWABuilder (Instant APK from Live URL)

Because MovieTube now ships with a complete Web App Manifest, service worker, and 192/512/maskable PNG icons, you can also package the live deployed URL directly at **https://www.pwabuilder.com**:
1. Paste your deployed MovieTube URL into PWABuilder.
2. Click **Package for Stores → Android**.
3. Download the generated APK/AAB package.

---

## What Was Configured for Android APK Compatibility

- **Capacitor 8.4.1** (`com.movietube.app`, app name `MovieTube`, dark `#000000` background).
- **Android Gradle fixes**: Upgraded AGP to `8.13.0`, Gradle wrapper to `8.14.3`, and `compileSdkVersion`/`targetSdkVersion` to `36` to match `@capacitor/android@8.4.1`.
- **Resource fixes**: Added missing `res/values/colors.xml`, replaced corrupted `splash.png` assets, and generated MovieTube launcher icons (mdpi–xxxhdpi + adaptive + maskable) and splash screens.
- **Streaming compatibility**: Enabled hardware acceleration, mixed-content support, cleartext network security config, and `INTERNET` / `ACCESS_NETWORK_STATE` / `WAKE_LOCK` / `POST_NOTIFICATIONS` permissions for smooth SuperEmbed, VidSrc, and direct MP4/HLS playback.
- **PWA compliance**: Full manifest (`vite-plugin-pwa`), PNG icons (`192x192`, `512x512`, `maskable`, `180x180` Apple touch icon), offline caching, offline indicator banner, and in-app **Install App** button.
