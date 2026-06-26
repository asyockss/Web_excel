<?php
session_start();
require_once "db.php";
header('Content-Type: application/json');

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
    
    $query = "SELECT * FROM charts WHERE sheet_id = $sheet_id";
    $result = mysqli_query($conn, $query);
    
    if ($result) {
        $charts = [];
        while ($row = mysqli_fetch_assoc($result)) {
            $charts[] = $row;
        }
        echo json_encode(['success' => true, 'charts' => $charts]);
    } else {
        echo json_encode(['success' => false, 'error' => mysqli_error($conn)]);
    }
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    $action = $input['action'] ?? '';
    
    if ($action === 'save') {
        $sheet_id = intval($input['sheet_id'] ?? 0);
        $chart_data = $input['chart_data'];
        
        // Проверяем права доступа к листу
        $query = "SELECT s.* FROM sheets s 
                  JOIN workbooks w ON s.workbook_id = w.id 
                  WHERE s.id = $sheet_id AND w.user_id = $user_id";
        $result = mysqli_query($conn, $query);
        
        if (!$result || mysqli_num_rows($result) === 0) {
            echo json_encode(['success' => false, 'error' => 'Доступ запрещен']);
            exit();
        }
        
        $type = mysqli_real_escape_string($conn, $chart_data['type'] ?? '');
        $range = mysqli_real_escape_string($conn, $chart_data['range'] ?? '');
        $title = mysqli_real_escape_string($conn, $chart_data['title'] ?? '');
        $chart_config = mysqli_real_escape_string($conn, $chart_data['chart_config'] ?? '');
        
        $query = "INSERT INTO charts (sheet_id, type, data_range, title, chart_config, created_at) 
                  VALUES ($sheet_id, '$type', '$range', '$title', '$chart_config', NOW())";
        
        if (mysqli_query($conn, $query)) {
            $chart_id = mysqli_insert_id($conn);
            echo json_encode(['success' => true, 'chart_id' => $chart_id]);
        } else {
            echo json_encode(['success' => false, 'error' => mysqli_error($conn)]);
        }
    } elseif ($action === 'delete') {
        $chart_id = intval($input['chart_id'] ?? 0);
        
        // Проверяем права доступа к диаграмме
        $query = "SELECT c.* FROM charts c 
                  JOIN sheets s ON c.sheet_id = s.id 
                  JOIN workbooks w ON s.workbook_id = w.id 
                  WHERE c.id = $chart_id AND w.user_id = $user_id";
        $result = mysqli_query($conn, $query);
        
        if (!$result || mysqli_num_rows($result) === 0) {
            echo json_encode(['success' => false, 'error' => 'Доступ запрещен']);
            exit();
        }
        
        $query = "DELETE FROM charts WHERE id = $chart_id";
        
        if (mysqli_query($conn, $query)) {
            echo json_encode(['success' => true]);
        } else {
            echo json_encode(['success' => false, 'error' => mysqli_error($conn)]);
        }
    } else {
        echo json_encode(['success' => false, 'error' => 'Неизвестное действие']);
    }
    exit();
}

echo json_encode(['success' => false, 'error' => 'Метод не поддерживается']);
?>