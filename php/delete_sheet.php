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
    
    if ($sheet_id === 0) {
        echo json_encode(['success' => false, 'error' => 'Неверные параметры']);
        exit();
    }
    
    //проверка доступа - проверяем только принадлежность пользователю
        $query = "SELECT s.id FROM sheets s 
                JOIN workbooks w ON s.workbook_id = w.id 
                WHERE s.id = $sheet_id AND w.user_id = $user_id";
        $result = mysqli_query($conn, $query);
    
    if (!$result || mysqli_num_rows($result) === 0) {
        echo json_encode(['success' => false, 'error' => 'Доступ запрещен']);
        exit();
    }
    
    // Проверяем, что это не последний лист в книге
    $query = "SELECT COUNT(*) as count FROM sheets WHERE workbook_id = (SELECT workbook_id FROM sheets WHERE id = $sheet_id)";
    $result = mysqli_query($conn, $query);
    $count = mysqli_fetch_assoc($result)['count'];
    
    if ($count <= 1) {
        echo json_encode(['success' => false, 'error' => 'Нельзя удалить последний лист в книге']);
        exit();
    }
    
    // Оптимизированное удаление листа
    mysqli_begin_transaction($conn);
    
    try {
        // Удаляем связанные данные пакетами для повышения производительности
        $batch_size = 1000;
        
        // Удаляем ячейки листа пакетами
        do {
            $query = "DELETE FROM cells WHERE sheet_id = $sheet_id LIMIT $batch_size";
            mysqli_query($conn, $query);
            $affected = mysqli_affected_rows($conn);
        } while ($affected > 0);
        
        // Удаляем сам лист
        $query = "DELETE FROM sheets WHERE id = $sheet_id";
        mysqli_query($conn, $query);
        
        mysqli_commit($conn);
        echo json_encode(['success' => true]);
    } catch (Exception $e) {
        mysqli_rollback($conn);
        echo json_encode(['success' => false, 'error' => 'Ошибка при удалении: ' . $e->getMessage()]);
    }
    exit();
}

echo json_encode(['success' => false, 'error' => 'Метод не поддерживается']);
?>