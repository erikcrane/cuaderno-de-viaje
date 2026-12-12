// Cabecera: nombre del viaje, pestañas de vistas y buscador (se despliega con la lupa).
import { h } from '../dom.js';
import { logout } from '../api.js';
import * as store from '../store.js';
import { openTripPicker } from './trips.js';

// Icono fijo (no lleva datos del viaje).
const LUPA = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';

let top;
let search;
let brand;

// Abre o cierra el buscador. Al cerrarlo se borra la búsqueda.
export function toggleSearch(open = !top.classList.contains('searching')) {
  top.classList.toggle('searching', open);
  if (open) {
    search.focus();
  } else if (search.value) {
    search.value = '';
    store.ui.query = '';
    store.emit();
  }
}

// Se monta una sola vez (así el buscador no pierde el foco al repintar).
export function mountHeader(el) {
  top = el;
  const nav = h('nav', { class: 'tabs', 'aria-label': 'Vistas' });
  search = h('input', {
    type: 'search',
    placeholder: 'Buscar lugar, película, consejo…',
    'aria-label': 'Buscar',
    oninput: (e) => {
      store.ui.query = e.target.value.trim();
      store.emit();
    },
  });
  const button = h('button', { type: 'button', class: 'search-toggle', 'aria-label': 'Buscar', onclick: () => toggleSearch() });
  button.innerHTML = LUPA;
  brand = h('div', { class: 'brand' });
  el.replaceChildren(...[ // sin filtrar, un lector vería «false» en lugar de «Editar»
    brand,
    nav,
    h('label', { class: 'search' }, search),
    button,
    store.canEdit() && h('a', { class: 'logout edit-link', href: '#/editar' }, 'Editar'),
    h('button', { type: 'button', class: 'logout', onclick: () => openTripPicker() }, 'Viajes'),
    h('button', { type: 'button', class: 'logout', title: `Sesión de ${store.getTrip().viewer?.user}`, onclick: logout }, 'Salir'),
  ].filter(Boolean));
  return nav;
}

export function renderNav(nav, r) {
  const tab = (href, label, active) => h('a', {
    href, class: active ? 'tab active' : 'tab', 'aria-current': active ? 'page' : null,
  }, label);
  const { meta, tags } = store.getTrip();
  const tagsLabel = tags.map((t) => t.label).join(' y ');
  brand.replaceChildren(h('strong', {}, meta.title), h('span', {}, meta.destination)); // puede cambiar en el editor
  top.querySelector('.edit-link')?.classList.toggle('active', r.view === 'editar');

  nav.replaceChildren(
    ...store.days().map((d) => tab(`#/dia/${d.n}`, `Día ${d.n}`, r.view === 'dia' && Number(r.arg) === d.n)),
    tab('#/sin-asignar', `Sin asignar · ${store.unassigned().length}`, r.view === 'sin-asignar'),
    tagsLabel && tab('#/cine', tagsLabel, r.view === 'cine'),
    tab('#/consejos', 'Consejos', r.view === 'consejos'),
  );
}
