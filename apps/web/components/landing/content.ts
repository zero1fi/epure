/**
 * Texts of the home page. General advice only: no figure about a product, no price,
 * no performance claim. What the site checks mirrors the rules of @pcb/compat.
 */

export const checks = [
  { title: 'Processeur et carte mère', items: ['Socket', 'Prise en charge par le BIOS', 'Socket du refroidisseur', 'Présence d’un refroidisseur', 'Sortie vidéo disponible'] },
  { title: 'Mémoire', items: ['Génération (DDR4 ou DDR5)', 'Nombre de barrettes et capacité', 'Fréquence réellement atteinte'] },
  { title: 'Dimensions', items: ['Format de la carte mère', 'Longueur de la carte graphique', 'Hauteur du ventirad', 'Format de l’alimentation', 'Place entre ventirad et mémoire'] },
  { title: 'Refroidissement', items: ['Emplacement du radiateur', 'Emplacements des ventilateurs'] },
  { title: 'Alimentation', items: ['Puissance et marge', 'Connecteurs de la carte graphique', 'Connecteurs du processeur', 'Prises SATA'] },
  { title: 'Stockage', items: ['Emplacements M.2 et ports SATA', 'Baies pour les disques'] },
];

export const guide = [
  { category: 'cpu', name: 'Processeur', role: 'Il exécute les programmes et donne le rythme au reste de la machine.', look: ['Son socket doit être celui de la carte mère.', 'Tous ne sont pas livrés avec un refroidisseur.', 'Sans carte graphique, il lui faut une partie graphique intégrée.'] },
  { category: 'motherboard', name: 'Carte mère', role: 'Elle relie toutes les pièces et décide de ce que vous pourrez ajouter plus tard.', look: ['Socket et chipset adaptés au processeur.', 'Format ATX, micro-ATX ou Mini-ITX, selon le boîtier.', 'Nombre de ports M.2, SATA et USB, et réseau sans fil si besoin.', 'Un processeur récent peut demander une mise à jour du BIOS.'] },
  { category: 'ram', name: 'Mémoire', role: 'L’espace de travail des programmes ouverts.', look: ['DDR4 et DDR5 ne sont pas interchangeables.', 'Un kit de deux barrettes permet le double canal.', 'La fréquence annoncée demande souvent d’activer un profil XMP ou EXPO dans le BIOS.'] },
  { category: 'gpu', name: 'Carte graphique', role: 'Elle calcule les images. C’est souvent la pièce qui pèse le plus sur les performances en jeu.', look: ['Sa longueur et son épaisseur face à la place dans le boîtier.', 'Les connecteurs d’alimentation qu’elle réclame.', 'La puissance de l’alimentation, avec une marge.', 'La définition et la fréquence de votre écran.'] },
  { category: 'cooler', name: 'Refroidissement', role: 'Il évacue la chaleur du processeur : ventirad à air ou watercooling tout-en-un.', look: ['La compatibilité avec le socket.', 'La hauteur du ventirad face à la largeur du boîtier.', 'Le dégagement au-dessus des barrettes de mémoire.', 'Pour un tout-en-un, un emplacement où loger le radiateur.'] },
  { category: 'storage', name: 'Stockage', role: 'Il conserve le système, les jeux et les fichiers.', look: ['Un SSD NVMe se visse sur la carte mère, au format M.2.', 'Un disque SATA demande un câble de données et un câble d’alimentation.', 'Comptez la place de vos jeux et gardez de la marge.'] },
  { category: 'psu', name: 'Alimentation', role: 'Elle fournit l’énergie à tout le reste. Évitez de la choisir en dernier avec ce qu’il reste.', look: ['Une puissance suffisante, avec une réserve.', 'Les bons câbles pour la carte mère, le processeur et la carte graphique.', 'Le format ATX ou SFX selon le boîtier.', 'Ne réutilisez jamais les câbles modulaires d’une autre alimentation.'] },
  { category: 'case', name: 'Boîtier', role: 'Il fixe les pièces et organise la circulation de l’air.', look: ['Les formats de carte mère acceptés.', 'La longueur de carte graphique et la hauteur de ventirad admises.', 'Les emplacements pour ventilateurs et radiateurs.', 'La façade : ajourée, elle laisse mieux passer l’air.'] },
  { category: 'fan', name: 'Ventilateurs', role: 'Ils font entrer l’air frais et sortir l’air chaud.', look: ['La taille, le plus souvent 120 ou 140 mm.', 'Un modèle PWM se règle plus finement depuis la carte mère.', 'En général : entrée à l’avant, sortie à l’arrière et en haut.'] },
];

export const steps = [
  { title: 'Préparer', text: 'Une grande table, un tournevis cruciforme, l’alimentation éteinte et débranchée. Déchargez-vous de l’électricité statique avant de manipuler les composants et gardez les notices ouvertes.' },
  { title: 'Poser le processeur', text: 'Carte mère hors du boîtier. Alignez le repère du processeur avec celui du socket et posez-le sans forcer.' },
  { title: 'Mémoire et SSD', text: 'Insérez les barrettes dans les emplacements indiqués par la notice de la carte mère, jusqu’au verrouillage. Vissez le SSD M.2.' },
  { title: 'Refroidissement', text: 'Retirez le film de protection, appliquez la pâte thermique si elle n’est pas déjà en place, serrez progressivement et branchez le ventilateur sur la prise prévue pour le processeur.' },
  { title: 'Dans le boîtier', text: 'Vérifiez que les entretoises correspondent aux trous de la carte mère, posez la plaque arrière si elle est séparée, puis vissez la carte.' },
  { title: 'Alimentation et câbles', text: 'Fixez l’alimentation, faites passer les câbles derrière le plateau et branchez carte mère, processeur et disques.' },
  { title: 'Carte graphique', text: 'En général dans le grand emplacement PCIe le plus proche du processeur. Vissez-la au boîtier et branchez son alimentation.' },
  { title: 'Premier démarrage', text: 'Branchez l’écran sur la carte graphique, entrez dans le BIOS, vérifiez que tout est reconnu, activez le profil mémoire, puis installez le système et les pilotes.' },
];

export const mistakes = [
  { title: 'Écran branché au mauvais endroit', text: 'Avec une carte graphique, le câble va sur la carte, pas sur la carte mère.' },
  { title: 'Mémoire laissée à sa vitesse de base', text: 'Sans profil XMP ou EXPO activé, elle tourne souvent moins vite qu’annoncé.' },
  { title: 'Film oublié sous le ventirad', text: 'Le film de protection bloque la chaleur : le processeur surchauffe très vite.' },
  { title: 'Câble du processeur oublié', text: 'La prise 4 ou 8 broches, en haut de la carte mère, est nécessaire au démarrage.' },
  { title: 'Entretoise en trop', text: 'Une entretoise sans trou en face peut provoquer un court-circuit sous la carte.' },
  { title: 'Ventilateurs à contresens', text: 'Vérifiez le sens du flux, souvent indiqué par une flèche sur le cadre.' },
];

export const glossary = [
  ['Socket', 'Le logement du processeur sur la carte mère. Les deux doivent être du même type.'],
  ['Chipset', 'La puce de la carte mère qui détermine une partie de ses fonctions et de ses ports.'],
  ['BIOS / UEFI', 'Le petit programme de la carte mère, mis à jour pour reconnaître de nouveaux processeurs.'],
  ['TDP', 'Une indication de dégagement thermique, pas la consommation maximale réelle.'],
  ['VRM', 'L’étage d’alimentation du processeur, sur la carte mère.'],
  ['M.2 / NVMe', 'M.2 désigne la forme du connecteur, NVMe une manière rapide de communiquer.'],
  ['PCIe', 'La liaison utilisée par la carte graphique et les SSD NVMe.'],
  ['XMP / EXPO', 'Des profils qui règlent la mémoire à la fréquence prévue par son fabricant.'],
  ['AIO', 'Un watercooling tout-en-un, déjà rempli et fermé.'],
  ['1 % bas', 'La fluidité des moments les plus lents d’une mesure en jeu.'],
];

export const faq = [
  ['Est-ce que le site vend des composants ?', 'Non. C’est un projet non commercial. Le bilan propose des liens de recherche vers des boutiques pour que vous releviez les prix vous-même.'],
  ['D’où viennent les prix ?', 'De vous. Aucune source de prix n’est branchée : le total additionne ce que vous saisissez, et rien d’autre.'],
  ['« Aucun conflit » veut-il dire que tout marchera ?', 'Non. Les points contrôlés n’en montrent aucun avec les données connues. Vérifiez les notices et les sites des fabricants avant d’acheter.'],
  ['Pourquoi certains points sont-ils « non vérifiés » ?', 'Parce que la donnée manque au catalogue. Le site le dit plutôt que de supposer que tout va bien.'],
  ['Les modèles 3D sont-ils fidèles ?', 'Ils sont dessinés par le site à partir des cotes connues. Ce ne sont pas les modèles officiels et les détails de style sont approximatifs.'],
  ['Pourquoi n’y a-t-il pas de FPS pour ma carte ?', 'Seules des mesures réelles sont affichées, et leur couverture est encore très limitée. Aucun chiffre n’est déduit d’une autre carte.'],
  ['Faut-il un compte ?', 'Non. Vos configurations restent dans votre navigateur. Effacer les données du site les supprime : exportez en fichier celles que vous voulez garder.'],
];
