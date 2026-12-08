// Arranque: carga el viaje, monta la cabecera y el mapa, y repinta al cambiar el estado o la URL.
// Rutas: #/dia/N · #/sin-asignar · #/cine · #/consejos · #/editar/<sección>
import * as api from './api.js';
import * as sync from './sync.js';
import { initPlan, sendPending } from './plan.js';
import * as store from './store.js';
import * as map from './map/map.js';
import { mountHeader, renderNav, toggleSearch } from './views/header.js';
import { renderDay } from './views/day.js';
import { renderUnassigned } from './views/unassigned.js';
import { renderMedia } from './views/media.js';
import { renderAdvice } from './views/advice.js';
import { renderSearch } from './views/search.js';
import { renderEditor } from './editor/editor.js';
import { openTripPicker } from './views/trips.js';

const views = { dia: renderDay, 'sin-asignar': renderUnassigned, cine: renderMedia, consejos: renderAdvice, editar: renderEditor };
const listEl = document.getElementById('list');
let nav;

function route() {
  const [, view = 'dia', arg = view === 'editar' ? 'general' : '1'] = location.hash.split('/');
  return views[view] ? { view, arg } : { view: 'dia', arg: '1' };
}

// Título y color del viaje (pueden cambiar desde el editor).
function applyTheme() {
  const { meta } = store.getTrip();
  document.title = meta.title;
  document.documentElement.style.setProperty('--accent', meta.theme?.accent || '#F2B705');
}

function render() {
  const r = route();
  applyTheme();
  renderNav(nav, store.ui.query ? {} : r);
  const view = store.ui.query ? renderSearch : views[r.view];
  listEl.replaceChildren(view(r.arg));
  map.update();
  markBottomNav(r);
}

function markBottomNav(r) {
  const active = document.body.dataset.pane === 'map' ? 'map' : r.view === 'consejos' ? 'advice' : 'list';
  document.querySelectorAll('.bottom-nav button').forEach((b) => b.classList.toggle('active', b.dataset.go === active));
}

function onRoute() {
  const r = route();
  // Cada vista enciende en el mapa lo suyo: su día, Sin asignar o las etiquetas.
  if (r.view === 'dia') store.ui.visibleDays = new Set([Number(r.arg)]);
  if (r.view === 'sin-asignar') store.ui.showUnassigned = true;
  if (r.view === 'cine') store.ui.visibleTags = new Set(store.getTrip().tags.map((t) => t.id));
  store.ui.selected = null;
  toggleSearch(false);
  listEl.scrollTop = 0;
  map.requestFit();
  render();
}

// Pestañas inferiores del móvil: Lista, Mapa, Consejos.
function setupBottomNav() {
  document.querySelector('.bottom-nav').addEventListener('click', (e) => {
    const go = e.target.closest('button')?.dataset.go;
    if (!go) return;
    if (go === 'advice') location.hash = '#/consejos';
    else if (go === 'list' && route().view === 'consejos') location.hash = '#/dia/1';
    document.body.dataset.pane = go === 'map' ? 'map' : 'list';
    if (go === 'map') map.refreshSize();
    markBottomNav(route());
  });
}

async function start() {
  const trip = await api.loadTrip(new URLSearchParams(location.search).get('trip'));
  initPlan(trip.meta.id, store.setTrip); // antes de store.init: así se aplica lo que quedara pendiente
  store.init(trip, await sync.loadState(trip.meta.id, store.emit));
  sendPending();
  store.autoCloseDays();
  nav = mountHeader(document.getElementById('top'));
  map.init(document.getElementById('map'));
  setupBottomNav();
  store.onChange(render);
  addEventListener('hashchange', onRoute);
  onRoute();
}

start().catch((err) => {
  // No hay ningún viaje o el pedido ya no existe: pantalla "Viajes" (para elegir otro o crear uno).
  if (err.data?.missing) {
    const { trips, viewer, requested } = err.data;
    return openTripPicker({ trips, canEdit: viewer?.role === 'editor', pathId: requested, standalone: true });
  }
  listEl.textContent = `No se ha podido cargar el viaje: ${err.message}`;
});
