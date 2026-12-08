<?php
// POST { id, title, destination } (solo editor): crea un viaje vacío, privado/trips/<id>/trip.json, y lo añade a
// trips/index.json. Después se rellena con el editor (o a mano, con un editor de texto).
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_tripcheck.php';

$user = requireUser();
requirePostFromApp();
requireEditor($user);

$body = readBody();
$id = $body['id'] ?? '';
$title = trim((string) ($body['title'] ?? ''));
$destination = trim((string) ($body['destination'] ?? ''));
if (!is_string($id) || !preg_match('/^[a-z0-9-]{1,60}$/', $id)) {
    sendJson(['error' => 'El identificador solo puede tener minúsculas, números y guiones'], 400);
}
if ($title === '') sendJson(['error' => 'Falta el título'], 400);

$dir = dataDir() . "/trips/$id";
if (file_exists($dir)) sendJson(['error' => "Ya existe un viaje con el identificador \"$id\""], 400);

$trip = emptyTrip($id, $title, $destination);
$errors = tripErrors($trip, $id);
if ($errors) sendJson(['error' => 'Plantilla no válida', 'errors' => $errors], 500);

mkdir($dir, 0770, true);
writeJson("$dir/trip.json", $trip);
$indexFile = dataDir() . '/trips/index.json';
$index = readJson($indexFile) ?? ['default' => $id, 'trips' => []];
$index['trips'][] = ['id' => $id, 'title' => $title];
if (!tripExists($index['default'] ?? '')) $index['default'] = $id; // el de por defecto ya no existía (o no había)
writeJson($indexFile, $index);
// Un usuario con lista "trips" en acceso.json solo ve esos viajes: hay que añadirle el nuevo allí.
sendJson(['id' => $id, 'visible' => !isset($user['trips'])]);

// Viaje vacío: un día, transporte a pie / metro / línea recta y el mapa del mundo (se encuadra desde el editor).
function emptyTrip(string $id, string $title, string $destination): array
{
    return [
        'schemaVersion' => 1,
        'meta' => ['id' => $id, 'title' => $title, 'destination' => $destination, 'startDate' => null,
            'timezone' => null, 'currency' => null, 'defaultTransport' => 'walk', 'theme' => ['accent' => '#F2B705']],
        'map' => ['center' => [20, 0], 'zoom' => 2, 'tiles' => 'osm-light'],
        'accommodation' => ['name' => null, 'address' => null, 'lat' => null, 'lng' => null],
        'transportModes' => [
            ['id' => 'walk', 'label' => 'A pie', 'routing' => 'foot', 'weight' => 4, 'dash' => '1 8', 'icon' => 'walk'],
            ['id' => 'transit', 'label' => 'Metro / bus', 'routing' => 'transit', 'weight' => 5, 'dash' => '', 'icon' => 'train'],
            ['id' => 'straight', 'label' => 'Otro (línea recta)', 'routing' => 'none', 'weight' => 4, 'dash' => '10 8', 'icon' => 'ferry'],
        ],
        'tags' => [],
        'days' => [['title' => '']],
        'media' => [],
        'places' => [],
        'advice' => [],
    ];
}
