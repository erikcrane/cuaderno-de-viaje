// Estado de la app: el viaje (trip.json, que es el plan entero) + el estado (state.json: visitados y días cerrados)
// + lo que solo afecta a la pantalla (ui). Las vistas leen de aquí y llaman a las acciones de abajo.
// Las acciones del plan (mover, ordenar, modo, cerrar día) cambian el viaje y se guardan en trip.json (plan.js);
// marcar visitado y los días cerrados, en state.json (sync.js).
import { save, CLOSED_DAYS } from './sync.js';
import { queuePlan, applyPending } from './plan.js';

const PALETTE = ['#2F6FDB', '#D4572A', '#1E8A5A', '#8A4FC4', '#B8860B', '#C2397A', '#167A8C', '#6B7A2A'];
const HEX = /^#[0-9a-f]{3,8}$/i;

let trip;
let state;
const listeners = [];
const changed = new Set(); // estado tocado desde el último guardado (ids de lugares o CLOSED_DAYS)
let planned = {};          // plan tocado desde el último guardado: { id: { day, order, … } }

// Estado de pantalla: no se guarda en el servidor.
export const ui = {
  filter: 'all',            // all | pending | done
  query: '',                // texto del buscador
  selected: null,           // id del lugar abierto en el mapa
  visibleDays: new Set(),   // días visibles en el mapa
  visibleTags: new Set(),   // capas de etiquetas visibles (peliculas, series…)
  showUnassigned: false,
  showAccommodation: true,
  pin: null,                // editor de coordenadas: { lat, lng } del punto que se está colocando
};

// savedState es el mismo objeto que guarda sync.js: se completa sin copiarlo.
export function init(tripData, savedState) {
  trip = tripData;
  applyPending(trip);
  state = savedState;
  state.places ??= {};
  state.closedDays ??= [];
}

export const getTrip = () => trip;
// El viaje cambió en el servidor (editor o plan guardado): se usa el nuevo, con lo pendiente de enviar encima.
export function setTrip(newTrip) {
  trip = newTrip;
  applyPending(trip);
  emit();
}
export const canEdit = () => trip.viewer?.role === 'editor'; // el rol lector solo puede mirar
export const onChange = (fn) => listeners.push(fn);
export const emit = () => listeners.forEach((fn) => fn());

function commit() {
  if (changed.size) save([...changed]);
  changed.clear();
  if (Object.keys(planned).length) queuePlan(planned);
  planned = {};
  emit();
}

// ---------- Lectura

export const days = () => trip.days.map((d, i) => ({
  ...d,
  n: i + 1,
  color: HEX.test(d.color) ? d.color : PALETTE[i % PALETTE.length],
  date: dayDate(i + 1),
}));

function dayDate(n) {
  if (!trip.meta.startDate) return null;
  const date = new Date(`${trip.meta.startDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + n - 1);
  return date.toISOString().slice(0, 10);
}

function merge(place) {
  const day = place.day > trip.days.length ? null : place.day ?? null;
  return { ...place, day, done: Boolean(state.places[place.id]?.done) };
}

export const places = () => trip.places.map(merge);
export const place = (id) => places().find((p) => p.id === id);
export const placesOfDay = (n) => places().filter((p) => p.day === n).sort((a, b) => a.order - b.order);
export const unassigned = () => places().filter((p) => p.day == null);
export const accommodation = () => trip.accommodation;
const isClosed = (n) => state.closedDays.includes(n);

export const media = (id) => trip.media.find((m) => m.id === id);
export const tag = (id) => trip.tags.find((t) => t.id === id);
export const tagsOf = (p) => [...new Set(p.media.map((m) => media(m.id)?.tag).filter(Boolean))];
export const modeOf = (p) => trip.transportModes.find((m) => m.id === (p.transportFromPrev || trip.meta.defaultTransport))
  || trip.transportModes[0];

// ---------- Acciones (cada una guarda y avisa a las vistas)

// Plan: cambia el lugar en el viaje y lo apunta para enviarlo a trip.json.
function plan(id, changes) {
  Object.assign(trip.places.find((p) => p.id === id), changes);
  planned[id] = { ...planned[id], ...changes };
}

// Deja las paradas de un día numeradas seguidas (1, 2, 3…) en su orden actual.
function renumber(n) {
  if (n != null) placesOfDay(n).forEach((p, i) => plan(p.id, { order: i + 1 }));
}

// Los días cambian de número en el editor (moves: { díaAntes: díaAhora }; si un día se quitó, no está). Los lugares
// ya los cambia el editor en trip.json; aquí, los días cerrados (state.json).
export function remapDays(moves) {
  state.closedDays = state.closedDays.map((d) => moves[d]).filter(Boolean);
  changed.add(CLOSED_DAYS);
  commit();
}

export function toggleDone(id) {
  state.places[id] = { done: !place(id).done };
  changed.add(id);
  commit();
}

export function moveTo(id, day) {
  const from = place(id).day;
  if (from === day) return;
  plan(id, { day, order: day == null ? null : Infinity, postponedFrom: null }); // Infinity = al final del día
  renumber(day);
  renumber(from);
  commit();
}

export function moveStep(id, delta) {
  const list = placesOfDay(place(id).day);
  const i = list.findIndex((p) => p.id === id);
  const j = i + delta;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  list.forEach((p, k) => plan(p.id, { order: k + 1 }));
  commit();
}

export function setMode(id, modeId) {
  plan(id, { transportFromPrev: modeId });
  commit();
}

// Pasa los lugares no tachados del día a Sin asignar y marca el día como cerrado.
function close(n) {
  placesOfDay(n).filter((p) => !p.done).forEach((p) => plan(p.id, { day: null, order: null, postponedFrom: n }));
  renumber(n);
  if (!isClosed(n)) state.closedDays.push(n);
  changed.add(CLOSED_DAYS);
}

export function closeDay(n) {
  close(n);
  commit();
}

// Con fecha de inicio, cierra solos los días que ya han pasado en la zona horaria del viaje (solo un editor:
// cambia el plan).
export function autoCloseDays() {
  if (!trip.meta.startDate || !canEdit()) return;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: trip.meta.timezone }).format(new Date());
  const past = days().filter((d) => d.date < today && !isClosed(d.n));
  past.forEach((d) => close(d.n));
  if (past.length) commit();
}
