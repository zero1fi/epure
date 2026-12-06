# Étape 1 — Audit et architecture

Vérifications faites le 6 décembre 2026. Aucun code n'a encore été écrit.

Niveau de preuve utilisé dans ce document :

- **Lu** : page ou document officiel lu directement.
- **Indirect** : résultat de recherche ou source tierce, à confirmer avant de s'y fier.
- **Non vérifié** : page inaccessible ou information absente.

## 1. Ce qui change le projet

1. **La grande base ouverte de composants est non commerciale.** BuildCores OpenDB est sous CC BY-NC-SA 4.0, données existantes comprises ([NOTICE](https://github.com/buildcores/buildcores-open-db/blob/main/NOTICE.md), lu). Un site avec affiliation ou publicité est très probablement un usage commercial : il faut alors leur accord écrit.
2. **Les prix ne seront pas disponibles au démarrage.** Les flux marchands passent par des programmes d'affiliation qui examinent le site candidat. Les conditions LDLC refusent les sites « en construction ». Il faut donc un site public et utile avant d'obtenir des prix.
3. **Je n'ai trouvé aucune source ouverte de FPS mesurés, à jour et exploitable commercialement.**
4. **Les données les plus importantes pour la compatibilité sont les moins disponibles** : listes de support CPU par version de BIOS, emplacements de radiateurs, positions de montage dans les boîtiers. Elles devront être relevées à la main sur les fiches et manuels fabricants.
5. **Les modèles 3D officiels sont rares.** Le visualiseur doit être conçu pour fonctionner sans eux.

« Toutes les générations » et « toutes les marques » est un objectif de long terme. Le MVP vise un catalogue plus petit dont chaque champ critique est sourcé.

## 2. Stack recommandé

| Domaine | Choix | Raison |
|---|---|---|
| Langage | TypeScript, mode strict | Un seul langage, types partagés entre moteur, API et 3D |
| Web et API | Next.js 16 (App Router), React 19 | Pages produit et builds partagés rendus côté serveur ; routes API intégrées |
| 3D | Three.js + React Three Fiber 9 + drei | Voir ci-dessous |
| Base | PostgreSQL, Drizzle ORM | Relationnel, contraintes fortes, JSONB pour les specs variables |
| Base en local | PGlite | Docker et PostgreSQL ne sont pas installés sur cette machine |
| Validation | Zod | Chaque import est validé avant d'entrer en base |
| État du configurateur | Zustand | Partagé entre panneaux et scène sans rerendre toute la page |
| Style | CSS Modules et variables CSS | Identité propre, sans apparence de kit d'interface |
| Tests | Vitest, Playwright | Moteur en unitaire, parcours et rendu 3D en navigateur |
| Assets | GLB, glTF Transform (Meshopt, textures KTX2) | Compression et LOD dans une chaîne automatisée |
| Dépôt | Monorepo avec workspaces npm | Node 24 et npm 11 sont déjà installés |

Versions actuelles sur npm : next 16.5.0, react 19.3.1, three 0.187.0, @react-three/fiber 9.8.2, drizzle-orm 0.45.4, vitest 5.1.2. React Three Fiber accepte `react >=19 <19.4` : React doit être épinglé. TypeScript 7.0.2 vient en `latest` sur npm ; sa compatibilité avec l'outillage Next.js reste à tester, avec repli sur la version majeure précédente.

**Three.js + R3F plutôt que Babylon.js** : Babylon.js est un moteur solide et plus intégré. R3F l'emporte ici parce que la scène devient une fonction directe de la configuration React (ajouter un GPU = ajouter un composant), que le rendu à la demande est natif (`frameloop="demand"`) et que l'écosystème de visualisation produit est large. Rendu en WebGL 2 ; WebGPU sera évalué plus tard.

Pas de microservices, de Redis ni de moteur de recherche séparé au départ : la recherche PostgreSQL et le cache HTTP suffisent à cette échelle.

## 3. Architecture

```
apps/web              interface, pages, routes API
packages/domain       types et schémas Zod (aucune dépendance)
packages/compat       moteur de compatibilité (fonctions pures)
packages/power        consommation et thermique
packages/perf         benchmarks et estimations
packages/advisor      recommandations, s'appuie sur les trois précédents
packages/db           schéma, migrations, requêtes
packages/connectors   catalogue, prix, benchmarks : un adaptateur par source
packages/scene        montage 3D : de la configuration aux placements
assets/3d             GLB et manifestes, avec leur licence
```

Règle de dépendance : `compat`, `power`, `perf` et `scene` ne connaissent ni la base, ni React, ni le réseau.

Contrat d'un fournisseur de données :

```ts
interface Connector<T> {
  id: string;
  license: LicenseInfo;          // droits d'affichage, d'historique, durée de cache
  fetch(since?: Date): AsyncIterable<RawRecord>;
  normalize(raw: RawRecord): T | Rejection;
}
```

Les droits sont des données : si une source interdit l'historique des prix, le système ne l'enregistre pas.

Synchronisation : tâches planifiées, imports idempotents, chaque exécution journalisée (lus, acceptés, rejetés, erreurs). Un import ne remplace jamais une valeur vérifiée à la main sans revue.

## 4. Schéma de base de données

**Catalogue**
- `brand(id, name, aliases[])`
- `product(id uuid, category, brand_id, name, mpn, description, status)`, unicité sur `(brand_id, mpn)`
- `product_identifier(product_id, type: ean|mpn|asin|source_id, value)` pour dédoublonner entre sources
- `product_variant_group(id)` pour les couleurs et capacités
- `product.spec` en JSONB, validé par le schéma Zod de sa catégorie (`packages/domain`). Choix retenu à l'implémentation à la place d'une table typée par catégorie : une seule définition des champs. Contrôleurs et accessoires seront ajoutés avec leurs premières données.
- `product_image(product_id, url, source_id, license)`

**Données de compatibilité**
- `socket`, `chipset`, `chipset_cpu_family`
- `bios_support(motherboard_id, cpu_id, min_bios_version, source_id, verified_at)`
- `memory_qvl(motherboard_id, ram_id, max_speed)`
- `case_mount(case_id, zone: front|top|rear|bottom|side, fan_size, count, radiator_size, max_thickness_mm, conditions)`
- `psu_connector(psu_id, type, count)`, `gpu_connector(gpu_id, type, count)`

**Provenance**
- `source(id, name, url, license, commercial_use, history_allowed)`
- `spec_fact(product_id, field, value, source_id, source_url, confidence, verified_at)` : chaque valeur affichée remonte à sa source ; les tables typées sont la valeur retenue

**Prix**
- `merchant(id, name, owner_group)`
- `offer(product_id, merchant_id, url, price_cents, shipping_cents null, stock_status, fetched_at, source_id)`
- `price_point(offer_id, price_cents, observed_at)`, seulement si la licence le permet

**3D**
- `asset(id, file, tier, license, author, dimensions_mm, origin, lod)`
- `asset_anchor(asset_id, name, position, rotation, accepts)`
- `product_asset(product_id, asset_id, fidelity)`

**Benchmarks**
- `game`, `benchmark_source`
- `benchmark_run(game_id, cpu_id, gpu_id, ram, resolution, preset, rt, upscaling, frame_gen, avg_fps, low1_fps null, driver, game_version, measured_at, source_id)`

**Utilisateurs**
- `user` (facultatif), `build(id, owner_id null, name, share_slug, created_at)`, `build_item(build_id, product_id, slot, quantity, settings)`

Les prix sont stockés en centimes entiers, les dimensions en millimètres. Une valeur inconnue est `NULL`, jamais 0.

## 5. Moteur de compatibilité

Chaque règle est une fonction pure et testée :

```ts
type Status = 'compatible' | 'attention' | 'incompatible' | 'non_verifie';

interface Finding {
  ruleId: string;
  status: Status;
  essential: boolean;
  parts: string[];
  message: string;                    // « GPU 336 mm, maximum du boîtier 330 mm »
  values?: Record<string, number | string>;
  missing?: string[];                 // données absentes
  sources: string[];
}
```

`non_verifie` s'ajoute aux trois états demandés, pour ne jamais confondre une donnée absente avec un problème.

**Verdict global**
- Un `incompatible` : configuration incompatible.
- Sinon, une règle essentielle `non_verifie` : « Aucun conflit détecté, N points non vérifiés ». Jamais « entièrement compatible ».
- Sinon, un `attention` : compatible avec réserves.
- Sinon : compatible.

**Règles**

| Groupe | Contrôles | Difficulté des données |
|---|---|---|
| CPU / carte mère | socket, chipset, version BIOS, flashback | BIOS : relevé manuel |
| Mémoire | type, nombre de barrettes, capacité max, vitesse officielle ou profil XMP/EXPO, QVL | QVL : manuel |
| Boîtier | format carte mère, longueur et slots GPU, hauteur ventirad, longueur et format PSU | généralement publié |
| Refroidissement | socket, hauteur, dégagement RAM, radiateur par zone, épaisseur cumulée, conflit radiateur / carte mère / RAM | dégagements : souvent absents |
| Alimentation | puissance, marge, connecteurs CPU et GPU, 12V-2x6, longueur des câbles | longueurs : rarement publiées |
| Stockage et PCIe | nombre de M.2, longueur, lignes partagées avec SATA ou PCIe | manuel de la carte mère |
| Ventilation | tailles et nombre par zone, connecteurs sur la carte ou le contrôleur | moyenne |

Le filtrage du catalogue utilise le même moteur : les pièces incompatibles sont masquées par défaut et consultables avec leur raison. Les pièces non vérifiées restent proposées et signalées.

Seuils comme la marge GPU ou PSU : configurables et affichés à l'utilisateur.

Tests : chaque règle couvre au moins le cas valide, le cas invalide, la valeur limite et la donnée manquante.

## 6. Stratégie 3D

**Trois niveaux de fidélité, toujours affichés**

| Niveau | Contenu | Usage |
|---|---|---|
| Officiel | fichier du fabricant, licence autorisant l'affichage web | quand il existe et que le droit est écrit |
| Modèle du projet | modélisé pour le projet d'après les plans et photos de référence | références populaires |
| Approximation | généré à partir des dimensions du catalogue | tout le reste |

Le générateur paramétrique vient en premier : il couvre tout le catalogue et donne des proportions justes. Un GLB détaillé le remplace ensuite, référence par référence.

**Montage**
- Unités en mm dans les données, converties en mètres dans la scène ; axe Y vers le haut.
- Chaque boîtier expose des points d'ancrage nommés (carte mère, PSU, zones de ventilateurs et radiateurs, baies). La carte mère expose les siens (socket, DIMM, PCIe, M.2).
- Les conflits physiques sont calculés par le moteur de compatibilité à partir des cotes, pas par collision de maillages. La 3D les met en évidence.
- Les positions internes des boîtiers ne figurent généralement pas sur les fiches : elles seront estimées d'après les manuels et marquées comme telles.

**Fonctions** : orbite, zoom, panoramique, vues prédéfinies, panneau vitré retirable, vue éclatée, masquage, plein écran, éclairage, RGB par zone, schéma du flux d'air, export PNG.

**Performances** : rendu à la demande (boucle continue seulement pendant les animations RGB ou ventilateurs), instancing des ventilateurs, chargement différé, LOD, libération mémoire au remplacement, trois profils de qualité. Cibles proposées, à mesurer : 60 images/s sur un GPU intégré récent en profil bas, moins de 5 Mo téléchargés pour la scène initiale.

**Licences des assets**
- Noctua publie des fichiers STEP de ventilateurs et refroidisseurs ([page](https://noctua.at/en/3d-cad-models), indirect). Les droits d'affichage web sont **non vérifiés** (page inaccessible) : lire le README de l'archive ou leur demander.
- TraceParts, GrabCAD, Sketchfab et assimilés : licence propre à chaque fichier. Un fichier sans licence claire est refusé.
- Marques et logos : demander l'autorisation plutôt que la présumer.
- Chaque asset du dépôt porte son manifeste (auteur, source, licence, date).

## 7. Sources de données

### Caractéristiques techniques

| Source | Apport | Limites | Preuve |
|---|---|---|---|
| [BuildCores OpenDB](https://github.com/buildcores/buildcores-open-db) | JSON par catégorie ; longueur, slots et connecteurs GPU ; cotes boîtiers ; M.2 cartes mères | non commercial ; pas de champ radiateur pour les boîtiers ; listes BIOS seulement souhaitées ; ni prix ni données marchands ; nombre de références non vérifié | lu |
| Fiches et manuels fabricants | référence pour les champs critiques | relevé manuel ; conditions de réutilisation à respecter, pas d'aspiration en masse | — |
| [Open Icecat](https://icecat.com/structured-data-content-users) | fiches et images autorisées par les marques | marques et catégories limitées ; politique d'usage à lire | indirect |
| [TechPowerUp](https://www.techpowerup.com/database-licensing/) | specs CPU et GPU | licence pour usage commercial | indirect (page refusée) |
| [VantaSpec](https://vantaspec.com/api-docs) | API specs, prix, compatibilité ; 100 requêtes/jour en gratuit | prix du Royaume-Uni en livres, pas de France ; droits de réutilisation non précisés | lu |
| [DropReference](https://dropreference.com/en/about) | bon point de comparaison produit | aucune API publique mentionnée ; contact possible | lu |

Images officielles : seulement via une source qui en donne le droit (Icecat, flux marchand, accord de marque). Sinon, un visuel généré, identifié comme tel.

### Prix (France, EUR)

| Source | Voie d'accès | État |
|---|---|---|
| LDLC, Materiel.net, TopAchat | [affiliation Groupe LDLC](https://media.ldlc.com/papn/CGA-2021-10-27.pdf) ou flux via régie | CGA lues (version 2021, à revérifier) ; flux par enseigne à confirmer |
| Amazon.fr | Creators API, successeur de PA-API | seuil de ventes qualifiées exigé (10 sur 30 jours selon des sources tierces) ; indirect |
| Cdiscount, Rue du Commerce | flux d'affiliation Awin ou Effinity | indirect |
| Cybertek, Alternate | à contacter | non vérifié |
| Keepa (historique Amazon) | API payante, à partir d'environ 49 €/mois | indirect ; droit de réaffichage non vérifié |

Points à retenir :

- Les CGA LDLC (art. 4.3) acceptent les comparateurs sans contenu éditorial sous conditions, notamment sans diffusion de promotions ni de codes promo. L'article 4.2 refuse les sites concurrents, de cashback ou en construction.
- LDLC, Materiel.net et TopAchat appartiennent au même groupe : les présenter comme tels, pas comme trois concurrents indépendants.
- Les droits d'historique et la durée de cache sont à vérifier flux par flux.
- Aucun scraping.

**En attendant les flux** : « Prix non disponible », avec saisie facultative d'un prix par l'utilisateur, étiqueté « saisi par vous ». Le total indique combien de pièces n'ont pas de prix.

**Optimisation du panier** : le meilleur total réparti inclut les frais de port par boutique. Si un port est inconnu, le total est annoncé « hors livraison ».

### Benchmarks

| Source | Nature | Verdict |
|---|---|---|
| [PCGameBenchmarks](https://github.com/emilioagustin83/pc-game-fps-dataset) | CC BY 4.0, **estimations** modélisées, erreur typique annoncée d'environ 30 %, 1080p High, sans ray tracing ni upscaling | utilisable seulement comme repère à confiance faible |
| [Kaggle FPS Benchmark](https://www.kaggle.com/datasets/ulrikthygepedersen/fps-benchmark) | mesures anciennes, CC BY-NC | non commercial, périmé |
| [HowManyFPS](https://be.howmanyfps.com/developer-api) | API payante, données de joueurs | indirect (page refusée) |
| Tests de la presse spécialisée | mesures réelles | réutilisation systématique sur accord seulement |
| Mesures propres ou communautaires | protocole contrôlé | la voie la plus fiable à long terme |

openbenchmarks.com, parfois remonté par les recherches, concerne des API d'IA et non le matériel PC.

## 8. Performances, thermique, conseiller

**FPS** — trois niveaux : *mesuré* (même CPU, GPU, jeu et réglages), *interpolé* (à partir de mesures proches, méthode affichée), *indisponible*. Une estimation tierce garde son étiquette. Le 1 % low n'apparaît que mesuré.

**Consommation** — somme des puissances maximales documentées (PPT ou PL2 pour le CPU, puissance carte pour le GPU) et de forfaits explicites pour le reste. Affichage d'une plage, de la marge PSU et de la recommandation du fabricant du GPU. Les pics transitoires sont signalés.

**Températures** — plages par scénario de charge, avec température ambiante réglable et hypothèses visibles. Sans mesures de calibration, la confiance reste faible ; sans données sur le refroidisseur, aucune plage n'est donnée.

**Conseiller** — d'abord des règles déterministes (économie à fonctionnalités égales, marge faible, connecteur manquant, déséquilibre). Chaque conseil cite ses valeurs. Un modèle de langage pourra ensuite reformuler, sans pouvoir produire de caractéristique ni de prix. Les conseils de prix attendent de vrais prix ; ceux de performance, de vrais benchmarks.

## 9. Comptes, sécurité, exploitation

- Sans compte : builds gardés dans le navigateur ; partage par identifiant aléatoire en lecture seule.
- Compte facultatif : lien de connexion par e-mail, bibliothèque d'authentification éprouvée, suppression et export des données (RGPD).
- Clés API côté serveur uniquement ; validation de toutes les entrées ; limitation de débit.
- Journaux structurés, suivi des erreurs, alerte quand une source n'est plus actualisée.
- Chaque fonctionnalité porte un statut : vérifiée, estimation, en attente de données, non disponible.

## 10. Interface

Scène 3D au centre sur fond sombre neutre, tiroir de composants à gauche, récapitulatif à droite (verdict, puissance, prix). Une seule couleur d'accent ; les couleurs d'état sont réservées à la compatibilité et toujours doublées d'une icône et d'un texte. Sur mobile : scène en haut, panneaux en feuille coulissante. Une maquette fonctionnelle de cet écran sera validée avant de décliner le reste.

## 11. Plan de développement

Les tailles sont relatives (S, M, L). La collecte des données est le poste le moins prévisible.

| Lot | Contenu | Terminé quand | Taille |
|---|---|---|---|
| 2.1 | Socle, types, base, migrations | tests et build passent | S |
| 2.2 | Moteur de compatibilité | règles essentielles testées, dont donnée manquante | M |
| 2.3 | Catalogue initial et import | environ 10 à 20 références vraies par catégorie principale, champs critiques sourcés | L |
| 2.4 | Configurateur trois zones | build complet réalisable sur desktop et mobile | M |
| 2.5 | Sauvegarde, partage, export, prix manuels | build partagé lisible sans compte | S |
| 2.6 | Visualiseur paramétrique | 3 boîtiers réels avec composants à l'échelle, fidélité affichée | L |
| 3 | 3D avancée : modèles détaillés, ventilateurs, radiateurs, RGB | première configuration « vitrine » complète | L |
| 4 | Prix réels (après acceptation des programmes), benchmarks, thermique, conseiller | chaque chiffre a source et date | L |
| 5 | Finition : performances, accessibilité, animations | cibles mesurées | M |

Démarches à lancer tôt, par vous car elles engagent votre nom : demande de licence BuildCores (si commercial), inscriptions Awin ou Effinity et affiliation LDLC (une fois le site public), demandes aux fabricants pour les modèles et images.

## 12. Limites connues

- Aucun catalogue ne sera exhaustif ni sans erreur ; prévoir un bouton de signalement.
- Compatibilité BIOS, QVL et dégagements resteront partiels.
- La 3D sera majoritairement approximative au début.
- Prix, historique et FPS peuvent rester absents longtemps ; l'interface doit rester bonne sans eux.
- La liste des vendeurs et les conditions citées évoluent ; revérifier avant intégration.
- Ce document n'est pas un avis juridique.

## 13. Décision prise : projet non commercial (6 décembre 2026)

Conséquences :

- Import BuildCores OpenDB autorisé, avec attribution visible, mention des modifications et partage à l'identique (CC BY-NC-SA 4.0).
- Pas de liens d'affiliation ni de publicité. Sans eux, l'accès aux flux marchands est peu probable : les prix reposent sur la saisie par l'utilisateur tant qu'aucune source n'a donné son accord. Les démarches d'affiliation citées plus haut sont abandonnées.
- Un passage en commercial exigerait un accord BuildCores ou le remplacement de ses données.

Comparaison qui a servi à décider :

| | Non commercial | Commercial |
|---|---|---|
| Catalogue | import BuildCores possible (attribution, partage à l'identique) | accord BuildCores, ou collecte propre depuis les fabricants |
| Prix | l'affiliation devient difficile à justifier avec les données BuildCores | affiliation possible |
| Départ | catalogue large rapidement | catalogue petit mais libre de droits |
