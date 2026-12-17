# Publication en boutique

Une fois publiée, l'extension est mise à jour par le navigateur. Pour chaque version : augmenter `version` dans `extension/manifest.json`, `python3 build.py`, envoyer l'archive.

## Chrome Web Store (Chrome, Brave, Edge)
1. https://chrome.google.com/webstore/devconsole : compte développeur, frais uniques de 5 $.
2. « Nouvel élément » : `dist/releve-plus-chromium-<version>.zip`.
3. Visibilité : **Non répertoriée** (installation par lien seulement).

## Firefox
1. https://addons.mozilla.org/developers/ : compte gratuit.
2. « Soumettre un module », diffusion **sur ce site** : `dist/releve-plus-firefox-<version>.zip`. La diffusion hors site ne met pas à jour sans hébergement d'un fichier de mises à jour.

## Safari
Exige Xcode et un compte Apple Developer payant. Non prévu : l'ajout temporaire reste la voie.

## Textes à recopier

**Résumé** : Poids des matières, moyennes possibles, évolution et classement de classe pour le relevé de l'IUT d'Annecy.

**Description** : Extension indépendante pour notes.iut-acy.univ-smb.fr. Affiche le poids de chaque matière, les moyennes encore atteignables, l'évolution dans le semestre et, au choix de l'utilisateur, un classement anonyme ou nominatif.

**Objectif unique** : présenter le relevé de notes de l'étudiant et, à sa demande, le comparer à sa classe.

**Autorisation `storage`** : conserver localement le relevé et les réglages.

**Accès à notes.iut-acy.univ-smb.fr** : lire le relevé de l'étudiant connecté et y afficher les repères.

**Code distant** : aucun.

**Données déclarées** : informations personnelles identifiables (nom, adresse e-mail), contenu de sites web (notes). Transmises au serveur de l'auteur après activation ; nom et adresse e-mail seulement sur demande de l'utilisateur.

**Politique de confidentialité** : https://github.com/fournyvictor/releve-plus/blob/main/PRIVACY.md

**Note pour la validation** : le site exige un compte universitaire ; sans compte, le popup reste vide. Un compte de test ne peut pas être fourni.

## Captures d'écran
Au moins une est demandée par Chrome (1280×800 ou 640×400). Masquer tout nom et toute note d'une autre personne.
