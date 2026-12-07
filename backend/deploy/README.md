# Deploying the PastaPOS API to cPanel

The app lives in `~/pastapos-core` (outside the web root). Only `public/` is served, from
`~/api.preciousadedokun.com.ng/pastapos`. `deploy/cpanel-deploy.sh` updates the code, backs up the SQLite database,
installs dependencies, migrates, caches config and routes, and refreshes `public/` without touching the web folder's `index.php`.
`.env`, `database/database.sqlite` and `storage/` are never overwritten.

## One-time setup on the server (SSH or cPanel Terminal)

Turn the existing install into a clone of this repo. Your `.env`, database and `storage/` stay exactly as they are.

```bash
cd ~/pastapos-core
git init -q
git remote add origin https://github.com/Geeks-Global/pasta-pos-api.git
git config credential.helper store            # first fetch asks for a GitHub username + personal access token (repo scope)
git fetch origin main
git reset --hard origin/main
bash deploy/cpanel-deploy.sh
```

## Deploy by hand

```bash
cd ~/pastapos-core && bash deploy/cpanel-deploy.sh
```

## Deploy on every push to `main` (GitHub Action)

1. On your computer: `ssh-keygen -t ed25519 -f pastapos_deploy -N ""`
2. Add `pastapos_deploy.pub` to the server: cPanel > SSH Access > Import Key > Authorize it (or append to `~/.ssh/authorized_keys`).
3. In the GitHub repo > Settings > Secrets and variables > Actions, add:
   - `SSH_HOST` (your server hostname), `SSH_USER` (`preciou3`), `SSH_PRIVATE_KEY` (contents of `pastapos_deploy`)
   - optional `SSH_PORT` (default 22) and `HEALTH_URL`
4. Push to `main`. The workflow runs the script on the server, then calls `/api/health` and fails loudly if the site is down.

## cPanel's own Git deploy button (optional)

`.cpanel.yml` runs the same script when you press **Deploy HEAD Commit** in cPanel > Git Version Control, if that
repository is `~/pastapos-core` itself.

## Rolling back

Database backups are kept in `storage/backups/` (newest 5). To go back a version:
`git reset --hard <old-commit> && bash deploy/cpanel-deploy.sh`. Migrations are not reversed automatically.
