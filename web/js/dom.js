// Utilidades de DOM. Todo se crea con h(): nunca se mete texto de los datos como HTML.

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else if (key === 'style') el.style.cssText = value;
    else if (key === 'checked' || key === 'selected') el[key] = true;
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child != null && child !== false) el.append(child);
  }
  return el;
}

// Texto en minúsculas y sin acentos, para buscar.
export const norm = (text) => (text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Identificador a partir de un nombre: "Café Lalo" → "cafe-lalo" (minúsculas, sin acentos, guiones).
export const slug = (text) => norm(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

// Enlace a Google Maps: por coordenadas si las hay, si no por nombre + dirección + destino.
export function mapsUrl(place, destination) {
  const query = place.lat != null
    ? `${place.lat},${place.lng}`
    : [place.name, place.address, destination].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
