<?php
session_start();
require_once "db.php";
header('Content-Type: application/json');

// Отключаем вывод ошибок в HTML формате
ini_set('display_errors', 0);
ini_set('log_errors', 1);

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'error' => 'Не авторизован']);
    exit();
}

$user_id = $_SESSION['user_id']; // Добавлена эта строка!

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (json_last_error() !== JSON_ERROR_NONE) {
        echo json_encode(['success' => false, 'error' => 'Неверный JSON формат']);
        exit();
    }
    
    $action = $input['action'] ?? '';
    
    if ($action === 'create') {
        $workbook_id = intval($input['workbook_id'] ?? 0);
        if (isset($input['name'])) {
            $name = mysqli_real_escape_string($conn, $input['name']);
        } else {
            // Получаем все имена листов в книге
            $query = "SELECT name FROM sheets WHERE workbook_id = $workbook_id";
            $result = mysqli_query($conn, $query);
            
            $existingNames = [];
            while ($row = mysqli_fetch_assoc($result)) {
                $existingNames[] = $row['name'];
            }
            
            // Ищем следующее доступное имя
            $counter = 1;
            do {
                $newName = "Лист" . $counter;
                $counter++;
            } while (in_array($newName, $existingNames));
            
            $name = $newName;
        }
        
        if ($workbook_id <= 0) {
            echo json_encode(['success' => false, 'error' => 'Неверный ID книги']);
            exit();
        }
        
        // Проверяем права доступа к книге
        $query = "SELECT * FROM workbooks WHERE id = $workbook_id AND user_id = $user_id";
        $result = mysqli_query($conn, $query);
        
        if (!$result) {
            echo json_encode(['success' => false, 'error' => 'Ошибка базы данных: ' . mysqli_error($conn)]);
            exit();
        }
        
        if (mysqli_num_rows($result) === 0) {
            echo json_encode(['success' => false, 'error' => 'Доступ запрещен или книга не найдена']);
            exit();
        }
        
        // Определяем позицию для нового листа
        $query = "SELECT MAX(position) as max_position FROM sheets WHERE workbook_id = $workbook_id";
        $result = mysqli_query($conn, $query);
        
        if (!$result) {
            echo json_encode(['success' => false, 'error' => 'Ошибка базы данных: ' . mysqli_error($conn)]);
            exit();
        }
        
        $row = mysqli_fetch_assoc($result);
        $position = ($row['max_position'] ?? 0) + 1;
        
        $query = "INSERT INTO sheets (workbook_id, name, position, created_at) 
                  VALUES ($workbook_id, '$name', $position, NOW())";
        
        if (mysqli_query($conn, $query)) {
            $sheet_id = mysqli_insert_id($conn);
            echo json_encode(['success' => true, 'sheet_id' => $sheet_id, 'name' => $name]);
        } else {
            echo json_encode(['success' => false, 'error' => 'Ошибка создания листа: ' . mysqli_error($conn)]);
        }
    }
     else {
        echo json_encode(['success' => false, 'error' => 'Неизвестное действие']);
    }
    exit();
}

echo json_encode(['success' => false, 'error' => 'Метод не поддерживается']);
?>