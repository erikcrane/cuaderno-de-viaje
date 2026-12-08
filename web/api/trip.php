<?php
// GET: el viaje (ver sendTrip en _tripread.php). Antes pasa a trip.json lo que una versión anterior dejara en
// state.json (migratePlan, una sola vez).
// POST { baseRev, trip } (solo editor): guarda el viaje desde el editor (ver saveTrip en _tripsave.php).
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_plan.php';
require_once __DIR__ . '/_tripread.php';

$user = requireUser();
// Sin ningún viaje, o si el pedido ya no existe: la web muestra la pantalla "Viajes" con los que hay (o para crear uno).
if (method() === 'GET' && !tripExists(tripId())) {
    $viewer = ['user' => $user['user'], 'role' => $user['role']];
    sendJson(['error' => 'Viaje no encontrado', 'missing' => true, 'requested' => tripId(), 'trips' => visibleTrips($user), 'viewer' => $viewer], 404);
}
$dir = allowedTripDir($user);
if (method() === 'POST') {
    requireEditor($user);
    $body = readBody(MAX_TRIP);
    saveTrip($dir, $body['trip'] ?? null, $body['baseRev'] ?? null);
}
migratePlan($dir);
sendTrip($dir, $user);
