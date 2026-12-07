<?php
// Tramos del itinerario que siguen las calles (servicio de rutas de OpenStreetMap) o, en transporte público,
// el trayecto real del metro/bus (Transitous). Se guardan en routes.json para no pedirlos dos veces (y verlos sin conexión).
//   GET  → todos los tramos guardados: { clave: [[lat, lng], …] }
//   POST { keys: [clave, …] } → calcula los que falten (como mucho PER_REQUEST) y los devuelve.
// Clave de un tramo: "lat1,lng1;lat2,lng2;perfil" con 5 decimales y perfil foot | car | bike | transit.
// Valor: [[lat, lng], …]; en transit, etapas [{ walk: true|false, points: [[lat, lng], …] }, …] (para pintar de puntos
// lo que se hace andando). Un tramo guardado como [] significa "no hay ruta" (p. ej. sin datos): se pinta recto.
require_once __DIR__ . '/_auth.php';

const ROUTER = 'https://routing.openstreetmap.de/routed-%s/route/v1/driving/%s,%s;%s,%s?overview=simplified&geometries=geojson';
const TRANSIT = 'https://api.transitous.org/api/v6/plan?numItineraries=1&fromPlace=%s,%s&toPlace=%s,%s&time=%s';
const USER_AGENT = 'cuaderno-de-viaje/1.0 (+https://github.com/erikcrane/cuaderno-de-viaje)'; // Transitous pide contacto
const KEY = '/^(-?\d{1,3}\.\d{5}),(-?\d{1,3}\.\d{5});(-?\d{1,3}\.\d{5}),(-?\d{1,3}\.\d{5});(foot|car|bike|transit)$/';
const PER_REQUEST = 8;   // tramos nuevos por petición (la web repite hasta tenerlos todos)
const PAUSE_US = 1000000; // 1 s entre peticiones al servicio: uso razonable de un servicio gratuito

$dir = allowedTripDir(requireUser());
$file = "$dir/routes.json";
$routes = readJson($file) ?? [];

if (method() === 'GET') sendJson((object) $routes);
if (method() !== 'POST') sendJson(['error' => 'Método no permitido'], 405);

$keys = array_slice(array_unique(array_filter(readBody()['keys'] ?? [], 'is_string')), 0, PER_REQUEST);
$result = [];
$calls = 0;
foreach ($keys as $key) {
    if (!preg_match(KEY, $key, $m)) continue;
    if (!isset($routes[$key])) {
        if ($calls++) usleep(PAUSE_US);
        $points = $m[5] === 'transit' ? fetchTransit($m, $dir) : fetchRoute($m);
        if ($points !== null) $routes[$key] = $points; // los fallos (sin red…) no se guardan: se reintentan otro día
    }
    $result[$key] = $routes[$key] ?? null;
}
if ($calls) writeJson($file, $routes);
sendJson((object) $result);

function getJson(string $url): ?array
{
    $context = stream_context_create(['http' => ['timeout' => 15, 'header' => "User-Agent: " . USER_AGENT . "\r\n"]]);
    $json = @file_get_contents($url, false, $context);
    return $json === false ? null : json_decode($json, true);
}

// Ruta a pie, en coche o en bici como lista de [lat, lng], o null si falla.
function fetchRoute(array $m): ?array
{
    [, $lat1, $lng1, $lat2, $lng2, $profile] = $m;
    $coords = getJson(sprintf(ROUTER, $profile, $lng1, $lat1, $lng2, $lat2))['routes'][0]['geometry']['coordinates'] ?? null;
    return $coords ? array_map(fn($c) => [round($c[1], 5), round($c[0], 5)], $coords) : null;
}

// Trayecto en transporte público (andar + metro/bus + transbordos): una entrada por etapa, marcando las que son a pie.
// Se pide para mañana a las 10:00 en la zona horaria del viaje (un horario normal; el resultado se guarda).
// Si no hay trayecto (sin datos en ese país, o mejor ir andando) devuelve el de ir a pie o [] → recta.
function fetchTransit(array $m, string $dir): ?array
{
    [, $lat1, $lng1, $lat2, $lng2] = $m;
    $tz = readJson("$dir/trip.json")['meta']['timezone'] ?? 'UTC';
    $tz = in_array($tz, timezone_identifiers_list(), true) ? $tz : 'UTC';
    $time = (new DateTime('tomorrow 10:00', new DateTimeZone($tz)))->format(DATE_ATOM);
    $plan = getJson(sprintf(TRANSIT, $lat1, $lng1, $lat2, $lng2, rawurlencode($time)));
    if ($plan === null) return null;
    $legs = ($plan['itineraries'][0] ?? $plan['direct'][0] ?? [])['legs'] ?? [];
    return array_map(fn($leg) => [
        'walk' => $leg['mode'] === 'WALK',
        'points' => decodePolyline($leg['legGeometry']['points'] ?? '', $leg['legGeometry']['precision'] ?? 6),
    ], $legs);
}

// Formato "polyline" de Google: pares lat/lng como diferencias, en bloques de 5 bits.
function decodePolyline(string $text, int $precision): array
{
    $points = [];
    $i = 0;
    $lat = $lng = 0;
    $next = function () use ($text, &$i): int {
        $result = $shift = 0;
        do {
            $byte = ord($text[$i++]) - 63;
            $result |= ($byte & 0x1f) << $shift;
            $shift += 5;
        } while ($byte >= 0x20 && $i < strlen($text));
        return ($result & 1) ? ~($result >> 1) : $result >> 1;
    };
    $factor = 10 ** $precision;
    while ($i < strlen($text)) {
        $lat += $next();
        $lng += $next();
        $points[] = [round($lat / $factor, 5), round($lng / $factor, 5)];
    }
    return $points;
}
