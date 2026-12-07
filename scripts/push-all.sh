#!/usr/bin/env bash
# Pushes the whole app to the web repo and just the backend/ folder to the API repo.
#   origin         apreezofficial/subapos          (everything, as before)
#   pasta-pos      Geeks-Global/pasta-pos          (the Next.js web app, everything)
#   pasta-pos-api  Geeks-Global/pasta-pos-api      (only the backend/ folder, as that repo's root)
set -euo pipefail
cd "$(dirname "$0")/.."
branch=$(git rev-parse --abbrev-ref HEAD)
git push origin "$branch"
git push pasta-pos "$branch"
# Rebuilds history of backend/ only; it is fast and the result is the same every time, so repeat pushes fast-forward.
git push pasta-pos-api "$(git subtree split --prefix=backend "$branch")":refs/heads/"$branch"
