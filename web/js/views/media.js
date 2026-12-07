// Vista de etiquetas (en NYC: Películas y Series): cada título con sus lugares y en qué día están.
import { h } from '../dom.js';
import * as store from '../store.js';
import { focus } from '../map/map.js';
import { where } from './parts.js';

export function renderMedia() {
  const { tags, media } = store.getTrip();
  const places = store.places();
  const byTitle = (a, b) => a.title.localeCompare(b.title, 'es');

  return h('section', { class: 'view' },
    h('header', { class: 'view-head' }, h('h1', {}, tags.map((t) => t.label).join(' y '))),
    tags.map((t) => h('section', { class: 'group' },
      h('h2', { style: `color:${t.color}` }, t.label),
      media.filter((m) => m.tag === t.id).sort(byTitle).map((m) => titleBlock(m, places)))));
}

function titleBlock(m, places) {
  const found = places
    .map((p) => ({ p, ref: p.media.find((x) => x.id === m.id) }))
    .filter((x) => x.ref);
  return h('details', { class: 'title-block' },
    h('summary', {},
      h('span', {}, m.title, m.original && h('small', {}, ` (${m.original})`)),
      h('span', { class: 'muted' }, found.length ? `${found.length}` : 'sin localización')),
    found.length > 0 && h('ul', {}, found.map(({ p, ref }) => h('li', {},
      h('button', { type: 'button', class: 'link', onclick: () => focus(p.id) }, p.name),
      h('span', { class: 'muted' }, ` · ${where(p)}`),
      ref.note && h('div', { class: 'muted' }, ref.note)))));
}
