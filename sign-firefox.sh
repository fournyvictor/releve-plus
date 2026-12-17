#!/bin/sh
# Signe la version Firefox chez Mozilla (diffusion hors boutique), puis l'ajoute à la release GitHub de cette version.
# Les installations Firefox se mettent ensuite à jour seules, grâce au fichier updates.json de la dernière release.
# À lancer après « gh release create ». Clés : https://addons.mozilla.org/developers/addon/api/key/
set -eu
cd "$(dirname "$0")"
REPO=fournyvictor/releve-plus
ID=releve-plus@fournyvictor.github.io
V=$(python3 -I -c 'import json;print(json.load(open("extension/manifest.json"))["version"])')
gh release view "v$V" -R "$REPO" >/dev/null || { echo "Créer d'abord la release v$V."; exit 1; }

[ -n "${WEB_EXT_API_KEY:-}" ] || { printf 'Émetteur JWT : '; read -r WEB_EXT_API_KEY; }
[ -n "${WEB_EXT_API_SECRET:-}" ] || { printf 'Secret JWT (saisie masquée) : '; stty -echo; read -r WEB_EXT_API_SECRET; stty echo; echo; }
export WEB_EXT_API_KEY WEB_EXT_API_SECRET

python3 -I build.py >/dev/null
W=$(mktemp -d)
mkdir "$W/src" "$W/out"
unzip -q "dist/releve-plus-firefox-$V.zip" -d "$W/src"
docker run --rm -e WEB_EXT_API_KEY -e WEB_EXT_API_SECRET -v "$W":/w node:22-alpine \
  npx --yes web-ext@8 sign --channel=unlisted --source-dir=/w/src --artifacts-dir=/w/out

XPI="dist/releve-plus-$V.xpi"
cp "$W"/out/*.xpi "$XPI"
printf '{"addons":{"%s":{"updates":[{"version":"%s","update_link":"https://github.com/%s/releases/download/v%s/releve-plus-%s.xpi"}]}}}\n' \
  "$ID" "$V" "$REPO" "$V" "$V" > dist/updates.json
gh release upload "v$V" "$XPI" dist/updates.json -R "$REPO" --clobber
echo "Installation Firefox : https://github.com/$REPO/releases/download/v$V/releve-plus-$V.xpi"
