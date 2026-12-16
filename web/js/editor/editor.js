// Vista "Editar" (#/editar/<sección>, solo editor y pensada para el PC): menú de secciones y su formulario.
// Cambia el contenido del viaje (trip.json); el día y el orden de los lugares se siguen cambiando desde las vistas normales.
import { h } from '../dom.js';
import * as store from '../store.js';
import { setPicker } from '../map/map.js';
import { renderGeneral } from './general.js';
import { renderPlaces } from './places.js';
import { renderHistory } from './history.js';
import { renderAdvice } from './advice.js';
import { renderTitles } from './titles.js';

const SECTIONS = [
  { id: 'general', label: 'Datos generales', render: renderGeneral },
  { id: 'lugares', label: 'Lugares', render: renderPlaces },
  { id: 'peliculas', label: 'Películas y series', render: renderTitles },
  { id: 'consejos', label: 'Consejos', render: renderAdvice },
  { id: 'historial', label: 'Historial', render: renderHistory },
];

// La lista se repinta en cada cambio del estado: si el viaje no ha cambiado se devuelve la misma vista,
// para no borrar lo que se esté escribiendo en el formulario.
let last = { trip: null, section: null, el: null };

// Una sección pide volver a pintarse (p. ej. al elegir otro lugar) aunque el viaje no haya cambiado.
export function refreshEditor() {
  last.trip = null;
  store.emit();
}

// Al cambiar de vista o de sección: se vuelve a pintar y el mapa deja el modo de colocar puntos.
// (Se registra antes que el de main.js, así que va primero.)
addEventListener('hashchange', () => {
  last.trip = null;
  store.ui.pin = null;
  setPicker(null);
});

export function renderEditor(arg) {
  if (!store.canEdit()) return h('p', { class: 'view' }, 'Solo los editores pueden cambiar el viaje.');
  const section = SECTIONS.find((s) => s.id === arg) || SECTIONS[1]; // por defecto, Lugares
  if (last.trip === store.getTrip() && last.section === section) return last.el;
  // Vista nueva: sin pin ni cursor de cruz, salvo que la ficha tenga un campo de coordenadas (coordField los pone).
  store.ui.pin = null;
  setPicker(null);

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
