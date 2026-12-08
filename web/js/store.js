// Estado de la app: el viaje (trip.json) + los cambios guardados (state) + lo que solo
// afecta a la pantalla (ui). Las vistas leen de aquí y llaman a las acciones de abajo.
import { save, CLOSED_DAYS } from './sync.js';

const PALETTE = ['#2F6FDB', '#D4572A', '#1E8A5A', '#8A4FC4', '#B8860B', '#C2397A', '#167A8C', '#6B7A2A'];
const HEX = /^#[0-9a-f]{3,8}$/i;

let trip;
let state;
const listeners = [];
const changed = new Set(); // lo tocado desde el último guardado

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
  state = savedState;
  state.places ??= {};
  state.closedDays ??= [];
  state.accommodation ??= null;
}

export const getTrip = () => trip;
// El editor guardó el viaje: se usa el nuevo (el estado guardado no cambia).
export function setTrip(newTrip) {
  trip = newTrip;
  emit();
}
export const canEdit = () => trip.viewer?.role === 'editor'; // el rol lector solo puede mirar
export const onChange = (fn) => listeners.push(fn);
export const emit = () => listeners.forEach((fn) => fn());

function commit() {
  save([...changed]);
  changed.clear();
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
  const saved = state.places[place.id] || {};
  const day = 'day' in saved ? saved.day : place.day;
  return { ...place, ...saved, day: day > trip.days.length ? null : day };
}

export const places = () => trip.places.map(merge);
export const place = (id) => places().find((p) => p.id === id);
export const placesOfDay = (n) => places().filter((p) => p.day === n).sort((a, b) => a.order - b.order);
export const unassigned = () => places().filter((p) => p.day == null);
export const accommodation = () => state.accommodation || trip.accommodation;
const isClosed = (n) => state.closedDays.includes(n);

export const media = (id) => trip.media.find((m) => m.id === id);
export const tag = (id) => trip.tags.find((t) => t.id === id);
export const tagsOf = (p) => [...new Set(p.media.map((m) => media(m.id)?.tag).filter(Boolean))];
export const modeOf = (p) => trip.transportModes.find((m) => m.id === (p.transportFromPrev || trip.meta.defaultTransport))
  || trip.transportModes[0];

// ---------- Acciones (cada una guarda y avisa a las vistas)

function set(id, changes) {
  state.places[id] = { ...state.places[id], ...changes };
  changed.add(id);
}

// Deja las paradas de un día numeradas seguidas (1, 2, 3…) en su orden actual.
function renumber(n) {
  if (n != null) placesOfDay(n).forEach((p, i) => set(p.id, { order: i + 1 }));
}

// Tras borrar un lugar desde el editor: el día vuelve a quedar numerado seguido.
export function tidyDay(n) {
  renumber(n);
  commit();
}

// Los días cambian de número (moves: { díaAntes: díaAhora }; si un día se quitó, no está) en lo guardado en
// state.json: lugares movidos desde la web y días cerrados. Lo de un día quitado pasa a Sin asignar.
export function remapDays(moves) {
  Object.entries(state.places).filter(([, saved]) => saved.day != null).forEach(([id, saved]) => {
    const day = moves[saved.day] ?? null;
    if (day !== saved.day) set(id, day == null ? { day: null, order: null } : { day });
  });
  Object.values(state.places).filter((saved) => saved.postponedFrom).forEach((saved) => {
    saved.postponedFrom = moves[saved.postponedFrom] ?? null; // la marca "pospuesto del Día N"
  });
  state.closedDays = state.closedDays.map((d) => moves[d]).filter(Boolean);
  changed.add(CLOSED_DAYS);
  commit();
}

export function toggleDone(id) {
  set(id, { done: !place(id).done });
  commit();
}

export function moveTo(id, day) {
  const from = place(id).day;
  if (from === day) return;
  set(id, { day, order: day == null ? null : Infinity }); // Infinity = al final del día
  delete state.places[id].postponedFrom;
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
  list.forEach((p, k) => set(p.id, { order: k + 1 }));
  commit();
}

export function setMode(id, modeId) {
  set(id, { transportFromPrev: modeId });
  commit();
}

// Pasa los lugares no tachados del día a Sin asignar y marca el día como cerrado.
function close(n) {
  placesOfDay(n).filter((p) => !p.done).forEach((p) => set(p.id, { day: null, order: null, postponedFrom: n }));
  renumber(n);
  if (!isClosed(n)) state.closedDays.push(n);
  changed.add(CLOSED_DAYS);
}

export function closeDay(n) {
  close(n);
  commit();
}

// Con fecha de inicio, cierra solos los días que ya han pasado en la zona horaria del viaje.
export function autoCloseDays() {
  if (!trip.meta.startDate) return;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: trip.meta.timezone }).format(new Date());
  const past = days().filter((d) => d.date < today && !isClosed(d.n));
  past.forEach((d) => close(d.n));
  if (past.length) commit();
}
