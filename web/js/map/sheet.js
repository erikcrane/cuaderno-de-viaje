// Ficha inferior del mapa al pulsar un pin: datos del lugar, marcar visitado y abrir Google Maps.
import { h, mapsUrl } from '../dom.js';
import * as store from '../store.js';
import { mediaChips, photo, where } from '../views/parts.js';

let sheet;

export function renderSheet(container) {
  sheet ??= container.appendChild(h('div', { class: 'sheet' }));
  const p = store.ui.selected && store.place(store.ui.selected);
  sheet.hidden = !p;
  if (!p) return;

  const close = () => { store.ui.selected = null; store.emit(); };
  sheet.replaceChildren(...[ // replaceChildren escribiría «null» si no hay foto o títulos: se quitan antes
    h('button', { type: 'button', class: 'sheet-close', 'aria-label': 'Cerrar', onclick: close }, '×'),
    photo(p.id, p.image, 'full', 'sheet-photo'),
    h('div', { class: 'eyebrow' }, p.day ? `${where(p)} · parada ${p.order} · ${store.modeOf(p).label}` : where(p)),
    h('h2', {}, p.name),
    p.description && h('p', { class: 'desc' }, p.description),
    mediaChips(p),
    h('div', { class: 'actions' },
      p.day && store.canEdit() && h('button', { type: 'button', class: 'btn', onclick: () => store.toggleDone(p.id) }, p.done ? 'Desmarcar' : 'Marcar visitado'),
      h('a', { class: 'btn primary', href: mapsUrl(p, store.getTrip().meta.destination), target: '_blank', rel: 'noopener' }, 'Google Maps ↗')),
  ].filter(Boolean));
}
