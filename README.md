# Épure : configurateur PC 3D

Un « épure » est le dessin précis que l'on fait avant de construire. Le nom est défini à un seul endroit : `apps/web/lib/brand.ts`.

Projet non commercial. Architecture et plan : [docs/01-audit-architecture.md](docs/01-audit-architecture.md).

## État

| Élément | État |
|---|---|
| Types et validation des caractéristiques | fonctionnel, testé |
| Moteur de compatibilité | fonctionnel, testé ; beaucoup de points « non vérifiés » faute de données |
| Estimation de consommation | estimation indicative |
| Catalogue (PGlite) | 28 522 références importées, non vérifiées une à une |
| Configurateur (sélection, filtrage, verdict, cotes) | fonctionnel, essayé sur desktop et mobile |
| Configuration en cours conservée dans le navigateur | fonctionnel |
| Page d’accueil (présentation, PC d’exemple en 3D) | fonctionnelle ; essayée en largeur desktop et mobile |
| Vue 3D paramétrique | fonctionnelle, approximative ; essayée en largeur desktop et mobile |
| Export de la vue 3D en image PNG | fonctionnel |
| Configurations enregistrées (renommer, dupliquer, supprimer) | fonctionnel, dans le navigateur |
| Partage par lien, export fichier et tableur, import | fonctionnel ; lien utilisable seulement là où le site tourne |
| Prix saisis par l’utilisateur et total | fonctionnel |
| Bilan (total des prix saisis, liens de recherche marchands) | fonctionnel |
| FPS en jeu | disponible après import ; deux puces couvertes (RTX 2080 Ti, RTX 5080) |
| Comparaison côte à côte (2 à 3 références d’une famille, données du catalogue, rien de noté) | disponible |
| Chaleur à évacuer (puissances documentées du processeur et de la carte graphique) face au refroidisseur et aux ventilateurs choisis, sans aucune température en °C | disponible |
| Températures en °C, prix automatiques, comptes | non disponible |

## Commandes

```powershell
npm install
```

```powershell
git clone --depth 1 https://github.com/buildcores/buildcores-open-db.git .data/buildcores-open-db
```

```powershell
npm run catalogue:import
```

```powershell
npm run check
```

```powershell
npm run dev
```

La présentation s'ouvre sur http://localhost:3000, le configurateur sur http://localhost:3000/configurateur. Redémarrez le serveur après un nouvel import.

L'import écrit dans `.data/db` et peut être relancé sans créer de doublons. Un produit retiré de la source reste en base.
`npm run db:generate` crée une migration après une modification de `packages/db/src/schema.ts`.

Les données de `packages/*/test` sont fictives et ne doivent jamais entrer dans le catalogue.

## Interface

Direction « Prisme » : panneaux de verre givré clairs sur des halos fixes. Les couleurs et effets sont dans [apps/web/app/globals.css](apps/web/app/globals.css). Un bouton active le mode sombre ; le choix est conservé dans le navigateur, le mode clair reste celui par défaut. Polices Bricolage Grotesque et Manrope (SIL OFL), servies localement.

Le PC d'exemple de l'accueil est composé de références du catalogue ([apps/web/lib/server/example.ts](apps/web/lib/server/example.ts)) ; son verdict est calculé par le moteur à chaque affichage. Il se démonte au défilement et n'est redessiné que lorsqu'il bouge. Les anciens liens de partage (`/#partage=`) sont redirigés vers le configurateur.

## Sauvegarde, partage et prix

- Tout reste dans le navigateur (`localStorage`) : effacer ses données supprime les configurations et les prix. Le fichier exporté sert de copie de secours. Limite : 50 configurations.
- Le lien de partage contient la configuration dans son fragment (`#partage=`), jamais envoyé au serveur, sans prix. Le destinataire voit la liste avant d'ouvrir, et sa configuration en cours est d'abord enregistrée.
- Liens et fichiers désignent les composants par leur identifiant BuildCores, commun à toutes les installations. Les configurations enregistrées localement utilisent l'identifiant de la base : supprimer `.data/db` les invalide.
- Les prix sont uniquement ceux que l'utilisateur saisit, ou ceux d'un fichier qu'il importe (signalés comme tels). Ils sont datés, hors livraison, et un total incomplet est annoncé « partiel ». Un prix déjà saisi n'est jamais écrasé par un import.

## Page d’accueil

Ouverture sur le PC 3D (il s’allume, s’ouvre puis prend sa place dans la page ; un clic la passe), défilement fluide ([Lenis](https://github.com/darkroomengineering/lenis), MIT), apparitions au défilement et textes d’aide généraux (guide, montage, lexique, FAQ), sans chiffre ni prix de produit. À la demande du propriétaire, les animations jouent par défaut même si le système demande de les réduire (réglage d’accessibilité) ; un bouton en bas de page les désactive et les réactive, et le choix est retenu.

## Mesures en jeu

Source : [Open GPU Benchmarks](https://opengpubenchmarks.com), CC BY 4.0. Projet tiers récent tenu par une personne ; sa page d'accueil porte aussi une mention « données de démonstration » alors que son fichier se déclare mesuré. À recouper avant de s'y fier.

```powershell
npm run benchmarks:import
```

L'import écrit `.data/benchmarks/official.json` et refuse un fichier sous une autre licence ou annoncé comme généré. Le bilan n'affiche un chiffre que pour la même puce graphique et la même quantité de mémoire, avec les réglages et le processeur du test. Images générées, tests synthétiques et portables sont écartés. Rien n'est interpolé et deux systèmes ne sont jamais moyennés ensemble.

Import du 2026-12-06 (fichier publié le 2026-11-22) : 284 enregistrements, dont 60 synthétiques écartés, 224 mesures retenues.

| Puce | Jeux | Système | Processeur du test |
|---|---|---|---|
| RTX 2080 Ti (11 Go) | Cyberpunk 2077, Black Myth: Wukong (outil de test) | Windows ; Linux pour Cyberpunk seul | Ryzen 7 9800X3D |
| RTX 5080 (16 Go) | Cyberpunk 2077 | Windows | Ryzen 9 9950X3D |

Aucune autre carte n'affiche de chiffre. Le fichier contient aussi des mesures « Steam Machine », qui ne correspondent à aucune carte du catalogue. Aucune mesure ne compare des processeurs.

## Données et licence

Data from [BuildCores OpenDB](https://github.com/buildcores/buildcores-open-db), licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Version importée : `67aff50c41c87c80f523179cd06c944f45d2a7db`.

Modifications : sélection de neuf catégories, conversion vers un schéma propre au projet, valeurs 0 ou listes vides traitées comme inconnues, doublons marque + référence écartés. La base dérivée est partagée sous la même licence. L'interface affiche cette attribution dans son en-tête.

## Couverture des données importées

| Donnée | Connue pour |
|---|---|
| Longueur des cartes graphiques | 100 % |
| Longueur GPU maximale des boîtiers | 96 % |
| Connecteurs des cartes graphiques | 84 % |
| Emplacements M.2 des cartes mères | 80 % |
| Hauteur ventirad maximale des boîtiers | 37 % |
| Connecteurs CPU des cartes mères | 21 % |
| Format d'alimentation des boîtiers | 20 % |
| Puissance maximale des processeurs (tous âges) | 20 % (70 sur 72 en LGA1700/1851) |
| Hauteur des barrettes mémoire | 17 % |
| Listes de support BIOS, radiateurs des boîtiers, dégagement mémoire des ventirads, épaisseur GPU maximale | 0 % |

Ces chiffres portent sur la seule base importée. Sans relevé complémentaire, le support BIOS n'est jamais vérifié.

## Relevés chez les fabricants

[packages/connectors/src/readings.ts](packages/connectors/src/readings.ts) complète le catalogue au chargement, sans modifier la base ; chaque entrée cite sa page et sa date. Relevés du 6 décembre 2026, lus par un assistant IA et **non revérifiés par une personne** :

| Produit | Complété |
|---|---|
| Asus TUF GAMING B650-PLUS WIFI | BIOS pour Ryzen 5 7600, 7800X3D (1409) et 9800X3D (2613), vitesse mémoire |
| DeepCool AK620 noir | dégagement mémoire 43 mm, épaisseur du ventilateur |
| ARCTIC Liquid Freezer III 360 A-RGB noir | épaisseur du radiateur et des ventilateurs |
| Fractal North Chalk White mesh | ventilateurs et radiateurs par zone, alimentation, limite GPU avec radiateur 360 ; ventirad 145 mm au lieu des 170 mm importés |

Non obtenus : MSI (accès refusé), Noctua (accès limité), ASRock (page vide), Corsair 4000D (seule une autre variante a été trouvée), dégagement mémoire des Thermalright (non publié sur leurs pages), épaisseur maximale de radiateur du North (absente de la page).

Suspicions à contrôler, non modifiées : deux fiches MSI RTX 4070 SUPER Ventus 2X OC annoncent 308 et 242 mm ; les autres variantes du Fractal North annoncent 170 mm de ventirad.

Pour ajouter un relevé : copier uniquement ce que la page indique, pour le modèle exact, puis lancer `npm run check` et redémarrer le serveur. Renseigner `verifiedAt` seulement après contrôle humain.

## Vue 3D

Les pièces sont générées par le code à partir des cotes du catalogue. Ce ne sont pas des modèles des fabricants : les détails de surface sont décoratifs.

- Commandes : rotation, zoom, déplacement, six points de vue, vue éclatée, vitre, boîtier, masquage par famille, lumière, couleur RGB, image, plein écran, sélection d'une pièce.
- Les pièces impliquées dans une incompatibilité confirmée sont surlignées en rouge.
- Les positions dans le boîtier sont estimées (disposition de tour classique) : aucun champ du catalogue ne les décrit. La vue ne prouve pas qu'une pièce rentre ; seul le moteur de compatibilité rend un verdict.
- Les dimensions du boîtier sont connues pour environ 34 % des références. Sinon un gabarit générique est dessiné et signalé.
- Les cartes mères suivent les cotes nominales de leur format. Chaque cote supposée est indiquée à la sélection de la pièce.
- Ventilateurs vendus en lot : le catalogue n'a pas de champ pour le nombre par lot, la quantité choisie est donc le nombre de ventilateurs dessinés.
- La couleur et la façade du boîtier (mesh, lattes, vitre, pleine) et le nombre de tours du ventirad sont déduits du nom du produit.
- Non représentés : câbles d'alimentation, flux d'air, modèles officiels, niveaux de détail.
- Performances non mesurées sur un appareil modeste.

La géométrie est dans `packages/scene` (testée), le rendu dans `apps/web/components/three`.

## Limites connues du moteur

- Dégagement radiateur / carte mère / mémoire : non contrôlé.
- Lignes PCIe et M.2 partagées avec les ports SATA : non contrôlées.
- Connecteurs de ventilateurs et RGB : non contrôlés.
- Longueur des câbles d'alimentation : non contrôlée.
- Memory QVL : non prise en compte.
- LGA1151 : les deux générations incompatibles partagent le même nom de socket ; seul le contrôle BIOS (non vérifié) les distingue.

Un verdict « compatible » porte uniquement sur les contrôles exécutés ; l'interface le dit et liste ces limites.

## Hébergement (GitHub Pages)

Le site est exporté en fichiers statiques : il n'y a pas de serveur. Le catalogue est écrit en JSON par famille dans `apps/web/public/data` (`npm run data:export`, à partir de l'import local), puis lu par le navigateur, qui fait le filtrage et les vérifications de compatibilité avec le même code qu'avant.

- Mettre à jour le catalogue : `npm run catalogue:import`, `npm run data:export -w @pcb/web`, puis commit des fichiers de `apps/web/public/data`.
- Veille : `.github/workflows/veille-catalogue.yml` compare chaque lundi la version publiée du catalogue à celle de la source et ouvre un ticket si elle a changé. Rien n'est mis à jour automatiquement.
- Publication : le workflow `.github/workflows/pages.yml` construit et publie à chaque envoi sur `main`. Dans les réglages du dépôt, *Pages* doit être sur la source *GitHub Actions*.
- Sous une page de projet, le site vit sous `/<nom du dépôt>/` : la variable `NEXT_PUBLIC_BASE_PATH` règle ce préfixe (le workflow la renseigne).
- Les données publiées gardent leur licence : voir `apps/web/public/data/LICENCE.txt` (CC BY-NC-SA 4.0 pour le catalogue, CC BY 4.0 pour les mesures). Usage non commercial.
- Les identifiants de produits du site publié sont les références de la source : une configuration enregistrée dans un navigateur reste valable après une nouvelle exportation.

## Licences

- **Code, textes, logo et design :** [PolyForm Noncommercial 1.0.0](LICENSE), © 2026 zero1fi. Usage non commercial uniquement.
- **Catalogue :** BuildCores OpenDB, CC BY-NC-SA 4.0, converti et filtré, redistribué sous la même licence.
- **Mesures en jeu :** Open GPU Benchmarks, CC BY 4.0.
- **Polices et logiciels :** SIL OFL 1.1, MIT, Apache-2.0 : voir [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- Le site publie une page « Mentions légales et licences » (`/mentions-legales/`) liée en bas de la page d'accueil et du configurateur.
