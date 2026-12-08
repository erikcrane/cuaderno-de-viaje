// Guardado del plan desde la vista del viaje ("Mover a…", ↑ ↓, cómo se llega, cerrar día): va a trip.json al momento.
// Se manda solo lo cambiado de cada lugar ({ id: { day, order, … } }) y el servidor lo aplica sobre su trip.json, así
// que dos dispositivos no chocan. Sin conexión espera en cola ("cuaderno:plan:<viaje>") hasta que vuelva la red o se
// recargue la página; mientras, lo pendiente se aplica encima del viaje para verlo ya.
import * as api from './api.js';
import { showStatus } from './sync.js';

let tripId;
let onSaved;
let sending = false;

const key = () => `cuaderno:plan:${tripId}`;
const pending = () => JSON.parse(localStorage.getItem(key()) || '{}');
const setPending = (p) => (Object.keys(p).length ? localStorage.setItem(key(), JSON.stringify(p)) : localStorage.removeItem(key()));
export const pendingCount = () => (tripId ? Object.keys(pending()).length : 0);

// savedCallback(trip): el viaje tal como quedó en el servidor. Lo que quedara pendiente se envía con sendPending(),
// cuando la app ya tiene el viaje cargado.
export function initPlan(id, savedCallback) {
  tripId = id;
  onSaved = savedCallback;
  addEventListener('online', push);
}
export const sendPending = () => push();

// Pone lo pendiente encima de los lugares del viaje (al cargarlo o al recibirlo del servidor).
export function applyPending(trip) {
  const p = pending();
  trip.places.forEach((place) => Object.assign(place, p[place.id]));
}

export function queuePlan(changes) {
  const p = pending();
  Object.entries(changes).forEach(([id, change]) => { p[id] = { ...p[id], ...change }; });
  setPending(p);
  push();
}

async function push() {
  const sent = pending();
  if (sending || !Object.keys(sent).length) return showStatus();
  sending = true;
  let again = false;
  try {
    const trip = await api.postPlan(tripId, sent);
    done(sent);
    again = Object.keys(pending()).length > 0; // lo cambiado mientras se enviaba
    onSaved(trip);
  } catch (err) {
    // Sin conexión (o sin sesión): se queda en cola. Si el servidor lo rechaza (err.data), no se podrá guardar
    // nunca: se quita y se vuelve a cargar el viaje.
    if (err.data) {
      done(sent);
      const trip = await api.loadTrip().catch(() => null);
      if (trip) onSaved(trip);
    }
  } finally {
    sending = false;
    showStatus();
  }
  if (again) push();
}

// Quita de la cola lo enviado, salvo lo que haya vuelto a cambiar mientras tanto.
function done(sent) {
  const p = pending();
  Object.keys(sent).forEach((id) => { if (JSON.stringify(p[id]) === JSON.stringify(sent[id])) delete p[id]; });
  setPending(p);
}
