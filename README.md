# Relevé+

Extension pour https://notes.iut-acy.univ-smb.fr, avec serveur de classe facultatif. Archives par navigateur dans les « Releases ».

- Poids de chaque matière dans la moyenne générale, coefficients par UE.
- Barres de possibilité : minimum et maximum encore atteignables, général et par UE.
- Évolution : moyenne générale par date d’épreuve avec la zone encore possible, et rang ScoDoc.
- Nouvelles notes signalées depuis la dernière visite.
- Repères ajoutés directement dans le relevé ScoDoc.
- Tout tient dans le popup de l’icône : aucun onglet ni fenêtre ouverts.
- Classements : au premier lancement, choix entre « Rester anonyme », « Préciser mon identité » (e-mail pré-rempli à envoyer depuis l’adresse universitaire) et « Refuser ». Un anonyme ne voit aucun nom.
- Histogramme d’une note dans ScoDoc : tableau rang, nom et note des inscrits.

Utilisation : installer, ouvrir le site des notes en étant connecté, cliquer sur le bouton « Relevé+ » en bas à droite (ou sur l’icône de l’extension, qui ouvre le popup).

## Installation

### Chrome, Brave, Edge, Opera, Vivaldi, Arc
En attendant la publication au Chrome Web Store :
1. Ouvrir `chrome://extensions` (`brave://extensions`, `edge://extensions`…).
2. Activer le « Mode développeur ».
3. « Charger l'extension non empaquetée » et choisir le dossier `extension/`.

### Firefox (140 ou plus récent)
Ouvrir avec Firefox le fichier `releve-plus-firefox-<version>.xpi` de la [dernière version](https://github.com/fournyvictor/releve-plus/releases/latest), s'il y figure. Il se met ensuite à jour seul.

### Safari (macOS)
- Essai (Safari 26 ou plus récent) : activer les fonctions pour développeurs, puis Réglages > Développeur > « Ajouter une extension temporaire » et choisir `extension/`.
- Permanent : nécessite Xcode.

```bash
xcrun safari-web-extension-converter extension --project-location safari --app-name "Releve+"
```

Puis compiler le projet dans Xcode et activer l'extension dans Safari. Autoriser ensuite l'extension sur le site des notes.

## Serveur
Adresse intégrée à l’extension, aucun code à saisir. Code du serveur : dépôt `releve-plus-serveur`. Données envoyées : [PRIVACY.md](PRIVACY.md).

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
