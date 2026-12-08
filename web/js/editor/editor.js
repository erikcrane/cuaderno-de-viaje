// Vista "Editar" (#/editar/<sección>, solo editor y pensada para el PC): menú de secciones y su formulario.
// Cambia el contenido del viaje (trip.json); el día y el orden de los lugares se siguen cambiando desde las vistas normales.
import { h } from '../dom.js';
import * as store from '../store.js';
import { renderGeneral } from './general.js';

const SECTIONS = [
  { id: 'general', label: 'Datos generales', render: renderGeneral },
];

// La lista se repinta en cada cambio del estado: si el viaje no ha cambiado se devuelve la misma vista,
// para no borrar lo que se esté escribiendo en el formulario.
let last = { trip: null, section: null, el: null };

export function renderEditor(arg) {
  if (!store.canEdit()) return h('p', { class: 'view' }, 'Solo los editores pueden cambiar el viaje.');
  const section = SECTIONS.find((s) => s.id === arg) || SECTIONS[0];
  if (last.trip === store.getTrip() && last.section === section) return last.el;

  const el = h('section', { class: 'view editor' },
    h('header', { class: 'view-head' }, h('div', { class: 'eyebrow' }, 'Editar el viaje'), h('h1', {}, section.label)),
    h('nav', { class: 'editor-sections' }, SECTIONS.map((s) => h('a', {
      href: `#/editar/${s.id}`, class: s === section ? 'chip active' : 'chip',
    }, s.label))),
    section.render(),
  );
  last = { trip: store.getTrip(), section, el };
  return el;
}
