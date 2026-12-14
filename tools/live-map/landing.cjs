// The same navigation tree is used by the desktop and phone layouts.
const languages=['fr','en','de','es','pt']
const copy={
  world:['Monde','World','Welt','Mundo','Mundo'],
  local:['Local','Local','Lokal','Local','Local'],
  weather:['Météo','Weather','Wetter','Tiempo','Tempo'],
  finance:['Marchés','Markets','Märkte','Mercados','Mercados'],
  mediaMenu:['Médias','Media','Medien','Medios','Média'],
  more:['Plus','More','Mehr','Más','Mais'],
  stocks:['Bourse','Stocks','Börse','Bolsa','Bolsa'],
  markets:['Crypto','Crypto','Krypto','Cripto','Cripto'],
  'media/tv':['TV en direct','Live TV','Live-TV','TV en directo','TV em direto'],
  'media/radio':['Stations radio','Radio stations','Radiosender','Emisoras de radio','Estações de rádio'],
  webcams:['Webcams','Webcams','Webcams','Cámaras','Webcams'],
  traffic:['Trafic','Traffic','Verkehr','Tráfico','Trânsito'],
  marine:['Sports nautiques & océan','Water sports & ocean','Wassersport & Ozean','Deportes acuáticos y océano','Desportos náuticos e oceano'],
  health:['Veille sanitaire','Health alerts','Gesundheitsmeldungen','Alertas sanitarias','Alertas de saúde'],
  uap:['Archives PAN','UAP archives','UAP-Archiv','Archivo de FANI','Arquivo de FANI'],
  main:['Le monde','The world','Die Welt','El mundo','O mundo'],
  emphasis:['en direct','live','in Echtzeit','en directo','em direto'],
  intro:['Faites tourner le globe et touchez un pays pour voir sa météo et ses actualités.','Spin the globe and tap a country to see its weather and latest news.','Drehen Sie den Globus und tippen Sie auf ein Land, um Wetter und Nachrichten zu sehen.','Gira el globo y toca un país para ver el tiempo y las últimas noticias.','Rode o globo e toque num país para ver o tempo e as últimas notícias.'],
  locate:['Autour de moi','Near me','In meiner Nähe','Cerca de mí','Perto de mim'],
  layers:['Couches du globe','Globe layers','Ebenen','Capas del globo','Camadas do globo'],
  scroll:['Défiler pour agrandir','Scroll to expand','Scrollen zum Vergrößern','Desplázate para ampliar','Desloque para ampliar'],
  wheel:['Molette pour zoomer','Scroll to zoom','Mit Mausrad zoomen','Acerca con la rueda','Amplie com a roda'],
  interpolation:['Estimation entre points proches','Estimated between nearby points','Schätzung zwischen nahen Punkten','Estimación entre puntos cercanos','Estimativa entre pontos próximos'],
  refining:['Météo locale en cours…','Loading local weather…','Lokales Wetter wird geladen…','Cargando el tiempo local…','A carregar o tempo local…'],
  prevEvent:['Événement précédent','Previous event','Vorheriges Ereignis','Evento anterior','Evento anterior'],
  nextEvent:['Événement suivant','Next event','Nächstes Ereignis','Evento siguiente','Evento seguinte'],
  advice:['Conseils aux voyageurs','Travel advisories','Reisehinweise','Avisos de viaje','Conselhos de viagem'],
  expand:['Agrandir le globe','Expand globe','Globus vergrößern','Ampliar el globo','Ampliar o globo'],
  shrink:['Réduire le globe','Exit expanded view','Ansicht verkleinern','Reducir el globo','Reduzir o globo'],
  controls:['Globe interactif. Flèches pour tourner, + et − pour zoomer, Entrée pour consulter le point au centre.','Interactive globe. Arrow keys rotate, + and − zoom, Enter selects the centre.','Interaktiver Globus. Pfeiltasten zum Drehen, + und − zum Zoomen, Eingabe wählt die Mitte.','Globo interactivo. Flechas para girar, + y − para el zoom, Intro para elegir el centro.','Globo interativo. Setas para girar, + e − para ampliar, Enter para selecionar o centro.'],
  details:['Fiche du pays','Country details','Länderinfos','Ficha del país','Ficha do país'],
  streets:['Voir les rues','Street map','Straßenkarte','Ver calles','Ver ruas'],
  point:['Point sélectionné','Selected point','Ausgewählter Ort','Punto seleccionado','Ponto selecionado'],
  source:['Voir la source','View source','Zur Quelle','Ver la fuente','Ver fonte'],
  dossier:['Voir le dossier','View case','Bericht öffnen','Ver informe','Ver relatório'],
  overview:['Bilan du jour','Daily summary','Tagesüberblick','Resumen del día','Resumo do dia'],
  feed:['Fil info','Latest news','Newsticker','Última hora','Última hora'],
  previous:['Titre précédent','Previous headline','Vorige Meldung','Titular anterior','Título anterior'],
  next:['Titre suivant','Next headline','Nächste Meldung','Titular siguiente','Título seguinte'],
  newsletter:['Voir les actualités','See all news','Alle Meldungen','Ver noticias','Ver notícias'],
  menu:['Menu','Menu','Menü','Menú','Menu'],
  home:['Accueil','Home','Startseite','Inicio','Início'],
  find:['Rechercher','Search','Suchen','Buscar','Pesquisar'],
  empty:['Aucun pays trouvé. Essayez un autre nom.','No country found. Try another name.','Kein Land gefunden. Versuchen Sie einen anderen Namen.','No se encontró el país. Prueba otro nombre.','País não encontrado. Tente outro nome.'],
  top:['Retour en haut','Back to top','Nach oben','Volver arriba','Voltar ao topo'],
  credits:['Images du globe','Globe imagery','Globusbilder','Imágenes del globo','Imagens do globo'],
  adapted:['Textures adaptées de','Textures adapted from','Texturen nach','Texturas adaptadas de','Texturas adaptadas de'],
  sources:['État des sources','Source status','Quellenstatus','Estado de las fuentes','Estado das fontes']
}
const paths={
  down:'M6 9l6 6 6-6',
  arrow:'M4 12h16m-7-7 7 7-7 7',
  left:'M15 5l-7 7 7 7',
  right:'M9 5l7 7-7 7',
  world:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
  pin:'M12 22S4.2 14.3 4.2 9a7.8 7.8 0 1 1 15.6 0C19.8 14.3 12 22 12 22Zm3-13a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  search:'M18 10.6a7.4 7.4 0 1 0-14.8 0 7.4 7.4 0 1 0 14.8 0Zm-2.1 5.3L21 21',
  layers:'M2 7 12 2l10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  shrink:'M9 3v6H3m12-6v6h6m0 6h-6v6M9 21v-6H3',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 1.5v2M12 20.5v2M1.5 12h2M20.5 12h2M4.6 4.6 6 6M18 18l1.4 1.4M4.6 19.4 6 18M18 6l1.4-1.4',
  moon:'M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z',
  menu:'M3 8h18M3 16h18',
  close:'m5 5 14 14M5 19 19 5',
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',
  center:'M3 12a9 9 0 1 0 2.6-6.4L3 8m0-5v5h5',
  radio:'M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM7.4 7.4a6.6 6.6 0 0 0 0 9.2m9.2 0a6.6 6.6 0 0 0 0-9.2M4.6 4.6a10.5 10.5 0 0 0 0 14.8m14.8 0a10.5 10.5 0 0 0 0-14.8',
  tv:'M4.5 3.5h15A2.5 2.5 0 0 1 22 6v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 15V6a2.5 2.5 0 0 1 2.5-2.5ZM8 21h8M10 7.5l5 3-5 3Z',
  audio:'M2 10v4m4-8v12m4-15v18m4-13v8m4-11v14m4-9v4',
  drag:'M6 8l-4 4 4 4m12 0 4-4-4-4M2 12h20',
  mouse:'M12 2a7 7 0 0 0-7 7v6a7 7 0 0 0 14 0V9a7 7 0 0 0-7-7Zm0 4v5',
  wind:'M3 8h9a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M4 16h10a3 3 0 1 1-3 3',
  wx:'M6 19a4 4 0 1 1 .5-8A6 6 0 0 1 18 11a4 4 0 0 1 0 8ZM3 4l1 1m5-4v2M1 9h2M6 9a3.5 3.5 0 0 1 5-3',
  quake:'M2 12h4l3-9 5 18 3-12 2 3h3',
  event:'M12 3 2 21h20ZM12 10v4m0 3v.2'
}
const icon=name=>`<svg class="iv-icon icon-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
module.exports = function landing(lang,L) {
  const t=key=>copy[key][languages.indexOf(lang)]
  const link=key=>`<a href="#${key}" data-route="${key}">${t(key)}</a>`
  const group=(key,items)=>`<details class="iv-dropdown"><summary>${t(key)}${icon('down')}</summary><div>${items.map(link).join('')}</div></details>`
  const brand=`<a class="iv-logo" href="${L.path}" data-route="world" aria-label="InfoVisa · ${t('home')}"><img src="/assets/favicon.svg" width="38" height="38" alt="">InfoVisa</a>`
  const nav=`<header class="iv-nav" data-i18n-skip>
    ${brand}
    <nav id="iv-menu" aria-label="${t('menu')}">
      ${['world','local','weather'].map(link).join('')}
      ${group('finance',['stocks','markets'])}
      ${group('mediaMenu',['media/tv','media/radio','webcams'])}
      ${group('more',['traffic','marine','health','uap'])}
    </nav>
    <div class="iv-options">
      <button type="button" class="iv-theme" role="switch" aria-checked="false" aria-label="{{designDarkMode}}" data-theme-toggle>
        ${icon('sun')}${icon('moon')}<span hidden data-theme-icon></span><span hidden data-theme-label></span>
      </button>
      <details class="iv-dropdown iv-lang"><summary aria-label="{{langLabel}} · ${lang.toUpperCase()}">${icon('world')}${lang.toUpperCase()}${icon('down')}</summary><div>{{langnav}}</div></details>
      <button type="button" class="iv-menu-toggle" aria-label="${t('menu')}" aria-controls="iv-menu" aria-expanded="false">${icon('menu')}${icon('close')}</button>
    </div>
  </header>`
  const landing=`<div class="atlas-runway"><div class="atlas-scene">
  <section class="atlas" data-i18n-skip>
    <div class="atlas-sky" aria-hidden="true"></div>
    <div class="atlas-copy">
      <div id="clock" role="timer" aria-live="off"><i></i><time id="clock-date"></time><time id="clock-time"></time><span hidden id="clock-utc"></span><small hidden id="clock-zone"></small></div>
      <h1>${t('main')}<br>${t('emphasis')}<span class="atlas-point">.</span></h1>
      <p>${t('intro')}</p>
      <form class="atlas-search" role="search" autocomplete="off">
        ${icon('search')}
        <input id="q" placeholder="{{searchPh}}" aria-label="{{searchPh}}" role="combobox" aria-controls="countries" aria-expanded="false" aria-autocomplete="list" maxlength="80" spellcheck="false">
        <button aria-label="${t('find')}">${icon('arrow')}</button>
        <div class="atlas-results" id="countries" role="listbox" aria-label="{{searchPh}}" data-empty="${t('empty')}" hidden></div>
      </form>
      <div class="atlas-shortcuts">
        <button type="button" data-locate>${icon('pin')}${t('locate')}</button>
        <button type="button" data-layers aria-expanded="false" aria-controls="layer-panel">${icon('layers')}<span>${t('layers')}</span>${icon('down')}</button>
        <div id="layer-panel" data-lenis-prevent hidden>
          <div class="layer-title">${t('layers')}<button type="button" aria-label="{{designClose}}" data-close-layers>${icon('close')}</button></div>
          <div id="layers" role="group" aria-label="${t('layers')}"></div>
          <div class="advisory-settings">
            <label><input type="checkbox" id="advisory">${t('advice')} <time></time></label>
            <div class="legend" id="legend"></div>
          </div>
          <div id="map-alert-status" role="status"></div>
        </div>
      </div>
      <nav class="atlas-broadcast" aria-label="${t('mediaMenu')}">
        <a href="#media/tv" data-route="media/tv">${icon('tv')}${t('media/tv')}<i aria-hidden="true"></i></a>
        <a href="#media/radio" data-route="media/radio">${icon('audio')}${t('media/radio')}</a>
      </nav>
    </div>
    <div class="atlas-stage" id="map-area">
      <div class="earth" role="group" aria-label="${t('controls')}">
        <img class="earth-poster" src="/assets/textures/earth.webp" fetchpriority="high" alt="">
        <canvas class="earth-surface" aria-label="${t('controls')}" tabindex="0"></canvas>
        <canvas class="earth-atmosphere" aria-hidden="true"></canvas>
        <canvas class="earth-outline" aria-hidden="true"></canvas>
        <div class="earth-points"></div>
        <span class="earth-cross" aria-hidden="true"></span>
      </div>
    </div>
    <span class="earth-hover" aria-hidden="true" hidden></span>
    <div class="earth-target" hidden></div>
    <section class="atlas-pop" role="region" aria-labelledby="point-title" hidden data-lenis-prevent
      data-point="${t('point')}" data-wind="{{wind}}" data-capital="{{capital}}" data-time="{{localTime}}"
      data-weather="{{wxLoading}}" data-unavailable="{{wxUnavail}}" data-language="{{newsLang}}">
      <button type="button" data-close-point aria-label="{{designClose}}">${icon('close')}</button>
      <h2 id="point-title" aria-live="polite"></h2>
      <div class="point-location"></div>
      <div class="point-facts"></div>
      <div class="point-weather"></div>
      <div class="point-report"></div>
      <div class="point-actions">
        <button type="button" data-point-streets hidden>${icon('search')}${t('streets')}</button>
        <button type="button" data-point-details>${t('details')}${icon('arrow')}</button>
        <button type="button" data-point-alerts>{{mapInfoAlerts}}</button>
        <button type="button" data-point-case>${t('dossier')}${icon('arrow')}</button>
        <button type="button" data-point-nearby>${t('local')}${icon('arrow')}</button>
        <a data-point-source target="_blank" rel="noopener noreferrer">${t('source')} ↗</a>
      </div>
    </section>
    <p id="map-wind-status" role="status" hidden></p>
    <div class="atlas-modes" role="group" aria-label="${t('layers')}">
      ${['wind','wx','quake','event'].map(mode=>`<button type="button" data-mode="${mode}" aria-pressed="false">${icon(mode)}<span></span></button>`).join('')}
    </div>
    <div class="atlas-key" hidden>
      <div class="atlas-scale" hidden>
        <div class="scale-row"><strong></strong><span></span></div>
        <div class="scale-ramp"></div>
        <div class="scale-stops"></div>
        <div class="scale-note" data-refining="${t('refining')}" data-idle="${t('interpolation')}">${t('interpolation')}</div>
      </div>
      <div class="atlas-events" hidden>
        <button type="button" data-event-step="-1" aria-label="${t('prevEvent')}">${icon('left')}</button>
        <button type="button" data-show-event><small></small><span></span></button>
        <button type="button" data-event-step="1" aria-label="${t('nextEvent')}">${icon('right')}</button>
      </div>
    </div>
    <div class="atlas-tools" hidden>
      <button type="button" class="atlas-scroll">${icon('mouse')}<span>${t('scroll')}</span></button>
      <span class="atlas-wheel">${icon('mouse')}${t('wheel')}</span>
      <span class="atlas-magnification" hidden></span>
      <button type="button" data-earth="out" aria-label="{{zout}}" title="{{zout}}">${icon('minus')}</button>
      <button type="button" data-earth="in" aria-label="{{zin}}" title="{{zin}}">${icon('plus')}</button>
      <button type="button" data-earth="reset" aria-label="{{zreset}}" title="{{zreset}}">${icon('center')}</button>
      <button type="button" data-earth="expand" aria-label="${t('expand')}" title="${t('expand')}" data-expand="${t('expand')}" data-shrink="${t('shrink')}" aria-pressed="false">${icon('expand')}${icon('shrink')}</button>
    </div>
  </section>
  <aside class="wire" data-i18n-skip aria-label="${t('feed')}">
    <a class="wire-name" href="#map-news-carousel">${icon('radio')}${t('feed')}${icon('down')}</a>
    <div class="wire-story" aria-live="polite"><time></time><a href="#map-news-carousel" data-default="${t('newsletter')}">${t('newsletter')}</a></div>
    <div class="wire-controls" hidden>
      <button type="button" data-step="-1" aria-label="${t('previous')}">${icon('left')}</button>
      <button type="button" data-step="1" aria-label="${t('next')}">${icon('right')}</button>
    </div>
  </aside>
  </div></div>`
  const credits=`<div class="end-info" data-i18n-skip>
    <details><summary>${t('overview')}</summary><div class="digest" id="digest"></div></details>
    <details><summary>${t('sources')}</summary><div class="status" id="status" aria-live="polite"></div></details>
    <details><summary>${t('credits')}</summary><p><a href="https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/">NASA Earth Observatory · Black Marble 2016, Suomi NPP / VIIRS</a><br>${t('adapted')} <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).<br><a href="https://www.naturalearthdata.com/">Natural Earth · 1:10m</a></p></details>
    <a href="#top" class="end-top">${t('top')}${icon('arrow')}</a>
  </div><div class="end-brand" aria-hidden="true">InfoVisa<span>.</span></div>`
  return {nav,landing,credits}
}
