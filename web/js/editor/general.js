// Editor · Datos generales: título, destino, fecha de inicio, zona horaria, moneda, color y vista inicial del mapa.
import { h } from '../dom.js';
import * as store from '../store.js';
import { getView } from '../map/map.js';
import { saveTrip } from './save.js';

// Se crea una vez: al guardar se repinta el formulario y el aviso tiene que seguir viéndose.
const message = h('p', { class: 'form-message', role: 'status' });
const field = (label, input, help) => h('label', { class: 'field' }, h('span', {}, label), input, help && h('small', {}, help));

export function renderGeneral() {
  const { meta, map } = store.getTrip();
  message.textContent = '';
  const view = { center: map.center, zoom: map.zoom };
  const input = (name, value, attrs = {}) => h('input', { name, value: value ?? '', ...attrs });
  const zones = h('datalist', { id: 'zonas' }, Intl.supportedValuesOf('timeZone').map((z) => h('option', { value: z })));
  const where = h('span', { class: 'muted' }, viewText(view));

  const form = h('form', { class: 'editor-form', onsubmit: submit },
    field('Título', input('title', meta.title, { required: true, maxlength: 200 })),
    field('Destino', input('destination', meta.destination)),
    field('Fecha de inicio', input('startDate', meta.startDate, { type: 'date' }),
      'Con fecha, los lugares no tachados de los días pasados van solos a Sin asignar.'),
    field('Zona horaria', input('timezone', meta.timezone, { list: 'zonas', placeholder: 'America/New_York' })),
    zones,
    field('Moneda', input('currency', meta.currency, { maxlength: 3, placeholder: 'USD' })),
    field('Color del viaje', input('accent', meta.theme?.accent || '#F2B705', { type: 'color' })),
    h('div', { class: 'field' }, h('span', {}, 'Vista inicial del mapa'), where,
      h('button', { type: 'button', class: 'btn small', onclick: () => {
        Object.assign(view, getView());
        where.textContent = viewText(view);
      } }, 'Usar lo que se ve ahora en el mapa')),
    h('div', { class: 'form-actions' }, h('button', { class: 'btn primary' }, 'Guardar'), message),
  );
  return form;

  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    message.textContent = 'Guardando…';
    const problem = await saveTrip((trip) => {
      Object.assign(trip.meta, {
        title: f.title.trim(),
        destination: f.destination.trim(),
        startDate: f.startDate || null,
        timezone: f.timezone.trim() || null,
        currency: f.currency.trim().toUpperCase() || null,
        theme: { ...trip.meta.theme, accent: f.accent },
      });
      Object.assign(trip.map, view);
    });
    message.textContent = problem || 'Guardado.';
    message.classList.toggle('error', Boolean(problem));
  }
}

const viewText = (v) => `${v.center[0]}, ${v.center[1]} · zoom ${v.zoom}`;
