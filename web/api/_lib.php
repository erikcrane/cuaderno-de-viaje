<?php
// Funciones comunes de la API: carpeta de datos, viaje pedido y respuestas JSON.

const MAX_BODY = 262144; // 256 KB: tamaño máximo de lo que se acepta en un POST

// Carpeta privada con los viajes. En Docker o en un hosting se indica con la variable TRIP_DATA_DIR.
function dataDir(): string
{
    return getenv('TRIP_DATA_DIR') ?: dirname(__DIR__, 2) . '/privado';
}

// Id del viaje pedido (?trip=id) o, si no se pide ninguno, el de por defecto de trips/index.json ('' si no hay).
function tripId(): string
{
    $id = $_GET['trip'] ?? readJson(dataDir() . '/trips/index.json')['default'] ?? '';
    return is_string($id) ? $id : '';
}

function tripExists(string $id): bool
{
    return preg_match('/^[a-z0-9-]+$/', $id) && is_dir(dataDir() . "/trips/$id");
}

// Carpeta del viaje pedido. Si no existe, responde 404.
function tripDir(): string
{
    $id = tripId();
    if (!tripExists($id)) sendJson(['error' => 'Viaje no encontrado'], 404);
    return dataDir() . "/trips/$id";
}

function readJson(string $file): ?array
{
    return is_file($file) ? json_decode(file_get_contents($file), true) : null;
}

function writeJson(string $file, $data): void
{
    file_put_contents($file, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
}

// Cuerpo JSON de un POST, con límite de tamaño.
function readBody(int $max = MAX_BODY): array
{
    $raw = file_get_contents('php://input', false, null, 0, $max + 1);
    if (strlen($raw) > $max) sendJson(['error' => 'Demasiado grande'], 413);
    $data = json_decode($raw, true);
    if (!is_array($data)) sendJson(['error' => 'JSON no válido'], 400);
    return $data;
}

function sendJson($data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function method(): string
{
    return $_SERVER['REQUEST_METHOD'];
}
