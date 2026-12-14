# Environment variables

Set production values in the named hosting dashboard or GitHub Actions secrets. For local work, copy the app's `.env.example` file and never commit real credentials. `VITE_*` values are public in the built frontend; do not put secrets in them.

| Variable | Where set | Secret? | How to rotate or change |
| --- | --- | ---: | --- |
| `MONGODB_URI` | Render; local `server/.env`; GitHub Actions secret for backups | Yes | Create a new least-privilege Atlas database user, update Render and GitHub, verify API and backup, then revoke the old user. |
| `CLOUDINARY_CLOUD_NAME` | Render; local `server/.env` | No | Identifies the Cloudinary account. Changing accounts requires migrating assets and URLs, not a routine rotation. |
| `CLOUDINARY_API_KEY` | Render; local `server/.env` | No | Create a replacement key in Cloudinary, update Render, test signed uploads, then retire the old key. |
| `CLOUDINARY_API_SECRET` | Render; local `server/.env` | Yes | Rotate in Cloudinary, update Render, test signed uploads, then revoke the old secret. |
| `ADMIN_TOKEN_SECRET` | Render; local `server/.env` | Yes | Set a new random value of at least 32 characters and redeploy. Existing admin sessions will be invalidated. |
| `CLIENT_TOKEN_SECRET` | Render; local `server/.env` | Yes | Set a new long random value and redeploy. Existing client sessions will be invalidated. |
| `ALLOWED_ORIGINS` | Render; local `server/.env` | No | Edit the comma-separated frontend origins and redeploy/restart the API. |
| `NODE_ENV` | Render; local `server/.env` | No | Set `production` on Render or `development` locally; no rotation. |
| `PORT` | Render assigns it; optional local `server/.env` | No | Render manages this value. Do not set a fixed production port. |
| `CLIENT_URL` | Render; local `server/.env` | No | Change the storefront origin and redeploy the API. |
| `RESEND_API_KEY` | Render; local `server/.env` | Yes | Create a new API key in Resend, update Render, send a test email, then revoke the old key. |
| `RESEND_FROM_EMAIL` | Render; local `server/.env` | No | Use a sender verified in Resend; update the value after verifying the new sender/domain. |
| `RESEND_FROM` | Render; local `server/.env` (legacy fallback) | No | Prefer `RESEND_FROM_EMAIL`; update or remove this legacy value after migration. |
| `ORDER_NOTIFY_EMAIL` | Render; local `server/.env` | No | Change the notification recipient and send a test order notification. Treat the address as private contact information. |
| `ABSTRACTAPI_EMAIL_KEY` | Render; local `server/.env` | Yes | Create a replacement key in AbstractAPI, update Render, verify contact-email checks, then retire the old key. |
| `ADMIN_EMAIL` | Local `server/.env`; optionally Render for one-time bootstrap | No | Change the admin login email in Admin Settings. Remove this bootstrap value after account creation. |
| `ADMIN_PASSWORD` | Local `server/.env`; optionally Render for one-time bootstrap | Yes | Change it in Admin Settings. Remove any bootstrap value after account creation. |
| `VITE_API_URL` | Vercel client and admin projects; local client/admin `.env` | No | Change the API origin and rebuild/redeploy the affected frontend. |
| `VITE_SITE_URL` | Vercel client project; local `client/.env` | No | Change the canonical storefront origin and rebuild/redeploy the client. |
| `VITE_STORE_URL` | Vercel admin project; local `admin/.env` | No | Change the storefront origin and rebuild/redeploy the admin. |
| `API_URL` | Vercel client project for serverless functions; local `client/.env` | No | Change the API origin and redeploy the client functions. |
| `SITE_URL` | Vercel client project for serverless functions; local `client/.env` | No | Change the canonical storefront origin and redeploy the functions. |
| `BACKUP_DIR` | Optional local shell setting for `scripts/backup-mongo.sh` | No | Point to a different protected local folder; no rotation. |
| `BACKUP_ENCRYPTION_KEY` | GitHub Actions secret; local shell when decrypting | Yes | Use a new strong key for future backups and securely retain the old key for older archives. Without the matching key, an archive cannot be decrypted. |
| `R2_ACCOUNT_ID` | Optional GitHub Actions secret | No | Cloudflare account identifier; change only if moving accounts. |
| `R2_ACCESS_KEY_ID` | Optional GitHub Actions secret | No | Create a replacement R2 token, update it with the secret key, test an upload, then revoke the old token. |
| `R2_SECRET_ACCESS_KEY` | Optional GitHub Actions secret | Yes | Rotate the R2 token pair, update GitHub, test an upload, then revoke the old token. |
| `R2_BUCKET_NAME` | Optional GitHub Actions secret | No | Change only when the backup bucket changes; ensure old backups remain accessible. |
| `R2_ENDPOINT` | Optional GitHub Actions secret; omit to use the default | No | Update if the R2 endpoint changes; no credential rotation. |
| `RESTORE_URI` | Local shell during a restore | Yes | Create a temporary least-privilege Atlas user for the target database; revoke it after the restore. |
| `SOURCE_DB` | Local shell during a restore | No | Set to the database name contained in the backup. |
| `RESTORE_DB` | Local shell during a restore | No | Set to the intended destination database; use a separate name for restore tests. |

The GitHub workflow requires `MONGODB_URI` and `BACKUP_ENCRYPTION_KEY` as Actions secrets. Configure all four `R2_*` connection values together to use R2; otherwise it uploads an encrypted GitHub artifact. The workflow derives temporary `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_DEFAULT_REGION=auto` values from those R2 settings. GitHub-provided runner values such as `RUNNER_TEMP`, `GITHUB_PATH`, and `GITHUB_OUTPUT` are managed by GitHub and do not need owner configuration.

Node is pinned by the repository's `.node-version` file, not by an environment variable. See [DEPLOYMENT.md](../DEPLOYMENT.md) for deployment steps and environment placement.
