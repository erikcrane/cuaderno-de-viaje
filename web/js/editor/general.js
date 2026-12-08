// Editor · Datos generales: título, destino, fecha de inicio, días (cuántos y sus títulos), zona horaria, moneda,
// color, vista inicial del mapa y alojamiento (nombre, dirección y coordenadas, que se pegan o se pinchan en el mapa).
import { h, mapsUrl } from '../dom.js';
import * as store from '../store.js';
import { getView } from '../map/map.js';
import { saveTrip } from './save.js';
import { field, input, orNull, notice } from './fields.js';
import { coordField } from './coordField.js';
import { daysField } from './daysField.js';

const message = notice();

export function renderGeneral() {
  const { meta, map, accommodation, days: tripDays } = store.getTrip();
  const days = daysField(tripDays);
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
    days.el,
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
    const { titles, moves } = days.read();
    if (!confirmRemoved(tripDays.length, moves)) return;
    const changed = tripDays.some((_, i) => moves[i + 1] !== i + 1);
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
      const before = trip.days;
      const from = Object.fromEntries(Object.entries(moves).map(([old, now]) => [now, Number(old)]));
      trip.days = titles.map((title, i) => ({ ...before[from[i + 1] - 1], title }));
      trip.places.forEach((p) => {
        if (p.day != null) p.day = moves[p.day] ?? null;
        if (p.day == null) p.order = null;
        if (p.postponedFrom) p.postponedFrom = moves[p.postponedFrom] ?? undefined; // "pospuesto del Día N"
      });
      trip.accommodation = { ...trip.accommodation, name: orNull(f.homeName), address: orNull(f.homeAddress), lat: ll[0], lng: ll[1] };
    });
    if (!problem && changed) store.remapDays(moves); // los días cerrados (state.json) siguen a su día
    message.say(problem || 'Guardado.', Boolean(problem));
  }
}

// Si se quitan días con lugares: "Vas a quitar el Día 7. Sus 8 lugares pasarán a Sin asignar. ¿Seguir?"
function confirmRemoved(count, moves) {
  const removed = Array.from({ length: count }, (_, i) => i + 1).filter((d) => !moves[d]);
  const lost = store.places().filter((p) => removed.includes(p.day)).length;
  if (!lost) return true;
  const which = removed.length === 1 ? `el Día ${removed[0]}`
    : `los días ${removed.slice(0, -1).join(', ')} y ${removed.at(-1)}`;
  return confirm(`Vas a quitar ${which}. ${lost === 1 ? 'Su lugar pasará' : `Sus ${lost} lugares pasarán`} a Sin asignar. ¿Seguir?`);
}

const viewText = (v) => `${v.center[0]}, ${v.center[1]} · zoom ${v.zoom}`;
