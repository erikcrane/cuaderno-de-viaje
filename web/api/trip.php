<?php
// GET: el trip.json del viaje, con la lista de fotos de su carpeta fotos/, quién lo está viendo (usuario y rol)
// y los viajes que ese usuario puede abrir (para el botón "Viajes").
// POST { baseRev, trip } (solo editor): guarda el viaje desde el editor (ver saveTrip en _tripsave.php).
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_tripsave.php';

$user = requireUser();
$viewer = ['user' => $user['user'], 'role' => $user['role']];
// Sin ningún viaje, o si el pedido ya no existe: la web muestra la pantalla "Viajes" con los que hay (o para crear uno).
if (method() === 'GET' && !tripExists(tripId())) {
    sendJson(['error' => 'Viaje no encontrado', 'missing' => true, 'requested' => tripId(), 'trips' => visibleTrips($user), 'viewer' => $viewer], 404);
}
$dir = allowedTripDir($user);
if (method() === 'POST') {
    requireEditor($user);
    $body = readBody(MAX_TRIP);
    saveTrip($dir, $body['trip'] ?? null, $body['baseRev'] ?? null);
}
$trip = readJson("$dir/trip.json");
$trip['rev'] ??= 0;
$trip['photos'] = listPhotos("$dir/fotos", array_column($trip['places'], 'id'));
$trip['viewer'] = $viewer;
$trip['trips'] = visibleTrips($user);
sendJson($trip);

// Agrupa las fotos por lugar: "<id>.jpg" es la principal y "<id>-2.jpg", "<id>-3.jpg"… las extra.
// Se compara con los id reales porque algunos acaban en número (p. ej. "hook-ladder-8").
function listPhotos(string $folder, array $ids): object
{
    $ids = array_flip([...$ids, 'alojamiento']);
    $photos = [];
    foreach (is_dir($folder) ? scandir($folder) : [] as $file) {
        if (!preg_match('/^([a-z0-9-]+)\.(jpe?g|png|webp)$/i', $file, $m)) continue;
        $base = strtolower($m[1]);
        if (isset($ids[$base])) {
            $photos[$base][0] = $file;
        } elseif (preg_match('/^(.+)-(\d+)$/', $base, $n) && isset($ids[$n[1]])) {
            $photos[$n[1]][(int) $n[2]] = $file;
        }
    }
    foreach ($photos as &$list) {
        ksort($list);
        $list = array_values($list);
    }
    return (object) $photos;
}
