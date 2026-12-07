// Vista de un día: alojamiento, progreso, filtros y lugares en orden de visita.
import { h } from '../dom.js';
import * as store from '../store.js';
import { accommodationCard, filters, formatDate, progress } from './parts.js';
import { placeCard } from './placeCard.js';

export function renderDay(arg) {
  const n = Number(arg);
  const day = store.days()[n - 1];
  if (!day) return h('p', { class: 'view' }, 'Ese día no existe.');

  const list = store.placesOfDay(n);
  const done = list.filter((p) => p.done).length;
  const { filter } = store.ui;
  const shown = list.filter((p) => filter === 'all' || (filter === 'done') === Boolean(p.done));
  const hasPending = store.canEdit() && done < list.length; // el botón sirve tantas veces como haga falta

  return h('section', { class: 'view' },
    accommodationCard(),
    h('header', { class: 'view-head' },
      h('div', { class: 'eyebrow', style: `color:${day.color}` }, `Día ${n}`, day.date && ` · ${formatDate(day.date)}`),
      h('h1', {}, day.title),
      progress(done, list.length)),
    filters(),
    h('ol', { class: 'cards' }, shown.map((p) => placeCard(p))),
    !list.length && h('p', { class: 'muted' }, 'Este día no tiene lugares. Asígnalos desde Sin asignar.'),
    hasPending && h('button', {
      type: 'button',
      class: 'btn close-day',
      onclick: () => confirm(`¿Cerrar el Día ${n}? Los lugares no tachados pasarán a Sin asignar.`) && store.closeDay(n),
    }, 'Pasar a Sin Asignar'));
}
