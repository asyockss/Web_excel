// Глобальные переменные
let selectedCell = null;
let selectedCells = [];
let isSelecting = false;
let selectionStart = null;
let saveTimeout = null;
let pendingSaves = new Map();

// Функция инициализации таблицы
function initSheet(rows, cols) {
    const sheetContent = document.getElementById('sheet-content');
    // Сохраняем ID листа в data-атрибут
    sheetContent.dataset.sheetId = currentSheet;
    const rowHeaders = document.getElementById('row-headers');
    const columnHeaders = document.getElementById('column-headers');

    // Очистка
    sheetContent.innerHTML = '';
    rowHeaders.innerHTML = '';
    columnHeaders.innerHTML = '';

    // Создание заголовков столбцов
    for (let j = 0; j < cols; j++) {
        const colHeader = document.createElement('div');
        colHeader.className = 'column-header';
        colHeader.textContent = getColumnLetter(j);
        columnHeaders.appendChild(colHeader);
    }

    // Создание строк и ячеек
    for (let i = 0; i < rows; i++) {
        // Заголовок строки
        const rowHeader = document.createElement('div');
        rowHeader.className = 'row-header';
        rowHeader.textContent = i + 1;
        rowHeaders.appendChild(rowHeader);

        // Строка с ячейками
        const row = document.createElement('div');
        row.className = 'sheet-row';
        row.dataset.row = i;
        sheetContent.appendChild(row);

        for (let j = 0; j < cols; j++) {
            createCell(i, j, row);
        }
    }

    // Загрузка данных из базы данных
    loadSheetData();
    
    // Загрузка изображений
    loadImages();

    // Загрузка диаграмм
    loadCharts();
}

// Функция создания ячейки
function createCell(row, col, rowElement) {
    const cell = document.createElement('input');
    cell.type = 'text';
    cell.className = 'sheet-cell';
    cell.dataset.row = row;
    cell.dataset.col = col;
    cell.dataset.id = `${currentSheet}-${row}-${col}`;

    cell.addEventListener('focus', handleCellFocus);
    cell.addEventListener('blur', handleCellBlur);
    cell.addEventListener('mousedown', handleCellMouseDown);
    cell.addEventListener('mouseover', handleCellMouseOver);
    cell.addEventListener('keydown', handleCellKeyDown);

    rowElement.appendChild(cell);

    return cell;
}

// Обработчик фокуса на ячейке
function handleCellFocus(e) {
    selectedCell = this;
    updateCellAddress(this);

    // Показываем формулу или значение в строке формул
    const formulaInput = document.getElementById('formula-input');
    formulaInput.value = this.dataset.formula || this.value;

    // Выделяем ячейку
    document.querySelectorAll('.sheet-cell.selected').forEach(c => {
        c.classList.remove('selected');
    });
    this.classList.add('selected');
}

// Обработчик потери фокуса ячейкой
function handleCellBlur(e) {
    // Сохраняем данные ячейки
    saveCellData(this);
}

// Функция для вставки диапазона в формулу
function insertRangeToFormula(range) {
    const formulaInput = document.getElementById('formula-input');
    if (!formulaInput) return;

    // Сохраняем текущее состояние выделения
    const cursorPos = formulaInput.selectionStart;
    const currentValue = formulaInput.value;
    
    // Вставляем диапазон в текущую позицию курсора
    formulaInput.value = currentValue.substring(0, cursorPos) + range + currentValue.substring(formulaInput.selectionEnd);
    
    // Устанавливаем курсор после вставленного текста
    const newCursorPos = cursorPos + range.length;
    formulaInput.setSelectionRange(newCursorPos, newCursorPos);
    formulaInput.focus();
}

// Обработчик нажатия кнопки мыши на ячейке
function handleCellMouseDown(e) {
    const formulaInput = document.getElementById('formula-input');
    
    // Если поле ввода формулы активно и начинается с '=', вставляем адрес ячейки
    if (document.activeElement === formulaInput && formulaInput.value.startsWith('=')) {
        const address = getColumnLetter(parseInt(this.dataset.col)) + (parseInt(this.dataset.row) + 1);
        
        // Если нажат Shift - создаем диапазон
        if (e.shiftKey && selectionStart) {
            const startAddress = getColumnLetter(parseInt(selectionStart.dataset.col)) + 
                               (parseInt(selectionStart.dataset.row) + 1);
            const range = startAddress + ':' + address;
            insertRangeToFormula(range);
        } else {
            // Одиночная ячейка
            insertRangeToFormula(address);
            selectionStart = this;
        }
        
        e.preventDefault();
        return;
    }

    isSelecting = true;
    selectionStart = this;

    // Снимаем выделение со всех ячеек
    document.querySelectorAll('.sheet-cell.selected').forEach(c => {
        c.classList.remove('selected');
    });

    // Выделяем текущую ячейку
    this.classList.add('selected');
    selectedCells = [this];

    // Если нажата клавиша Ctrl, добавляем к выделению
    if (e.ctrlKey) {
        if (!selectedCells.includes(this)) {
            this.classList.add('selected');
            selectedCells.push(this);
        }
    }

    document.addEventListener('mouseup', handleMouseUp);
}

// Обработчик перемещения мыши над ячейкой
function handleCellMouseOver(e) {
    if (isSelecting) {
        highlightSelectionRange(selectionStart, this);
    }
}

// Обработчик нажатия клавиш на ячейке
function handleCellKeyDown(e) {
    // Навигация с помощью клавиш
    if (e.key === 'Tab') {
        e.preventDefault();
        navigateCells(0, 1);
    } else if (e.key === 'Enter') {
        e.preventDefault();
        navigateCells(1, 0);
    } else if (e.key === 'ArrowRight') {
        navigateCells(0, 1);
    } else if (e.key === 'ArrowLeft') {
        navigateCells(0, -1);
    } else if (e.key === 'ArrowDown') {
        navigateCells(1, 0);
    } else if (e.key === 'ArrowUp') {
        navigateCells(-1, 0);
    } else if (e.key === 'F2') {
        // Редактирование ячейки
        e.preventDefault();
        const formulaInput = document.getElementById('formula-input');
        formulaInput.value = this.dataset.formula || this.value;
        formulaInput.focus();
        formulaInput.select();
    }
}

// Сохранение данных нескольких ячеек
function saveCellsData(cellsData) {
    fetch('php/cells.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            sheet_id: currentSheet,
            cells: cellsData
        })
    })
    .then(response => {
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
    })
    .then(data => {
        if (!data.success) {
            console.error('Ошибка сохранения ячеек:', data.error);
        }
    })
    .catch(error => {
        console.error('Ошибка сети:', error);
    });
}

// Сохранение данных ячейки с использованием debounce
function saveCellData(cell) {
    const currentValue = cell.value;
    const currentFormula = cell.dataset.formula || '';
    const currentStyle = cell.dataset.style || '{}';

    // Проверяем, изменились ли данные
    if (cell.dataset.lastSavedValue === currentValue &&
        cell.dataset.lastSavedFormula === currentFormula &&
        cell.dataset.lastSavedStyle === currentStyle) {
        return; // Данные не изменились, выходим
    }

    const style = {
        fontWeight: cell.style.fontWeight,
        fontStyle: cell.style.fontStyle,
        textDecoration: cell.style.textDecoration,
        color: cell.style.color,
        backgroundColor: cell.style.backgroundColor,
    };

    cell.dataset.style = JSON.stringify(style);

    // Сохраняем текущие значения для будущих проверок
    cell.dataset.lastSavedValue = currentValue;
    cell.dataset.lastSavedFormula = currentFormula;
    cell.dataset.lastSavedStyle = cell.dataset.style;

    pendingSaves.set(`${cell.dataset.row}-${cell.dataset.col}`, {
        sheet_id: currentSheet,
        row: cell.dataset.row,
        col: cell.dataset.col,
        value: currentValue,
        formula: currentFormula,
        style: cell.dataset.style
    });

    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(savePendingCells, 500);
}

// Сохранение всех ожидающих ячеек одним запросом
function savePendingCells() {
    if (pendingSaves.size === 0) return;

    const cellsData = Array.from(pendingSaves.values());
    pendingSaves.clear();

    fetch('php/cells.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            action: 'save_multiple',
            cells: cellsData
        })
    })
    .then(response => {
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
    })
    .then(data => {
        if (!data.success) {
            console.error('Ошибка сохранения ячеек:', data.error);
        }
    })
    .catch(error => {
        console.error('Ошибка сети:', error);
        // Возвращаем ячейки в очередь при ошибке
        cellsData.forEach(cell => {
            pendingSaves.set(`${cell.row}-${cell.col}`, cell);
        });
    });
}

// Сохранение всех данных листа
function saveSheetData() {
    const sheet_id = currentSheet;
    const cellsData = [];
    const sheetContent = document.getElementById('sheet-content');
    
    document.querySelectorAll('.sheet-cell').forEach(cell => {
        cellsData.push({
            sheet_id: sheet_id, // Используем актуальный ID
            row: cell.dataset.row,
            col: cell.dataset.col,
            value: cell.value,
            formula: cell.dataset.formula || '',
            style: cell.dataset.style || '{}'
        });
    });

    fetch('php/cells.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            action: 'save_multiple',
            cells: cellsData
        })
    })
    .then(response => response.json())
    .then(data => {
        if (!data.success) {
            console.error('Ошибка сохранения листа:', data.error);
        }
    })
    .catch(error => {
        console.error('Ошибка сети:', error);
    });
}

// Загрузка данных листа
function loadSheetData() {
    fetch(`php/cells.php?sheet_id=${currentSheet}`)
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            data.cells.forEach(cellData => {
                const cell = document.querySelector(`.sheet-cell[data-row="${cellData.row_index}"][data-col="${cellData.column_index}"]`);
                if (cell) {
                    cell.value = cellData.value;
                    cell.dataset.lastSavedValue = cellData.value;

                    if (cellData.formula) {
                        cell.dataset.formula = cellData.formula;
                        cell.dataset.lastSavedFormula = cellData.formula;
                        evaluateFormula(cell);
                    }
                    
                    // Восстанавливаем стили
                    if (cellData.style) {
                        try {
                            const style = JSON.parse(cellData.style);
                            // Применяем стили даже если объект пустой
                            cell.style.fontWeight = style.fontWeight || '';
                            cell.style.fontStyle = style.fontStyle || '';
                            cell.style.textDecoration = style.textDecoration || '';
                            cell.style.color = style.color || '';
                            cell.style.backgroundColor = style.backgroundColor || '';
                            // Сохраняем в dataset для последующего сохранения
                            cell.dataset.style = cellData.style;
                        } catch (e) {
                            console.error('Ошибка парсинга стилей:', e, cellData.style);
                        }
                    }
                }
            });
        }
    });
}

// Завершение выделения мышью
function handleMouseUp(e) {
    isSelecting = false;
    document.removeEventListener('mouseup', handleMouseUp);
}

// Навигация по ячейкам с помощью клавиш
function navigateCells(rowDelta, colDelta) {
    if (!selectedCell) return;

    const row = parseInt(selectedCell.dataset.row) + rowDelta;
    const col = parseInt(selectedCell.dataset.col) + colDelta;

    if (row >= 0 && col >= 0) {
        const nextCell = document.querySelector(`.sheet-cell[data-row="${row}"][data-col="${col}"]`);
        if (nextCell) {
            nextCell.focus();
        }
    }
}

// Обновление отображаемого адреса активной ячейки
function updateCellAddress(cell) {
    const address = getColumnLetter(parseInt(cell.dataset.col)) + (parseInt(cell.dataset.row) + 1);
    document.getElementById('active-cell').textContent = address;
}

// Выделение диапазона ячеек
function highlightSelectionRange(startCell, endCell) {
    const startRow = parseInt(startCell.dataset.row);
    const startCol = parseInt(startCell.dataset.col);
    const endRow = parseInt(endCell.dataset.row);
    const endCol = parseInt(endCell.dataset.col);

    const minRow = Math.min(startRow, endRow);
    const maxRow = Math.max(startRow, endRow);
    const minCol = Math.min(startCol, endCol);
    const maxCol = Math.max(startCol, endCol);

    // Если редактируется формула - обновляем её
    const formulaInput = document.getElementById('formula-input');
    if (formulaInput && document.activeElement === formulaInput && 
        formulaInput.value.startsWith('=') && isSelecting) {
        const startAddress = getColumnLetter(minCol) + (minRow + 1);
        const endAddress = getColumnLetter(maxCol) + (maxRow + 1);
        insertRangeToFormula(startAddress + ':' + endAddress);
    }

    // Снимаем выделение со всех ячеек
    document.querySelectorAll('.sheet-cell.selected').forEach(c => {
        c.classList.remove('selected');
    });

    selectedCells = [];

    // Выделяем диапазон ячеек
    for (let r = minRow; r <= maxRow; r++) {
        for (let c = minCol; c <= maxCol; c++) {
            const cell = document.querySelector(`.sheet-cell[data-row="${r}"][data-col="${c}"]`);
            if (cell) {
                cell.classList.add('selected');
                selectedCells.push(cell);
            }
        }
    }
    updateStatusBar();
}

function updateStatusBar() {
    const statusBar = document.getElementById('status');
    const count = selectedCells.length;
    
    if (count === 0) {
        statusBar.textContent = 'Готово';
        return;
    }
    
    // Считаем сумму числовых значений
    let sum = 0;
    let hasNumbers = false;
    
    selectedCells.forEach(cell => {
        const value = parseFloat(cell.value);
        if (!isNaN(value)) {
            sum += value;
            hasNumbers = true;
        }
    });
    
    if (hasNumbers) {
        statusBar.textContent = `${count} ячеек, Сумма: ${sum}`;
    } else {
        statusBar.textContent = `${count} ячеек`;
    }
}

// Получение буквы столбца по индексу
function getColumnLetter(index) {
    let result = '';
    let num = index;

    do {
        result = String.fromCharCode(65 + (num % 26)) + result;
        num = Math.floor(num / 26) - 1;
    } while (num >= 0);

    return result;
}