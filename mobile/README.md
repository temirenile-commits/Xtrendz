# Xtrendz Android

## One-time setup
Add the GitHub secret SUPABASE_SERVICE_ROLE_KEY (Settings > Secrets and variables > Actions). Never commit it.

## Get the app
Actions > Android app > Run workflow > download xtrendz-test-apk.

## Updates
A push to main publishes to production, staging to staging, development to development.
The app downloads an update while open and applies it the next time it starts.
If the new version does not start, the plugin rolls back.

## Native changes
After changing plugins, permissions or Capacitor config, raise native-version, run the workflow and install the new APK.

## Troubleshooting
- No update: check the run for the missing-secret warning, then close and reopen the app twice.
- APK will not install over the old one: test builds use a new signing key each time, so uninstall first.

## Not done yet
Release signing key and AAB, push notifications, icon and splash, back button,
signed bundles (integrity is a SHA-256 checksum over HTTPS), device testing.
