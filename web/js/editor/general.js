// Editor · Datos generales: título, destino, fecha de inicio, zona horaria, moneda, color, vista inicial del mapa
// y alojamiento (nombre, dirección y coordenadas, que se pegan o se pinchan en el mapa).
import { h, mapsUrl } from '../dom.js';
import * as store from '../store.js';
import { getView } from '../map/map.js';
import { saveTrip } from './save.js';
import { field, input, orNull, notice } from './fields.js';
import { coordField } from './coordField.js';

const message = notice();

export function renderGeneral() {
  const { meta, map, accommodation } = store.getTrip();
  const home = accommodation || {};
  const coords = coordField(home.lat, home.lng, mapsUrl({ name: home.name, address: home.address }, meta.destination));
  message.say('');
  const view = { center: map.center, zoom: map.zoom };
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
    h('h2', {}, 'Alojamiento'),
    field('Nombre', input('homeName', home.name)),
    field('Dirección', input('homeAddress', home.address)),
    coords.el,
    h('div', { class: 'form-actions' }, h('button', { class: 'btn primary' }, 'Guardar'), message),
  );
  return form;

  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const ll = coords.read();
    if (!ll) return message.say('Las coordenadas del alojamiento no son válidas.', true);
    message.say('Guardando…');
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
      trip.accommodation = { ...trip.accommodation, name: orNull(f.homeName), address: orNull(f.homeAddress), lat: ll[0], lng: ll[1] };
    });
    message.say(problem || 'Guardado.', Boolean(problem));
  }
}

const viewText = (v) => `${v.center[0]}, ${v.center[1]} · zoom ${v.zoom}`;
