# Cuaderno de viaje

Web ligera (móvil primero) para llevar el itinerario de un viaje: días, lugares, mapa con las rutas por las calles,
lugares visitados, películas y series rodadas allí, y consejos. Funciona sin conexión y guarda los cambios en el servidor.

El código es genérico: **cada viaje es un archivo JSON** (`privado/trips/<id>/trip.json`).
Sin *build*: HTML + CSS + JavaScript (módulos ES) + PHP 8. Mapa con Leaflet y OpenStreetMap.

- Diseño y decisiones: [`DISENO.md`](DISENO.md)
- Estado, estructura y cómo está hecho: [`CLAUDE.md`](CLAUDE.md)

## Puesta en marcha (local)
1. Crea la carpeta de datos junto a `web/`: `privado/acceso.json` (a partir de `privado/acceso.example.json`),
   `privado/trips/index.json` y `privado/trips/<id>/trip.json`. Los datos no están en este repositorio.
2. Genera la contraseña de cada usuario con `php tools/hash-password.php` y pégala en `passwordHash`.
3. `cd web && PHP_CLI_SERVER_WORKERS=4 php -S 127.0.0.1:8080` → http://localhost:8080

En Apache, `web/.htaccess` da direcciones del tipo `/<id-del-viaje>/`; los datos pueden ir en otra carpeta con la
variable de entorno `TRIP_DATA_DIR`.

## Créditos
Mapas © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright). Rutas a pie y en coche:
[routing.openstreetmap.de](https://routing.openstreetmap.de). Rutas en transporte público:
[Transitous](https://transitous.org) ([fuentes de datos](https://transitous.org/sources/)). Licencia: MIT.
