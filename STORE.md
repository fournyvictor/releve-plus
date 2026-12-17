# Publication

Chrome, Brave et Edge : Chrome Web Store, en « non répertoriée ». Firefox : fichier signé par Mozilla et hébergé sur GitHub. Les deux se mettent à jour seuls. Safari : ajout temporaire (la boutique exige un compte Apple Developer payant).

## À chaque version
1. Augmenter `version` dans `extension/manifest.json`, puis `python3 build.py`.
2. `gh release create v<version> dist/releve-plus-chromium-<version>.zip dist/releve-plus-safari-<version>.zip` (pas le zip Firefox : seul le fichier signé est proposé)
3. Firefox : `./sign-firefox.sh`. **Obligatoire à chaque release** : les installations cherchent `updates.json` dans la dernière.
4. Chrome : envoyer `dist/releve-plus-chromium-<version>.zip` dans la console développeur.

## Première fois, Chrome
1. https://chrome.google.com/webstore/devconsole : compte développeur, 5 $ une seule fois, adresse de contact à vérifier.
2. « Nouvel élément » : l'archive Chromium.
3. Fiche : textes ci-dessous, captures `store/capture-*.png`, petite image promotionnelle `store/vignette-440x280.png`.
4. Visibilité : **Non répertoriée**. Envoyer en validation.

## Première fois, Firefox
1. https://addons.mozilla.org/developers/addon/api/key/ : compte gratuit, générer les clés.
2. `./sign-firefox.sh`, saisir les clés. Elles ne sont ni enregistrées ni à partager.

## Textes à recopier

**Catégorie** : Éducation. **Langue** : français.

**Résumé** : Poids des matières, moyennes possibles, évolution et classement de classe pour le relevé de l'IUT d'Annecy.

**Description** :
> Extension indépendante, sans lien avec l'université, pour le relevé de notes notes.iut-acy.univ-smb.fr.
>
> Elle affiche le poids de chaque matière, les moyennes encore atteignables et l'évolution dans le semestre. Au choix de l'utilisateur, elle envoie les notes à un serveur tenu par un étudiant pour établir un classement, anonyme par défaut. Rien n'est envoyé avant ce choix.

**Objectif unique** : présenter le relevé de notes de l'étudiant et, à sa demande, le situer dans sa promotion.

**Autorisation `storage`** : conserver localement le relevé et les réglages.

**Accès à notes.iut-acy.univ-smb.fr** : lire le relevé de l'étudiant connecté et y afficher les repères.

**Code distant** : non, aucun.

**Données collectées** (cases à cocher) : « Informations personnelles identifiables » (nom et adresse universitaire, seulement si l'utilisateur précise son identité) et « Contenu de sites web » (notes, après activation). Certifier : pas de vente, pas d'usage hors de l'objectif unique, pas d'évaluation de solvabilité.

**Politique de confidentialité** : https://github.com/fournyvictor/releve-plus/blob/main/PRIVACY.md

**Instructions pour la validation** :
> The extension only works on the grade portal of a French university (notes.iut-acy.univ-smb.fr), which requires a student account that we cannot share. Without that portal the popup stays empty. After reading the grades, the popup asks the user to choose: stay anonymous, give their identity, or refuse. Nothing is sent before that choice. Screenshots use fictitious data.
