// Campo de coordenadas de una ficha (lugar o alojamiento). Se rellenan pegando lo que copia Google Maps
// (coordenadas o enlace), pinchando en el mapa (cursor de cruz) o arrastrando el pin rojo. No guarda nada:
// se guarda con el botón de la ficha. Solo hay un campo visible a la vez, y es el que recibe los clics del mapa.
import { h } from '../dom.js';
import * as store from '../store.js';
import { setPicker, showPoint } from '../map/map.js';
import { parseCoords, isShortLink } from './parseCoords.js';

// searchUrl: enlace "Buscar en Google Maps" (por nombre y dirección). Devuelve { el, read }:
// read() → [lat, lng], [null, null] si está vacío, o null si lo escrito no son coordenadas.
export function coordField(lat, lng, searchUrl) {
  const text = (ll) => (ll[0] == null ? '' : `${ll[0]}, ${ll[1]}`);
  const input = h('input', { name: 'coords', value: text([lat, lng]), autocomplete: 'off',
    placeholder: 'Pega coordenadas o un enlace de Google Maps, o pincha en el mapa' });
  const hint = h('small', {}, 'Pincha en el mapa donde está el sitio (o arrastra el pin rojo) y se rellena solo.');

  function set(ll) {
    input.value = text(ll);
    store.ui.pin = ll[0] == null ? null : { lat: ll[0], lng: ll[1] };
    store.emit(); // repinta el mapa con el pin (la ficha no se repinta: el viaje no ha cambiado)
  }

  function read() {
    if (!input.value.trim()) return [null, null];
    return parseCoords(input.value);
  }

  // Al pegar o al salir del campo: si son coordenadas o un enlace válido, se dejan como "lat, lng" y se mueve el pin.
  function apply() {
    const ll = read();
    if (ll) set(ll);
    hint.classList.toggle('error', !ll);
    hint.textContent = ll ? 'Pincha en el mapa donde está el sitio (o arrastra el pin rojo) y se rellena solo.'
      : isShortLink(input.value) ? 'Los enlaces cortos no llevan las coordenadas: ábrelo y copia la dirección completa del navegador.'
        : 'No encuentro coordenadas en ese texto.';
  }
  input.addEventListener('change', apply);
  input.addEventListener('paste', () => setTimeout(apply, 0));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); apply(); } // Intro aquí no envía la ficha
  });

  // Este campo es el que recibe los clics del mapa mientras se ve.
  setPicker((ll) => { set(ll); hint.classList.remove('error'); });
  store.ui.pin = lat == null ? null : { lat, lng };
  if (lat != null) showPoint(lat, lng);

  const el = h('div', { class: 'field' }, h('span', {}, 'Coordenadas'),
    h('div', { class: 'coord-input' }, input,
      h('a', { class: 'btn small', href: searchUrl, target: '_blank', rel: 'noopener' }, 'Buscar en Google Maps ↗')),
    hint);
  return { el, read };
}
