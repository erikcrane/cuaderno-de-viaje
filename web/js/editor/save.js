// Guardado del viaje desde el editor: copia del viaje, cambio, envío y recarga del guardado.
import * as api from '../api.js';
import * as store from '../store.js';

// Lo añade el servidor al leer el viaje: no forma parte de trip.json.
const FROM_SERVER = ['photos', 'viewer', 'trips'];

// change(copia) modifica una copia del viaje. Devuelve null si se guardó, o el texto del problema.
export async function saveTrip(change) {
  const copy = structuredClone(store.getTrip());
  FROM_SERVER.forEach((key) => delete copy[key]);
  change(copy);
  try {
    const { status } = await api.saveTrip(copy);
    store.setTrip(await api.loadTrip());
    return status === 409
      ? 'Otro editor guardó el viaje antes que tú. Se ha cargado su versión: repite el cambio.'
      : null;
  } catch (err) {
    if (err instanceof TypeError) return 'Sin conexión: no se ha guardado.';
    return [err.message, ...(err.data?.errors || [])].join('\n');
  }
}
