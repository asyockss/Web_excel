<?php
session_start();
require_once "db.php";

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'error' => 'Не авторизован']);
    exit();
}

$user_id = $_SESSION['user_id'];

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    // Получаем список книг пользователя
    $query = "SELECT * FROM workbooks WHERE user_id = $user_id ORDER BY created_at DESC";
    $result = mysqli_query($conn, $query);
    
    if ($result) {
        $workbooks = [];
        while ($row = mysqli_fetch_assoc($result)) {
            $workbooks[] = $row;
        }
        echo json_encode(['success' => true, 'workbooks' => $workbooks]);
    } else {
        echo json_encode(['success' => false, 'error' => mysqli_error($conn)]);
    }
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    $action = $input['action'] ?? '';
    
    if ($action === 'create') {
        // Создание новой книги
        $name = mysqli_real_escape_string($conn, $input['name'] ?? 'Новая книга');
        
        $query = "INSERT INTO workbooks (user_id, name, created_at, updated_at) 
                  VALUES ($user_id, '$name', NOW(), NOW())";
        
        if (mysqli_query($conn, $query)) {
            $workbook_id = mysqli_insert_id($conn);
            
            // Создаем первый лист для книги
            $query = "INSERT INTO sheets (workbook_id, name, position, created_at) 
                      VALUES ($workbook_id, 'Лист1', 1, NOW())";
            mysqli_query($conn, $query);
            // Устанавливаем новую книгу как текущую в сессии
            $_SESSION['current_workbook_id'] = $workbook_id;
            $sheet_id = mysqli_insert_id($conn);
            $_SESSION['current_sheet_id'] = $sheet_id;
            echo json_encode(['success' => true, 'workbook_id' => $workbook_id]);
        } else {
            echo json_encode(['success' => false, 'error' => mysqli_error($conn)]);
        }
    } elseif ($action === 'save') {
        // Сохранение книги
        $workbook_id = intval($input['workbook_id'] ?? 0);
        $name = mysqli_real_escape_string($conn, $input['name'] ?? '');
        
        // Проверяем права доступа к книге
        $query = "SELECT * FROM workbooks WHERE id = $workbook_id AND user_id = $user_id";
        $result = mysqli_query($conn, $query);
        
        if (!$result || mysqli_num_rows($result) === 0) {
            echo json_encode(['success' => false, 'error' => 'Доступ запрещен']);
            exit();
        }
        
        $query = "UPDATE workbooks SET name = '$name', updated_at = NOW() WHERE id = $workbook_id";
        
        if (mysqli_query($conn, $query)) {
            echo json_encode(['success' => true]);
        } else {
            echo json_encode(['success' => false, 'error' => mysqli_error($conn)]);
        }
    } elseif ($action === 'delete') {
        // Удаление книги
        $workbook_id = intval($input['workbook_id'] ?? 0);
        
        // Проверяем права доступа к книге
        $query = "SELECT * FROM workbooks WHERE id = $workbook_id AND user_id = $user_id";
        $result = mysqli_query($conn, $query);
        
        if (!$result || mysqli_num_rows($result) === 0) {
            echo json_encode(['success' => false, 'error' => 'Доступ запрещен']);
            exit();
        }
        
        // Начинаем транзакцию для безопасного удаления
        mysqli_begin_transaction($conn);
        
        try {
            // Удаляем все ячейки через листы
            $query = "DELETE c FROM cells c 
                      JOIN sheets s ON c.sheet_id = s.id 
                      WHERE s.workbook_id = $workbook_id";
            mysqli_query($conn, $query);
            
            // Удаляем все листы
            $query = "DELETE FROM sheets WHERE workbook_id = $workbook_id";
            mysqli_query($conn, $query);
            
            // Удаляем книгу
            $query = "DELETE FROM workbooks WHERE id = $workbook_id";
            mysqli_query($conn, $query);
            
            // Подтверждаем транзакцию
            mysqli_commit($conn);
            
            echo json_encode(['success' => true]);
        } catch (Exception $e) {
            // Откатываем транзакцию в случае ошибки
            mysqli_rollback($conn);
            echo json_encode(['success' => false, 'error' => 'Ошибка при удалении: ' . $e->getMessage()]);
        }
    } 
    else {
        echo json_encode(['success' => false, 'error' => 'Неизвестное действие']);
    }
    exit();
}

ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);
header('Content-Type: application/json');
?>