# MongoDB Backup and Restore

## Backup options

The local backup script requires `mongodump` from MongoDB Database Tools and `MONGODB_URI` in the environment:

```bash
export MONGODB_URI='mongodb+srv://...'
bash scripts/backup-mongo.sh
```

Backups are gzip-compressed MongoDB archive files under `backups/`, named with a UTC timestamp. The script keeps the 14 newest matching local files. Set `BACKUP_DIR` to use another local directory. Local backup files are not encrypted; protect the directory and storage accordingly.

The daily GitHub Actions workflow requires repository Actions secrets `MONGODB_URI` and `BACKUP_ENCRYPTION_KEY`. Generate a strong key (for example, `openssl rand -base64 36`) and store it separately from downloaded backups. The workflow encrypts the compressed archive with GPG AES-256 before uploading it. If all of `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET_NAME` are configured as Actions secrets, it uploads to R2 instead of GitHub; `R2_ENDPOINT` is optional. Configure an R2 lifecycle policy if old objects should expire.

GitHub artifact retention is set to 14 days. GitHub allows up to 90 days for public repositories and 400 days for private repositories, but repository, organization, or enterprise policies may impose a lower limit. Existing artifacts are not extended when the configured retention changes.

## Restore and test in a separate database

Use a staging cluster or an isolated database on a non-production cluster. Never point a restore test at the production database. Install `mongorestore`, `mongosh`, and GPG locally. MongoDB Database Tools can be installed from the [official MongoDB download page](https://www.mongodb.com/try/download/database-tools).

### 1. Obtain and decrypt a scheduled backup

Download the `.archive.gz.gpg` file from the workflow run's **Artifacts** section, or copy it from R2:

```bash
aws s3 cp \
  "s3://$R2_BUCKET_NAME/mongodb/yoseph-mongo-YYYY-MM-DD_HH-MM-SS.archive.gz.gpg" \
  ./backup.archive.gz.gpg \
  --endpoint-url "${R2_ENDPOINT:-https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com}"
```

Set `BACKUP_ENCRYPTION_KEY` in your shell using your password manager, then decrypt without putting the key in shell history:

```bash
printf '%s\n' "$BACKUP_ENCRYPTION_KEY" \
  | gpg --batch --pinentry-mode loopback --passphrase-fd 0 \
      --output ./backup.archive.gz --decrypt ./backup.archive.gz.gpg
```

For an unencrypted local backup from `scripts/backup-mongo.sh`, use that `.archive.gz` file directly and skip decryption.

### 2. Restore to a new database

Set `SOURCE_DB` to the database name contained in the dump and `RESTORE_DB` to a new, separate database name. `RESTORE_URI` must connect to the isolated restore cluster and have permission to create collections there.

```bash
export SOURCE_DB='yoseph_design'
export RESTORE_DB='yoseph_restore_test'
export RESTORE_URI='mongodb+srv://restore-user:...@staging-cluster.example.mongodb.net/?retryWrites=true&w=majority'

mongorestore \
  --uri="$RESTORE_URI" \
  --archive=./backup.archive.gz \
  --gzip \
  --nsFrom="${SOURCE_DB}.*" \
  --nsTo="${RESTORE_DB}.*" \
  --drop \
  --stopOnError
```

`--drop` only drops the mapped collections in `RESTORE_DB` before restoring them; choose a dedicated test database name. Namespace mapping leaves the source database untouched and restores only `SOURCE_DB` into `RESTORE_DB`.

### 3. Verify the restore

List restored collections and inspect counts:

```bash
mongosh "$RESTORE_URI" --quiet --eval \
  "const restored = db.getSiblingDB('${RESTORE_DB}'); printjson(restored.getCollectionNames().map(name => ({ name, count: restored.getCollection(name).countDocuments() })))"
```

Then connect the application to the isolated restore database and run representative read/write checks. Confirm that expected products, orders, and contact messages are present before considering the restore test successful. Remove the test database when verification is complete.

For an encrypted backup, retain the matching `BACKUP_ENCRYPTION_KEY` securely. If that key is lost, the backup cannot be decrypted.
