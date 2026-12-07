# Cuaderno de viaje

Web ligera, pensada primero para el móvil, para llevar el itinerario de un viaje: días y lugares, mapa con las rutas
siguiendo las calles (y el metro por su trayecto real), lugares visitados, películas y series rodadas allí y consejos.
Funciona sin conexión y guarda los cambios en el servidor.

El código es genérico: **cada viaje es un archivo JSON**. No necesita compilar nada: HTML, CSS y JavaScript (módulos ES)
con PHP 8. El mapa es Leaflet con OpenStreetMap.

- Diseño y decisiones: [`DISENO.md`](DISENO.md)
- Estado, estructura y cómo está hecho: [`CLAUDE.md`](CLAUDE.md)

## Qué hay en el repositorio y qué no

En el repositorio solo está el código. **Los datos no se suben nunca**: viajes, usuarios, contraseñas y cuenta de
correo están en la carpeta `privado/` y en `correo.env`, que `.gitignore` deja fuera. Se copian a mano a cada
ordenador o servidor, y la copia de seguridad consiste en guardar esa carpeta.

```text
privado/                     ← junto a web/ (en Docker se monta en /data)
├── .htaccess                ← ya está en el repositorio: bloquea la carpeta si queda dentro de la web
├── acceso.json              ← usuarios, contraseñas cifradas, dirección de la web y correo
├── correo.env               ← cuenta SMTP (solo fuera de Docker; en Docker va como secreto)
└── trips/
    ├── index.json           ← lista de viajes y cuál se abre por defecto
    └── <id-del-viaje>/
        ├── trip.json        ← el viaje (lo escribes tú)
        └── fotos/           ← opcional: <id-del-lugar>.jpg
```

El servidor crea solo el resto: `state.json` (lo marcado y movido), `routes.json` (rutas ya calculadas; se puede
borrar), `sesiones/`, `intentos/`, `tokens.json` y, en pruebas, `correo-dev.log`.

## 1. Usuarios y acceso: `privado/acceso.json`

Copia `privado/acceso.example.json` como `privado/acceso.json` y rellénalo:

| Campo | Qué es |
|---|---|
| `siteName` | Nombre de la web (sale como remitente del correo). |
| `siteUrl` | Dirección pública de la web, por ejemplo `https://viajes.example.com`. Con ella se escribe el enlace del correo de recuperación. En local: `http://localhost:8080`. |
| `users[]` | Un objeto por persona: `user`, `passwordHash`, `role` y, si quieres, `trips`. |
| `role` | `editor` puede marcar, mover y cambiar el transporte. `lector` solo ve. |
| `trips` | Opcional: lista de viajes que puede ver ese usuario (`["nyc-2026"]`). Sin él, los ve todos. |
| `mail.recoveryTo` | Dirección a la que llegan **todos** los enlaces de recuperación, los pida quien los pida. |
| `mail.from` | Remitente de cada viaje: `{ "nyc-2026": "viaje@example.com" }`. Si el viaje no tiene, se usa el primero. |
| `mail.devLog` | `true` solo para pruebas: el correo no se envía y se escribe en `privado/correo-dev.log`. |
| `sessionDays` | Días que dura la sesión con "Recordarme" (30 por defecto). |

### Contraseñas
Las contraseñas no se guardan, solo su cifrado (bcrypt). Para crear o cambiar una:

1. Desde la carpeta del proyecto: `php tools/hash-password.php` y escribe la contraseña (no se ve; mínimo 8 caracteres).
2. Copia el texto que empieza por `$2y$` en el `passwordHash` del usuario.
3. Guarda `acceso.json` en el servidor. Vale al momento, sin reiniciar nada. Si borras un usuario, pierde el acceso al momento.

Si alguien olvida la contraseña, en la página de entrada escribe su usuario y pulsa "¿Has olvidado la contraseña?".
Llega a `mail.recoveryTo` un enlace de un solo uso, válido 30 minutos, que abre la sesión. La contraseña no cambia.

## 2. Correo: `correo.env` (Brevo u otro SMTP)

Copia `correo.env.ejemplo` como `correo.env` y pon el login y la clave SMTP (en Brevo: "SMTP & API", pestaña "SMTP").
Cada remitente de `mail.from` tiene que estar dado de alta como remitente verificado en Brevo, o rechazará el correo.

- **En Docker** se pasa como secreto (ver más abajo). Así la clave no queda dentro de la imagen.
- **Fuera de Docker** (local o hosting) va en `privado/correo.env`.

## 3. Viajes: `privado/trips/`

`index.json` dice qué viajes hay y cuál se abre si no se indica ninguno:

```json
{ "default": "nyc-2026", "trips": [ { "id": "nyc-2026", "title": "Nueva York 2026" } ] }
```

Cada viaje es una carpeta con su `trip.json`. El `id` solo puede tener minúsculas, números y guiones. Lo esencial:

```json
{
  "schemaVersion": 1,
  "meta": { "id": "nyc-2026", "title": "Nueva York 2026", "destination": "Nueva York",
            "startDate": "2026-04-10", "timezone": "America/New_York", "defaultTransport": "walk" },
  "map": { "center": [40.754, -73.984], "zoom": 13, "tiles": "osm-light" },
  "accommodation": { "name": "Hotel", "address": "Dirección", "lat": 40.7447, "lng": -73.9485 },
  "transportModes": [
    { "id": "walk", "label": "A pie", "routing": "foot", "weight": 4, "dash": "1 8" },
    { "id": "transit", "label": "Metro / bus", "routing": "transit", "weight": 5, "dash": "" }
  ],
  "tags": [ { "id": "peliculas", "label": "Películas", "color": "#B4472F" } ],
  "days": [ { "title": "Midtown" } ],
  "media": [ { "id": "spider-man", "title": "Spider-Man", "tag": "peliculas" } ],
  "places": [
    { "id": "grand-central", "name": "Grand Central Terminal", "zone": "Midtown", "address": "89 E 42nd St",
      "lat": 40.7527, "lng": -73.9772, "day": 1, "order": 1, "transportFromPrev": "transit",
      "media": [ { "id": "spider-man", "note": "Escena de la estación" } ], "description": "…" }
  ],
  "advice": [ { "id": "transporte", "title": "Transporte", "items": [ { "title": "OMNY", "text": "…" } ] } ]
}
```

- El Día N es la posición N de `days`. Un lugar con `"day": null` queda en "Sin asignar".
- `startDate`: con fecha, al abrir la web los lugares no visitados de los días pasados pasan solos a "Sin asignar".
- `routing` de cada transporte: `foot` (a pie), `car`, `bike`, `transit` (metro y bus con su trayecto real) o `none`
  (línea recta, o por los puntos de `path` del lugar; para ferry o teleférico).
- `timezone`: zona horaria IANA del destino.
- Coordenadas: en Google Maps, clic derecho sobre el sitio y se copian (`lat, lng`). Sin coordenadas, el lugar sale en
  la lista pero no en el mapa.
- **Fotos:** `fotos/<id-del-lugar>.jpg` (también `.png` y `.webp`). Las extra van como `-2`, `-3`… y la del alojamiento
  se llama `alojamiento.jpg`. También vale `"image": "https://…"` en el lugar.
- Todos los campos están explicados en [`DISENO.md`](DISENO.md) §4.

**Direcciones:** cada viaje se abre en `https://viajes.example.com/<id>/` (en Apache), o con `?trip=<id>`. El botón
"Viajes" de la cabecera los lista.

## 4. Probar en local

Con PHP 8 instalado y la carpeta `privado/` creada (pon `"devLog": true` en `acceso.json`):

```bash
cd web && PHP_CLI_SERVER_WORKERS=4 php -S 127.0.0.1:8080
```

Abre http://localhost:8080. El servidor de pruebas de PHP no lee `.htaccess`, así que en local los viajes se abren con `?trip=<id>`.

## 5. Docker (servidor propio con proxy inverso)

El contenedor no publica puertos. Está pensado para ir detrás de un proxy inverso que ponga el HTTPS (por ejemplo,
Nginx Proxy Manager) en la misma red de Docker.

1. `git clone` del repositorio en el servidor.
2. Copia dentro tu carpeta `privado/`, con `siteUrl` en la dirección pública y `devLog: false`, y tu `correo.env`.
3. Apache atiende con el usuario 1000, que tiene que poder escribir en los datos: `chown -R 1000:1000 privado correo.env`.
4. En `docker-compose.yml`, descomenta `networks` y pon el nombre de la red del proxy.
5. `docker compose up -d --build`
6. En el proxy: tu dominio → host `cuaderno`, puerto `80`, con certificado SSL y forzando HTTPS.

- **Actualizar:** `git pull && docker compose up -d --build`. Los datos no se tocan.
- **Registros:** `docker logs cuaderno` muestra las peticiones con la IP real del visitante, los errores y las líneas
  `[cuaderno]` de seguridad (entradas, fallos, bloqueos, enlaces de recuperación). Para ver solo estas últimas:
  `docker logs cuaderno 2>&1 | grep "cuaderno\]"`.
- La IP real llega del proxy en `X-Forwarded-For`, y solo se acepta si viene de una red privada.

## 6. Hosting compartido (Apache con PHP, sin Docker)

1. Sube el contenido de `web/` a una carpeta de la web, por ejemplo `public_html/viajes/`.
2. Sube `privado/` al lado, en `public_html/privado/`, con su `.htaccess` y con `correo.env` dentro.
3. Elige PHP 8 en el panel y activa el certificado SSL.
4. Comprueba que `https://…/privado/acceso.json` responde 403 (prohibido). Si se puede descargar, no lo uses: el hosting
   no respeta `.htaccess`.

## Seguridad, en resumen
- Sin sesión no se ve nada del viaje: los datos solo los entrega PHP a quien ha entrado.
- Cookie de sesión `HttpOnly`, `Secure` y `SameSite=Lax`. Los cambios exigen rol editor y una cabecera propia (contra CSRF).
- 5 intentos fallidos bloquean ese usuario e IP durante 15 minutos. Como mucho 3 correos de recuperación por hora.
- `robots.txt` y `noindex`: los buscadores no la indexan.

## Créditos
Mapas © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright). Rutas a pie y en coche:
[routing.openstreetmap.de](https://routing.openstreetmap.de). Rutas en transporte público:
[Transitous](https://transitous.org) ([fuentes de datos](https://transitous.org/sources/)). Licencia: MIT.
