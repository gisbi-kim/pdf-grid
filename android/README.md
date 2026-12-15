# PDF Grid for Android

Native Android WebView application bundling the shared PDF Grid 1.8.4 UI.
The app works offline, with no INTERNET or broad storage permission. The
system document picker opens PDFs; PDF file associations and Android Share
intents open documents in the viewer. Existing touch zoom and pan, grid,
tabs, merge/split, and browser-mode last-document persistence are reused.
Export uses the Android document creation picker. Printing uses Android's
print framework and rasterizes the original PDF at up to 144 DPI; encrypted
PDF printing may not be supported. External links open in the default browser.

## Build
Install JDK 17, Gradle 8.9, Android SDK Platform 35 and Build Tools 35.0.0.
From the repository root run:
```sh
gradle -p android :app:assembleDebug
```
APK: `android/app/build/outputs/apk/debug/app-debug.apk`.

The CI workflow runs the shared Node tests, checks generated UI consistency,
builds and verifies the APK signature, and publishes an Android-only release
without changing the existing latest desktop release. Initial distribution
is debug-signed; a persistent release signing key is needed for seamless
updates. Full desktop multi-tab persistence, native desktop shortcuts,
absolute paths, and touch area-image copying are not guaranteed in this
first Android port. Device-level testing is required.
