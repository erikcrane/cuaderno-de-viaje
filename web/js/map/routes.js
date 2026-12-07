// Líneas del itinerario: alojamiento → parada 1 → parada 2 → …
// Cada tramo sigue las calles con la ruta que calcula el servidor (api/route.php, guardada en routes.json).
// Mientras no está calculada, o si falla, se pinta recta y más tenue. Ferry/teleférico: recta o por `path`.
import * as api from '../api.js';
import * as store from '../store.js';

let tripId;
let routes = {};            // clave del tramo → [[lat, lng], …]
const missing = new Set();  // tramos que faltan en este repintado
const failed = new Set();   // tramos que el servidor no pudo calcular (no se reintentan en esta sesión)
let fetching = false;
let redraw;

const cacheKey = () => `cuaderno:routes:${tripId}`;

export async function loadRoutes(id, onUpdate) {
  tripId = id;
  redraw = onUpdate;
  try {
    routes = await api.fetchRoutes(id);
    localStorage.setItem(cacheKey(), JSON.stringify(routes));
  } catch {
    routes = JSON.parse(localStorage.getItem(cacheKey()) || '{}');
  }
}

export function drawLegs(layer, start, stops, color) {
  let from = start;
  for (const to of stops) {
    if (from) drawLeg(layer, from, to, store.modeOf(to), color);
    from = to;
  }
}

const ll = (p) => [p.lat, p.lng];
const legKey = (a, b, profile) => `${a.lat.toFixed(5)},${a.lng.toFixed(5)};${b.lat.toFixed(5)},${b.lng.toFixed(5)};${profile}`;

function drawLeg(layer, a, b, mode, color) {
  let points = [ll(a), ...(b.path || []), ll(b)];
  let final = true;
  if (['foot', 'car', 'bike'].includes(mode.routing)) {
    const key = legKey(a, b, mode.routing);
    if (routes[key]) points = smooth([ll(a), ...routes[key], ll(b)]);
    else {
      final = false;
      if (!failed.has(key)) missing.add(key);
    }
  }
  // Borde blanco debajo para que la línea se lea sobre el mapa y en los cruces.
  L.polyline(points, { color: '#fff', weight: mode.weight + 3, opacity: 0.9, interactive: false }).addTo(layer);
  L.polyline(points, { color, weight: mode.weight, dashArray: mode.dash || null, opacity: final ? 0.9 : 0.45, interactive: false }).addTo(layer);
}

// Redondea las esquinas (algoritmo de Chaikin, 2 pasadas) para que la línea quede fluida.
function smooth(points, passes = 2) {
  for (let n = 0; n < passes; n++) {
    const out = [points[0]];
    for (let i = 0; i < points.length - 1; i++) {
      const [p, q] = [points[i], points[i + 1]];
      out.push([0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]], [0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1]]);
    }
    out.push(points.at(-1));
    points = out;
  }
  return points;
}

export const resetMissing = () => missing.clear();

// Pide al servidor los tramos que faltan (de 8 en 8) y repinta; se repite hasta tenerlos todos.
export async function fetchMissing() {
  if (fetching || !missing.size) return;
  fetching = true;
  const keys = [...missing].slice(0, 8);
  try {
    const result = await api.computeRoutes(tripId, keys);
    keys.forEach((k) => (result[k] ? (routes[k] = result[k]) : failed.add(k)));
    localStorage.setItem(cacheKey(), JSON.stringify(routes));
  } catch {
    keys.forEach((k) => failed.add(k)); // sin conexión: se reintentará al recargar
  } finally {
    fetching = false;
    redraw();
  }
}
