#!/usr/bin/env bash
# Regénère assets/ : télécharge objets et matières Poly Haven (CC0) puis les allège (glTF-Transform via Docker, ffmpeg).
# La liste des objets est dans tools/objets.txt.
set -euo pipefail
cd "$(dirname "$0")/.."
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/tools" "$TMP/assets" assets/objets assets/matieres
cp ../chat2/tools/fetch-assets.mjs "$TMP/tools/"
MATIERES=(painted_plaster_wall dirty_carpet wood_floor_worn decrepit_wallpaper concrete_floor_worn_001 long_white_tiles)
grep -v '^#' tools/objets.txt > "$TMP/objets.txt"
node -e '
const [objets, ...mat] = process.argv.slice(1);
const ids = require("fs").readFileSync(objets, "utf8").trim().split("\n").map((l) => ({ id: l.split(" ")[0] }));
console.log(JSON.stringify({ textures: mat.map((id) => ({ id })), hdris: [], models: ids }));' "$TMP/objets.txt" "${MATIERES[@]}" > "$TMP/assets/manifest.json"
node "$TMP/tools/fetch-assets.mjs"
cat > "$TMP/alleger.sh" <<'S'
cd /w; mkdir -p glb; npm i --prefix /tmp/g --silent @gltf-transform/cli@4; export G=/tmp/g/node_modules/.bin/gltf-transform
xargs -P 4 -L 1 sh -c '$G optimize assets/models/$0/$0_1k.gltf glb/$0.glb --compress false --instance false --palette false --simplify-ratio $1 --simplify-error 0.03 --texture-compress webp --texture-size $2 --vertex-layout separate >/dev/null' < objets.txt
S
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$TMP":/w node:22-slim sh /w/alleger.sh
cp "$TMP"/glb/*.glb assets/objets/
for m in "${MATIERES[@]}"; do for g in diff nor_gl arm; do
    f="scale=1024:1024"; [ "$g" = arm ] && f="scale=512:512"
    # Photos trop sombres pour un décor de nuit : éclaircies.
    case "$m/$g" in
        dirty_carpet/diff) f="eq=gamma=1.7:saturation=0.8" ;;
        decrepit_wallpaper/diff) f="eq=gamma=1.45" ;;
        concrete_floor_worn_001/diff) f="eq=gamma=1.5" ;;
    esac
    ffmpeg -v error -y -i "$TMP/assets/textures/$m/${m}_${g}_1k.jpg" -vf "$f" -c:v libwebp -quality 80 "assets/matieres/${m}_$g.webp" < /dev/null
done; done
sed -i '1s/chat2/etage13/; s#chat2/tools/fetch-assets.mjs#etage13/tools/alleger.sh#; s#`manifest.json`#`tools/objets.txt`#' "$TMP/assets/CREDITS.md"
cp "$TMP/assets/CREDITS.md" assets/CREDITS.md
du -sh assets
