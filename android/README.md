# Current With Kishan Sir: Android app

The app is a thin shell around the website https://current.teachingkishan.com, so current affairs, PDFs, recruitment,
tests, games, design and pop-ups all change online without a new app version.

A new app version is needed only for: the app name or icon on the phone, the address the app opens, notification
plumbing, and Google's yearly target-API requirement.

- Package name: `com.teachingkishan.current`
- Open this `android` folder in Android Studio, or let GitHub build it: Actions → "Android app" → the run → Artifacts.
- Notifications work only when `app/google-services.json` (from the Firebase project) is present at build time.
- For every Play Store upload raise `versionCode` in `app/build.gradle` and `APP_VERSION` in `MainActivity.java` together.

## Review and update inside the app

`PlayStore.java` also tells the website when the Play Store has a newer version (`tkUpdate`), which then asks once a day and updates inside the app.
Version 1.0 cannot do this: for it, put an `update` entry in `notice.json` once the new version is live on the Play Store.

It shows Google Play's own review card (In-App Review) when the website calls `TKApp.review()`; version 1.0 has no `TKApp`, so there the
website asks and opens the Play Store instead. Google's rules: no question or button before the card, and Google decides whether it really appears
(it does not say). The card can only be seen in a copy installed from the Play Store (internal test track); test APKs show a short message in its place.

## Ads

`app/src/ads` is compiled only when the AdMob IDs are given. It holds the bottom banner and "watch one ad, then 3 hours without ads"
(a rewarded ad, needs `ADMOB_REWARDED_ID`). The question itself is on the website (`app.js`, "one ad, then 3 hours without ads").
Google's rule: its text may only say what to do and what the student gets, never "support us" or similar, and "no" must always be possible.
Test APKs use Google's test ads, have their own package name (`.test`) and can carry a branch's page files (`TRIAL_PAGES=1` in gradle.properties).
