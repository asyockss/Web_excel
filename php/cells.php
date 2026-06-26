<?php
session_start();
require_once "db.php";
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: http://localhost');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'error' => 'Не авторизован']);
    exit();
}

$user_id = $_SESSION['user_id'];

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
    
    $query = "SELECT * FROM cells WHERE sheet_id = $sheet_id";
    $result = mysqli_query($conn, $query);
    
    if ($result) {
        $cells = [];
        while ($row = mysqli_fetch_assoc($result)) {
            $cells[] = $row;
        }
        echo json_encode(['success' => true, 'cells' => $cells]);
    } else {
        echo json_encode(['success' => false, 'error' => mysqli_error($conn)]);
    }
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    
    // Обработка множественного сохранения
    if (isset($input['action']) && $input['action'] === 'save_multiple' && isset($input['cells'])) {
        $cells = $input['cells'];
        $errors = [];
        
        foreach ($cells as $cellData) {
            $sheet_id = intval($cellData['sheet_id'] ?? 0);
            $row = intval($cellData['row'] ?? 0);
            $col = intval($cellData['col'] ?? 0);
            $value = mysqli_real_escape_string($conn, $cellData['value'] ?? '');
            $formula = mysqli_real_escape_string($conn, $cellData['formula'] ?? '');
            $style = $cellData['style'] ?? '{}';

            if (json_decode($style) === null) {
                $style = '{}';
            }
            $style_escaped = mysqli_real_escape_string($conn, $style);
            
            if ($sheet_id === 0) {
                $errors[] = 'Не указан ID листа для ячейки ' . $row . '-' . $col;
                continue;
            }
            
            // Проверяем права доступа к листу
            $query = "SELECT s.* FROM sheets s 
                      JOIN workbooks w ON s.workbook_id = w.id 
                      WHERE s.id = $sheet_id AND w.user_id = $user_id";
            $result = mysqli_query($conn, $query);
            
            if (!$result || mysqli_num_rows($result) === 0) {
                $errors[] = 'Доступ запрещен для листа ' . $sheet_id;
                continue;
            }
            
            $query = "INSERT INTO cells (sheet_id, row_index, column_index, value, formula, style, created_at, updated_at) 
          VALUES ($sheet_id, $row, $col, '$value', '$formula', '$style_escaped', NOW(), NOW())
          ON DUPLICATE KEY UPDATE 
          value = VALUES(value), 
          formula = VALUES(formula), 
          style = VALUES(style), 
          updated_at = NOW()";
            
            if (!mysqli_query($conn, $query)) {
                $errors[] = mysqli_error($conn) . ' для ячейки ' . $row . '-' . $col;
            }
        }
        
        if (count($errors) === 0) {
            echo json_encode(['success' => true]);
        } else {
            echo json_encode(['success' => false, 'error' => implode(', ', $errors)]);
        }
        exit();
    }
    
    // Одиночное сохранение (для обратной совместимости)
    $sheet_id = intval($_POST['sheet_id'] ?? 0);
    $row = intval($_POST['row'] ?? 0);
    $col = intval($_POST['col'] ?? 0);
    $value = mysqli_real_escape_string($conn, $_POST['value'] ?? '');
    $formula = mysqli_real_escape_string($conn, $_POST['formula'] ?? '');
    $style = $_POST['style'] ?? '{}';

    if (json_decode($style) === null) {
        $style = '{}';
    }
    $style_escaped = mysqli_real_escape_string($conn, $style);
    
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
    
    $query = "INSERT INTO cells (sheet_id, row_index, column_index, value, formula, style, created_at, updated_at) 
          VALUES ($sheet_id, $row, $col, '$value', '$formula', '$style_escaped', NOW(), NOW())
          ON DUPLICATE KEY UPDATE 
          value = VALUES(value), 
          formula = VALUES(formula), 
          style = VALUES(style), 
          updated_at = NOW()";
    if (mysqli_query($conn, $query)) {
        echo json_encode(['success' => true]);
    } else {
        echo json_encode(['success' => false, 'error' => mysqli_error($conn)]);
    }
    exit();
}
?>