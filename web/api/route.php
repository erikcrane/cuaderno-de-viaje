<?php
// Tramos del itinerario que siguen las calles, calculados con el servicio de rutas de OpenStreetMap
// y guardados en routes.json para no pedirlos dos veces (y poder verlos sin conexión).
//   GET  → todos los tramos guardados: { clave: [[lat, lng], …] }
//   POST { keys: [clave, …] } → calcula los que falten (como mucho PER_REQUEST) y los devuelve.
// Clave de un tramo: "lat1,lng1;lat2,lng2;perfil" con 5 decimales y perfil foot | car | bike.
require_once __DIR__ . '/_auth.php';

const ROUTER = 'https://routing.openstreetmap.de/routed-%s/route/v1/driving/%s,%s;%s,%s?overview=simplified&geometries=geojson';
const KEY = '/^(-?\d{1,3}\.\d{5}),(-?\d{1,3}\.\d{5});(-?\d{1,3}\.\d{5}),(-?\d{1,3}\.\d{5});(foot|car|bike)$/';
const PER_REQUEST = 8;   // tramos nuevos por petición (la web repite hasta tenerlos todos)
const PAUSE_US = 1000000; // 1 s entre peticiones al servicio: uso razonable de un servicio gratuito

$file = allowedTripDir(requireUser()) . '/routes.json';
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
        $points = fetchRoute($m);
        if ($points) $routes[$key] = $points; // los fallos no se guardan: se reintentan otro día
    }
    $result[$key] = $routes[$key] ?? null;
}
if ($calls) writeJson($file, $routes);
sendJson((object) $result);

// Pide la ruta al servicio y la devuelve como lista de [lat, lng], o null si falla.
function fetchRoute(array $m): ?array
{
    [, $lat1, $lng1, $lat2, $lng2, $profile] = $m;
    $context = stream_context_create(['http' => [
        'timeout' => 10,
        'header' => "User-Agent: cuaderno-de-viaje/1.0 (uso personal)\r\n",
    ]]);
    $json = @file_get_contents(sprintf(ROUTER, $profile, $lng1, $lat1, $lng2, $lat2), false, $context);
    $coords = json_decode($json ?: 'null', true)['routes'][0]['geometry']['coordinates'] ?? null;
    return $coords ? array_map(fn($c) => [round($c[1], 5), round($c[0], 5)], $coords) : null;
}
