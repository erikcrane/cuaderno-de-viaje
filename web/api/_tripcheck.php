<?php
// Comprobación de un trip.json antes de guardarlo desde el editor. Solo mira lo que la web necesita para
// funcionar (estructura, ids únicos, referencias, coordenadas); los campos de más se aceptan tal cual.

const ID_RE = '/^[a-z0-9_-]+$/';
const PLACE_ID_RE = '/^[a-z0-9-]+$/'; // el id del lugar es también el nombre de su foto: sin guion bajo

// Devuelve la lista de errores (vacía si el viaje es válido). $id: el viaje que se está guardando.
function tripErrors(array $t, string $id): array
{
    $e = [];
    if (($t['schemaVersion'] ?? null) !== 1) $e[] = 'schemaVersion debe ser 1';
    $meta = $t['meta'] ?? null;
    if (!is_array($meta)) return [...$e, 'Falta meta'];
    if (($meta['id'] ?? null) !== $id) $e[] = "meta.id debe ser \"$id\"";
    if (!isText($meta['title'] ?? null)) $e[] = 'Falta el título';
    $start = $meta['startDate'] ?? null;
    if ($start !== null && !(is_string($start) && DateTime::createFromFormat('!Y-m-d', $start)?->format('Y-m-d') === $start)) {
        $e[] = 'La fecha de inicio debe ser AAAA-MM-DD';
    }
    $tz = $meta['timezone'] ?? null;
    if ($tz !== null && !in_array($tz, timezone_identifiers_list(), true)) $e[] = 'Zona horaria desconocida';
    $accent = $meta['theme']['accent'] ?? null;
    if ($accent !== null && !(is_string($accent) && preg_match('/^#[0-9a-f]{6}$/i', $accent))) $e[] = 'El color debe ser #RRGGBB';

    $center = $t['map']['center'] ?? null;
    if (!(is_array($center) && count($center) === 2 && validCoords($center[0], $center[1]))) $e[] = 'map.center no es válido';
    $acc = $t['accommodation'] ?? null;
    if ($acc !== null && !(is_array($acc) && pairOk($acc))) $e[] = 'Coordenadas del alojamiento no válidas';

    $lists = array_filter(['transportModes', 'tags', 'days', 'media', 'places', 'advice'], fn($k) => !array_is_list($t[$k] ?? null));
    if ($lists) return [...$e, ...array_map(fn($k) => "$k debe ser una lista", $lists)];

    $modes = idsOf($t['transportModes'], 'transportModes', $e);
    if (!$modes) $e[] = 'Hace falta al menos un modo de transporte';
    $tags = idsOf($t['tags'], 'tags', $e);
    foreach ($t['days'] as $i => $day) {
        if (!is_array($day) || !is_string($day['title'] ?? '')) $e[] = 'Día ' . ($i + 1) . ': título no válido';
    }
    $media = idsOf($t['media'], 'media', $e);
    foreach ($t['media'] as $m) {
        $name = 'Título "' . ($m['id'] ?? '?') . '"';
        if (!isText($m['title'] ?? null)) $e[] = "$name: falta el título";
        if (!is_string($m['original'] ?? '')) $e[] = "$name: el título original debe ser un texto";
        if (isset($m['tag']) && !in_array($m['tag'], $tags, true)) $e[] = "$name: etiqueta desconocida";
    }
    idsOf($t['places'], 'places', $e, PLACE_ID_RE);
    foreach ($t['places'] as $p) $e = [...$e, ...placeErrors($p, count($t['days']), $modes, $media)];
    idsOf($t['advice'], 'advice', $e);
    foreach ($t['advice'] as $s) if (is_array($s)) $e = [...$e, ...adviceErrors($s)];
    return array_slice($e, 0, 20);
}

// Un tema de consejos: título y lista de consejos, cada uno con título; texto y nota, si están, son textos.
function adviceErrors(array $s): array
{
    $name = 'Consejos "' . ($s['id'] ?? '?') . '"';
    if (!isText($s['title'] ?? null)) return ["$name: falta el título del tema"];
    if (!array_is_list($s['items'] ?? null)) return ["$name: items debe ser una lista"];
    foreach ($s['items'] as $i => $item) {
        $ok = is_array($item) && isText($item['title'] ?? null)
            && is_string($item['text'] ?? '') && is_string($item['note'] ?? '');
        if (!$ok) return ["$name: el consejo " . ($i + 1) . ' no es válido (falta el título)'];
    }
    return [];
}

function placeErrors(array $p, int $days, array $modes, array $media): array
{
    $e = [];
    $name = "Lugar \"" . ($p['id'] ?? '?') . "\"";
    if (!isText($p['name'] ?? null)) $e[] = "$name: falta el nombre";
    if (!pairOk($p)) $e[] = "$name: coordenadas no válidas";
    $day = $p['day'] ?? null;
    if ($day !== null && !(is_int($day) && $day >= 1 && $day <= $days)) $e[] = "$name: el día no existe";
    $mode = $p['transportFromPrev'] ?? null;
    if ($mode !== null && !in_array($mode, $modes, true)) $e[] = "$name: modo de transporte desconocido";
    foreach ($p['media'] ?? [] as $m) {
        if (!in_array($m['id'] ?? null, $media, true)) $e[] = "$name: título desconocido";
    }
    return $e;
}

// Ids de una lista: cada elemento con id válido y sin repetir. Apunta los errores en $e.
function idsOf(array $list, string $key, array &$e, string $re = ID_RE): array
{
    $ids = [];
    foreach ($list as $item) {
        $id = is_array($item) ? ($item['id'] ?? null) : null;
        if (!is_string($id) || !preg_match($re, $id)) $e[] = "$key: id no válido \"" . (is_string($id) ? $id : '?') . "\" (solo minúsculas, números y guiones)";
        elseif (in_array($id, $ids, true)) $e[] = "$key: id repetido \"$id\"";
        else $ids[] = $id;
    }
    return $ids;
}

function isText($v): bool
{
    return is_string($v) && trim($v) !== '';
}

// lat y lng: las dos vacías (sin coordenadas) o las dos válidas.
function pairOk(array $x): bool
{
    $lat = $x['lat'] ?? null;
    $lng = $x['lng'] ?? null;
    return ($lat === null && $lng === null) || validCoords($lat, $lng);
}

function validCoords($lat, $lng): bool
{
    return (is_int($lat) || is_float($lat)) && (is_int($lng) || is_float($lng))
        && abs($lat) <= 90 && abs($lng) <= 180;
}
