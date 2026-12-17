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

NAME="releve-plus-firefox-$V.xpi"
XPI="dist/$NAME"
cp "$W"/out/*.xpi "$XPI"
printf '{"addons":{"%s":{"updates":[{"version":"%s","update_link":"https://github.com/%s/releases/download/v%s/%s"}]}}}\n' \
  "$ID" "$V" "$REPO" "$V" "$NAME" > dist/updates.json
gh release upload "v$V" "$XPI" dist/updates.json -R "$REPO" --clobber

# En tête de la page de téléchargement : quel fichier prendre selon le navigateur.
BODY=$(gh release view "v$V" -R "$REPO" --json body -q .body)
case $BODY in
  '## Installer'*) ;;
  *) {
    cat <<EOF
## Installer

| Navigateur | Fichier |
|---|---|
| **Firefox** | **[Installer dans Firefox](https://github.com/$REPO/releases/download/v$V/$NAME)** : un clic, puis mises à jour automatiques |
| Chrome, Brave, Edge | \`releve-plus-chromium-$V.zip\`, à décompresser ([mode d'emploi](https://github.com/$REPO#installation)) |
| Safari | \`releve-plus-safari-$V.zip\`, à décompresser ([mode d'emploi](https://github.com/$REPO#installation)) |

\`updates.json\` et « Source code » ne sont pas à télécharger.

## Nouveautés
EOF
    printf '%s\n' "$BODY"
  } > "$W/notes.md"
  gh release edit "v$V" -R "$REPO" --notes-file "$W/notes.md" >/dev/null ;;
esac
echo "Installation Firefox : https://github.com/$REPO/releases/download/v$V/$NAME"
