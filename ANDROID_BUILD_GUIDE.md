# SmartVerify — Native Android Build Guide (Capacitor)

The native Capacitor Android project is already generated in the `android/` directory (`appId: ng.smartverify.app`, `appName: SmartVerify`, deep forest green splash `#083D1F` and status bar `#0D5C2F`) and synced with the web bundle in `dist/`.

The web app, PWA, and Android app share the exact same React UI, Express API backend, PostgreSQL database, Hubbu verification routing, Paystack wallet funding, authentication sessions, and 4-digit Transaction PIN flow.

## Why No Pre-Built APK Is Included Here

The build container does not include JDK 17/21 or the Android SDK (`ANDROID_HOME`), so the final Gradle compilation (`assembleDebug` / `bundleRelease`) must be run locally in Android Studio or via CI (such as GitHub Actions).

## Option 1: Build with Android Studio (Recommended)

### Prerequisites
- Node.js 20+
- Android Studio (with Android SDK Platform 35+ & JDK 17/21)
- Your deployed HTTPS backend URL

### Steps
1. Open `capacitor.config.json` and add `"url": "https://your-production-domain.com"` inside `"server"` before building a release APK/AAB:
   ```json
   "server": {
     "androidScheme": "https",
     "url": "https://your-production-domain.com",
     "cleartext": false
   }
   ```
   *(Never embed `API_SECRET_KEY`, `PAYSTACK_SECRET_KEY`, or `SQL_*` secrets in the Android app.)*
2. Rebuild and sync the web assets into the Android project:
   ```bash
   npm run build
   npx cap sync android
   ```
3. Open the native project in Android Studio:
   ```bash
   npx cap open android
   ```
4. Wait for Gradle Sync to finish, then:
   - **Test APK**: **Build → Build Bundle(s) / APK(s) → Build APK(s)**
   - **Google Play Release**: **Build → Generate Signed Bundle / APK** (select **Android App Bundle (AAB)**)

## Option 2: Build Debug APK via Command Line

Once JDK and Android SDK are installed on your machine:
```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```
The generated APK will be located at:
`android/app/build/outputs/apk/debug/app-debug.apk`

## Option 3: Build APK in GitHub Actions (No Local Android Studio Needed)

Create `.github/workflows/android-build.yml` in your repository:
```yaml
name: Build Android Debug APK
on:
  workflow_dispatch:
  push:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21
      - run: npm ci
      - run: npm run build
      - run: npx cap sync android
      - name: Build Debug APK
        working-directory: android
        run: ./gradlew assembleDebug
      - uses: actions/upload-artifact@v4
        with:
          name: smartverify-debug-apk
          path: android/app/build/outputs/apk/debug/app-debug.apk
```
Push to GitHub, open the **Actions** tab, and download the compiled `smartverify-debug-apk` artifact.

## Shared Authentication Notes

The Express backend supports both:
- `Authorization: Bearer <token>` (native/mobile API clients)
- Partitioned `HttpOnly; Secure; SameSite=None` session cookies (browser / WebView / PWA)

Traffic is restricted to HTTPS only (`cleartext: false`).
