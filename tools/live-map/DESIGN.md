# Apparence InfoVisa

L’accueil utilise Archivo, des lumières ambrées et un fond de ciel nocturne. Les styles communs résident dans `design/orbit.css`. Le thème sombre est le thème initial. Le choix du thème clair ou sombre est mémorisé et partagé entre les onglets.

| Rôle | Sombre | Clair |
| --- | --- | --- |
| Fond | #07090c | #fcfcfc |
| Surface | #101318 | #f8f8f7 |
| Texte | #f7f6f3 | #13161a |
| Texte secondaire | #a8abb2 | #49515c |
| Bordure | #292d34 | #d7d9de |
| Accent | #ff9957 | #ab4813 |

## Globe et actualités

Le globe situé en tête de page est l’unique carte de l’accueil. Les repères, les contours des pays, la recherche et la sélection au doigt partagent la projection de la Terre. Le rendu WebGL possède un équivalent Canvas pour les navigateurs sans WebGL. Les lumières nocturnes et la couverture nuageuse sont des illustrations.

Sur ordinateur, le défilement rapproche le globe et déplace les commandes en haut de la scène. La molette prend ensuite le relais au-dessus de la Terre pour zoomer vers le curseur. Le zoom tactile prend le milieu des deux doigts comme point de référence. Les localités et les rivières de Natural Earth sont chargées à la demande. Les mouvements réduits désactivent la transition au défilement et l’animation des courants.

Une pression sur le globe ouvre une fiche au point choisi. Les coordonnées, la température, le vent et l’heure locale concernent le point. Les titres de presse concernent le pays. La fiche détaillée présente ses informations pratiques, ses avis de voyage datés, les prévisions pour la capitale et des liens vers la presse et les sources officielles.

La vue Pays associe les alertes des dernières 24 heures à des repères géographiques. Le cyan indique un titre récent, le doré un direct et le rouge une urgence explicitement signalée par le média. Les alertes disposent d’une cible de 44 pixels, indépendante du zoom. Le fil d’actualité et le carrousel de la dernière heure suivent le globe.

## Couches du globe

Le menu permet de choisir Pays, Séismes, Vent, Météo, Événements naturels ou PAN / OVNI. Les conseils aux voyageurs constituent une superposition facultative, avec une date et une légende. La consultation des archives PAN ouvre les dossiers officiels.

Les flèches du vent suivent la courbure du globe. La vitesse en km/h à 10 m et les températures en °C viennent des prévisions de MET Norway. Les valeurs sont interpolées localement. Un zoom régional ajoute jusqu’à 25 positions après stabilisation, avec un cache commun de 15 minutes pour les deux couches. La fiche du point donne les quatre prochaines heures disponibles. La rubrique Météo conserve ses propres cartes détaillées.

Les repères de séisme affichent la magnitude fournie par l’USGS. Les autres phénomènes portent un pictogramme par catégorie. Les trajectoires en pointillé relient uniquement les positions datées publiées par NASA EONET. Les commandes de parcours donnent accès aux événements qui se superposent ou se trouvent sur l’autre face du globe.

## Grille de webcams

Sur les grands écrans, la grille présente trois colonnes. Les téléphones affichent une seule colonne. Les vidéos démarrent en sourdine. La sélection d’une vignette active une seule source audio.

Les lecteurs officiels nécessitent le consentement médias. Seules les vignettes visibles sont lues, six au maximum. La lecture s’arrête quand on quitte la grille ou l’onglet. Les images fixes restent dans la vue unique.

## Vue des rues et accès aux médias

La fiche d’un lieu terrestre propose « Voir les rues ». Le fond régional utilise les [routes de Natural Earth](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/roads/). À fort grossissement, le navigateur charge des tuiles vectorielles [OpenFreeMap](https://openfreemap.org/) au format [OpenMapTiles](https://www.openmaptiles.org/), avec les données des [contributeurs OpenStreetMap](https://www.openstreetmap.org/copyright). Le fournisseur reçoit les demandes de tuiles de la région affichée. Les routes, les bâtiments et les noms dépendent de la couverture locale. Si le service est indisponible, le navigateur conserve les tracés régionaux enregistrés avec le site.

Les liens `#media/tv` et `#media/radio` présentent le lecteur choisi en tête de rubrique. Le chargement des flux dépend du consentement médias et d’un choix de lecture. Le lien historique `#media` fonctionne toujours.
