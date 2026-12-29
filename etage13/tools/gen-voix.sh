#!/usr/bin/env bash
# Voix du jeu (piper, voix fr_FR siwis, corpus SIWIS sous licence CC BY 4.0), déformées par ffmpeg.
# Usage : etage13/tools/gen-voix.sh   -> etage13/audio/*.ogg
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p etage13/audio
docker run --rm -i -v "$PWD/etage13/audio":/out -v piper-voices:/voices -e PROPRIO="$(id -u):$(id -g)" \
  python:3.12-slim bash -euo pipefail <<'DOCKER'
apt-get update -qq && apt-get install -y -qq ffmpeg curl >/dev/null
pip install -q --root-user-action=ignore piper-tts
V=/voices/fr_FR-siwis-medium.onnx
BASE=https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/siwis/medium
[ -s "$V" ] || curl -fsSL -o "$V" "$BASE/fr_FR-siwis-medium.onnx"
[ -s "$V.json" ] || curl -fsSL -o "$V.json" "$BASE/fr_FR-siwis-medium.onnx.json"
# lui : deux voix très graves superposées ; enfant : aigu et lointain ; tel : combiné grésillant
LUI='aresample=22050,asplit=3[a][b][c];[a]asetrate=22050*0.60,aresample=22050[g];[b]asetrate=22050*0.64,aresample=22050,adelay=35[h];[c]asetrate=22050*0.86,aresample=22050,highpass=f=1800,volume=0.5[s];[g][h][s]amix=inputs=3:duration=longest,aecho=0.8:0.6:45|110:0.35|0.2,loudnorm=I=-16'
ENFANT='aresample=22050,asetrate=22050*1.28,aresample=22050,vibrato=f=5:d=0.15,aecho=0.8:0.7:90|210|400:0.4|0.3|0.2,loudnorm=I=-18'
TEL='highpass=f=500,lowpass=f=2700,acrusher=bits=7:mode=log:aa=1,loudnorm=I=-17'
dire() { # nom effet lenteur texte
  echo "$4" | piper -m "$V" --length_scale "$3" -f /tmp/v.wav 2>/dev/null
  ffmpeg -nostdin -loglevel error -y -i /tmp/v.wav -filter_complex "$2" -ac 1 -ar 48000 -c:a libopus -b:a 40k "/out/$1.ogg"
}
dire lui1 "$LUI" 1.0 "Ne te retourne pas."
dire lui2 "$LUI" 1.0 "Je suis juste derrière toi."
dire lui3 "$LUI" 1.0 "C'est ma place."
dire lui4 "$LUI" 1.0 "Je te vois."
dire lui5 "$LUI" 1.0 "Personne ne se souvient de toi."
dire lui6 "$LUI" 0.9 "Je t'ai trouvée."
dire enfant1 "$ENFANT" 1.3 "Papa ? C'est toi ?"
dire enfant2 "$ENFANT" 1.3 "Tu viens me chercher ?"
dire enfant3 "$ENFANT" 1.3 "Ne m'oublie pas."
dire tel1 "$TEL" 1.1 "Allô ? Écoute-moi bien. Je m'appelle Camille."
dire tel2 "$TEL" 1.1 "Ne reste pas après minuit. Il prend la place des gens qu'on oublie."
chown -R "$PROPRIO" /out
DOCKER
