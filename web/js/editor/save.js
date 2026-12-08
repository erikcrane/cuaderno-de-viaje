// Guardado del viaje desde el editor: copia del viaje, cambio, envío y recarga del guardado. También volver a una
// versión del historial. Las dos devuelven null si salió bien, o el texto del problema.
import * as api from '../api.js';
import * as store from '../store.js';

// Lo añade el servidor al leer el viaje: no forma parte de trip.json.
const FROM_SERVER = ['photos', 'viewer', 'trips'];

// change(copia) modifica una copia del viaje.
export function saveTrip(change) {
  const copy = structuredClone(store.getTrip());
  FROM_SERVER.forEach((key) => delete copy[key]);
  change(copy);
  return send(() => api.saveTrip(copy));
}

// file: nombre de la copia del historial (trip-AAAAMMDD-HHMMSS-r<rev>.json).
export function restoreVersion(file) {
  const trip = store.getTrip();
  return send(() => api.restoreVersion(trip.meta.id, file, trip.rev ?? 0));
}

async function send(post) {
  try {
    const { status } = await post();
    store.setTrip(await api.loadTrip());
    return status === 409
      ? 'Otro editor guardó el viaje antes que tú. Se ha cargado su versión: repite el cambio.'
      : null;
  } catch (err) {
    if (err instanceof TypeError) return 'Sin conexión: no se ha guardado.';
    return [err.message, ...(err.data?.errors || [])].join('\n');
  }
}
