# Cuaderno de viaje — CLAUDE.md

Web para llevar el itinerario de un viaje (primero NYC, después cualquier otro). **El código es genérico:
todo lo propio de un viaje está en JSON** (`privado/trips/<id>/trip.json`).

- Diseño completo y decisiones: `DISENO.md` (fuente de verdad del *qué*).
- Este archivo: hoja de ruta, estado actual, *cómo* está hecho y *por qué*.
- Especificación original: `documentos-origen/especificacion-original.md` (su punto 6 está sustituido por `DISENO.md`).
- Datos de origen de NYC: `documentos-origen/guia-nueva-york-notebooklm.md` (sin revisar por el usuario; puede tener errores).

## Forma de trabajar (pedida por el usuario)
- Código limpio, ligero y escalable (pautas Karpathy): lo mínimo que resuelve lo pedido, sin funciones especulativas.
- **Archivos pequeños y con una sola responsabilidad**, para poder arreglar algo sin leer un archivo enorme. Objetivo: ≤ ~150 líneas por archivo.
- Sin *build steps*: HTML + CSS + JS (módulos ES) + PHP. Se despliega copiando archivos.
- Se avanza por **subpasos**, y cada uno se revisa con el usuario antes de pasar al siguiente.
- Actualizar este archivo al terminar cada subpaso.
- Comentarios del código y textos de la interfaz en español.

## Hoja de ruta
| Paso | Qué | Estado |
|---|---|---|
| 1 | `trip.json` de NYC sacado de la guía (coordenadas vacías, las rellena el usuario) | ✅ hecho |
| 2a | Web de consulta (frontend) con los datos del JSON | ✅ hecho |
| 2b | Servidor PHP local: `state.php` (guardar en servidor), `route.php` (líneas que siguen las calles), fotos | ✅ hecho |
| 2c | Login, sesiones, roles (editor/lector) y recuperación por correo | ✅ hecho |
| 2d | Repositorio en GitHub (sincronizar con el NAS) | ✅ hecho |
| 2e | Docker en el NAS: comprobar que todo funciona, incluida la recuperación de contraseña | ✅ (falta probar el correo por Brevo) |
| 3 | Editor del viaje en la vista PC (formularios, coordenadas desde el mapa o pegadas, historial) | ✅ hecho (3e aplazado) |
| 3a | Base: `POST trip.php` (validación, rev, historial) + vista Editar con Datos generales | ✅ hecho |
| 3b | Coordenadas: pinchar en el mapa, arrastrar el pin, pegar texto o enlace de Google Maps (ahora dentro de cada ficha) | ✅ hecho |
| 3c | Lugares: cada lugar en una ficha completa (con sus coordenadas); crear con +, cambiar y borrar. Alojamiento en Datos generales | ✅ hecho |
| 3d | Días: número, títulos e intercambio (↑ ↓) en Datos generales; día de cada lugar en su ficha; zonas sin erratas | ✅ hecho, pendiente de revisión |
| 3e | Películas y series, consejos, etiquetas y modos de transporte | ⏸ aplazado hasta preparar otro viaje |
| 3f | Fotos: enlace de internet en la ficha o copiarlas a `fotos/` con el nombre que indica la ficha | ✅ resuelto sin subida desde la web |
| 3g | Historial (100 versiones) con Restaurar + Nuevo viaje vacío (el JSON en bruto en la web, descartado) | ✅ hecho |
| 4 | Preparar el viaje: pruebas en campo y precauciones del NAS (ver abajo) | ⏳ |
| — | Despliegue en 1and1/IONOS | ⏸ descartado por ahora: se queda en el NAS (código preparado por si hace falta) |

**Paso 4 · antes de salir de viaje** (decidido con el usuario el 2026-12-10):
1. Abrir la web en todos los móviles que se vayan a usar, entrar y recorrer todos los días: se guardan el viaje, las
   rutas y las fotos vistas, para que funcione aunque el NAS se caiga.
2. QNAP: encenderse solo tras un corte de luz (Panel de control → Energía → Restaurar energía). El contenedor ya
   vuelve solo (`restart: unless-stopped`).
3. Aviso si la web deja de responder (p. ej. UptimeRobot, gratis).
4. Backup automático de `privado/` (`trip.json`, `state.json`, `historial/`, `fotos/`): Hyper Backup o tarea programada.
5. Comprobar IP fija o DDNS en el router.
6. Probar el correo de recuperación por Brevo.

*Por qué el NAS y no IONOS:* con el NAS caído la web sigue funcionando en los móviles donde ya se abrió (viaje, mapa,
rutas calculadas, tachar y mover: los cambios esperan en cola); solo se pierde la sincronización entre dispositivos,
entrar desde uno nuevo, rutas nuevas y fotos no vistas. A cambio, el NAS da backups a su manera, Docker y libertad para
cambiar cosas. IONOS queda como plan B: se despliega copiando archivos (probado en Apache en subcarpeta), pero no hay
forma automática de sincronizar los datos entre los dos servidores.

## Estructura
```text
web/                      # lo público (raíz web)
├── index.html            # esqueleto: cabecera, lista, mapa, pestañas del móvil
├── login.html            # entrar y "¿Has olvidado la contraseña?" (js/login.js, css/login.css)
├── robots.txt            # que no la indexen
├── favicon.svg, apple-touch-icon.png   # icono: mapa abierto con ruta y pin (el PNG, para la pantalla de inicio del móvil)
├── .htaccess             # direcciones bonitas (Apache): /nyc-2026/… se sirve como …?trip=nyc-2026
├── api/
│   ├── _auth.php         # sesión, roles, límite de intentos, cabecera anti-CSRF
│   ├── _mail.php         # envío por SMTP de Brevo; cuenta en el secreto cuaderno_env o privado/correo.env
│   ├── login.php, logout.php
│   ├── recover.php       # enlace de acceso de un solo uso → siempre a mail.recoveryTo
│   ├── magic.php         # abre la sesión con ese enlace (pide pulsar "Entrar")
│   ├── _lib.php          # comunes: carpeta de datos (TRIP_DATA_DIR), viaje pedido, JSON, límites
│   ├── trip.php          # GET el viaje (_tripread.php); POST (editor) para guardarlo
│   ├── _tripread.php     # el viaje como lo recibe la web: trip.json + fotos encontradas por nombre + usuario + viajes
│   ├── _tripsave.php     # guardar el viaje (rev, 409, validación, días numerados) y su historial/ (100 copias)
│   ├── plan.php          # POST cambios del plan desde la vista del viaje (día, orden, modo) → trip.json (editor)
│   ├── _plan.php         # aplicar esos cambios + paso único de lo que versiones anteriores dejaban en state.json
│   ├── history.php       # GET versiones anteriores; POST restaurar una (editor)
│   ├── trips.php         # POST crear un viaje vacío y añadirlo a trips/index.json (editor)
│   ├── _tripcheck.php    # validación del viaje antes de guardarlo desde el editor
│   ├── state.php         # GET/POST state.json (visitados y días cerrados) con rev (409 si otro guardó antes), flock y .bak
│   ├── route.php         # tramos por calles (routing.openstreetmap.de) o en metro/bus (Transitous) → routes.json
│   └── photo.php         # miniaturas (400/1200 px) con GD, guardadas en fotos/.cache
├── css/
│   ├── base.css          # variables, tipografía, botones, chips
│   ├── layout.css        # cabecera, columnas, móvil
│   ├── cards.css         # tarjetas, alojamiento, notas, consejos
│   ├── map.css           # pines, panel de capas, ficha inferior
│   └── editor.css        # vista Editar y formularios
├── js/
│   ├── main.js           # arranque y rutas (#/dia/N, #/sin-asignar, #/cine, #/consejos)
│   ├── api.js            # peticiones al servidor (solo transporte) + caché local del viaje
│   ├── sync.js           # guardado del estado: copia local, cola sin conexión, combinación si hay 409
│   ├── plan.js           # guardado del plan desde la vista del viaje: cola sin conexión → plan.php → trip.json
│   ├── store.js          # datos combinados (trip + state), estado de pantalla (ui) y acciones
│   ├── dom.js            # h() para crear elementos, búsqueda sin acentos, enlace a Google Maps
│   ├── views/            # una vista por archivo: header, day, unassigned, media, advice, search,
│   │                     # placeCard (tarjeta), parts (piezas compartidas), trips (pantalla "Viajes")
│   ├── map/              # map (Leaflet), icons, routes (líneas), legend (capas), sheet (ficha)
│   └── editor/           # editor (vista #/editar y sus secciones), save (guardar el viaje), general (datos generales),
│                         # places (lista de lugares), placeForm (ficha de un lugar), coordField (campo de coordenadas),
│                         # parseCoords (leer lo que se pega de Google Maps), daysField (días), history (historial),
│                         # mediaField (películas y series de la ficha)
│                         # y fields (piezas comunes)
└── vendor/leaflet/       # Leaflet 1.9.4 copiado en local (funciona sin conexión)
privado/                  # datos (fuera de la web en Docker; bloqueado con .htaccess en IONOS)
├── acceso.example.json   # plantilla de usuarios y correo (el real, acceso.json, no va a git)
└── trips/index.json, trips/nyc-2026/trip.json
documentos-origen/        # especificación original, guía de NYC (NotebookLM) e imagen de referencia del estilo
tools/hash-password.php   # cifra una contraseña para acceso.json (php tools/hash-password.php)
Dockerfile, docker/apache.conf, docker-compose.yml   # contenedor para el NAS (ver "Despliegue en el NAS")
correo.env.ejemplo        # plantilla de la cuenta SMTP (el real, correo.env, no va a git)
```

## Cómo está hecho (y por qué)
- **Flujo de datos:** `main.js` carga el viaje → `store.init()` lo combina con el estado guardado → cada acción
  (`toggleDone`, `moveTo`, `moveStep`, `setMode`, `closeDay`) guarda y llama a `emit()` → `render()` repinta
  la cabecera, la lista y el mapa. *Por qué:* un solo camino para los cambios, sin frameworks.
- **Se repinta entero** (lista y mapa) en cada cambio. *Por qué:* con menos de 100 lugares es instantáneo y evita
  sincronizar trozos de la pantalla. El buscador se monta una sola vez para no perder el foco al escribir.
- **`h()` en lugar de `innerHTML`:** el texto de los datos nunca se interpreta como HTML (evita inyecciones).
  Los iconos del mapa usan HTML, pero solo con números, colores validados e iniciales saneadas.
- **Cada lugar está en un solo sitio:** un día (`day: N`) o Sin asignar (`day: null`). Películas y Series son
  etiquetas (`tags`), no categorías: se deducen de `media` del lugar.
- **`trip.json` es el viaje entero** (regla del usuario): ningún otro archivo puede tener el plan más al día.
  `state.json` guarda solo el estado del viaje en marcha: qué lugares se han visitado (`done`) y qué días se han cerrado
  (`closedDays`). El día, el orden, el modo de llegada y "pospuesto del Día N" de cada lugar están en `trip.json`
  (ver `DISENO.md` §4). `state.php` descarta cualquier otra cosa (por si un navegador tiene la versión anterior).
- **Plan desde la vista del viaje (plan.js):** "Mover a…", ↑ ↓, el modo de llegada y cerrar día cambian el viaje en
  `store` y se envían al momento a `plan.php` **solo los campos cambiados de cada lugar**, que el servidor aplica sobre
  su `trip.json` (sin `baseRev`: dos dispositivos no chocan, gana el último) y responde con el viaje entero. Sin red,
  esperan en la cola `cuaderno:plan:<viaje>` (se aplican encima del viaje para verlos) y se envían con `online` o al
  recargar. El servidor se salta valores que no valen (un día quitado) y deja cada día numerado 1, 2, 3…
  (`renumberDays`, también al guardar desde el editor). Historial: como mucho una copia cada 10 minutos, para que una
  tanda de ↑ ↓ no gaste las 100. *Por qué no el viaje entero con `baseRev`:* el segundo dispositivo tendría que repetir
  el cambio, y sin red no se podría mover nada. Consecuencia: si el PC tiene el editor abierto y desde el móvil se
  mueve algo, al guardar en el PC sale el aviso de "otro editor guardó antes".
- **Paso único (`migratePlan`):** al abrir un viaje cuyo `state.json` aún tiene plan (versiones anteriores), `trip.php`
  lo pasa a `trip.json` (con copia en el historial) y deja en `state.json` solo `done`.
- **Guardado (sync.js):** cada acción de `store` apunta los ids tocados → `sync.save()` guarda copia local, añade los
  ids a la cola `pendientes` y envía el estado entero con `baseRev`. Si el servidor responde 409, se combina: base del
  servidor + lo pendiente de aquí, y se reintenta. Sin red, la cola espera al evento `online` o a la siguiente carga.
  Aviso abajo: "N cambios sin guardar en el servidor" (suma el estado y el plan pendientes). *Por qué:* sencillo, sin
  WebSockets, funciona en 1and1.
- **Días que ya han pasado:** con `meta.startDate`, al abrir la web (solo un editor: cambia el plan) los lugares no
  tachados de esos días pasan a Sin asignar (`postponedFrom`, en `trip.json`). Sin fecha, botón "Cerrar día".
- **Mapa:** fondo de OpenStreetMap; con `map.tiles: "osm-light"` se aclara con un filtro CSS (`.tiles-light`). CARTO se descartó: ahora pide clave. Las líneas siguen las calles: `routes.js` pide al
  servidor los tramos que faltan (de 8 en 8; 1 s entre llamadas al servicio gratuito), los suaviza (Chaikin) y los guarda
  también en el navegador. Mientras faltan, recta tenue. Ferry/teleférico (`routing: none`): recta o `path`.
- **Móvil:** por debajo de 900 px se ve una sola columna; las pestañas inferiores (Lista / Mapa / Consejos)
  cambian `body[data-pane]`. Pulsar el nombre de un lugar con coordenadas abre el mapa centrado en él.
- **Cada vista enciende su capa en el mapa:** un día → ese día; Sin asignar → puntos grises; Películas y Series → sus
  etiquetas. El mapa se encuadra al cambiar de vista, y en el móvil cuando se abre la pestaña Mapa.
- **Cada lugar sale una sola vez en el mapa**, con esta prioridad: día visible (círculo numerado) → etiqueta visible
  (cuadrado con inicial) → Sin asignar (rombo turquesa, `--unassigned`). Antes era un punto gris y se confundía con el fondo.

- **Login (2c):** todo `api/*` (salvo login/recover/magic) exige sesión; sin ella responde 401 y `api.js` manda a
  `login.html?next=…`. Usuarios en `privado/acceso.json` (contraseñas con bcrypt), se releen en cada petición: quitar un
  usuario lo echa al momento. Roles: `editor` cambia el estado; `lector` solo ve (la interfaz oculta casillas y botones,
  y `state.php` responde 403). Los POST exigen la cabecera `X-Requested-With: cuaderno` (otra web no puede ponerla → CSRF).
  5 fallos por usuario+IP → 15 min de bloqueo. *Por qué no se envía la contraseña:* habría que guardarla en claro; en su
  lugar va un enlace de un solo uso (30 min, guardado como sha256 en `tokens.json`) a `mail.recoveryTo` (tu correo personal). El enlace se
  escribe con `siteUrl`, no con la cabecera Host (que se puede falsear). "Salir" borra también la caché local.
- **Registro de seguridad:** `audit()` (`_auth.php`) escribe con `error_log` una línea `[cuaderno] <suceso> user=… ip=…`
  por cada login-ok, login-fallido, login-fallido-y-bloqueado, login-bloqueado, logout, recuperacion-enviada /
  -limite / -usuario-desconocido, enlace-usado y enlace-invalido. Sale en la terminal de `php -S`, en `docker logs` y en los
  registros de IONOS. Nunca se escriben contraseñas ni enlaces; el usuario se sanea porque viene del formulario.
  Detrás del proxy la IP real la pone `mod_remoteip` (ver "Despliegue en el NAS").

- **Direcciones bonitas:** `/nyc-2026/css/base.css` → `css/base.css?trip=nyc-2026` (todo, incluida la API, recibe el
  viaje por la dirección). *Por qué así:* la web usa rutas relativas, así que no hay que tocar el código y funciona en una
  subcarpeta (IONOS). La copia local del viaje se guarda por la ruta de la página; el botón "Viajes" enlaza a `../<id>/`
  si se está en una dirección bonita. `php -S` no lee `.htaccess`: en local se usa `?trip=`.
- **Editor (3):** vista `#/editar/<sección>`, solo para el rol editor y solo en el PC (el botón "Editar" se oculta por
  debajo de 900 px). Cada sección cambia una copia del viaje y `editor/save.js` la envía entera (`POST trip.php` con
  `baseRev`); después vuelve a cargar el viaje del servidor y `store.setTrip()` repinta todo. *Por qué entero:* el viaje
  pesa ~60 KB y así hay un solo camino de guardado. `trip.php` valida (`_tripcheck.php`: estructura, ids únicos,
  referencias, coordenadas; los campos de más se aceptan), guarda el anterior en `historial/trip-AAAAMMDD-HHMMSS-r<rev>.json`
  (las últimas 100) y sube `rev` (dentro de `trip.json`). Si otro editor guardó antes (409) no se combina: se carga su
  versión y se avisa para repetir el cambio (*por qué:* editar a la vez desde dos sitios será raro). Mientras el viaje
  no cambie, la vista Editar no se repinta (no borra lo escrito).
- **El editor se organiza por cosas, no por datos** (pedido por el usuario): Datos generales (con el alojamiento) y
  Lugares, donde cada lugar se edita entero en una ficha. Antes había una sección "Coordenadas" aparte: descartada.
- **Coordenadas (`coordField.js`):** campo de la ficha que se rellena pinchando en el mapa (cursor de cruz), arrastrando
  el pin rojo o pegando lo de Google Maps (texto `lat, lng`, enlace con `!3d…!4d…` = el sitio exacto, o `@lat,lng` =
  centro de la vista; los enlaces cortos no llevan coordenadas). No guarda: se guarda con el botón de la ficha. El mapa
  sabe de esto solo por `map.setPicker(fn)` y `store.ui.pin`; `editor.js` los quita al pintar una vista nueva y el campo
  los vuelve a poner (solo hay un campo visible a la vez).
- **Lugares (3c):** el id se crea del nombre al crear el lugar (sin acentos, con `-2` si ya existe) y no se cambia
  después, porque es el nombre de su foto. Un lugar nuevo empieza en Sin asignar o al final del día elegido (`day`/`order`
  en `trip.json`). Al cambiarle el día en la ficha va al final del nuevo y pierde "pospuesto"; el servidor vuelve a
  numerar el día que deja (también al borrar un lugar).
- **Días (3d):** en Datos generales, "Número de días" + título de cada uno + ↑ ↓ para intercambiar un día con el de al
  lado con todos sus lugares (las fechas van con la posición, no con el contenido). `daysField.read()` da `moves`
  (`{ díaAntes: díaAhora }`; un día quitado no está) y se aplica al guardar en `trip.json` (día de cada lugar y
  "pospuesto del Día N") y con `store.remapDays(moves)` a los días cerrados de `state.json`. Al quitar días con lugares se avisa ("Vas a quitar el Día 7. Sus 8 lugares pasarán a Sin asignar").
- **Zonas:** al escribir salen las ya usadas (`datalist`). Al guardar, si coincide con una salvo mayúsculas o acentos
  se usa la que ya había; si es nueva, se pregunta (evita "Midton" junto a "Midtown").
- **Historial (3g):** Editar → Historial lista las copias ("Antes del cambio del …", hora del navegador: el servidor manda
  la fecha con su desfase). Restaurar = guardar esa copia como versión nueva (`history.php` → `saveTrip`), así que se
  puede deshacer: también el día, el orden y el modo de los lugares. Solo acepta nombres del historial (nada de rutas).
  No toca `state.json` (lo visitado).
- **Nuevo viaje (3g):** en la pantalla "Viajes", "+ Nuevo viaje" (editor): título, destino e identificador (sale del
  título; nombre de la carpeta, no cambia). `trips.php` crea `trip.json` vacío (1 día, sin lugares, mapa del mundo) y lo
  añade a `index.json`. Si el usuario tiene lista `trips` en `acceso.json`, hay que añadirle el viaje a mano.
- **Películas y series en la ficha (`mediaField.js`):** se escribe el título y salen los que existen (`datalist`). Si
  no existe, aparece el desplegable de tipo (las etiquetas del viaje) y se crea al guardar, tras preguntar y sugerir
  parecidos ("¿querías decir «Spider-Man (saga)»?"). Al comparar dan igual mayúsculas, acentos, espacios y signos.
  El campo sale siempre: el tipo ofrece las etiquetas del viaje y, si faltan, Películas y Series, que se añaden al
  viaje al guardar el primer título de ese tipo (así un viaje nuevo, sin etiquetas, también puede tenerlos). Provisional
  hasta el siguiente viaje (3e).
- **Sin viaje que abrir** (no queda ninguno, o el pedido se borró): `trip.php` responde 404 con `missing`, los viajes
  que existen (`visibleTrips`: los de `index.json` cuya carpeta existe) y el pedido; la web muestra la pantalla "Viajes"
  sin "Volver", con aviso y "Salir", y al editor el formulario de viaje nuevo ya abierto si no hay ninguno. La copia del
  navegador solo se usa sin conexión (si no, se vería un viaje borrado). Al crear, si el viaje por defecto de
  `index.json` no existe, pasa a serlo el nuevo.
- **Lo especial de cada viaje** (películas y series en NYC; anime y manga, historia… en otros) ya son etiquetas (`tags`)
  del `trip.json`: la pestaña y el mapa salen de ellas. Quedan fijos 4 textos con "película" (ficha del lugar y
  buscador). Crear y renombrar etiquetas desde la web se decidirá con el siguiente viaje (3e aplazado).
- **Caché:** `web/.htaccess` pone `Cache-Control: no-cache` al HTML, JS y CSS (el navegador pregunta y recibe 304 si no
  cambió). *Por qué:* tras actualizar, la caché del navegador o del proxy servía el JS viejo. En el proxy (NPM), sin
  "Cache Assets".
- **El `trip.json` bueno es el del servidor** desde que se edita en la web: para probar en local con datos al día, traer
  antes la copia del NAS.

## Despliegue en el NAS (Docker detrás de un proxy inverso)
Igual que el proyecto `operaciones`: contenedor `cuaderno` sin puertos, el proxy llega por la red de Docker.
Dominio, NAS y usuarios reales: solo en la memoria local de Claude y en `privado/` (no en este repositorio público).
Pasos completos (imagen, permisos, stack de Portainer): `README.md` §5. En resumen:
1. `git clone` en el NAS y `docker build -t cuaderno:local .` (Portainer no compila: el stack usa la imagen ya hecha,
   con `pull_policy: never`; sin `-t` la imagen queda sin nombre y sale "pull access denied for cuaderno").
2. `privado/` (`siteUrl` público, `mail.devLog: false`) en la carpeta de volúmenes y `correo.env` en la de secretos,
   con `chown -R 1000:1000`, carpetas 700, archivos 600 y `correo.env` 400. `git clone` no trae los datos: se copian a
   mano (sin `sesiones/` ni demás restos de las pruebas); con la carpeta vacía, `trip.php` responde 500.
3. Stack con rutas absolutas y la red del proxy (externa). En el proxy: el dominio → `cuaderno`, puerto 80, HTTPS.
4. Actualizar: `git pull && docker build -t cuaderno:local .` y recrear el stack. Registros: `docker logs cuaderno`.
*Por qué así:* la cuenta SMTP va como secreto (no queda en la imagen ni en `docker inspect`); la IP real del visitante la
pone `mod_remoteip` desde `X-Forwarded-For` (solo si viene de una red privada), así el bloqueo por intentos funciona.

## Desarrollo local
- Revisión visual: Playwright (Chromium sin ventana) con capturas de escritorio y móvil. Instalado fuera del proyecto,
  en un venv: `~/herramientas/playwright/bin/python script.py` (los scripts de prueba, en la carpeta temporal de la sesión).
  Actualizar: `~/herramientas/playwright/bin/pip install -U playwright` y `…/bin/python -m playwright install chromium`.
- PHP 8.4 instalado en WSL. Servidor de pruebas: `cd web && PHP_CLI_SERVER_WORKERS=4 php -S 127.0.0.1:8080` → http://localhost:8080
  (con varios procesos: si no, mientras `route.php` calcula rutas, las fotos y demás peticiones esperan).
- Con otros datos: `TRIP_DATA_DIR=/ruta/a/datos php -S 127.0.0.1:8081` (`trip.php` lee esa variable).
- Prueba con Apache (como IONOS, web en subcarpeta): contenedor `php:8.4-apache` con `a2enmod rewrite`, `web/` montada en
  `/var/www/html/viajes` y los datos en `/var/www/html/privado` (su `.htaccess` da 403).
- Login local: `privado/acceso.json` (no va a git) con `siteUrl: http://localhost:8080` y `mail.devLog: true`
  (para enviar de verdad desde local: `privado/correo.env` y `devLog: false`)
  → los correos de recuperación se escriben en `privado/correo-dev.log` en lugar de enviarse.
- **Cambiar una contraseña o añadir un usuario:**
  1. Desde la carpeta del proyecto: `php tools/hash-password.php` → escribe la contraseña (no se ve; mínimo 8 caracteres).
  2. Copia el texto que empieza por `$2y$` en `passwordHash` del usuario en `privado/acceso.json`
     (usuario nuevo: añade `{ "user": "…", "passwordHash": "…", "role": "editor" | "lector", "trips": ["nyc-2026"] }`).
  3. Sube ese `acceso.json` al servidor (en Docker, a la carpeta de datos montada). Vale al momento, sin reiniciar nada.
  Borrar un usuario del archivo lo echa en su siguiente petición.
- Estado (visitados y días cerrados) en `privado/trips/<id>/state.json` (+ `.bak`); rutas en `routes.json` (se puede borrar: se recalcula).

## Registro
- **2026-12-07** · Diseño (`DISENO.md` + lienzo de pantallas) aprobado por partes. Decisiones: motor genérico +
  JSON por viaje, `trip.json`/`state.json` separados, Sin asignar como único "hogar" sin día, líneas automáticas
  que siguen las calles (OSM, guardadas en `routes.json`), Google Maps solo para el botón de navegar, fotos por
  nombre (`fotos/<id-del-lugar>.jpg`), login con roles y recuperación por enlace a `mail.recoveryTo` (tu correo personal).
- **2026-12-07** · Paso 1: `trip.json` de NYC (72 lugares, 52 títulos, 52 consejos en 11 temas).
- **2026-12-07** · Paso 2a: web de consulta escrita (≈900 líneas en 19 archivos). Revisada con capturas: corregidos el fondo
  (CARTO pedía clave → OSM aclarado), el panel de capas, el encuadre al cambiar de vista, las capas por vista y la pestaña
  inferior activa. Pendiente de revisión por el usuario.
- **2026-12-07** · Buscador plegado tras una lupa (pedido por el usuario): se despliega al pulsarla y, al cerrarla o
  cambiar de vista, se borra la búsqueda. En el móvil la cabecera queda en dos filas (título + lupa, días).
- **2026-12-07** · Corregido: números de parada repetidos. "Pasar a Sin Asignar" dejaba huecos (2, 4, 5) y el lugar que
  entraba recibía un número existente. Ahora `store.renumber()` deja el día numerado 1…N tras cada mover o cerrar día.
  Sin asignar → rombo turquesa en el mapa.
- **2026-12-07** · "Pasar a Sin Asignar" se puede usar varias veces: sale siempre que el día tenga lugares sin tachar.
  `closedDays` solo evita que el cierre automático repita un día.
- **2026-12-07** · Paso 2b: `state.php` (rev + 409 + flock + .bak), `sync.js` (cola sin conexión y combinación),
  `route.php` + `routes.js` (líneas por calles, suavizadas, guardadas), fotos por nombre con miniaturas. Probado con
  dos navegadores a la vez, sin conexión y con fotos de prueba. Pendiente de revisión por el usuario.
- **2026-12-07** · Paso 2b revisado por el usuario (los datos quedan guardados).
- **2026-12-07** · Paso 2c: login, sesiones de 30 días, roles editor/lector, bloqueo por intentos, recuperación por enlace
  (SMTP IONOS o `correo-dev.log`). Probado con curl y Playwright: 401 → login → vuelve a la página, contraseña mala,
  bloqueo al 6.º intento, lector sin controles y 403 al guardar, salir borra la caché, enlace válido/gastado/caducado,
  máximo 3 correos por hora. Añadido `audit()` (registro de seguridad, probado). Pendiente de revisión por el usuario.
- **2026-12-07** · Líneas: el color sigue siendo el del día; el transporte se distingue por la forma (a pie = puntos
  `dash "1 8"`, metro = continua gorda, ferry = rayas). Decidido: metro por Transitous si se puede, si no recta.
- **2026-12-07** · Botón "Viajes" en la cabecera: pantalla completa con los viajes de `trips/index.json` que puede ver el
  usuario (`trip.php` los manda en `trips`), el abierto marcado; "← Volver" o Esc la cierra. Un solo subdominio para
  todos los viajes (`?trip=<id>`), decidido con el usuario.
- **2026-12-07** · Direcciones bonitas (`web/.htaccess`). Probado en Apache con la web en subcarpeta: `/viajes/japon-2027/`
  → login → vuelve al viaje, cambio a `../nyc-2026/`, recuperación con el viaje correcto, `privado/` → 403.
  Decidido: el repositorio de GitHub será público (licencia MIT) para poder usar Transitous.
- **2026-12-07** · Paso 2d: repositorio git → https://github.com/erikcrane/cuaderno-de-viaje. En GitHub (público, MIT) **solo el código**: `documentos-origen/` y todo
  `privado/` salvo `.htaccess` y `acceso.example.json` quedan fuera (`.gitignore`). *Por qué:* el usuario no quiere repos
  privados en GitHub; los datos se copian a mano hasta tener un servidor git propio. Correos reales sustituidos por
  genéricos en la documentación (los de verdad solo en `acceso.json`).
- **2026-12-07** · Metro por su trayecto real: modo `routing: "transit"` → `route.php` pide a Transitous (api v6 /plan,
  mañana 10:00 hora del viaje), une el dibujo de cada etapa (polyline, precisión según respuesta). Sin itinerario → ruta
  a pie de Transitous (`direct`) o `[]` = recta guardada (p. ej. China). Créditos de Transitous en el mapa y el README.
  Probado: hotel LIC → Times Square va por la línea 7; tramo corto → a pie; sin datos → recta. Pendiente de revisión.
- **2026-12-08** · Metro: cada etapa del trayecto de Transitous se guarda aparte (`{walk, points}`) y lo que se hace
  andando (hasta la estación, transbordos, hasta el destino) se pinta de puntos como "a pie". Las etapas vacías (transbordo
  en la misma estación) se saltan. Encuadre del mapa sin animación (a veces se quedaba a medias).
- **2026-12-08** · Paso 2e (preparado): `Dockerfile` (php:8.4-apache, GD, rewrite, remoteip, Apache con usuario 1000),
  `docker-compose.yml` como el de `operaciones` (sin puertos, red del proxy, secreto `cuaderno_env`, `./privado` → `/data`).
  Correo por Brevo: la cuenta SMTP sale de `acceso.json` y va al secreto (`correo.env`); en `acceso.json` queda
  `mail.from.<viaje>`. Probado en local con compose: IP real desde X-Forwarded-For en los dos registros, cookie Secure,
  guardar estado, miniaturas, Transitous, el secreto se lee. Falta: probar en el NAS el envío real por Brevo.
- **2026-12-08** · NAS: la imagen fallaba al compilar GD con "Cannot change mode … Bad address" (Debian trixie usa
  `fchmodat2`, que el Docker antiguo del NAS bloquea). Imagen fijada a `php:8.4-apache-bookworm`.
- **2026-12-08** · Despliegue con Portainer: la imagen se compila a mano (`docker build -t cuaderno:local .`) y el stack
  la usa con `pull_policy: never`. Pasos, permisos (1000:1000, 700/600/400) y stack de ejemplo en `README.md` §5.
- **2026-12-08** · `umask 077` en Apache (`Dockerfile`): lo que crea la web en `/data` sale 600/700, solo para el
  usuario 1000 (probado). README §5: qué copiar a la carpeta de datos, el 500 si está vacía, y por qué esos permisos bastan.
- **2026-12-08** · Paso 3 dividido en subpasos 3a–3g (las fotos desde la web, por decidir). Coordenadas de NYC: se
  rellenarán con el editor (3b), no con Nominatim.
- **2026-12-08** · 3a: `POST trip.php` (solo editor, valida, 409 con `rev`, historial de 20, hasta 2 MB) y vista Editar
  con Datos generales (título, destino, fecha de inicio, zona horaria, moneda, color, vista inicial del mapa). Probado con
  curl (guardar, 409, lector 403, sin cabecera 403, inválido 422 con la lista de errores) y Playwright (guardar, error del
  servidor, recargar, sin botón en el móvil, lector sin acceso). Pendiente de revisión por el usuario.
- **2026-12-08** · 3a revisado por el usuario en el NAS (el problema era la caché de NPM → `Cache-Control: no-cache` en
  `.htaccess`, `mod_headers` en la imagen, y "Cache Assets" desactivado en NPM).
- **2026-12-08** · 3b: sección Coordenadas (pinchar, arrastrar el pin, pegar coordenadas o enlace de Google Maps, botón
  "Buscar en Google Maps", pasa solo al siguiente sin coordenadas, "Quitar"). Probado con Playwright (10 textos de
  ejemplo, pegar, pinchar, arrastrar, enlace corto, salir del editor). Pendiente de revisión por el usuario.
- **2026-12-08** · 3c: sección Lugares (buscador, crear, cambiar y borrar; zona con sugerencias, consejos y avisos uno
  por línea, modo de llegada, sin ubicación, foto de internet, películas y series con su escena, día inicial).
  "Colocar en el mapa" abre Coordenadas con ese lugar. Piezas de formulario comunes en `editor/fields.js`. Probado con
  Playwright.
- **2026-12-08** · Replanteado con el usuario: sin sección Coordenadas; las coordenadas van dentro de cada ficha
  (`coordField.js`: pegar, pinchar en el mapa con la cruz, arrastrar el pin) y se guardan con la ficha. La lista de
  lugares marca "sin coordenadas". Alojamiento (nombre, dirección, coordenadas) en Datos generales. Probado con
  Playwright. Pendiente de revisión por el usuario.
- **2026-12-08** · 3c revisado por el usuario ("queda genial"). Matiz pedido: bajo "Foto de internet" se indica cómo
  debe llamarse la foto para que se detecte sola (`trips/<viaje>/fotos/<id>.jpg`, `.png`/`.webp`, extras `-2`, `-3`…).
- **2026-12-08** · 3d (planteado por el usuario): número de días y sus títulos en Datos generales, desplegable "Día" en
  todas las fichas de lugar, zonas con sugerencias + corrección de mayúsculas/acentos + aviso de zona nueva. Probado con
  Playwright (7→8→6 días, cambio de día desde la ficha, zonas). Añadido después, pedido por el usuario: ↑ ↓ para
  intercambiar días y aviso más claro al quitarlos. Probado (títulos, lugares de trip.json y de state.json, tachados,
  pospuestos y días cerrados siguen a su día). Pendiente de revisión por el usuario.
- **2026-12-08** · 3d revisado por el usuario. Decidido: 3e aplazado (lo propio de cada viaje se personalizará cuando
  se prepare otro); 3f resuelto (enlace o carpeta `fotos/`); JSON en bruto en la web, descartado (mejor un editor de
  texto). 3g: Historial con Restaurar (100 copias, antes 20) y "+ Nuevo viaje". Probado con Playwright (restaurar,
  nombres de archivo raros → 404, lector 403, crear viaje, id repetido, viaje vacío funciona y se edita). Pendiente de
  revisión por el usuario.
- **2026-12-08** · Idea del usuario: en la ficha del lugar, escribir el título de una película o serie; si no existe,
  se elige su tipo y se crea al guardar. Con comparación tolerante y sugerencia de parecidos (en las pruebas, "Spider-Man"
  frente a "Spider-Man (saga)" y "Tienes un e-mail" frente a "Tienes un email"). Pendiente de revisión por el usuario.
- **2026-12-08** · Paso 3 probado por el usuario en el NAS: funciona. Pendiente para otra sesión: Playwright con `uv`
  (fuera del proyecto, sin Python en el repo) y discutir el paso 4 (IONOS y pruebas en campo).
- **2026-12-08** · Encontrado por el usuario: sin `index.json` ni carpeta del viaje salía un error. Ahora sale la
  pantalla "Viajes" para crear uno (o elegir otro si el pedido no existe). Probado sin carpeta `trips/`, con lector sin
  viajes, con un viaje pedido que no existe y en Apache con dirección bonita (`/nyc-2026/` → `../japon-2027/`).
- **2026-12-08** · Encontrado por el usuario al empezar NYC de cero: en un viaje sin etiquetas no salía el campo
  "Películas y series". Ahora sale siempre y crea las etiquetas Películas/Series al guardar el primer título de cada tipo.
- **2026-12-08** · Editar → Lugares: la lista sale en el orden de la ruta (Día 1 · 1, 2, 3…, Día 2…, Sin asignar al
  final) y cada lugar muestra su día y su número. El orden se cambia con ↑ ↓ en la vista del día (decidido: no en el editor).
- **2026-12-08** · Favicon elegido por el usuario (de 3 propuestas): mapa abierto con ruta de puntos y pin, sobre el
  amarillo de la marca. `favicon.svg` (pestaña) y `apple-touch-icon.png` de 180 px (pantalla de inicio del móvil).
- **2026-12-08** · Regla del usuario: `trip.json` es el viaje entero; `state.json` solo lo visitado y los días cerrados.
  Encontrado al cambiar el modo en la tarjeta (iba a `state.json`) y no verlo en la ficha. Ahora "Mover a…", ↑ ↓, el
  modo y cerrar día van al momento a `trip.json` (`plan.php`, solo lo cambiado, con cola sin conexión), el historial
  guarda una copia como mucho cada 10 minutos de estos cambios, el servidor numera los días, `state.php` descarta lo
  demás y `trip.php` pasa una vez a `trip.json` lo que quedara en `state.json`. El cierre automático, solo con editor.
  Probado: paso único, ↑ ↓/modo/mover y ficha (los dos sentidos), sin conexión y vuelta, dos navegadores a la vez,
  Restaurar (devuelve el orden), lector, cierre automático, intercambio de días, navegador antiguo, valores malos.
- **2026-12-10** · Decidido con el usuario: la web se queda en el NAS (IONOS descartado por ahora). El paso 4 pasa a ser
  preparar el viaje (pruebas en campo y precauciones del NAS).
- **2026-12-11** · Encontrado por el usuario: en metro las líneas salían cortadas. Transitous manda algunos transbordos a
  pie sin dibujo (andar entre andenes, hasta ~500 m) y `routes.js` los saltaba. Ahora cada etapa empieza donde acabó la
  anterior y el transbordo sin dibujo se pinta recto, a pie. Sin cambios en `routes.json` (vale lo ya guardado).
- **2026-12-11** · Pedido por el usuario: el botón "Editar" abre la sección Lugares (antes, Datos generales).
