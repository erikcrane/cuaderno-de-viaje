// Vista Consejos: bloques por tema que se despliegan.
import { h } from '../dom.js';
import * as store from '../store.js';

export function renderAdvice() {
  return h('section', { class: 'view' },
    h('header', { class: 'view-head' }, h('h1', {}, 'Consejos')),
    store.getTrip().advice.map((s, i) => h('details', { class: 'advice', open: i === 0 },
      h('summary', {}, s.title, h('span', { class: 'muted' }, ` ${s.items.length}`)),
      h('ul', {}, s.items.map(adviceItem)))));
}

export function adviceItem(item) {
  return h('li', {},
    h('strong', {}, item.title), ' ', item.text,
    item.note && h('div', { class: 'note' }, item.note));
}
