// Vista Sin asignar: lugares sin día, agrupados por zona.
import { h } from '../dom.js';
import * as store from '../store.js';
import { placeCard } from './placeCard.js';

export function renderUnassigned() {
  const groups = new Map();
  store.unassigned().forEach((p) => {
    const zone = p.zone || 'Sin zona';
    groups.set(zone, [...(groups.get(zone) || []), p]);
  });
  const zones = [...groups.keys()].sort((a, b) => a.localeCompare(b, 'es'));

  return h('section', { class: 'view' },
    h('header', { class: 'view-head' },
      h('h1', {}, 'Sin asignar'),
      h('p', { class: 'muted' }, 'Lugares sin día: los sueltos de la guía y los pospuestos. Usa el selector para asignarlos.')),
    !zones.length && h('p', { class: 'muted' }, 'No hay lugares sin asignar.'),
    zones.map((zone) => h('section', { class: 'group' },
      h('h2', {}, zone),
      h('ul', { class: 'cards' }, groups.get(zone).map((p) => placeCard(p))))));
}
