// Editor · Coordenadas: alojamiento y lugares, en el orden del viaje. Se colocan pinchando en el mapa,
// arrastrando el pin rojo o pegando lo que copia Google Maps (coordenadas o enlace). Cada punto se guarda al momento
// y, si el lugar no tenía coordenadas, se pasa solo al siguiente que tampoco las tiene.
import { h, mapsUrl } from '../dom.js';
import * as store from '../store.js';
import { showPoint } from '../map/map.js';
import { saveTrip } from './save.js';
import { parseCoords, isShortLink } from './parseCoords.js';
import { refreshEditor } from './editor.js';

const HOME = '#alojamiento'; // el alojamiento en esta lista (no es un lugar)
const message = h('p', { class: 'form-message', role: 'status' }); // se conserva al repintar
let activeId = null;
let busy = false;

// Lo que va en el mapa: alojamiento y lugares (sin los marcados como noLocation). Coordenadas de trip.json.
function targets() {
  const { accommodation: a, places } = store.getTrip();
  const sub = (x) => [x.zone, x.address].filter(Boolean).join(' · ');
  return [
    ...(a ? [{ id: HOME, name: `Alojamiento: ${a.name}`, sub: sub(a), src: a }] : []),
    ...places.filter((p) => !p.noLocation).map((p) => ({ id: p.id, name: p.name, sub: sub(p), src: p })),
  ].map((t) => ({ ...t, lat: t.src.lat, lng: t.src.lng }));
}

function nextMissing(list, fromId) {
  const i = list.findIndex((t) => t.id === fromId);
  return [...list.slice(i + 1), ...list.slice(0, i)].find((t) => t.lat == null)?.id ?? fromId;
}

function say(text, isError = false) {
  message.textContent = text;
  message.classList.toggle('error', isError);
}

function select(id) {
  activeId = id;
  say('');
  refreshEditor();
}

// Guarda [lat, lng] (o null para quitarlas) en el elegido. También lo llaman el mapa (pinchar, soltar el pin).
export async function setCoords(ll) {
  const list = targets();
  const active = list.find((t) => t.id === activeId);
  if (!active || busy) return;
  busy = true;
  say('Guardando…');
  const problem = await saveTrip((trip) => {
    const target = activeId === HOME ? trip.accommodation : trip.places.find((p) => p.id === activeId);
    [target.lat, target.lng] = ll ?? [null, null];
  });
  busy = false;
  if (!problem && ll && active.lat == null) activeId = nextMissing(list, activeId);
  say(problem || (ll ? `Guardado: ${active.name}.` : `Quitadas las coordenadas de ${active.name}.`), Boolean(problem));
  refreshEditor();
}

export function renderCoords() {
  const list = targets();
  if (!list.some((t) => t.id === activeId)) activeId = list.find((t) => t.lat == null)?.id ?? list[0]?.id;
  const active = list.find((t) => t.id === activeId);
  const placed = active?.lat != null;
  store.ui.pin = placed ? { lat: active.lat, lng: active.lng } : null;
  if (placed) showPoint(active.lat, active.lng);
  const missing = list.filter((t) => t.lat == null).length;

  return h('div', { class: 'coords' },
    h('p', { class: 'muted' }, `${missing} de ${list.length} sin coordenadas. Elige uno y pincha en el mapa donde está,
      arrastra el pin rojo o pega lo que copia Google Maps. Se guarda solo.`),
    active && activePanel(active),
    h('ul', { class: 'coord-list' }, list.map((t) => h('li', {},
      h('button', { type: 'button', class: t.id === activeId ? 'coord-item active' : 'coord-item', onclick: () => select(t.id) },
        h('strong', {}, t.name),
        t.sub && h('small', {}, t.sub),
        t.lat == null && h('span', { class: 'badge' }, 'sin coordenadas'))))));
}

function activePanel(t) {
  const input = h('input', { 'aria-label': 'Coordenadas o enlace de Google Maps', placeholder: '40.7527, -73.9772  o  https://www.google.com/maps/…' });
  const apply = (e) => {
    e.preventDefault();
    const ll = parseCoords(input.value);
    if (ll) setCoords(ll);
    else say(isShortLink(input.value)
      ? 'Los enlaces cortos no llevan las coordenadas: ábrelo y copia la dirección completa de la barra del navegador.'
      : 'No encuentro coordenadas en ese texto.', true);
  };
  const search = mapsUrl({ ...t.src, lat: null }, store.getTrip().meta.destination); // busca por nombre y dirección
  setTimeout(() => input.focus(), 0); // listo para pegar en cuanto se elige
  return h('div', { class: 'coord-active' },
    h('div', { class: 'eyebrow' }, 'Colocando'),
    h('h2', {}, t.name),
    t.sub && h('p', { class: 'muted' }, t.sub),
    h('a', { class: 'btn small', href: search, target: '_blank', rel: 'noopener' }, 'Buscar en Google Maps ↗'),
    h('form', { class: 'coord-paste', onsubmit: apply }, input, h('button', { class: 'btn primary' }, 'Poner')),
    h('p', { class: 'muted' }, t.lat != null ? `Ahora: ${t.lat}, ${t.lng} ` : 'Aún sin coordenadas.',
      t.lat != null && h('button', { type: 'button', class: 'link', onclick: () => setCoords(null) }, 'Quitar')),
    message);
}
