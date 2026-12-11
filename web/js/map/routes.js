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
  if (!['foot', 'car', 'bike', 'transit'].includes(mode.routing)) {
    return drawLine(layer, [ll(a), ...(b.path || []), ll(b)], mode, color, true);
  }
  const key = legKey(a, b, mode.routing);
  const route = routes[key];
  if (!route) {
    if (!failed.has(key)) missing.add(key);
    return drawLine(layer, [ll(a), ll(b)], mode, color, false);
  }
  if (!route[0]?.points) return drawLine(layer, smooth([ll(a), ...route, ll(b)]), mode, color, true);
  // Transporte público: cada etapa con su estilo (lo que se hace andando, como "a pie").
  const walk = store.getTrip().transportModes.find((m) => m.routing === 'foot') || mode;
  // Cada etapa empieza donde acabó la anterior. Los transbordos llegan a veces sin dibujo (andar de un andén a otro,
  // hasta 500 m): se pintan rectos de una línea a la siguiente, para que no quede un hueco.
  let from = ll(a);
  route.forEach((part, i) => {
    const next = route.slice(i + 1).find((p) => p.points.length)?.points[0] || ll(b);
    const points = [from, ...(part.points.length ? part.points : [next]), ...(i === route.length - 1 ? [ll(b)] : [])];
    from = points.at(-1);
    drawLine(layer, smooth(points), part.walk ? walk : mode, color, true);
  });
  if (!route.length) drawLine(layer, [ll(a), ll(b)], mode, color, true);
}

// Borde blanco debajo para que la línea se lea sobre el mapa y en los cruces. Provisional = más tenue.
function drawLine(layer, points, mode, color, final) {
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
