# Globe InfoVisa Live

La commande `npm run build` à la racine du projet génère puis compile les cinq pages Live dans `dist/`. Elle ne publie rien. La commande `npm run generate` régénère uniquement les pages et ressources locales.

Modifier les textes et la structure dans `landing.cjs`, `template.html` et `i18n.js`. Les fichiers produits sont `/index.html` (FR), `/en/live/`, `/de/live/`, `/es/live/` et `/pt/live/`. Les interactions, la projection et le rendu du globe sont dans `src/` à la racine du projet.

Les avis de voyage de `build.js` restent un instantané daté. Les séismes USGS, les événements naturels NASA EONET, les prévisions MET Norway et les actualités proviennent des flux existants. Voir [le guide du globe](DESIGN.md) pour les interactions, les sources et les crédits cartographiques.

## Webcams des destinations

`api/webcams.js` recherche les caméras Windy actives autour des coordonnées de la destination (rayon de 10, 25, 50 ou 100 km). Ajouter `WINDY_WEBCAMS_API_KEY` comme variable **Secret** du projet Vercel infovisa, pour Preview et Production. Ne jamais l’inclure dans les fichiers HTML/JS publics ni dans Git. Après ajout, un nouveau déploiement est nécessaire. Le fournisseur : https://api.windy.com/webcams/docs ; conditions et attribution : https://api.windy.com/webcams/terms .

Les images restent à leur taille native et sont reliées à Windy. Les lecteurs distinguent vidéo live et timelapse et attendent le consentement médias Cookiebot. Les liens locaux du catalogue sont rapprochés géographiquement, y compris après une recherche de ville ; l’image NOAA de San Francisco ne remplace plus les webcams d’une autre destination. Une panne du fournisseur laisse les liens locaux et la carte Windy accessibles. Les URL d’images expirent ; cache serveur limité à 120 s et actualisation du panneau visible après quelques minutes.

Tests : `npm test` dans tools/live-map (API, interactions météo, recherche des caméras et consentement). Les dépendances de test restent locales ; le site déployé est statique avec les fonctions /api existantes et /api/webcams.

## Rubriques du portail

- Monde local : catalogue mondial des pays/territoires généré depuis world-countries, noms localisés avec Intl.DisplayNames, actualités via `/api/news`, météo/heure locale via Open-Meteo ; recherche facultative d’une ville dans le pays sélectionné.
- Webcams live : recherche mondiale Open-Meteo et composant de caméras partagé avec l’océan. Sélection en mémoire de quatre lecteurs pour la mosaïque, y compris en changeant de destination.
- Pandémies & virus : `/api/health` récupère uniquement les titres, dates et liens officiels WHO Disease Outbreak News et ECDC CDTR. Les rapports anciens sont datés et signalés ; aucun statut de pandémie ni total de cas n’est inventé.
- Crypto et Bourse ont des boutons et contenus séparés ; CRO est ajouté par identifiant CoinGecko `crypto-com-chain` si absent des 60 premières lignes. Les favoris existants sont conservés.
- Repères d’actualité : titres de moins de 24 h associés aux pays/villes mentionnés ; seuls les titres explicitement « urgent » ou « en direct » pulsent. Un clic ouvre les articles et leurs sources. Les repères suivent le zoom de la carte.
- Les imports JS et entrées CSS/JS générés portent une empreinte des assets pour éviter qu’un navigateur conserve la version précédente pendant le cache de 24 h.

### Référencement et liens directs

`seo.js` contient les titres, descriptions et textes visibles des 11 rubriques
pour FR/EN/DE/ES/PT. Ils sont rendus dans le HTML par `build.js`, même sans
JavaScript. Les liens `#world`, `#local`, `#weather`, `#marine`, `#markets`,
`#stocks`, `#webcams`, `#traffic`, `#media`, `#health`, `#uap` ouvrent les modules
via `design/portal-links.js`. Ce sont des vues d'une même page canonique,
pas des pages supplémentaires à ajouter au sitemap.

Après génération, `node seo-audit.cjs` contrôle toutes les pages du sitemap,
leurs liens internes, canonical, hreflang, JSON-LD, Cookiebot et AdSense.
Ne mettre à jour `lastmod` que pour les pages réellement modifiées.

### Caméras CITA fixes

`/api/lux-streams?road=a1` (également a3/a4/a6/a7/a13) lit le catalogue
individuel publié par CITA. `design/cita-fixed.js` affiche les vignettes sous
le lecteur autoroutier et actualise seulement la caméra choisie chaque minute.
Ce sont des **images actualisées**, distinctes des vidéos HLS tournantes RTL.
Le bouton « Vidéo live » revient au flux vidéo. Pas de nouvelle clé API.
