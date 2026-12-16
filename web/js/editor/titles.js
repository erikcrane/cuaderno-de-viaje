// Editor · Películas y series: todos los títulos (por orden alfabético) con su tipo y cuántos lugares tienen,
// buscador y "+ Nuevo título". Al elegir uno se abre su ficha (titleForm.js).
import { h, norm } from '../dom.js';
import * as store from '../store.js';
import { refreshEditor } from './editor.js';
import { titleForm } from './titleForm.js';

const NEW = '#nuevo';
let openId = null; // null = la lista · NEW = título nuevo · id = ficha de ese título
let query = '';

// Al entrar en la sección (o cambiar de vista) se ve la lista.
addEventListener('hashchange', () => { openId = null; });

function open(id) {
  openId = id;
  refreshEditor();
}

export function renderTitles() {
  const { media, tags, places } = store.getTrip();
  if (openId === NEW || media.some((m) => m.id === openId)) return titleForm(openId === NEW ? null : openId, { onDone: open });
  openId = null;

  const tagLabel = (id) => tags.find((t) => t.id === id)?.label;
  const count = (id) => places.filter((p) => (p.media || []).some((x) => x.id === id)).length;
  const list = h('ul', { class: 'item-list' });
  const fill = () => list.replaceChildren(...[...media].sort((a, b) => a.title.localeCompare(b.title, 'es'))
    .filter((m) => norm(`${m.title} ${m.original || ''}`).includes(norm(query)))
    .map((m) => {
      const n = count(m.id);
      return h('li', {}, h('button', { type: 'button', class: 'item-btn', onclick: () => open(m.id) },
        h('strong', {}, m.title),
        h('small', {}, [tagLabel(m.tag), m.original, n > 0 && (n === 1 ? '1 lugar' : `${n} lugares`)].filter(Boolean).join(' · ')),
        n === 0 && h('span', { class: 'badge' }, 'sin localización')));
    }));
  fill();

  return h('div', { class: 'places-editor' },
    h('div', { class: 'places-tools' },
      h('input', { type: 'search', value: query, placeholder: 'Buscar título…', 'aria-label': 'Buscar título',
        oninput: (e) => { query = e.target.value; fill(); } }),
      h('button', { type: 'button', class: 'btn primary', onclick: () => open(NEW) }, '+ Nuevo título')),
    h('p', { class: 'muted' }, `${media.length} títulos. Elige uno para cambiarlo o borrarlo. Los lugares y la escena `
      + 'de cada uno se ponen en la ficha del lugar (Lugares).'),
    list);
}
