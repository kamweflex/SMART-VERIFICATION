# SmartVarfy — Native Android APK Guide (Capacitor + GitHub → Cloudflare)

The native Capacitor Android project lives in `android/` (`appId: ng.smartvarfy.app`, `appName: SmartVarfy`, splash `#083D1F`, status bar `#0D5C2F`) and is configured to load your live website at **`https://www.smartvarfy.com.ng`** over HTTPS (`cleartext: false`).

## Automatic Live Website Updates
Because `capacitor.config.json` sets:
```json
"server": {
  "url": "https://www.smartvarfy.com.ng",
  "androidScheme": "https",
  "cleartext": false,
  "allowNavigation": [
    "www.smartvarfy.com.ng",
    "smartvarfy.com.ng",
    "checkout.paystack.com",
    "standard.paystack.co"
  ]
}
```
Any design or feature update deployed to Cloudflare appears automatically inside the installed Android app—without users having to reinstall the APK. The native shell includes:
- Native Android Splash Screen & Status Bar theming
- Hardware Back Button navigation (`@capacitor/app`)
- Native `DownloadManager` support for HTTPS PDF slips & receipts
- Android App Links for `https://www.smartvarfy.com.ng` and `https://smartvarfy.com.ng`

## Automatic APK Compilation (GitHub Actions → Cloudflare)

This workspace container does not include JDK or Android SDK (`ANDROID_HOME`), so the APK is compiled automatically by **`.github/workflows/android-apk.yml`** whenever you push to `main` (or trigger it manually in the GitHub **Actions** tab):

1. Push this project to GitHub (`main` branch).
2. GitHub Actions automatically:
   - Installs dependencies with Bun (`bun install --frozen-lockfile`)
   - Builds the web app (`bun run build`) and syncs Capacitor (`bunx cap sync android`)
   - Compiles `android/app/build/outputs/apk/debug/app-debug.apk` with Java 21 + Android SDK
   - Uploads the **`smartvarfy-android-apk`** artifact and updates the **`latest-apk`** GitHub Release
   - Commits `public/downloads/smartvarfy.apk` back to `main` (with `[skip ci]`) so Cloudflare automatically deploys it to **`https://www.smartvarfy.com.ng/downloads/smartvarfy.apk`**
3. On the live homepage, the **Download Android App (.APK)** button automatically checks and downloads `/downloads/smartvarfy.apk` (or set `VITE_ANDROID_APK_URL` to your GitHub Release download URL if you prefer).

> **Note for GitHub repository permissions:** Make sure **Settings → Actions → General → Workflow permissions** is set to **Read and write permissions** so the workflow can publish the release and commit `public/downloads/smartvarfy.apk`.

## Building Locally in Android Studio (Optional)
```bash
bun install
bun run build
bunx cap sync android
bunx cap open android
```
Then choose **Build → Build Bundle(s) / APK(s) → Build APK(s)** (or **Generate Signed Bundle / APK** for Google Play Store).
