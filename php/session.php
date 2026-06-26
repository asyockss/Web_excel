<?php
session_start();
require_once "db.php";

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'error' => 'Не авторизован']);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (isset($input['current_workbook_id'])) {
        $_SESSION['current_workbook_id'] = intval($input['current_workbook_id']);
    }
    
    if (isset($input['current_sheet_id'])) {
        $_SESSION['current_sheet_id'] = intval($input['current_sheet_id']);
    }
    
    echo json_encode(['success' => true]);
    exit();
}

echo json_encode(['success' => false, 'error' => 'Метод не поддерживается']);
?>