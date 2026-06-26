<?php
session_start();
require_once "db.php";

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'error' => 'Не авторизован']);
    exit();
}

$user_id = $_SESSION['user_id'];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    $sheet_id = intval($input['sheet_id'] ?? 0);
    $name = mysqli_real_escape_string($conn, $input['name'] ?? '');
    
    if ($sheet_id === 0 || empty($name)) {
        echo json_encode(['success' => false, 'error' => 'Неверные параметры']);
        exit();
    }
    
    // Упрощенная проверка доступа
    $query = "SELECT s.* FROM sheets s 
              JOIN workbooks w ON s.workbook_id = w.id 
              WHERE s.id = $sheet_id AND w.user_id = $user_id";
    $result = mysqli_query($conn, $query);
    
    if (!$result || mysqli_num_rows($result) === 0) {
        echo json_encode(['success' => false, 'error' => 'Доступ запрещен']);
        exit();
    }
    
    // Обновляем название листа
    $query = "UPDATE sheets SET name = '$name' WHERE id = $sheet_id";
    
    if (mysqli_query($conn, $query)) {
        echo json_encode(['success' => true]);
    } else {
        echo json_encode(['success' => false, 'error' => mysqli_error($conn)]);
    }
    exit();
}

echo json_encode(['success' => false, 'error' => 'Метод не поддерживается']);
?>