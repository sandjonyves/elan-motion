# Élan — presets d'animation pour Premiere Pro

Panneau d'extension pour Premiere Pro : une bibliothèque d'animations d'**entrée**, de **sortie** et de **transitions**
que tu appliques en un clic sur les clips sélectionnés. Élan pose de vraies keyframes sur
**Trajectoire** (Position, Échelle, Rotation) et **Opacité**, donc tout reste modifiable à la main ensuite.

## Installation

**Windows**
1. Ferme Premiere Pro.
2. Clic droit sur `install.ps1` > *Exécuter avec PowerShell*
   (ou dans un terminal : `powershell -ExecutionPolicy Bypass -File install.ps1`).
3. Relance Premiere Pro > **Fenêtre > Extensions > Elan - Animations**.

**macOS** : `bash install-mac.sh`, puis même chose.

Le script active le mode développeur des extensions Adobe (`PlayerDebugMode`), nécessaire pour une extension non signée,
et copie le dossier dans `%APPDATA%\Adobe\CEP\extensions\elan-motion`.

**Désinstaller** : supprime ce dossier `elan-motion`.

## Utilisation

1. Dans la timeline, sélectionne un ou plusieurs clips vidéo.
2. Choisis l'onglet **Entrées**, **Sorties** ou **Transitions**. Survole un preset pour voir l'aperçu.
3. Règle **Durée**, **Intensité**, **Courbe** et **Direction** si besoin.
4. Clique sur le preset : c'est appliqué.

- **Transitions** : sélectionne 2 clips consécutifs ou plus. Élan anime la fin de chaque clip et le début du suivant.
- **Réappliquer** un preset remplace l'ancienne animation au même endroit (pas d'empilement).
- **Supprimer les animations** retire les keyframes de Trajectoire et d'Opacité des clips sélectionnés.
- **★ Favoris** : survole un preset et clique sur l'étoile.

## Ajouter tes propres presets

Ouvre `presets/presets.js`, copie une ligne et modifie-la. Par exemple :

```js
{ id: "in-mon-zoom", cat: "in", name: "Mon zoom", ease: "back", from: { scale: 0.5, rot: 10, opacity: 0 } },
```

| Champ | Rôle |
|---|---|
| `slide` | décalage en largeurs d'image (1 = hors-champ), dans la direction choisie |
| `scale` | multiplicateur d'échelle (0 = invisible, 1 = normal) |
| `rot` | rotation ajoutée en degrés |
| `opacity` | multiplicateur d'opacité (0 = transparent) |
| `ease` | `linear`, `sine`, `quad`, `cubic`, `quart`, `expo`, `back`, `elastic`, `bounce` |

Après une modification, relance l'installeur, puis ferme et rouvre le panneau.

## Limites connues (V1)

- **Non testé dans Premiere** : il a été écrit sans accès à Premiere Pro. Le panneau et les aperçus ont été vérifiés,
  pas la pose des keyframes. Si un preset renvoie une erreur, note le message affiché en bas du panneau.
- Chaque keyframe crée une étape d'annulation : un *Ctrl+Z* n'annule pas tout le preset d'un coup.
  Utilise plutôt **Supprimer les animations**.
- Les courbes (rebond, élastique…) sont « cuites » avec une keyframe par image, ce qui permet des courbes
  que Premiere ne sait pas faire seul.
- Les transitions animent chaque clip séparément : elles ne superposent pas deux clips à l'image près.
- Le flou de mouvement n'est pas ajouté automatiquement. Ajoute l'effet *Flou directionnel* si tu en veux.

## Structure

```
CSXS/manifest.xml   déclaration de l'extension (Premiere 2020+)
index.html, css/    interface du panneau
js/easing.js        courbes d'accélération
js/main.js          logique du panneau, aperçus, envoi à Premiere
jsx/host.jsx        script Premiere (ExtendScript) qui pose les keyframes
presets/presets.js  bibliothèque de presets
```
