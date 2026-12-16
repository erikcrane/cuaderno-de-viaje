# Diseño — Cuaderno de Viaje (motor genérico)

Desarrolla `documentos-origen/especificacion-original.md` (puntos 1–5, 7 y 8).
El modelo de datos del punto 6 se sustituye por el de este documento.

Decisiones aprobadas (7-dic-2026): motor genérico + carpeta por viaje, todo configurable en el JSON,
`trip.json` y `state.json` por separado, sincronización y modo sin conexión, consejos reorganizados por temas.

## 1. Estructura de archivos

```text
/  (carpeta pública del hosting, p. ej. public_html/viajes/)  = web/ del proyecto
├── index.html             # la app; sin sesión, api.js manda a login.html
├── login.html             # formulario usuario + contraseña, "¿has olvidado la contraseña?"
├── .htaccess              # direcciones bonitas: /nyc-2026/… = …?trip=nyc-2026
├── robots.txt
├── css/, js/, vendor/     # ver la estructura en README.md
└── api/
    ├── _lib.php, _auth.php, _mail.php  # comunes: datos y JSON / sesión, roles, intentos / envío SMTP
    ├── login.php, logout.php
    ├── recover.php        # crea el enlace de acceso y lo envía por correo
    ├── magic.php          # abre la sesión con ese enlace (pide pulsar "Entrar")
    ├── trip.php           # GET  → trip.json del viaje (solo con sesión)
    ├── state.php          # GET/POST → state.json (POST solo con rol editor)
    ├── route.php          # calcula los tramos que faltan y los guarda en routes.json
    └── photo.php          # sirve las fotos (solo con sesión) y genera las miniaturas

tools/hash-password.php    # (no se sube a la web) cifra una contraseña para acceso.json

/  (carpeta PRIVADA, fuera de la web: el navegador no puede pedir nada de aquí)
privado/
├── acceso.json            # usuarios, contraseñas (cifradas), correo, ajustes del correo saliente
├── sesiones/, intentos/, tokens.json  # los gestiona PHP solo
└── trips/
    ├── index.json         # lista de viajes y cuál se abre por defecto
    └── nyc-2026/
        ├── trip.json      # CONFIGURACIÓN del viaje (la escribes tú)
        ├── state.json     # ESTADO (lo escribe el servidor)
        ├── routes.json    # tramos de ruta ya calculados (caché; se puede borrar sin perder nada)
        └── fotos/         # fotos de los lugares, con nombre automático (ver §4, Fotos)
```

La ruta de `privado/` no está fija en el código. Se lee de la variable de entorno `TRIP_DATA_DIR`
o, si no existe, es la carpeta `privado/` que está junto a `web/`. Así el mismo código funciona en los dos servidores (ver §9):
- **Docker (servidor propio):** `privado/` es un volumen montado fuera de la web (`/data`).
- **Hosting compartido:** si no permite carpetas fuera de `public_html`, así que `privado/` va dentro con un `.htaccess`
  que contiene `Require all denied`. Tras subirlo se comprueba que `https://…/privado/acceso.json` devuelve 403.
  La página `tools/check.php` hace esa comprobación y avisa si falla.

**Nuevo viaje = nueva carpeta en `privado/trips/` con su `trip.json`** y una línea en `trips/index.json`. Todos los viajes
van en el mismo subdominio. Se abre con la dirección bonita `…/japon-2027/` (reglas en `web/.htaccess`, necesita Apache
con `mod_rewrite`) o con `?trip=japon-2027`; sin nada, el viaje `default`. El botón "Viajes" de la cabecera los lista.

## 2. Categorías: cada lugar está en un solo sitio

Cada lugar está **siempre en un único "hogar"**: un **Día N** o **Sin asignar**.

- **Sin asignar** reúne los lugares con `day: null`: los sueltos de la guía, las localizaciones de cine y series que no están en ningún día y los pospuestos.
- **Películas y Series no son hogares, son etiquetas.** Un lugar con una película está en su día *y además* sale en la vista Cine y Series y en su capa del mapa. Si no tiene día, está en Sin asignar con la etiqueta.
- **Asignar un lugar a un día** cambia su `day`: sale de Sin asignar y pasa al final de ese día. Se puede reordenar con ↑ ↓. Sus etiquetas de cine siguen con él.
- **Mover de un día a otro, o devolverlo a Sin asignar**, funciona igual.

### Lugares no tachados → Sin asignar automáticamente
- Si `meta.startDate` tiene fecha, el Día N es `startDate + (N−1)`. Al abrir la web, si un día ya ha pasado (medianoche en la zona horaria del viaje), sus lugares **no tachados** pasan solos a Sin asignar, con la marca "pospuesto del Día N". Los tachados se quedan en su día como recuerdo.
- Si no hay fechas, cada día tiene un botón **"Cerrar día"** que hace lo mismo. El botón también existe con fechas, por si quieres cerrar el día antes.

### Número de días variable
Las pestañas de días salen del array `days` del `trip.json`: si tiene 4 entradas hay Día 1 a Día 4; si tiene 12, hasta el 12.
Si un día no tiene `color`, se le asigna uno de una paleta. Los lugares con un `day` mayor que el número de días van a Sin asignar.

## 3. Líneas del itinerario: siguen las calles y se dibujan solas

Las líneas no se guardan a mano: salen del orden actual de las paradas (`Alojamiento → parada 1 → parada 2 → …`).
Cuando se ve el mapa de toda la ciudad, cada tramo **sigue las calles de forma aproximada**, sin detalle calle a calle.

**Cómo se calcula cada tramo**
- El trazado lo calcula un servicio de rutas de OpenStreetMap: `routing.openstreetmap.de`, el mismo que usa la web de openstreetmap.org. Es gratuito y no pide API key.
- Se le pide la ruta ya **simplificada** (`overview=simplified`): pocos puntos, que siguen las avenidas principales. Así se ve bien a escala de ciudad y pesa poco.
- Cada modo de transporte dice qué tipo de ruta pedir (campo `routing`):

  | `routing` | Uso | Resultado |
  |---|---|---|
  | `foot` | a pie | ruta peatonal |
  | `transit` | metro, bus, tren | trayecto real con [Transitous](https://transitous.org) (horarios públicos GTFS + OSM): andar a la estación, la línea por sus vías, transbordos y andar al destino. Si no hay datos en ese país, o es mejor ir andando, ruta a pie o recta |
  | `car` | taxi, coche | ruta por calles |
  | `bike` | bici | ruta ciclista |
  | `none` | ferry, teleférico, avión | sin servicio de rutas: recta, o los puntos de `path` si se dan, por ejemplo para que el ferry vaya por el río |

**Se calcula una vez y se guarda** (no en cada visita)
- Lo calcula el servidor (`api/route.php`), no el navegador, y lo guarda en `privado/trips/<id>/routes.json`.
- La clave de cada tramo es `coordenadas de origen | coordenadas de destino | tipo de ruta`. Si el tramo ya está calculado, no se vuelve a pedir.
- La web pide los tramos que le faltan por su clave (`POST api/route.php {keys}`), de 8 en 8, hasta tenerlos todos.
- Hay que recalcular solo cuando cambia algo: mueves un lugar, cambias el orden, cambias el modo o editas unas coordenadas. Solo se piden los tramos nuevos.
- `routes.json` se envía a la web junto con el estado, así que **las líneas se ven también sin conexión**.
- Mientras se calcula un tramo, o si el servicio falla, se pinta recto y más tenue, y se reintenta más tarde.
- El servicio pide un uso razonable: el servidor se identifica, hace como mucho 1 petición por segundo y guarda los resultados. Un viaje tiene menos de 100 tramos.
- Transitous: gratuito para proyectos libres y no comerciales (por eso el repositorio es público). Pide identificarse con
  contacto (la dirección del repositorio en `User-Agent`), un enlace visible a sus fuentes (en los créditos del mapa) y no
  pasar de ~720 consultas al día. El trayecto se pide para "mañana a las 10:00" en la zona horaria del viaje y se guarda.
- Si algún día un servicio cambia o desaparece, se puede montar uno propio en el Docker (OSRM o MOTIS) sin tocar la web: solo cambia la URL en `api/route.php`.

**Estilo** (según la imagen de referencia `documentos-origen/referencia-estilo.jpg`)
- Líneas **continuas y suaves**, como un plano de metro sobre la ciudad. **Cada día tiene su color**, y si se activan varios días se ven todos superpuestos.
- Cada línea lleva un **borde blanco fino** debajo, para que se lea bien encima de las calles y donde se cruza con otras.
- La ruta simplificada se **suaviza** en la web: las esquinas se redondean para que la línea quede fluida y no en zigzag.
- El modo se distingue sin romper el estilo: **metro** más gruesa (5 px), **a pie** más fina (3 px), **ferry o teleférico** discontinua. Los valores son `weight` y `dash` de cada modo, editables en el JSON.
- Pines **azul marino numerados** por orden de visita. Al marcarlos como visitados quedan blancos con ✓. El alojamiento lleva un icono propio.

**Mapa de fondo** (`map.tiles`): siempre teselas de OpenStreetMap, sin claves.
- `osm-light` (por defecto): el mapa de OSM aclarado y en grises con un filtro CSS, para que destaquen las líneas.
- `osm`: el mapa estándar de OpenStreetMap, en color.
- (CARTO Positron se descartó al probarlo: ahora exige clave de acceso.)

**Otras reglas**
- `transportFromPrev` del lugar de llegada dice el modo del tramo. Si falta, se usa `meta.defaultTransport`. Se puede cambiar desde la tarjeta y se guarda en `trip.json`.
- Un lugar **sin coordenadas** se salta: el tramo va de la parada anterior a la siguiente. En la lista sale con la marca "sin coordenadas".

## 4. Modelo de datos

### `privado/trips/index.json`
```json
{ "default": "nyc-2026", "trips": [ { "id": "nyc-2026", "title": "NYC Field Guide" } ] }
```

### `privado/trips/<id>/trip.json`
```json
{
  "schemaVersion": 1,
  "meta": {
    "id": "nyc-2026",
    "title": "NYC Field Guide",
    "destination": "Nueva York",
    "startDate": null,
    "timezone": "America/New_York",
    "currency": "USD",
    "defaultTransport": "walk",
    "theme": { "accent": "#F2B705" }
  },
  "map": { "center": [40.754, -73.984], "zoom": 13, "tiles": "osm-light" },
  "accommodation": { "name": "[Nombre del hotel]", "address": "[Dirección]", "lat": null, "lng": null },

  "transportModes": [
    { "id": "walk",           "label": "A pie",              "routing": "foot", "weight": 4, "dash": "1 8",  "icon": "walk" },
    { "id": "transit",        "label": "Metro / bus / PATH", "routing": "transit", "weight": 5, "dash": "",     "icon": "train" },
    { "id": "ferry_cablecar", "label": "Ferry / teleférico", "routing": "none", "weight": 4, "dash": "10 8", "icon": "ferry" }
  ],
  "tags": [
    { "id": "peliculas", "label": "Películas", "icon": "clapper", "color": "#B4472F" },
    { "id": "series",    "label": "Series",    "icon": "tv",      "color": "#6A3FB5" }
  ],
  "days": [
    { "title": "Midtown Manhattan, avenidas y escenarios de cine" }
  ],
  "media": [
    { "id": "spider-man", "title": "Spider-Man", "tag": "peliculas" }
  ],
  "places": [
    {
      "id": "grand-central",
      "name": "Grand Central Terminal",
      "zone": "Midtown",
      "address": "89 E 42nd St",
      "lat": null, "lng": null,
      "day": 1, "order": 4,
      "transportFromPrev": "walk",
      "media": [ { "id": "gossip-girl", "note": "Llegada de Serena van der Woodsen" } ],
      "description": "Explorar el vestíbulo principal y la fachada.",
      "tips": [], "warnings": []
    }
  ],
  "advice": [
    { "id": "transporte", "title": "Transporte y metro (OMNY)", "icon": "train",
      "items": [ { "title": "Tope semanal", "text": "…" } ] }
  ]
}
```
- El Día N es la posición N en `days`, empezando por 1.
- `noLocation: true`: actividades sin un punto concreto (un tour, una escapada). Salen en la lista y nunca en el mapa ni en "Lugares sin coordenadas".
- `media[].original`: título original (opcional). Un título sin lugares asociados sale en Cine y Series como "sin localización".
- `advice[].items[].note` (opcional): aclaración, por ejemplo cuando las fuentes de la guía dan datos distintos.
- **Abrir en Google Maps** (se queda, es la navegación en la calle desde el móvil): con coordenadas abre `https://www.google.com/maps/search/?api=1&query={lat},{lng}`; sin ellas busca por `nombre + dirección + destino`. Es lo único que usa Google: el mapa de la web es siempre Leaflet + OpenStreetMap.
- En el editor se pueden **pegar coordenadas o un enlace copiados de Google Maps** para rellenar `lat`/`lng`.

### Fotos: se encuentran solas por el nombre
No hace falta escribir en ningún sitio cómo se llama cada foto: **el nombre del archivo es el `id` del lugar**.

```text
privado/trips/nyc-2026/fotos/
├── grand-central.jpg        ← foto principal de "Grand Central Terminal"
├── grand-central-2.jpg      ← fotos extra (opcional): -2, -3, …
├── times-square.webp
└── alojamiento.jpg          ← foto del alojamiento (nombre fijo)
```
- Formatos admitidos: `.jpg`, `.jpeg`, `.png` y `.webp`.
- Al cargar el viaje, el servidor mira qué fotos hay en la carpeta y le pasa a la web la lista. La web pone cada foto en su lugar.
- **Fotos de internet:** en lugar de descargarla, puedes poner en el lugar `"image": "https://…"`. Si existen las dos, se usa el archivo de la carpeta.
- **Dónde ver el nombre que toca:** el `id` de cada lugar está en `trip.json`, y en el editor cada ficha muestra el nombre esperado ("Foto: `grand-central.jpg`").
- **Desde el editor se pueden:**
  - **Subir** una foto desde el PC: se guarda con el nombre correcto, da igual cómo se llamara el archivo.
  - **Pegar un enlace** de internet: el servidor la descarga y la guarda con el nombre correcto. Solo acepta imágenes de menos de 10 MB.
- **Miniaturas automáticas:** `photo.php` crea la primera vez una versión pequeña (400 px) para las tarjetas y la ficha del móvil, y otra de 1600 px como máximo para verla en grande. Así no se gastan datos en la calle.
- Las fotos están en `privado/`, así que solo se ven con sesión iniciada. No se guardan para uso sin conexión.
- **Si cambias el `id` de un lugar desde el editor, sus fotos se renombran solas.** Si editas el JSON a mano, tendrás que renombrarlas tú.

### `privado/trips/<id>/state.json` (lo genera el servidor; solo el estado del viaje en marcha)
`trip.json` es el viaje entero: el día, el orden, el modo de llegada y "pospuesto del Día N" (`postponedFrom`) de cada
lugar se guardan en él, también cuando se cambian desde la vista del viaje (`api/plan.php`). `state.json` solo dice qué
se ha visitado y qué días se han cerrado:
```json
{
  "rev": 42,
  "updatedAt": "2026-02-16T14:03:00Z",
  "closedDays": [1, 2],
  "places": {
    "times-square":  { "done": true }
  }
}
```

## 5. Seguridad y acceso

### Principio
**Nada del viaje se puede ver sin iniciar sesión.** Los JSON no están en la carpeta pública: solo los
entrega PHP, y solo si hay una sesión válida. HTML, CSS y JS sí son públicos, pero están vacíos de datos.

### `privado/acceso.json`
```json
{
  "siteName": "Cuaderno de viaje",
  "siteUrl": "https://tu-dominio/viajes",
  "users": [
    { "user": "viajero", "passwordHash": "$2y$12$…", "role": "editor" },
    { "user": "invitado", "passwordHash": "$2y$12$…", "role": "lector", "trips": ["nyc-2026"] }
  ],
  "mail": {
    "recoveryTo": "tu-correo@example.com",
    "devLog": false,
    "from": { "nyc-2026": "viaje_nyc@tu-dominio", "japon-2027": "viaje_japon@tu-dominio" }
  },
  "sessionDays": 30
}
```
- El correo de recuperación se envía **siempre a `mail.recoveryTo`** (tu correo personal), sea cual sea el usuario que lo pide. Si lo pide el usuario "invitado", te llega a ti y tú le das acceso.
- El remitente es el del viaje (`mail.from.<id>`; para NYC, viaje_nyc@tu-dominio). El viaje sale de la URL de la página de login.
- **La cuenta SMTP no está aquí** sino en un archivo aparte con formato `.env` (plantilla `correo.env.ejemplo`):
  en Docker es el secreto `cuaderno_env` (`/run/secrets/cuaderno_env`, no queda en la
  imagen ni en `docker inspect`); en local o en un hosting, `privado/correo.env`. Sirve cualquier SMTP (SSL en el 465 o STARTTLS en el 587);
  cada remitente debe estar verificado en el proveedor.
- `siteUrl` es la dirección de la web; con ella se escribe el enlace del correo (no se toma de la petición, para que nadie pueda falsearlo).
- `devLog: true` (solo en el ordenador): en lugar de enviar el correo, lo escribe en `privado/correo-dev.log`.
- `acceso.json` y `correo.env` nunca deben ser públicos ni subirse a git (la clave SMTP va en claro: el servidor la necesita).
- **Roles:** `editor` puede marcar, mover y editar el alojamiento. `lector` solo ve, por ejemplo para compartir el viaje con la familia.
- `trips` (opcional) limita qué viajes ve ese usuario. Sin él, los ve todos.
- **La contraseña no se guarda en claro sino como *hash* (bcrypt).** Si alguien consiguiera el archivo, no podría leerla.
  Para generar el hash: `php tools/hash-password.php` (pide la contraseña sin mostrarla). Copias el resultado en el JSON y listo.

### ¿Has olvidado la contraseña? → enlace de acceso por correo
Enviar la contraseña por correo obligaría a guardarla en claro. Por eso se hace así, que es lo habitual:
1. En el login pones tu usuario y pulsas "¿Has olvidado la contraseña?".
2. Llega a `recoveryTo` un **enlace de un solo uso, válido 30 minutos**. Al abrirlo hay que pulsar "Entrar"
   (así los antivirus del correo, que abren los enlaces solos, no lo gastan). Máximo 3 correos por hora y usuario.
3. La contraseña no cambia. Si quieres otra, generas un hash nuevo y lo pegas en el JSON.
4. La pantalla dice siempre "Si el usuario existe, te hemos enviado un correo", para no revelar qué usuarios existen.

El correo se envía por SMTP en lugar de `mail()`, para que no acabe en spam.

### Medidas incluidas
| Medida | Contra qué protege |
|---|---|
| HTTPS obligatorio (certificado gratuito Let's Encrypt del hosting) | Que alguien en la wifi del hotel lea tu contraseña o tu sesión |
| Datos en `privado/`, servidos solo por PHP tras comprobar la sesión | Que alguien descargue el JSON escribiendo su URL |
| Cookie de sesión `HttpOnly`, `Secure`, `SameSite=Lax`; dura 30 días | Robo de la sesión y tener que entrar cada vez desde el móvil |
| 5 intentos fallidos → 15 minutos de bloqueo para ese usuario y esa IP | Probar contraseñas a lo bruto |
| Los POST exigen sesión de editor y una cabecera propia (`X-Requested-With`) | Que otra web haga cambios en tu nombre (CSRF) |
| `trip` validado con `^[a-z0-9-]+$` | Leer o escribir archivos fuera de `privado/trips/` |
| `<meta name="robots" content="noindex">` y `robots.txt` | Que Google la indexe |
| Botón "Cerrar sesión", que también borra la caché local | Dejar los datos en un dispositivo prestado |

### Sesión y modo sin conexión
Sin cobertura, la app enseña lo guardado en el `localStorage` de *tu* dispositivo, que solo se llenó
después de iniciar sesión. Los cambios hechos sin conexión se envían al volver la red. Si para entonces la sesión ha caducado,
se pide el login y después se envían.

## 6. Escritura y sincronización (`api/state.php`)
- `GET` → `state.json` con cabeceras `no-store`.
- `POST { baseRev, changes }`:
  - Escribe con `flock(LOCK_EX)`, guarda antes una copia `state.json.bak`, comprueba que el tamaño es razonable y sube `rev`.
  - Si `baseRev` no coincide (por ejemplo, cambios desde el PC y el móvil a la vez), responde `409` con el estado actual. La app combina los cambios lugar por lugar y reintenta.

## 7. Interfaz (ver el lienzo de diseño)
- Estilo "cuaderno de campo": fondo papel `#F4F1EA`, tinta `#1B1F24` y un acento por viaje (`meta.theme.accent`).
- **Escritorio:**
  - Cabecera: Día 1…N, **Sin asignar** (con contador), Cine y Series, Consejos y el buscador.
  - Columna izquierda: alojamiento, progreso, filtros y tarjetas.
  - Derecha: mapa con el panel de capas.
- **Móvil:** pestañas Lista Ruta / Mapa / Consejos.
- **Tarjeta de lugar:** casilla de visitado (tachado), modo del tramo (se puede cambiar), etiquetas de cine, *Mover a…* (Día 1…N / Sin asignar), ↑ ↓, *Abrir en Google Maps* y Notas.
- **Vista Sin asignar:** agrupada por zona, con la marca "pospuesto del Día N" y el botón *Asignar a día*.
- **Vista Cine y Series:** agrupada por título. Cada lugar muestra en qué día está o "Sin asignar".
- **Login:** una pantalla con el nombre del sitio, usuario, contraseña, "Recordarme 30 días" y "¿Has olvidado la contraseña?".
- Los usuarios lectores ven la misma web sin casillas ni botones de mover.

## 8. Paso de la guía de NYC a `trip.json`
- Días 1–7 → `days` + `places` con orden y modo de cada tramo. Ferry DUMBO→Williamsburg, teleférico de Roosevelt Island y ferry de Staten Island como `ferry_cablecar`; PATH a Jersey City como `transit`.
- Guía de cine y series → `media` y sus localizaciones. Las que ya están en un día se enlazan a ese lugar; las demás van a Sin asignar (`day: null`).
- Consejos → agrupados por tema y sin repetir.
- **Coordenadas: todas `null`**; las rellenas tú. Alojamiento y fechas con marcadores para rellenar.
- Datos contradictorios en la guía (MetroCard de $33 o OMNY de $34; propinas del 18–25 % o del 20–25 %): se deja el más reciente y se anota el otro.

## 9. Despliegue en dos servidores

El mismo código sirve para los dos sitios. Solo cambia dónde están los datos.

### Servidor propio con Docker (detrás de un proxy inverso)
```text
Dockerfile                # php:8.4-apache + GD, mod_rewrite y mod_remoteip; copia web/ en la imagen
docker/apache.conf        # IP real desde X-Forwarded-For (solo de redes privadas) y registro con %a
docker-compose.yml        # contenedor "cuaderno", sin puertos; ./privado → /data; secreto cuaderno_env
```
- `TRIP_DATA_DIR=/data` (en el `Dockerfile`). Apache atiende con el usuario 1000: `privado/` debe ser suyo.
- HTTPS en el proxy inverso: el dominio → `cuaderno:80` en la misma red de Docker, Let's Encrypt.
- Registros (peticiones con la IP real, errores y `[cuaderno]` de seguridad): `docker logs cuaderno`.
- Copia de seguridad: basta con copiar la carpeta `privado/` del servidor.

### Hosting compartido (Apache con PHP)
- Se sube por FTP/SFTP el contenido de `web/` y la carpeta `privado/` (con su `.htaccess`) dentro de `public_html`.
- PHP 8.x, que se elige en el panel del hosting. HTTPS con el certificado SSL incluido en el panel.
- Sin configurar nada: si el contenido de `web/` va en `public_html/viajes/`, los datos van en `public_html/privado/` (junto a la carpeta de la web), protegidos por su `.htaccess`.
- La cuenta SMTP va en `privado/correo.env`. Después de subirlo, comprobar que `…/privado/acceso.json` devuelve 403.

### Sincronizar los dos
Cada servidor tiene su propio `state.json` (lo que marcas en uno no aparece en el otro).
Se recomienda usar uno como principal durante el viaje y el otro como copia o escaparate.

## 10. Editor del viaje en la web (vista PC, solo rol editor)

> **Cómo quedó al hacerlo (paso 3).** Cambios respecto a este diseño: el editor se organiza por
> cosas (Datos generales con días y alojamiento; Lugares con una ficha completa por lugar, coordenadas incluidas;
> Historial); el día de un lugar se elige en su ficha; las etiquetas quedan aplazadas; sin JSON en
> bruto ni subida de fotos; historial de 100 copias. Consejos y Películas y series: una sección
> con la lista (temas o títulos) y una ficha por elemento.

Objetivo: no tener que tocar `trip.json` con un editor de texto. Es la fase 4 (ver §11).

**Se edita con formularios:**
| Sección | Qué se puede hacer |
|---|---|
| Datos generales | título, destino, fecha de inicio, zona horaria, moneda, color de acento, centro del mapa |
| Alojamiento | nombre, dirección, coordenadas |
| Días | añadir, quitar (sus lugares van a Sin asignar), renombrar, cambiar color, reordenar |
| Lugares | crear, editar y borrar: nombre, zona, dirección, descripción, consejos, avisos, películas y series, modo de llegada |
| Películas y Series | lista de títulos con su etiqueta; se enlazan a lugares desde la ficha del lugar |
| Consejos | bloques por tema y sus puntos: añadir, editar, reordenar |
| Etiquetas y modos de transporte | nombre, color e icono |

**Coordenadas sin teclear números**, que es lo que más tiempo te ahorrará:
- Pulsar en el mapa o arrastrar el pin del lugar.
- Pegar el texto que da Google Maps al copiar un punto (`40.7527, -73.9772`).
- Pegar un enlace de Google Maps: se extraen las coordenadas de la URL.
- Una lista "Lugares sin coordenadas", para ir rellenándolos uno detrás de otro.

**Reglas para que no choque con `state.json`:**
- Todo el plan está en `trip.json`: el editor y la vista normal (*Mover a…*, ↑ ↓, cómo se llega) escriben ahí.
  `state.json` solo guarda lo visitado y los días cerrados. Así nunca hay dos sitios que digan cosas distintas sobre un lugar.
- Un lugar nuevo se crea en Sin asignar o en el día que elijas.
- Al borrar un lugar o un día se pide confirmación.

**Guardado seguro:**
- `POST api/trip.php` (solo editor) valida la estructura antes de escribir.
- Antes de cada guardado copia el anterior en `privado/trips/<id>/historial/trip-AAAAMMDD-HHMMSS.json` (guarda los últimos 20).
- Hay un botón *Restaurar versión anterior*.
- Usa la misma comprobación de conflictos que `state.json`, con su propio `rev`.

**Extras baratos:**
- *Ver/editar JSON* en bruto, con validación, para lo que no tenga formulario.
- *Nuevo viaje*: crea `privado/trips/<id>/` a partir de una plantilla vacía, o duplicando uno existente sin el estado.

**Archivos que añade:** `js/editor.js` (formularios y lógica del editor), `api/trip.php` (pasa a aceptar también POST)
y `api/trips.php` (crear y duplicar viajes).

## 11. Fases
1. **Datos:** `trip.json` de NYC sacado de la guía (coordenadas vacías) + `acceso.json` de ejemplo.
2. **Servidor:** login, sesiones, recuperación por correo, `trip.php` y `state.php`, Docker + `.htaccess` del hosting y `tools/check.php`.
3. **Web de consulta:** días, Sin asignar, Cine y Series, Consejos, mapa con líneas automáticas, móvil y modo sin conexión.
4. **Editor del viaje:** formularios, coordenadas desde el mapa, historial de versiones y *Nuevo viaje*.
5. **Pruebas en campo:** móvil, sin conexión, sincronización entre PC y móvil, y los dos servidores.
