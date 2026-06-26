<?php
$host = 'localhost';
$user = 'root';
$password = '';
$database = 'excel';

// Создаем соединение
$conn = mysqli_connect($host, $user, $password, $database);

// Проверяем соединение
if (!$conn) {
    die("Ошибка подключения: " . mysqli_connect_error());
}

mysqli_set_charset($conn, "utf8");
?>