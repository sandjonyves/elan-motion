#!/bin/bash
# Installe l'extension Élan pour Premiere Pro (macOS).  Lancer : bash install-mac.sh
set -e
SRC="$(cd "$(dirname "$0")" && pwd)"
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/elan-motion"

echo "1/3 Autorisation des extensions non signées (PlayerDebugMode)..."
for v in 9 10 11 12 13 14; do
  defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1
done

echo "2/3 Copie des fichiers vers $DEST ..."
rm -rf "$DEST"
mkdir -p "$DEST"
for item in CSXS css js jsx presets index.html; do
  cp -R "$SRC/$item" "$DEST/"
done

echo "3/3 Terminé ! Redémarre Premiere Pro, puis : Fenêtre > Extensions > Elan - Animations"
