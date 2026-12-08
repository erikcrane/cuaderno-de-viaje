// Mapa Leaflet: dibuja alojamiento, días visibles (pines + líneas) y capas secundarias.
// Se redibuja entero en cada cambio: con menos de 100 lugares es instantáneo y mucho más simple.
import * as store from '../store.js';
import { dayPin, homePin, extraPin, editPin } from './icons.js';
import { drawLegs, fetchMissing, loadRoutes, resetMissing } from './routes.js';
import { mountLegend, renderLegend } from './legend.js';
import { renderSheet } from './sheet.js';

// Fondo: teselas de OpenStreetMap. Con map.tiles = "osm-light" se aclaran con un filtro CSS (ver map.css).
const TILES_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
// Transitous (rutas en transporte público) pide enlazar a sus fuentes de datos en un lugar visible.
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Transporte: <a href="https://transitous.org/sources/">Transitous</a>';

let map;
let layer;
let needsFit = true; // encuadrar las capas visibles en cuanto el mapa se vea
let picker = null;    // editor de coordenadas: recibe [lat, lng] al pinchar en el mapa o soltar el pin

const round = (ll) => [+ll.lat.toFixed(6), +ll.lng.toFixed(6)];

export function init(el) {
  const { center, zoom, tiles } = store.getTrip().map;
  map = L.map(el).setView(center, zoom);
  el.classList.toggle('tiles-light', tiles === 'osm-light');
  L.tileLayer(TILES_URL, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);
  layer = L.layerGroup().addTo(map);
  map.on('click', (e) => picker?.(round(e.latlng)));
  mountLegend(el.parentElement, fitVisible);
  loadRoutes(store.getTrip().meta.id, update).then(update);
}

// Centro y zoom que se ven ahora (el editor los usa como vista inicial del viaje).
export function getView() {
  const c = map.getCenter();
  return { center: [+c.lat.toFixed(5), +c.lng.toFixed(5)], zoom: map.getZoom() };
}

// El editor de coordenadas activa (con una función) o quita (null) el modo de colocar puntos.
export function setPicker(fn) {
  picker = fn;
  map?.getContainer().classList.toggle('picking', Boolean(fn));
}

// Centra el mapa en un punto sin alejarlo (el editor, al elegir un lugar que ya tiene coordenadas).
export function showPoint(lat, lng) {
  needsFit = false; // que el encuadre pendiente de la vista no lo deshaga
  map.setView([lat, lng], Math.max(map.getZoom(), 16), { animate: false });
}

export const requestFit = () => { needsFit = true; };

export const refreshSize = () => setTimeout(() => {
  map.invalidateSize();
  fitIfNeeded();
}, 0);

// Solo encuadra si el mapa está visible (en el móvil puede estar oculto tras la pestaña Lista).
function fitIfNeeded() {
  if (needsFit && map.getContainer().offsetWidth > 0) {
    needsFit = false;
    fitVisible();
  }
}

const hasCoords = (p) => p.lat != null && p.lng != null;

export function update() {
  layer.clearLayers();
  resetMissing();
  const { ui } = store;
  const drawn = new Set();
  const add = (p, icon) => {
    drawn.add(p.id);
    L.marker([p.lat, p.lng], { icon, title: p.name }).on('click', () => focus(p.id)).addTo(layer);
  };

  const home = store.accommodation();
  if (ui.showAccommodation && hasCoords(home)) L.marker([home.lat, home.lng], { icon: homePin(), title: home.name }).addTo(layer);

  store.days().filter((d) => ui.visibleDays.has(d.n)).forEach((d) => {
    const stops = store.placesOfDay(d.n).filter(hasCoords);
    drawLegs(layer, hasCoords(home) ? home : null, stops, d.color);
    stops.forEach((p) => add(p, dayPin(p.order, d.color, p.done)));
  });

  store.places().filter((p) => hasCoords(p) && !drawn.has(p.id)).forEach((p) => {
    const tag = store.tagsOf(p).find((t) => ui.visibleTags.has(t));
    if (tag) add(p, extraPin(store.tag(tag)));
    else if (ui.showUnassigned && p.day == null) add(p, extraPin(null));
  });

  if (ui.pin) {
    L.marker([ui.pin.lat, ui.pin.lng], { icon: editPin(), draggable: true, zIndexOffset: 1000 })
      .on('dragend', (e) => picker?.(round(e.target.getLatLng()))).addTo(layer);
  }

  renderLegend();
  renderSheet(map.getContainer().parentElement);
  fitIfNeeded();
  fetchMissing();
}

// Abre la ficha de un lugar y centra el mapa en él (en el móvil, pasa a la pestaña Mapa).
export function focus(id) {
  const p = store.place(id);
  store.ui.selected = id;
  if (p.day != null) store.ui.visibleDays.add(p.day);
  if (hasCoords(p)) {
    document.body.dataset.pane = 'map';
    refreshSize();
    map.setView([p.lat, p.lng], Math.max(map.getZoom(), 15));
  }
  store.emit();
}

function fitVisible() {
  const points = [];
  layer.eachLayer((l) => l.getLatLng && points.push(l.getLatLng()));
  // Sin animación: el desplazamiento animado se quedaba a medias si el mapa se repintaba mientras tanto.
  if (points.length) map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 16, animate: false });
}
