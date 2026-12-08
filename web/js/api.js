// Peticiones al servidor (api/*.php). Solo transporta datos: qué guardar y cuándo lo deciden sync.js y plan.js.

const query = (tripId) => `?trip=${encodeURIComponent(tripId)}`;

// Los POST llevan X-Requested-With: el servidor rechaza los que no la traen (los de otras webs).
// Sin sesión (401) se va a la página de inicio de sesión y se vuelve aquí después.
async function request(url, body) {
  const options = body === undefined
    ? { cache: 'no-store' }
    : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'cuaderno' }, body: JSON.stringify(body) };
  const res = await fetch(url, options);
  if (res.status === 401) {
    location.href = `login.html?next=${encodeURIComponent(location.pathname + location.search + location.hash)}`;
    throw new Error('sin sesión');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok && res.status !== 409) throw Object.assign(new Error(data.error || `el servidor respondió ${res.status}`), { data });
  return { status: res.status, data };
}

// El viaje se guarda también en el navegador para poder abrir la web sin conexión.
// Sin ?trip= (viaje por defecto o dirección bonita /nyc-2026/) la copia se guarda por la ruta de la página.
let openedWith; // el ?trip= con el que se abrió la página (para volver a cargarlo igual tras guardar)
const cacheKey = () => `cuaderno:trip:${openedWith || location.pathname}`;

export async function loadTrip(tripId = openedWith) {
  openedWith = tripId;
  try {
    const { data } = await request(`api/trip.php${tripId ? query(tripId) : ''}`);
    localStorage.setItem(cacheKey(), JSON.stringify(data));
    return data;
  } catch (err) {
    // Sin conexión se usa la copia del navegador. Si el servidor dice que el viaje ya no existe, se borra.
    if (err.data?.missing) localStorage.removeItem(cacheKey());
    const cached = err instanceof TypeError && localStorage.getItem(cacheKey());
    if (cached) return JSON.parse(cached);
    throw err;
  }
}

// Guarda el viaje (editor). { status: 200, data: { rev } } o { status: 409, data: { trip } } si otro guardó antes.
// Si no es válido, lanza un error con data.errors (la lista que da el servidor).
export const saveTrip = (trip) => request(`api/trip.php${query(trip.meta.id)}`, { baseRev: trip.rev ?? 0, trip });

// Cambios del plan desde la vista del viaje ({ idDelLugar: { day, order, … } }). Devuelve el viaje ya guardado.
export async function postPlan(tripId, places) {
  const { data } = await request(`api/plan.php${query(tripId)}`, { places });
  localStorage.setItem(cacheKey(), JSON.stringify(data));
  return data;
}

// Historial de versiones del viaje (editor): la lista y volver a una de ellas (mismo resultado que saveTrip).
export const fetchHistory = async (tripId) => (await request(`api/history.php${query(tripId)}`)).data;
export const restoreVersion = (tripId, file, baseRev) => request(`api/history.php${query(tripId)}`, { file, baseRev });

// Crea un viaje vacío (editor). Devuelve { id, visible }.
export const createTrip = async (trip) => (await request('api/trips.php', trip)).data;

export const fetchState = async (tripId) => (await request(`api/state.php${query(tripId)}`)).data;

// Devuelve { status: 200, data: { rev } } o { status: 409, data: { state } } si otro dispositivo guardó antes.
export const postState = (tripId, baseRev, state) => request(`api/state.php${query(tripId)}`, { baseRev, state });

export const fetchRoutes = async (tripId) => (await request(`api/route.php${query(tripId)}`)).data;

export const computeRoutes = async (tripId, keys) => (await request(`api/route.php${query(tripId)}`, { keys })).data;

// Cierra la sesión y borra la copia local de los viajes (por si el dispositivo es prestado).
export async function logout() {
  await request('api/logout.php', {}).catch(() => {});
  Object.keys(localStorage).filter((k) => k.startsWith('cuaderno:')).forEach((k) => localStorage.removeItem(k));
  location.href = 'login.html';
}

export const photoUrl = (tripId, file, size) => `api/photo.php${query(tripId)}&file=${encodeURIComponent(file)}&size=${size}`;
