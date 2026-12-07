# تطبيق «سارة» لأندرويد (Trusted Web Activity)

The «سارة» Android app is a **Trusted Web Activity**: it opens the live academy inside the phone's Chrome
at `https://basim-alkhalil-digital-academy.vercel.app/?app=sara`. Because it is real Chrome (not a WebView),
Google/Firebase sign-in, the microphone for Sara's call, the account, and progress are exactly the same as on the website.
No auth code was changed.

- `?app=sara` (see `src/lib/saraApp.ts`) skips the landing page and the Sara/academy chooser and opens Sara directly.
  The flag stays for the app session (sessionStorage), so it survives the Google sign-in redirect.
- `public/.well-known/assetlinks.json` links the site to the app (package `com.basimalkhalil.sara`, release key SHA-256).
  Once it is live, Chrome hides the address bar; until then the app still works but shows a small address bar at the top.
- `public/sara-app/` holds the app icons (Sara's tutor portrait, navy + gold ring).
- Orientation: `any` (portrait and landscape on phone and tablet).

## Build

The signing keystore is **not** in the repo (it lives on the build box at `/workspace/sara-apk/keys/`).

```bash
# JDK 17 + Android SDK (platforms;android-36, build-tools;35.0.0)
npx @bubblewrap/cli@1.28.1 update --skipVersionUpgrade   # generates the Gradle project from twa-manifest.json
./gradlew assembleRelease
zipalign -f -p 4 app/build/outputs/apk/release/app-release-unsigned.apk aligned.apk
apksigner sign --ks <keystore> --ks-key-alias sara --out sara.apk aligned.apk
```

For a new version, bump `appVersionCode` and `appVersionName` in `twa-manifest.json`.
