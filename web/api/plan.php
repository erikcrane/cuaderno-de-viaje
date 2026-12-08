<?php
// POST { places: { idDelLugar: { day?, order?, transportFromPrev?, postponedFrom? } } } (solo editor): cambios del
// plan desde la vista del viaje. Se aplican sobre el trip.json guardado, sin baseRev (así no hay conflictos entre
// dispositivos: gana el último en llegar) y se responde con el viaje entero, como trip.php. Ver _plan.php.
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_plan.php';
require_once __DIR__ . '/_tripread.php';

$user = requireUser();
$dir = allowedTripDir($user);
if (method() !== 'POST') sendJson(['error' => 'Método no permitido'], 405);
requireEditor($user);
$changes = readBody()['places'] ?? null;
if (!is_array($changes)) sendJson(['error' => 'Faltan places'], 400);
updateTrip($dir, fn(array $trip) => applyPlan($trip, $changes), PLAN_GAP);
sendTrip($dir, $user);
