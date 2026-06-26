<?php
session_start();
require_once "db.php";
header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'error' => 'Не авторизован']);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    $formula = $input['formula'] ?? '';
    $sheet_id = intval($input['sheet_id'] ?? 0);
    
    if (empty($formula) || $sheet_id === 0) {
        echo json_encode(['success' => false, 'error' => 'Неверные параметры']);
        exit();
    }
    
    // Проверяем права доступа к листу
    $user_id = $_SESSION['user_id'];
    $query = "SELECT s.* FROM sheets s 
              JOIN workbooks w ON s.workbook_id = w.id 
              WHERE s.id = $sheet_id AND w.user_id = $user_id";
    $result = mysqli_query($conn, $query);
    
    if (!$result || mysqli_num_rows($result) === 0) {
        echo json_encode(['success' => false, 'error' => 'Доступ запрещен']);
        exit();
    }
    
    // Убираем знак равенства в начале
    if (strpos($formula, '=') === 0) {
        $formula = substr($formula, 1);
    }
    
    // Обработка простых арифметических операций
    if (preg_match('/^([0-9+\-*/.()]+)$/', $formula)) {
        try {
            // Заменяем запятые на точки для дробных чисел
            $formula = str_replace(',', '.', $formula);
            // Безопасное вычисление выражения
            $result = evaluate_expression($formula);
            echo json_encode(['success' => true, 'result' => $result]);
        } catch (Exception $e) {
            echo json_encode(['success' => false, 'error' => $e->getMessage()]);
        }
        exit();
    }
    
    // Обработка функции СУММ
    if (preg_match('/^СУММ\(([A-Z]+[0-9]+:[A-Z]+[0-9]+)\)$/i', $formula, $matches)) {
        $range = $matches[1];
        $result = calculate_range_function($sheet_id, $range, 'sum');
        echo json_encode(['success' => true, 'result' => $result]);
        exit();
    }
    
    // Обработка функции СРЗНАЧ
    if (preg_match('/^СРЗНАЧ\(([A-Z]+[0-9]+:[A-Z]+[0-9]+)\)$/i', $formula, $matches)) {
        $range = $matches[1];
        $result = calculate_range_function($sheet_id, $range, 'average');
        echo json_encode(['success' => true, 'result' => $result]);
        exit();
    }
    
    // Обработка функции МАКС
    if (preg_match('/^МАКС\(([A-Z]+[0-9]+:[A-Z]+[0-9]+)\)$/i', $formula, $matches)) {
        $range = $matches[1];
        $result = calculate_range_function($sheet_id, $range, 'max');
        echo json_encode(['success' => true, 'result' => $result]);
        exit();
    }
    
    // Обработка функции МИН
    if (preg_match('/^МИН\(([A-Z]+[0-9]+:[A-Z]+[0-9]+)\)$/i', $formula, $matches)) {
        $range = $matches[1];
        $result = calculate_range_function($sheet_id, $range, 'min');
        echo json_encode(['success' => true, 'result' => $result]);
        exit();
    }
    
    // Обработка функции СЧЁТ
    if (preg_match('/^СЧЁТ\(([A-Z]+[0-9]+:[A-Z]+[0-9]+)\)$/i', $formula, $matches)) {
        $range = $matches[1];
        $result = calculate_range_function($sheet_id, $range, 'count');
        echo json_encode(['success' => true, 'result' => $result]);
        exit();
    }
    
    echo json_encode(['success' => false, 'error' => 'Неподдерживаемая формула']);
}

// Безопасное вычисление математического выражения
function evaluate_expression($expression) {
    // Удаляем все потенциально опасные символы
    $clean_expr = preg_replace('/[^0-9+\-*/.()]/', '', $expression);
    if ($clean_expr !== $expression) {
        throw new Exception('Недопустимые символы в выражении');
    }
    
    // Вычисляем выражение
    eval("\$result = $clean_expr;");
    return $result;
}

// Вычисление функций для диапазона
function calculate_range_function($sheet_id, $range, $function) {
    global $conn;
    
    list($start, $end) = explode(':', $range);
    
    // Преобразуем адреса ячеек в индексы
    preg_match('/([A-Z]+)([0-9]+)/i', $start, $start_parts);
    preg_match('/([A-Z]+)([0-9]+)/i', $end, $end_parts);
    
    $start_col = column_letter_to_index($start_parts[1]);
    $start_row = intval($start_parts[2]) - 1;
    $end_col = column_letter_to_index($end_parts[1]);
    $end_row = intval($end_parts[2]) - 1;
    
    // Получаем значения ячеек из базы данных
    $values = [];
    for ($row = $start_row; $row <= $end_row; $row++) {
        for ($col = $start_col; $col <= $end_col; $col++) {
            $value = get_cell_value($sheet_id, $row, $col);
            if (is_numeric($value)) {
                $values[] = floatval($value);
            }
        }
    }
    
    // Вычисляем результат в зависимости от функции
    switch ($function) {
        case 'sum':
            return array_sum($values);
        case 'average':
            return count($values) > 0 ? array_sum($values) / count($values) : 0;
        case 'max':
            return count($values) > 0 ? max($values) : 0;
        case 'min':
            return count($values) > 0 ? min($values) : 0;
        case 'count':
            return count($values);
        default:
            return 0;
    }
}

// Вспомогательная функция для преобразования букв столбца в индекс
function column_letter_to_index($letter) {
    $index = 0;
    $length = strlen($letter);
    
    for ($i = 0; $i < $length; $i++) {
        $index = $index * 26 + (ord($letter[$i]) - 64);
    }
    
    return $index - 1;
}

// Вспомогательная функция для получения значения ячейки
function get_cell_value($sheet_id, $row, $col) {
    global $conn;
    
    $query = "SELECT value FROM cells WHERE sheet_id = $sheet_id AND row_index = $row AND column_index = $col";
    $result = mysqli_query($conn, $query);
    
    if ($result && mysqli_num_rows($result) > 0) {
        $cell = mysqli_fetch_assoc($result);
        // Заменяем запятые на точки для чисел
        $value = str_replace(',', '.', $cell['value']);
        return $value;
    }
    
    return 0;
}

ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);
?>