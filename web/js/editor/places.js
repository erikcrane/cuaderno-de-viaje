// Editor · Lugares: todos los lugares (con la marca "sin coordenadas" si les faltan), buscador y botón "+ Nuevo lugar".
// Al elegir uno se abre su ficha completa (placeForm.js).
import { h, norm } from '../dom.js';
import * as store from '../store.js';
import { refreshEditor } from './editor.js';
import { placeForm } from './placeForm.js';

const NEW = '#nuevo';
let openId = null; // null = la lista · NEW = lugar nuevo · id = ficha de ese lugar
let query = '';

// Al entrar en la sección (o cambiar de vista) se ve la lista.
addEventListener('hashchange', () => { openId = null; });

function open(id) {
  openId = id;
  refreshEditor();
}

export function renderPlaces() {
  const exists = store.getTrip().places.some((p) => p.id === openId);
  if (openId === NEW || exists) return placeForm(openId === NEW ? null : openId, { onDone: open });
  openId = null;

  const list = h('ul', { class: 'item-list' });
  // En el orden de la ruta: Día 1 (1, 2, 3…), Día 2…, y Sin asignar al final (por nombre).
  const byRoute = (a, b) => (a.day ?? Infinity) - (b.day ?? Infinity) || (a.order ?? 0) - (b.order ?? 0)
    || a.name.localeCompare(b.name, 'es');
  const fill = () => list.replaceChildren(...store.places().sort(byRoute)
    .filter((p) => norm(`${p.name} ${p.zone}`).includes(norm(query)))
    .map((p) => h('li', {}, h('button', { type: 'button', class: 'item-btn', onclick: () => open(p.id) },
      h('strong', {}, p.name),
      h('small', {}, [p.zone, p.day ? `Día ${p.day} · ${p.order}` : 'Sin asignar'].filter(Boolean).join(' · ')),
      p.lat == null && !p.noLocation && h('span', { class: 'badge' }, 'sin coordenadas')))));
  fill();

  return h('div', { class: 'places-editor' },
    h('div', { class: 'places-tools' },
      h('input', { type: 'search', value: query, placeholder: 'Buscar lugar…', 'aria-label': 'Buscar lugar',
        oninput: (e) => { query = e.target.value; fill(); } }),
      h('button', { type: 'button', class: 'btn primary', onclick: () => open(NEW) }, '+ Nuevo lugar')),
    h('p', { class: 'muted' }, `${store.getTrip().places.length} lugares. Elige uno para cambiarlo o borrarlo.`),
    list);
}
