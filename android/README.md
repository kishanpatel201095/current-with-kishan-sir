# Current With Kishan Sir: Android app

The app is a thin shell around the website https://current.teachingkishan.com, so current affairs, PDFs, recruitment,
tests, games, design and pop-ups all change online without a new app version.

A new app version is needed only for: the app name or icon on the phone, the address the app opens, notification
plumbing, and Google's yearly target-API requirement.

- Package name: `com.teachingkishan.current`
- Open this `android` folder in Android Studio, or let GitHub build it: Actions → "Android app" → the run → Artifacts.
- Notifications work only when `app/google-services.json` (from the Firebase project) is present at build time.
- For every Play Store upload raise `versionCode` in `app/build.gradle` and `APP_VERSION` in `MainActivity.java` together.
