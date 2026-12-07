<?php
// Cifra una contraseña para pegarla en privado/acceso.json ("passwordHash").
// Uso (desde la carpeta del proyecto):  php tools/hash-password.php
// La contraseña se escribe sin que se vea en pantalla y no queda en el historial de la terminal.
if (PHP_SAPI !== 'cli') exit("Solo desde la terminal.\n");

echo 'Contraseña: ';
shell_exec('stty -echo');
$password = rtrim((string) fgets(STDIN), "\r\n");
shell_exec('stty echo');
echo "\n";

if (strlen($password) < 8) exit("Usa al menos 8 caracteres.\n");
echo "Copia esto en passwordHash:\n" . password_hash($password, PASSWORD_DEFAULT) . "\n";
