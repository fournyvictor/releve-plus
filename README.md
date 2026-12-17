# Relevé+

Extension pour https://notes.iut-acy.univ-smb.fr, avec serveur de classe facultatif. Archives par navigateur dans les « Releases ».

- Poids de chaque matière dans la moyenne générale, coefficients par UE.
- Barres de possibilité : minimum et maximum encore atteignables, général et par UE.
- Évolution : moyenne générale par date d’épreuve avec la zone encore possible, et rang ScoDoc.
- Nouvelles notes signalées depuis la dernière visite.
- Repères ajoutés directement dans le relevé ScoDoc.
- Tout tient dans le popup de l’icône : aucun onglet ni fenêtre ouverts.
- Classe, sur inscription : rang ScoDoc, nom, moyenne et flèche selon le dernier changement de rang ; non-inscrits masqués ou affichés « Inconnu ». Adresse et code saisis une seule fois ; le semestre en cours est envoyé à chaque visite du site des notes (désactivable).
- Histogramme d’une note dans ScoDoc : tableau rang, nom et note des inscrits.

Utilisation : installer, ouvrir le site des notes en étant connecté, cliquer sur le bouton « Relevé+ » en bas à droite (ou sur l’icône de l’extension, qui ouvre le popup).

## Installation

### Chrome, Brave, Edge, Opera, Vivaldi, Arc
1. Ouvrir `chrome://extensions` (`brave://extensions`, `edge://extensions`…).
2. Activer le « Mode développeur ».
3. « Charger l'extension non empaquetée » et choisir le dossier `extension/`.

### Firefox (121 ou plus récent)
- Essai : `about:debugging#/runtime/this-firefox`, « Charger un module complémentaire temporaire », choisir `extension/manifest.json`. Retiré à la fermeture de Firefox.
- Permanent : Firefox exige une extension signée. Zipper le contenu de `extension/`, l'envoyer sur addons.mozilla.org en distribution « non répertoriée », installer le `.xpi` signé.

```bash
cd extension && zip -r ../releve-plus.zip . -x '.*'
```

### Safari (macOS)
- Essai (Safari 26 ou plus récent) : activer les fonctions pour développeurs, puis Réglages > Développeur > « Ajouter une extension temporaire » et choisir `extension/`.
- Permanent : nécessite Xcode.

```bash
xcrun safari-web-extension-converter extension --project-location safari --app-name "Releve+"
```

Puis compiler le projet dans Xcode et activer l'extension dans Safari. Autoriser ensuite l'extension sur le site des notes.

## Serveur de classe
Dépôt séparé `releve-plus-serveur` : installation, code de classe et données. Dans le popup, onglet « Classe » : adresse du serveur et code.

## Limites
- Semestres BUT uniquement.
- Les barres de possibilité supposent les évaluations déjà publiées dans ScoDoc ; une évaluation pas encore créée change le résultat.
- Le jury peut appliquer bonus et décisions que l'extension ne connaît pas.

## Construire et tester

```bash
python3 build.py
```

```bash
docker run --rm -v "$PWD":/w -w /w node:22-alpine node --test tests/test.js
```
