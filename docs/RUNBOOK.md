# Owner runbook

## Deploy

1. Confirm production secrets and domains are set in Render, both Vercel projects, and GitHub Actions. Never put secrets in a commit.
2. Push the approved change to the connected branch. Render deploys the API; the two Vercel projects deploy the storefront and admin separately.
3. Check Render's deploy status and `/api/health`, then check both Vercel deployments and test the storefront, admin login, and nested pages.
4. Follow [DEPLOYMENT.md](../DEPLOYMENT.md) for first-time setup and platform-specific settings.

## Roll back

- In each affected Vercel project, promote the last known-good deployment from **Deployments**.
- In Render, roll back to the last known-good deploy (or redeploy its commit).
- Recheck `/api/health` and the storefront/admin. A code rollback does not undo database changes; do not restore the database unless data is actually damaged.

## Restore a database backup

1. Get the encrypted archive from the GitHub Actions run's Artifacts section or Cloudflare R2. Decrypt it using the matching `BACKUP_ENCRYPTION_KEY`.
2. Restore and verify it in a separate database first. Use the exact commands in [RESTORE.md](../RESTORE.md).
3. For a production restore, announce a maintenance window, prevent new writes, preserve a copy of the current database, and have a second person verify the target URI and database name. Only then restore to production with the namespace and `--drop` options documented in `RESTORE.md`.
4. Verify products, orders, and messages, then resume writes. Keep the backup and encryption key protected.

## Rotate secrets

1. Create a replacement credential in its provider (Atlas, Cloudinary, Resend, AbstractAPI, or Cloudflare).
2. Update the corresponding Render or GitHub Actions secret. For the database URI, update both Render and GitHub Actions.
3. Redeploy/re-run a backup as applicable and verify the service.
4. Revoke the old credential only after verification. For token-signing secrets, expect users to sign in again. For backup encryption keys, retain old keys to decrypt old backups.
5. Use [ENVIRONMENT.md](./ENVIRONMENT.md) for the full variable list and rotation notes.

## Admin account

There is currently one admin account; the application does not support adding a second admin. Change its email or password in the admin **Settings** page. To create the initial account, run `npm run create-admin -w server` with `MONGODB_URI` configured and follow the prompts. The password must be at least 12 characters. Remove temporary `ADMIN_EMAIL` and `ADMIN_PASSWORD` bootstrap values afterward. Do not manually edit password fields in MongoDB.

## If the API is down

1. Open `https://<API-domain>/api/health` and check the Render service status, latest deploy, and logs.
2. If a new deploy caused the outage, roll back to the last known-good Render deploy.
3. If Render is running but cannot connect, check Atlas availability, network access rules, and the Render `MONGODB_URI`.
4. If the health endpoint works but a frontend fails, check `ALLOWED_ORIGINS` and that the Vercel `VITE_API_URL` points to the current API domain.
5. If only emails or media fail, check Resend or Cloudinary configuration/status; those problems do not necessarily mean the API is down.
6. Before retrying an order after an outage, check whether it was already recorded to avoid creating a duplicate.
