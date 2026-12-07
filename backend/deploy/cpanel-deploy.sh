#!/usr/bin/env bash
# Deploys PastaPOS API on cPanel. Same pattern as the other Geeks-Global API repos, adapted to SQLite and the split
# layout used here: the app lives in APP_DIR (outside the web root) and only public/ is served from WEB_DIR.
#
#   bash deploy/cpanel-deploy.sh
#
# Override with environment variables: APP_DIR, WEB_DIR, BRANCH, SKIP_GIT=1 (when cPanel already updated the files).
set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/pastapos-core}"
WEB_DIR="${WEB_DIR:-$HOME/api.preciousadedokun.com.ng/pastapos}"
BRANCH="${BRANCH:-main}"

cd "$APP_DIR"
printf '%s\n' "=============================="
printf 'Deploying %s (branch: %s)\n' "$APP_DIR" "$BRANCH"
printf '%s\n' "=============================="

if [[ ! -f .env ]]; then
  printf '.env missing in %s. Create it first (see deploy/README.md). It is never overwritten by a deploy.\n' "$APP_DIR" >&2
  exit 1
fi

resolve_php() {
  local cand ver
  PHP_BIN=""; PHP_VER=""
  for cand in \
    /opt/cpanel/ea-php85/root/usr/bin/php /opt/cpanel/ea-php84/root/usr/bin/php /opt/cpanel/ea-php83/root/usr/bin/php \
    /opt/alt/php85/usr/bin/php /opt/alt/php84/usr/bin/php /opt/alt/php83/usr/bin/php \
    /usr/local/bin/php /usr/bin/php
  do
    [[ -x "$cand" ]] || continue
    ver="$("$cand" -r 'echo PHP_MAJOR_VERSION.".".PHP_MINOR_VERSION;' 2>/dev/null)" || continue
    case "$ver" in
      8.3|8.4|8.5|8.6|8.7|8.8|8.9|9.*) PHP_BIN="$cand"; PHP_VER="$ver"; return 0 ;;
    esac
  done
  if command -v php >/dev/null 2>&1; then
    PHP_BIN="$(command -v php)"
    PHP_VER="$(php -r 'echo PHP_MAJOR_VERSION.".".PHP_MINOR_VERSION;' 2>/dev/null || echo unknown)"
    return 1
  fi
  return 2
}

resolve_php || true
case "$PHP_VER" in
  8.3|8.4|8.5|8.6|8.7|8.8|8.9|9.*) : ;;
  *) printf 'No PHP >= 8.3 found (found: %s). Enable PHP 8.3+ in cPanel -> Select PHP Version, then re-run.\n' "${PHP_VER:-none}" >&2; exit 1 ;;
esac
printf 'Using %s (PHP %s)\n' "$PHP_BIN" "$PHP_VER"

# Make plain `php` (used by composer scripts) resolve to the same binary.
PHP_HOME="$APP_DIR/.php-bin"
mkdir -p "$PHP_HOME"
ln -sf "$PHP_BIN" "$PHP_HOME/php"
export PATH="$PHP_HOME:$PATH"

if [[ "${SKIP_GIT:-0}" != "1" ]]; then
  git fetch origin "$BRANCH"
  git reset --hard "origin/$BRANCH"   # tracked files only: .env, the database and storage/ are untracked and stay as they are
fi

if [[ ! -f composer.phar ]]; then
  printf 'Downloading composer.phar...\n'
  if command -v curl >/dev/null 2>&1; then curl -fsSL https://getcomposer.org/download/latest-stable/composer.phar -o composer.phar
  elif command -v wget >/dev/null 2>&1; then wget -q https://getcomposer.org/download/latest-stable/composer.phar -O composer.phar
  else printf 'curl/wget not found; cannot fetch composer.phar.\n' >&2; exit 1; fi
fi

mkdir -p storage/backups storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs database
[[ -f database/database.sqlite ]] || touch database/database.sqlite

# Back up the SQLite database before touching the schema; keep the newest 5.
stamp="$(date +%F_%H%M%S)"
backup="storage/backups/db-$stamp.sqlite"
if command -v sqlite3 >/dev/null 2>&1; then sqlite3 database/database.sqlite ".backup '$backup'" || cp database/database.sqlite "$backup"
else cp database/database.sqlite "$backup"; fi
printf 'Database backed up: %s\n' "$backup"
ls -1t storage/backups/db-*.sqlite 2>/dev/null | tail -n +6 | xargs -r rm -f

printf 'Installing dependencies...\n'
"$PHP_BIN" composer.phar install --no-dev --no-interaction --prefer-dist --optimize-autoloader

printf 'Migrating database...\n'
"$PHP_BIN" artisan migrate --force

printf 'Optimizing...\n'
"$PHP_BIN" artisan optimize:clear >/dev/null
"$PHP_BIN" artisan config:cache
"$PHP_BIN" artisan route:cache

# Only public/ is served. Copy it to the web folder but keep that folder's index.php, which points at APP_DIR.
if [[ -d "$WEB_DIR" ]]; then
  if [[ -f "$WEB_DIR/index.php" ]]; then
    if command -v rsync >/dev/null 2>&1; then rsync -a --exclude index.php public/ "$WEB_DIR/"
    else (cd public && find . -type f ! -name index.php -exec cp --parents {} "$WEB_DIR/" \;); fi
  else
    cp -r public/. "$WEB_DIR/"
    sed "s#__DIR__.'/../#'$APP_DIR/#g" public/index.php > "$WEB_DIR/index.php.tmp" && mv "$WEB_DIR/index.php.tmp" "$WEB_DIR/index.php"
    printf 'Created %s/index.php pointing at %s\n' "$WEB_DIR" "$APP_DIR"
  fi
else
  printf 'Web folder %s not found; skipped copying public/.\n' "$WEB_DIR" >&2
fi

chmod -R 775 storage bootstrap/cache database

printf '%s\n' "=============================="
printf '%s\n' "      DEPLOY COMPLETE"
printf '%s\n' "=============================="
printf 'Smoke test: curl -s %s/api/health\n' "$(sed -nE 's/^APP_URL=(.*)$/\1/p' .env | tail -n1 | tr -d '"')"
