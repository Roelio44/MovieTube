# 📱 Converting Code On The Go to an Android App (APK)

We have successfully integrated **Capacitor** into your project and configured a robust, fully automated **GitHub Actions Workflow** using the requested marketplace action (**sangatdesai/release-apk**).

---

## 🚀 What Was Implemented

1. **Capacitor Integration**:
   - Installed `@capacitor/core`, `@capacitor/cli`, and `@capacitor/android` packages.
   - Configured `capacitor.config.ts` with the app bundle ID `com.codeonthego.app` and name `Code On The Go`.
   - Successfully ran the build system and generated the native `/android` Android Studio Gradle project.

2. **Automated GitHub Actions CI/CD Workflow**:
   - Created `.github/workflows/build-apk.yml` to compile the React code and build the `.apk` file automatically.
   - Supports **manual triggers** (run on-demand to download a Debug APK anytime).
   - Supports **automatic tag triggers** (create a release when you push a tag like `v1.0.0` using the `sangatdesai/release-apk` action).

---

## 🛠️ How to Trigger the Build on GitHub

### Option A: Push a Release Tag (Automatic GitHub Release)
Whenever you are ready to publish a new release, tag your commit and push it to GitHub:
```bash
# Create a tag
git tag v1.0.0

# Push the tag to your remote GitHub repository
git push origin v1.0.0
```
This triggers the `sangatdesai/release-apk` action which will:
1. Compile your React app into static files (`dist/`).
2. Sync them with the Android source wrapper.
3. Build the Android release binaries.
4. Automatically create a **GitHub Release** and upload the finished release `.apk` asset.

### Option B: Run Manually (For Testing / Debugging APK)
1. Navigate to the **Actions** tab on your GitHub Repository.
2. Select **Build & Publish Release APK** from the left sidebar.
3. Click **Run workflow** -> select branch (e.g. `main`) -> Click **Run workflow**.
4. Once completed, a download link for **CodeOnTheGo-Debug-APK** will appear under the run summary's **Artifacts** section.

---

## 🧑‍💻 Local Android Development & Customization

If you want to run, debug, or customize the app locally on your computer or an emulator:

1. **Install Android Studio** and make sure Gradle is configured.
2. **Sync and Open the Project**:
   ```bash
   # Build the Web code
   npm run build

   # Sync web code with Capacitor's android platform
   npx cap sync

   # Open the Android Studio project
   npx cap open android
   ```
3. Run the app directly on an attached Android device or simulator!

---

## 🔐 How to Sign the APK for Play Store Release

To publish on the Google Play Store, Android requires the APK to be digitally signed:

1. **Using Android Studio**:
   - Go to `Build` > `Generate Signed Bundle / APK...`
   - Select `APK` and click Next.
   - Create a new Key Store (`.jks` file), specify passwords, and fill in the certificate information.
   - Select the release variant and click Finish. Your signed APK is ready!

2. **Automated Signing on GitHub**:
   - You can update `.github/workflows/build-apk.yml` to sign using `r0adkll/sign-android-release` by setting up the signing key secret in your GitHub repository's Settings under `Secrets and variables` > `Actions`.
