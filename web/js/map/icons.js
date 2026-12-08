// Iconos de los marcadores (HTML propio, sin imágenes). Del JSON solo usan colores validados y una inicial saneada.

const SAFE_COLOR = /^#[0-9a-f]{3,8}$/i;
const color = (c, fallback) => (SAFE_COLOR.test(c) ? c : fallback);

const initial = (label) => (label || '•').charAt(0).toUpperCase().replace(/[&<>"']/g, '•');

export const dayPin = (n, c, done) => L.divIcon({
  className: '',
  html: `<span class="pin${done ? ' pin-done' : ''}" style="--c:${color(c, '#1B1F24')}">${done ? '✓' : Number(n)}</span>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

export const homePin = () => L.divIcon({
  className: '',
  html: '<span class="pin-home" aria-hidden="true">⌂</span>',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

// Lugares de capas secundarias: cuadrado del color de la etiqueta con su inicial, o rombo si es Sin asignar.
export const extraPin = (tag) => L.divIcon({
  className: '',
  html: tag
    ? `<span class="pin-tag" style="--c:${color(tag.color, '#6B665C')}">${initial(tag.label)}</span>`
    : '<span class="pin-unassigned"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

// Editor de coordenadas: el punto que se está colocando (se puede arrastrar).
export const editPin = () => L.divIcon({
  className: '',
  html: '<span class="pin-edit" aria-hidden="true"></span>',
  iconSize: [26, 26],
  iconAnchor: [13, 26],
});
