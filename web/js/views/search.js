// Resultados del buscador: lugares (por nombre, zona, dirección, texto o título de película) y consejos.
import { h, norm } from '../dom.js';
import * as store from '../store.js';
import { placeCard } from './placeCard.js';
import { adviceItem } from './advice.js';

export function renderSearch() {
  const q = norm(store.ui.query);
  const matches = (...texts) => texts.some((t) => norm(t).includes(q));

  const places = store.places().filter((p) => matches(
    p.name, p.zone, p.address, p.description, ...p.media.map((m) => store.media(m.id)?.title),
  ));
  const advice = store.getTrip().advice.flatMap((s) => s.items.filter((i) => matches(i.title, i.text, s.title)));

  return h('section', { class: 'view' },
    h('header', { class: 'view-head' }, h('h1', {}, `Resultados para «${store.ui.query}»`)),
    !places.length && !advice.length && h('p', { class: 'muted' }, 'Nada encontrado.'),
    places.length > 0 && h('section', { class: 'group' },
      h('h2', {}, `Lugares · ${places.length}`),
      h('ul', { class: 'cards' }, places.map((p) => placeCard(p, { showWhere: true })))),
    advice.length > 0 && h('section', { class: 'group' },
      h('h2', {}, `Consejos · ${advice.length}`),
      h('ul', { class: 'advice-list' }, advice.map(adviceItem))));
}
