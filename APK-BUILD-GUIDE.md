# MovieTube APK Build Guide

## Prerequisites
Before starting, install these tools on your computer:

1. **Node.js & npm** - [Download](https://nodejs.org/)
2. **Java Development Kit (JDK)** - Version 11 or higher - [Download](https://www.oracle.com/java/technologies/downloads/)
3. **Android SDK** - Download [Android Studio](https://developer.android.com/studio)
4. **Git** - [Download](https://git-scm.com/)

## Setup Environment Variables

### Windows
1. Press `Win + R`, type `sysdm.cpl` and press Enter
2. Go to **Advanced** tab → **Environment Variables**
3. Add:
   - `JAVA_HOME` = `C:\Program Files\Java\jdk-11` (your JDK path)
   - `ANDROID_HOME` = `C:\Users\YourUsername\AppData\Local\Android\sdk`

### macOS/Linux
```bash
export JAVA_HOME=$(/usr/libexec/java_home)
export ANDROID_HOME=$HOME/Library/Android/sdk
```

## Build Steps

### Step 1: Install Dependencies
```bash
npm install
npm install -g @capacitor/cli
```

### Step 2: Build Your Website
```bash
npm run build
```

### Step 3: Initialize Capacitor
```bash
npx cap init
```
When asked:
- **App name:** MovieTube
- **App Package ID:** com.movietube.app

### Step 4: Add Android Platform
```bash
npx cap add android
```

### Step 5: Sync and Open in Android Studio
```bash
npx cap sync android
npx cap open android
```

### Step 6: Build APK
In Android Studio:
1. Click **Build** (top menu)
2. Select **Build Bundle(s) / APK(s)** → **Build APK(s)**
3. Wait for completion
4. APK location: `android/app/build/outputs/apk/debug/app-debug.apk`

### Step 7: Transfer to Phone
- Connect your Android phone via USB
- Enable **Developer Mode** (tap Build Number 7 times in Settings)
- Enable **USB Debugging**
- Android Studio will list your device
- Click **Run** to install directly

## All-in-One Command
```bash
npm install && npm run build && npx cap sync android
```

## Troubleshooting

**Android SDK not found?**
```bash
# Download SDK in Android Studio
# Tools → SDK Manager → Select Android versions
```

**Build fails?**
```bash
cd android
./gradlew clean
./gradlew build
```

**Device not detected?**
```bash
# Install ADB
# Check connection
adb devices
```

---

Your APK is ready once built! You can share the `.apk` file with others to install on their Android devices.
