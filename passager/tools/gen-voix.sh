#!/usr/bin/env bash
# Voix du jeu (piper, voix fr_FR siwis, corpus SIWIS sous licence CC BY 4.0), déformées par ffmpeg -> passager/audio/*.ogg
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p audio
docker run --rm -i -v "$PWD/audio":/out -v piper-voices:/voices -e PROPRIO="$(id -u):$(id -g)" python:3.12-slim bash -euo pipefail <<'DOCKER'
apt-get update -qq && apt-get install -y -qq ffmpeg curl >/dev/null
pip install -q --root-user-action=ignore piper-tts
V=/voices/fr_FR-siwis-medium.onnx
BASE=https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/siwis/medium
[ -s "$V" ] || curl -fsSL -o "$V" "$BASE/fr_FR-siwis-medium.onnx"
[ -s "$V.json" ] || curl -fsSL -o "$V.json" "$BASE/fr_FR-siwis-medium.onnx.json"
NORA='aresample=22050,asplit=2[a][b];[a]asetrate=22050*0.96,aresample=22050[c];[b]asetrate=22050*0.90,aresample=22050,adelay=28,highpass=f=1500,volume=0.55[d];[c][d]amix=inputs=2:duration=longest,aecho=0.8:0.7:60|170|330:0.35|0.25|0.15,loudnorm=I=-17'
CLAIRE='aresample=22050,aecho=0.8:0.5:50|120:0.2|0.1,loudnorm=I=-16'
RADIO='highpass=f=450,lowpass=f=3000,acrusher=bits=8:mode=log:aa=1,loudnorm=I=-17'
dire() { echo "$4" | piper -m "$V" --length_scale "$3" -f /tmp/v.wav 2>/dev/null; ffmpeg -nostdin -loglevel error -y -i /tmp/v.wav -filter_complex "$2" -ac 1 -ar 48000 -c:a libopus -b:a 40k "/out/$1.ogg"; }
dire radio1 "$RADIO" 1.15 "Il est minuit pile, sur Radio Phare. Bonne nuit, à tous ceux qui roulent seuls."
dire radio2 "$RADIO" 1.3 "Et bonne nuit, à celle qui est assise derrière."
dire radio3 "$RADIO" 1.15 "Il est minuit, sur Radio Phare. La course va commencer. Deux voitures au départ. Trois pilotes."
dire radio4 "$RADIO" 1.05 "Il est sept heures, sur Radio Phare. Et la Course de Minuit a enfin une gagnante."
dire nora1 "$NORA" 1.35 "Tourne. Vers le bois."
dire nora2 "$NORA" 1.15 "Je m'appelle Nora. J'ai dix-neuf ans. Et je conduis plus vite que tout le monde ici."
dire nora3 "$NORA" 1.15 "Ils ont dit : une fille ne peut pas être pilote. Alors ils ont écrit le nom de Victor sur la voiture."
dire nora4 "$NORA" 1.15 "Mais Victor n'est jamais monté dedans. Il avait trop peur du tunnel."
dire nora5 "$NORA" 1.2 "Cette nuit-là, j'étais seule. J'étais première. Et personne ne l'a jamais su."
dire nora6 "$NORA" 1.5 "Le tunnel."
dire nora7 "$CLAIRE" 1.15 "Merci."
dire nora8 "$CLAIRE" 1.05 "On finit la course ?"
dire derriere1 "$NORA" 1.3 "Regarde-moi."
dire derriere2 "$NORA" 1.3 "Il fait froid, derrière."
dire derriere3 "$NORA" 1.3 "Éteins tes phares."
chown -R "$PROPRIO" /out
DOCKER
