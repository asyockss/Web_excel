<?php
ob_start(); // Буферизация вывода
session_start();
require_once "db.php";

// Убедитесь, что заголовок устанавливается до любого вывода
header('Content-Type: application/json');

// Закрываем буфер и очищаем любой случайный вывод
ob_end_clean();

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'error' => 'Не авторизован']);
    exit();
}

$user_id = $_SESSION['user_id'];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    $action = $input['action'] ?? '';
    
    if ($action === 'save') {
        $sheet_id = intval($input['sheet_id']);
        $src = mysqli_real_escape_string($conn, $input['src']);
        $x = intval($input['x']);
        $y = intval($input['y']);
        $width = intval($input['width']);
        $height = intval($input['height']);
        $image_id = isset($input['image_id']) ? intval($input['image_id']) : null;
  
          // Проверяем права доступа к листу
        $query = "SELECT s.* FROM sheets s 
        JOIN workbooks w ON s.workbook_id = w.id 
        WHERE s.id = $sheet_id AND w.user_id = $user_id";
        
        $result = mysqli_query($conn, $query);
    
        if (!$result || mysqli_num_rows($result) === 0) {
            echo json_encode(['success' => false, 'error' => 'Доступ запрещен']);
            exit();
        }
        
        if ($image_id) {
            // Обновляем существующую запись
            $query = "UPDATE images 
                      SET x = $x, y = $y, width = $width, height = $height 
                      WHERE id = $image_id AND sheet_id = $sheet_id";
        } else {
            // Вставляем новую запись
            $query = "INSERT INTO images (sheet_id, src, x, y, width, height) 
                      VALUES ($sheet_id, '$src', $x, $y, $width, $height)";
        }
        if (mysqli_query($conn, $query)) {
            if (!$image_id) {
                $image_id = mysqli_insert_id($conn);
            }
            echo json_encode(['success' => true, 'image_id' => $image_id]);
        } else {
            echo json_encode(['success' => false, 'error' => mysqli_error($conn)]);
        }
    }
    elseif ($action === 'delete') {
        $image_id = intval($input['image_id']);
        
        $query = "DELETE i FROM images i 
                  JOIN sheets s ON i.sheet_id = s.id 
                  JOIN workbooks w ON s.workbook_id = w.id 
                  WHERE i.id = $image_id AND w.user_id = $user_id";
        
        if (mysqli_query($conn, $query)) {
            echo json_encode(['success' => true]);
        } else {
            echo json_encode(['success' => false, 'error' => mysqli_error($conn)]);
        }
    }
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $sheet_id = intval($_GET['sheet_id'] ?? 0);
    
    if ($sheet_id === 0) {
        echo json_encode(['success' => false, 'error' => 'Не указан ID листа']);
        exit();
    }
    
    // Проверяем права доступа к листу
    $query = "SELECT s.* FROM sheets s 
              JOIN workbooks w ON s.workbook_id = w.id 
              WHERE s.id = $sheet_id AND w.user_id = $user_id";
    $result = mysqli_query($conn, $query);
    
    if (!$result || mysqli_num_rows($result) === 0) {
        echo json_encode(['success' => false, 'error' => 'Доступ запрещен']);
        exit();
    }
    
    $query = "SELECT * FROM images WHERE sheet_id = $sheet_id";
    $result = mysqli_query($conn, $query);
    
    if ($result) {
        $images = [];
        while ($row = mysqli_fetch_assoc($result)) {
            $images[] = $row;
        }
        echo json_encode(['success' => true, 'images' => $images]);
    } else {
        echo json_encode(['success' => false, 'error' => mysqli_error($conn)]);
    }
    exit();
}
?>