<?php
session_start();
require_once "php/db.php";

if (!isset($_SESSION['user_id'])) {
    header('Location: php/login.php');
    exit();
}

$user_id = $_SESSION['user_id'];
$username = $_SESSION['username'];

// Инициализируем переменные
$workbooks = [];
$sheets = [];
$current_workbook = null;
$current_workbook_id = 0;
$current_sheet_id = 0;
if ($current_sheet_id) {
    $query = "SELECT s.* FROM sheets s 
              JOIN workbooks w ON s.workbook_id = w.id 
              WHERE s.id = $current_sheet_id AND w.user_id = $user_id";
    $result = mysqli_query($conn, $query);
    
    if (!$result || mysqli_num_rows($result) === 0) {
        // Если лист не принадлежит пользователю, выбираем первый доступный
        $current_sheet_id = $sheets[0]['id'] ?? 0;
        $_SESSION['current_sheet_id'] = $current_sheet_id;
    }
}
// Получаем список книг пользователя
$query = "SELECT * FROM workbooks WHERE user_id = $user_id ORDER BY updated_at DESC";
$result = mysqli_query($conn, $query);
if ($result) {
    while ($row = mysqli_fetch_assoc($result)) {
        $workbooks[] = $row;
    }
}

// Если нет книг, создаем новую
if (count($workbooks) === 0) {
    $query = "INSERT INTO workbooks (user_id, name, created_at, updated_at) 
              VALUES ($user_id, 'Новая книга', NOW(), NOW())";
    if (mysqli_query($conn, $query)) {
        $workbook_id = mysqli_insert_id($conn);
        
        // Создаем первый лист
        $query = "INSERT INTO sheets (workbook_id, name, position, created_at) 
                  VALUES ($workbook_id, 'Лист1', 1, NOW())";
        if (mysqli_query($conn, $query)) {
            $sheet_id = mysqli_insert_id($conn);
            
            // Обновляем список книг
            $query = "SELECT * FROM workbooks WHERE user_id = $user_id";
            $result = mysqli_query($conn, $query);
            $workbooks = [];
            while ($row = mysqli_fetch_assoc($result)) {
                $workbooks[] = $row;
            }
            
            $_SESSION['current_workbook_id'] = $workbook_id;
            $_SESSION['current_sheet_id'] = $sheet_id;
        } else {
            // Обработка ошибки вставки листа
            die("Ошибка при создании листа: " . mysqli_error($conn));
        }
    } else {
        // Обработка ошибки вставки книги
        die("Ошибка при создании книги: " . mysqli_error($conn));
    }
}

// Проверяем существование текущей книги в списке пользователя
if (isset($_SESSION['current_workbook_id'])) {
    $current_exists = false;
    foreach ($workbooks as $wb) {
        if ($wb['id'] == $_SESSION['current_workbook_id']) {
            $current_exists = true;
            break;
        }
    }
    if (!$current_exists) {
        unset($_SESSION['current_workbook_id']);
    }
}

// Устанавливаем текущую книгу (последнюю редактируемую или первую)
if (!isset($_SESSION['current_workbook_id']) && count($workbooks) > 0) {
    $_SESSION['current_workbook_id'] = $workbooks[0]['id'];
}
$current_workbook_id = $_SESSION['current_workbook_id'] ?? 0;

// Получаем информацию о текущей книге
if ($current_workbook_id) {
    $query = "SELECT * FROM workbooks WHERE id = $current_workbook_id AND user_id = $user_id";
    $result = mysqli_query($conn, $query);
    if ($result) {
        $current_workbook = mysqli_fetch_assoc($result);
    }
    
    // Получаем листы текущей книги
    $query = "SELECT * FROM sheets WHERE workbook_id = $current_workbook_id ORDER BY position";
    $result = mysqli_query($conn, $query);
    if ($result) {
        while ($row = mysqli_fetch_assoc($result)) {
            $sheets[] = $row;
        }
    }
}

// Если нет листов, создаем первый лист
if (count($sheets) === 0 && $current_workbook_id) {
    $query = "INSERT INTO sheets (workbook_id, name, position, created_at) 
              VALUES ($current_workbook_id, 'Лист1', 1, NOW())";
    if (mysqli_query($conn, $query)) {
        $sheet_id = mysqli_insert_id($conn);
        $sheets[] = [
            'id' => $sheet_id,
            'workbook_id' => $current_workbook_id,
            'name' => 'Лист1',
            'position' => 1,
            'created_at' => date('Y-m-d H:i:s')
        ];
        $_SESSION['current_sheet_id'] = $sheet_id;
    }
}

$current_sheet_id = $_SESSION['current_sheet_id'] ?? (count($sheets) > 0 ? $sheets[0]['id'] : 0);
?>
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Web Excel</title>
    <link rel="stylesheet" href="styles/style.css">
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="header-left">
                <button class="head" id="new-workbook">
                    <span>Файл</span>
                </button>
                <button class="head" id="save-workbook">
                    <span>Сохранить</span>
                </button>
                <button class="head" id="load-workbook">
                    <span>Открыть</span>
                </button>
                <button class="head" id="delete-workbook">
                    <span>Удалить</span>
                </button>
                <span class="file-name" id="workbook-name"><?php echo $current_workbook ? $current_workbook['name'] : 'Новая книга'; ?></span>
            </div>
            <div class="header-right">
                <span>Пользователь: <?php echo $username; ?></span>
                <button class="head" id="logout">
                    <span>Выход</span>
                </button>
            </div>
        </div>
        
        <div class="tabs">
            <div class="tab active" data-tab="home">Главная</div>
            <div class="tab" data-tab="insert">Вставка</div>
            <div class="tab" data-tab="formulas">Формулы</div>
        </div>
        
        <div class="tab-content active" id="home-content">
        <div class="ribbon">
            <div class="ribbon-item" id="bold-btn">
                <div class="ribbon-icon">B</div>
                <div class="ribbon-text">Жирный</div>
            </div>
            <div class="ribbon-item" id="italic-btn">
                <div class="ribbon-icon"><i>I</i></div>
                <div class="ribbon-text">Курсив</div>
            </div>
            <div class="ribbon-item" id="underline-btn">
                <div class="ribbon-icon">U</div>
                <div class="ribbon-text">Подчеркивание</div>
            </div>
            <div class="ribbon-item" id="text-color-btn">
                <div class="ribbon-icon">A</div>
                <div class="ribbon-text">Цвет текста</div>
            </div>
            <div class="ribbon-item" id="bg-color-btn">
                <div class="ribbon-icon">▤</div>
                <div class="ribbon-text">Заливка</div>
            </div>
        </div>
            <div class="color-picker-container" id="colorPicker">
                <input type="color" id="colorInput" class="color-input" value="#ff0000">
                <button class="apply-btn" onclick="applyColor()">Применить</button>
            </div>
        </div>
        
        <div class="tab-content" id="insert-content">
            <div class="ribbon">
                <div class="ribbon-item" onclick="createChart()">
                    <div class="ribbon-icon">📊</div>
                    <div class="ribbon-text">Диаграмма</div>
                </div>
                <div class="ribbon-item" onclick="insertImage()">
                    <div class="ribbon-icon">🖼️</div>
                    <div class="ribbon-text">Изображение</div>
                </div>
                <div class="ribbon-item" onclick="insertLink()">
                    <div class="ribbon-icon">🔗</div>
                    <div class="ribbon-text">Ссылка</div>
                </div>
            </div>
        </div>
        
        <div class="tab-content" id="formulas-content">
            <div class="ribbon">
                <div class="ribbon-item" onclick="insertFormula('SUM')">
                    <div class="ribbon-icon">∑</div>
                    <div class="ribbon-text">СУММ</div>
                </div>
                <div class="ribbon-item" onclick="insertFormula('AVERAGE')">
                    <div class="ribbon-icon">x̄</div>
                    <div class="ribbon-text">СРЗНАЧ</div>
                </div>
                <div class="ribbon-item" onclick="insertFormula('MAX')">
                    <div class="ribbon-icon">▲</div>
                    <div class="ribbon-text">МАКС</div>
                </div>
                <div class="ribbon-item" onclick="insertFormula('MIN')">
                    <div class="ribbon-icon">▼</div>
                    <div class="ribbon-text">МИН</div>
                </div>
                <div class="ribbon-item" onclick="insertFormula('COUNT')">
                    <div class="ribbon-icon">#</div>
                    <div class="ribbon-text">СЧЁТ</div>
                </div>
            </div>
        </div>
        
        <div class="formula-bar">
            <div class="name-box" id="active-cell">A1</div>
            <input type="text" class="formula-input" id="formula-input" placeholder="Введите формулу или значение">
         </div>
        
        <div class="sheet">
        <div class="sheet-container">
            <div class="column-headers" id="column-headers"></div>
            <div class="row-headers" id="row-headers"></div>
            <div class="sheet-content" id="sheet-content"></div>
            <div class="images-container" id="images-container"></div>
        </div>
    </div>
        
        <div class="sheet-tabs" id="sheet-tabs">
        <?php if (count($sheets) > 0): ?>
            <?php foreach ($sheets as $sheet): ?>
            <div class="sheet-tab <?php echo $sheet['id'] == $current_sheet_id ? 'active' : ''; ?>" data-sheet="<?php echo $sheet['id']; ?>">
                <span class="sheet-name"><?php echo $sheet['name']; ?></span>
                <div class="sheet-actions">
                    <button class="rename-sheet" title="Переименовать лист"><i class="fas fa-pencil-alt"></i></button>
                    <button class="delete-sheet" title="Удалить лист"><i class="fas fa-times"></i></button>
                </div>
            </div>
            <?php endforeach; ?>
        <?php endif; ?>
        <div class="sheet-tab add-sheet" id="add-sheet">+</div>
    </div>
        
        <div class="status-bar">
            <div id="status">Готово</div>
            <div>100%</div>
        </div>
    </div>

     <!-- Модальное окно для переименования листа -->
    <div id="rename-sheet-modal" class="modal">
        <div class="modal-content">
            <div class="modal-header">
                <h3 class="modal-title">Переименовать лист</h3>
                <button class="modal-close" onclick="closeModal('rename-sheet-modal')">×</button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label class="form-label">Новое название:</label>
                    <input type="text" id="new-sheet-name" class="form-input" placeholder="Введите название листа">
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" onclick="closeModal('rename-sheet-modal')">Отмена</button>
                <button class="btn btn-primary" onclick="confirmRenameSheet()">Переименовать</button>
            </div>
        </div>
    </div>
    <!-- Модальное окно для создания диаграммы -->
    <div id="chart-modal" class="modal">
        <div class="modal-content">
            <div class="modal-header">
                <h3 class="modal-title">Создать диаграмму</h3>
                <button class="modal-close" onclick="closeModal('chart-modal')">×</button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label class="form-label">Тип диаграммы:</label>
                    <select id="chart-type" class="form-input">
                        <option value="bar">Столбчатая</option>
                        <option value="line">Линейная</option>
                        <option value="pie">Круговая</option>
                        <option value="doughnut">Кольцевая</option>
                        <option value="radar">Лепестковая</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Диапазон данных (например, A1:B10):</label>
                    <input type="text" id="chart-range" class="form-input" placeholder="A1:B10">
                </div>
                <div class="form-group">
                    <label class="form-label">Заголовок:</label>
                    <input type="text" id="chart-title" class="form-input" placeholder="Заголовок диаграммы">
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" onclick="closeModal('chart-modal')">Отмена</button>
                <button class="btn btn-primary" onclick="insertChart()">Создать</button>
            </div>
        </div>
    </div>

    <!-- Модальное окно для работы с книгами -->
    <div id="workbook-modal" class="modal">
        <div class="modal-content">
            <div class="modal-header">
                <h3 class="modal-title" id="workbook-modal-title">Работа с книгами</h3>
                <button class="modal-close" onclick="closeModal('workbook-modal')">×</button>
            </div>
            <div class="modal-body" id="workbook-modal-body">
                <!-- Контент будет меняться в зависимости от действия -->
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" onclick="closeModal('workbook-modal')">Отмена</button>
                <button class="btn btn-primary" id="workbook-modal-action">Выполнить</button>
            </div>
        </div>
    </div>

    <!-- Модальное окно для вставки изображения -->
    <div id="image-modal" class="modal">
        <div class="modal-content">
            <div class="modal-header">
                <h3 class="modal-title">Вставить изображение</h3>
                <button class="modal-close" onclick="closeModal('image-modal')">×</button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label class="form-label">URL изображения:</label>
                    <input type="text" id="image-url" class="form-input" placeholder="https://example.com/image.jpg">
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" onclick="closeModal('image-modal')">Отмена</button>
                <button class="btn btn-primary" onclick="confirmInsertImage()">Вставить</button>
            </div>
        </div>
    </div>

    <!-- Модальное окно для вставки ссылки -->
    <div id="link-modal" class="modal">
        <div class="modal-content">
            <div class="modal-header">
                <h3 class="modal-title">Вставить ссылку</h3>
                <button class="modal-close" onclick="closeModal('link-modal')">×</button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label class="form-label">Текст ссылки:</label>
                    <input type="text" name="link-text" id="link-text" class="form-input" placeholder="Текст ссылки">
                </div>
                <div class="form-group">
                    <label class="form-label">URL:</label>
                    <input type="text" name="link-url" id="link-url" class="form-input" placeholder="https://example.com">
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" onclick="closeModal('link-modal')">Отмена</button>
                <button class="btn btn-primary" onclick="confirmInsertLink()">Вставить</button>
            </div>
        </div>
    </div>

                        
    <script>
        // Глобальные переменные, доступные из PHP
        const workbookId = <?php echo $current_workbook_id; ?>;
        const userId = <?php echo $user_id; ?>;
        let currentSheet = <?php echo $current_sheet_id; ?>;
    </script>
    <script src="js/cells.js"></script>
    <script src="js/main.js"></script>
    <script src="js/color.js"></script>
    <script src="js/formulas.js"></script>
    <script src="js/charts.js"></script>   
</body>
</html>