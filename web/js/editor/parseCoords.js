// Saca [lat, lng] de lo que se pega en el editor: las coordenadas que copia Google Maps ("40.7527, -73.9772")
// o un enlace suyo. Devuelve null si no encuentra unas coordenadas válidas.
const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)';
const PATTERNS = [
  new RegExp(`!3d${NUM}!4d${NUM}`),       // enlace de un sitio: el punto exacto del sitio
  new RegExp(`@${NUM},${NUM}`),           // enlace de una vista del mapa: el centro de la vista
  new RegExp(`${NUM}\\s*,\\s*${NUM}`),    // texto copiado, o ?q=lat,lng / ll=lat,lng
];

export function parseCoords(text) {
  for (const re of PATTERNS) {
    const m = String(text).match(re);
    if (!m) continue;
    const lat = Number(m[1]);
    const lng = Number(m[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return [+lat.toFixed(6), +lng.toFixed(6)];
  }
  return null;
}

// Los enlaces cortos (maps.app.goo.gl, goo.gl/maps) no llevan las coordenadas: hay que abrirlos antes.
export const isShortLink = (text) => /(maps\.app\.goo\.gl|goo\.gl\/maps)/.test(text);
