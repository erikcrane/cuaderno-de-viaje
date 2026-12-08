// Guardado del estado (visitado y días cerrados): copia en el navegador al momento y envío al servidor.
// Sin conexión, los cambios quedan en cola ("pendientes") y se envían al volver la red o al recargar.
// Si otro dispositivo guardó antes (409), se combinan: lo pendiente de aquí gana, el resto viene del servidor.
import * as api from './api.js';
import { pendingCount } from './plan.js';

// Marca para el cambio de closedDays (los demás cambios son ids de lugares).
export const CLOSED_DAYS = '#closedDays';

let tripId;
let state;
let onMerged;
let sending = false;

const stateKey = () => `cuaderno:state:${tripId}`;
const pendingKey = () => `cuaderno:pending:${tripId}`;
const pending = () => JSON.parse(localStorage.getItem(pendingKey()) || '[]');
const setPending = (ids) => localStorage.setItem(pendingKey(), JSON.stringify([...new Set(ids)]));
const keepLocal = () => localStorage.setItem(stateKey(), JSON.stringify(state));

// Carga el estado del servidor (o la copia local si no hay red) y envía lo que quedara pendiente.
export async function loadState(id, mergedCallback) {
  tripId = id;
  onMerged = mergedCallback;
  const local = JSON.parse(localStorage.getItem(stateKey()) || 'null');
  try {
    const remote = await api.fetchState(id);
    state = local && pending().length ? merge(remote, local) : remote;
  } catch {
    state = local || {};
  }
  keepLocal();
  addEventListener('online', push);
  push();
  return state;
}

// La llama store.js tras cada cambio, con los ids de los lugares tocados (o CLOSED_DAYS).
export function save(changed) {
  keepLocal();
  setPending([...pending(), ...changed]);
  push();
}

async function push() {
  if (sending || !pending().length) return showStatus();
  sending = true;
  try {
    while (pending().length) {
      const sent = pending();
      const { status, data } = await api.postState(tripId, state.rev ?? 0, state);
      if (status === 409) {
        Object.assign(state, merge(data.state, state));
        keepLocal();
        onMerged();
        continue;
      }
      state.rev = data.rev;
      state.updatedAt = data.updatedAt;
      keepLocal();
      setPending(pending().filter((id) => !sent.includes(id)));
    }
  } catch {
    // Sin conexión o error del servidor: se queda en cola.
  } finally {
    sending = false;
    showStatus();
  }
}

// Base: el estado del servidor. Encima: lo que este dispositivo tiene pendiente de enviar.
function merge(remote, local) {
  const result = { ...remote, places: { ...remote.places } };
  for (const id of pending()) {
    if (id === CLOSED_DAYS) result.closedDays = [...new Set([...(remote.closedDays || []), ...(local.closedDays || [])])];
    else if (local.places?.[id]) result.places[id] = local.places[id];
  }
  return result;
}

// Aviso abajo con lo que falta por llegar al servidor: el estado (aquí) y el plan (plan.js).
export function showStatus() {
  const n = (tripId ? pending().length : 0) + pendingCount();
  const el = document.getElementById('sync-status');
  el.hidden = !n;
  el.textContent = `${n} ${n === 1 ? 'cambio' : 'cambios'} sin guardar en el servidor`;
}
