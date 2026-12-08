// Editor · ficha de un lugar, completa: crear, cambiar y borrar. Las coordenadas se pegan o se pinchan en el mapa
// (coordField.js). El día se elige aquí (se guarda en state.json, como al moverlo desde la vista del día); el orden
// dentro del día se cambia con ↑ ↓ en la vista del día.
import { h, norm, mapsUrl } from '../dom.js';
import * as store from '../store.js';
import { saveTrip } from './save.js';
import { coordField } from './coordField.js';
import { field, input, textarea, linesArea, readLines, orNull, notice } from './fields.js';

const message = notice();

// id a partir del nombre ("Café Lalo" → "cafe-lalo"), sin repetir uno que ya exista. Es también el nombre de su foto.
function newId(name, places) {
  const base = norm(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'lugar';
  let id = base;
  for (let n = 2; places.some((p) => p.id === id); n++) id = `${base}-${n}`;
  return id;
}

// onDone(id): abrir la ficha de ese lugar, o volver a la lista con null.
export function placeForm(id, { onDone }) {
  const trip = store.getTrip();
  const p = trip.places.find((x) => x.id === id) || { media: [] };
  const isNew = !id;
  const option = (value, label, selected) => h('option', { value, selected }, label);
  const zones = [...new Set(trip.places.map((x) => x.zone).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const currentDay = isNew ? null : store.place(id).day;
  const mediaRows = h('div', { class: 'media-rows' }, p.media.map((m) => mediaRow(m.id, m.note)));
  const coords = coordField(p.lat, p.lng, mapsUrl({ name: p.name, address: p.address }, trip.meta.destination));
  message.say('');

  const form = h('form', { class: 'editor-form', onsubmit: submit },
    h('button', { type: 'button', class: 'btn small back', onclick: () => onDone(null) }, '← Volver a la lista'),
    h('h2', {}, isNew ? 'Nuevo lugar' : p.name),
    field('Nombre', input('name', p.name, { required: true, maxlength: 200 })),
    field('Día', h('select', { name: 'day' }, option('', 'Sin asignar', currentDay == null),
      store.days().map((d) => option(String(d.n), d.title ? `Día ${d.n} · ${d.title}` : `Día ${d.n}`, d.n === currentDay))),
    'Va al final del día. El orden dentro del día se cambia con ↑ ↓ en la vista del día.'),
    field('Zona', input('zone', p.zone, { list: 'zonas-lugar', placeholder: 'Escribe y elige una de la lista' }),
      'Al escribir salen las zonas que ya has usado: elige una para que los lugares de la misma zona salgan juntos.'),
    h('datalist', { id: 'zonas-lugar' }, zones.map((z) => h('option', { value: z }))),
    field('Dirección', input('address', p.address)),
    coords.el,
    field('Descripción', textarea('description', p.description)),
    field('Consejos', linesArea('tips', p.tips), 'Uno por línea.'),
    field('Avisos', linesArea('warnings', p.warnings), 'Uno por línea.'),
    field('Cómo se llega desde la parada anterior', h('select', { name: 'transportFromPrev' },
      option('', `Lo de siempre (${store.modeOf({}).label})`, !p.transportFromPrev),
      trip.transportModes.map((m) => option(m.id, m.label, p.transportFromPrev === m.id)))),
    h('label', { class: 'check-row' }, h('input', { type: 'checkbox', name: 'noLocation', checked: p.noLocation }),
      'Sin ubicación concreta (un tour, una escapada): sale en la lista y nunca en el mapa'),
    field('Foto de internet (opcional)', input('image', p.image, { type: 'url', placeholder: 'https://…' }), photoHelp(p.id)),
    h('div', { class: 'field' }, h('span', {}, 'Películas y series'), mediaRows,
      h('button', { type: 'button', class: 'btn small', onclick: () => mediaRows.append(mediaRow()) }, '+ Añadir película o serie')),
    h('div', { class: 'form-actions' },
      h('button', { class: 'btn primary' }, isNew ? 'Crear' : 'Guardar'),
      !isNew && h('button', { type: 'button', class: 'btn danger', onclick: remove }, 'Borrar'),
      message),
  );
  return form;

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(form);
    const data = {
      name: f.get('name').trim(),
      zone: matchZone(orNull(f.get('zone')), zones),
      address: orNull(f.get('address')),
      description: orNull(f.get('description')),
      tips: readLines(f.get('tips')),
      warnings: readLines(f.get('warnings')),
      transportFromPrev: f.get('transportFromPrev') || null,
      media: [...mediaRows.children].map((row) => ({ id: row.querySelector('select').value, note: orNull(row.querySelector('input').value) }))
        .filter((m) => m.id),
      image: orNull(f.get('image')),
    };
    if (data.zone && !zones.includes(data.zone)
      && !confirm(`«${data.zone}» es una zona nueva. ¿La creo? Si querías una de las que ya hay, elígela de la lista.`)) return;
    if (f.get('noLocation')) data.noLocation = true;
    const ll = coords.read();
    if (!ll) return message.say('Las coordenadas no son válidas: pega «lat, lng» o un enlace de Google Maps.', true);
    [data.lat, data.lng] = ll;
    const savedId = isNew ? newId(data.name, trip.places) : id;
    const day = f.get('day') ? Number(f.get('day')) : null;
    message.say('Guardando…');
    // El día va a state.json (como "Mover a…"). Antes de guardar la ficha, para que al repintarse ya salga el nuevo.
    if (!isNew && day !== currentDay) store.moveTo(id, day);
    const problem = await saveTrip((copy) => {
      if (isNew) {
        const order = day ? Math.max(0, ...store.placesOfDay(day).map((x) => x.order)) + 1 : null;
        copy.places.push({ id: savedId, ...data, day, order });
      } else {
        const target = copy.places.find((x) => x.id === id);
        delete target.noLocation;
        Object.assign(target, data);
      }
    });
    if (!problem && isNew) onDone(savedId);
    message.say(problem || (isNew ? 'Creado.' : 'Guardado.'), Boolean(problem));
  }

  async function remove() {
    if (!confirm(`¿Borrar «${p.name}»? Se quita del viaje (queda una copia en el historial).`)) return;
    const { day } = store.place(id);
    const problem = await saveTrip((copy) => { copy.places = copy.places.filter((x) => x.id !== id); });
    if (problem) return message.say(problem, true);
    if (day != null) store.tidyDay(day);
    onDone(null);
  }
}

// Fila de una película o serie: título (de la lista del viaje) y nota opcional.
function mediaRow(mediaId = '', note = '') {
  const { media, tags } = store.getTrip();
  const label = (m) => `${m.title}${m.tag ? ` (${tags.find((t) => t.id === m.tag)?.label ?? m.tag})` : ''}`;
  const row = h('div', { class: 'media-row' },
    h('select', { 'aria-label': 'Título' }, h('option', { value: '' }, 'Elige…'),
      [...media].sort((a, b) => a.title.localeCompare(b.title, 'es'))
        .map((m) => h('option', { value: m.id, selected: m.id === mediaId }, label(m)))),
    h('input', { value: note ?? '', placeholder: 'Escena (opcional)', 'aria-label': 'Escena' }),
    h('button', { type: 'button', class: 'btn icon', 'aria-label': 'Quitar', onclick: () => row.remove() }, '×'));
  return row;
}

// Si la zona escrita es una que ya existe salvo mayúsculas o acentos ("midtown"), se usa la que ya había ("Midtown").
function matchZone(zone, zones) {
  return zones.find((z) => norm(z) === norm(zone)) ?? zone;
}

// Cómo debe llamarse la foto para que la web la encuentre sola al subirla a la carpeta del viaje.
function photoHelp(id) {
  if (!id) return 'Al crear el lugar verás aquí cómo debe llamarse su foto para subirla al servidor.';
  const folder = `trips/${store.getTrip().meta.id}/fotos/`;
  return ['O sube la foto a ', h('code', {}, folder), ' con el nombre ', h('code', {}, `${id}.jpg`),
    ' (también .png o .webp). Fotos de más: ', h('code', {}, `${id}-2.jpg`), ', ', h('code', {}, `${id}-3.jpg`),
    '… Si está en la carpeta, se usa esa en lugar del enlace.'];
}
