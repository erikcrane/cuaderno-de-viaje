<?php
// POST → cierra la sesión.
require_once __DIR__ . '/_auth.php';

requirePostFromApp();
startSession();
audit('logout', $_SESSION['user'] ?? '');
logOut();
sendJson(['ok' => true]);
