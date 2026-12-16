# Vaadagaiku Android app (Capacitor 8)

Same setup as maamOo, with one difference: the app opens the live site
https://vaadagaiku.vercel.app inside the app (`server.url` in `capacitor.config.json`).
Vaadagaiku's payment, unlock and pass code runs on Vercel, so the site can't be
packed inside the app. Every Vercel production deploy updates the app too;
a new Play Store upload is only needed for native changes (icon, permissions, plugins).

- `capacitor.config.json`: app id `com.vaadagaiku.app`, name, live URL, allowed domains.
  The app id can never change after the first Play upload, so decide it before then.
- `app-shell/index.html`: small "no internet" page shown when the site can't load.
- `android/`: the Android Studio project (target SDK 36). Location permission is
  added for the GPS button on the add-listing page.
- `assets/`: source images for the icon and splash. To regenerate:
  `npx @capacitor/assets generate --android --iconBackgroundColor '#0f5bd8' --splashBackgroundColor '#0f5bd8'`

## Build on your PC

Needs Node 22+, Android Studio (2025.2 or newer), JDK 21.

```bash
npm install
npm run android:sync   # copies config + app-shell into android/
npm run android:open   # opens Android Studio
```

Run on a phone first (Run ▶), then **Build → Generate Signed App Bundle → .aab**.
Back up the keystore and its passwords; losing it means a Google upload-key reset.
Bump `versionCode` (+1 each upload) and `versionName` in `android/app/build.gradle`.

## Test inside the app before Play Store

1. Phone OTP login (reCAPTCHA inside the app).
2. Cashfree payment, including opening a UPI app.
3. Photo and video upload on add-listing, and the GPS button.
4. Back button and staying logged in after closing the app.

## Play Store

Personal developer accounts need a closed test with 12+ testers for 14 days before production.
Privacy policy URL: https://vaadagaiku.vercel.app/privacy
