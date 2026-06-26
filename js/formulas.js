// Глобальные переменные для формул
let formulaSuggestions = [];

// Функция применения формулы
function applyFormula() {
    const formulaInput = document.getElementById('formula-input');
    if (!selectedCell) return;

    if (formulaInput.value.startsWith('=')) {
        // Это формула
        selectedCell.dataset.formula = formulaInput.value;
        evaluateFormula(selectedCell);
    } else {
        // Простое значение
        selectedCell.value = formulaInput.value;
        delete selectedCell.dataset.formula;
    }

    formulaInput.value = '';
    selectedCell.focus();
    saveCellData(selectedCell);
}

// Функция вычисления формулы
function evaluateFormula(cell) {
    if (!cell.dataset.formula) return;

    let formula = cell.dataset.formula;
    if (formula.startsWith('=')) {
        formula = formula.substring(1);

        try {
            // Обрабатываем функции с диапазонами
            const processed = processFormulaWithRanges(formula);
            
            // Если после обработки осталось двоеточие - пропускаем вычисление
            if (processed.includes(':')) {
                return; // Не вычисляем формулу с необработанными диапазонами
            }

            // Заменяем одиночные ссылки на ячейки их значениями
            formula = processed.replace(/[A-Z]+\d+/g, match => {
                const address = parseCellAddress(match);
                const refCell = document.querySelector(`.sheet-cell[data-row="${address.row}"][data-col="${address.col}"]`);
                if (refCell && refCell.value !== '') {
                    return parseFloat(refCell.value) || 0;
                }
                return 0;
            });

            // Вычисляем выражение
            const result = eval(formula);
            cell.value = isNaN(result) ? '#ОШИБКА!' : result;
        } catch (e) {
            // Не выводим ошибку в консоль для необработанных диапазонов
            if (!e.message.includes('Необработанный диапазон')) {
                console.error('Ошибка вычисления формулы:', e);
            }
            cell.value = '#ОШИБКА!';
        }
    }
}
// Обработка формул с диапазонами
function processFormulaWithRanges(formula) {
    // Обработка функции СРЗНАЧ
    formula = formula.replace(/СРЗНАЧ\(([^)]+)\)/gi, (match, rangeStr) => {
        const values = getRangeValuesFromString(rangeStr);
        if (values.length > 0) {
            const sum = values.reduce((a, b) => a + b, 0);
            return sum / values.length;
        }
        return 0;
    });

    // Обработка функции СУММ
    formula = formula.replace(/СУММ\(([^)]+)\)/gi, (match, rangeStr) => {
        const values = getRangeValuesFromString(rangeStr);
        return values.reduce((a, b) => a + b, 0);
    });

    // Обработка функции МАКС
    formula = formula.replace(/МАКС\(([^)]+)\)/gi, (match, rangeStr) => {
        const values = getRangeValuesFromString(rangeStr);
        return values.length > 0 ? Math.max(...values) : 0;
    });

    // Обработка функции МИН
    formula = formula.replace(/МИН\(([^)]+)\)/gi, (match, rangeStr) => {
        const values = getRangeValuesFromString(rangeStr);
        return values.length > 0 ? Math.min(...values) : 0;
    });

    // Обработка функции СЧЁТ
    formula = formula.replace(/СЧЁТ\(([^)]+)\)/gi, (match, rangeStr) => {
        const values = getRangeValuesFromString(rangeStr, true);
        return values.length;
    });

    return formula;
}

// Получение значений из строки диапазона
function getRangeValuesFromString(rangeStr, countNonEmpty = false) {
    const values = [];
    
    // Обработка диапазона (A1:B2)
    if (rangeStr.includes(':')) {
        const [start, end] = rangeStr.split(':');
        const range = {
            start: parseCellAddress(start),
            end: parseCellAddress(end)
        };
        
        const minRow = Math.min(range.start.row, range.end.row);
        const maxRow = Math.max(range.start.row, range.end.row);
        const minCol = Math.min(range.start.col, range.end.col);
        const maxCol = Math.max(range.start.col, range.end.col);

        for (let r = minRow; r <= maxRow; r++) {
            for (let c = minCol; c <= maxCol; c++) {
                const cell = document.querySelector(`.sheet-cell[data-row="${r}"][data-col="${c}"]`);
                if (cell) {
                    if (countNonEmpty) {
                        if (cell.value !== '') {
                            values.push(parseFloat(cell.value) || 0);
                        }
                    } else {
                        const value = parseFloat(cell.value);
                        if (!isNaN(value)) {
                            values.push(value);
                        }
                    }
                }
            }
        }
    } else {
        // Одиночная ячейка
        const address = parseCellAddress(rangeStr);
        const cell = document.querySelector(`.sheet-cell[data-row="${address.row}"][data-col="${address.col}"]`);
        if (cell) {
            if (countNonEmpty) {
                if (cell.value !== '') {
                    values.push(parseFloat(cell.value) || 0);
                }
            } else {
                const value = parseFloat(cell.value);
                if (!isNaN(value)) {
                    values.push(value);
                }
            }
        }
    }

    return values;
}

// Функция для парсинга адреса ячейки
function parseCellAddress(address) {
    const colPart = address.replace(/[0-9]/g, '');
    const rowPart = address.replace(/[A-Z]/gi, '');

    let colIndex = 0;
    for (let i = 0; i < colPart.length; i++) {
        colIndex = colIndex * 26 + (colPart.charCodeAt(i) - 64);
    }

    return {
        row: parseInt(rowPart) - 1,
        col: colIndex - 1
    };
}

// Функция показа подсказок формул
// function showFormulaSuggestions(value) {
//     const suggestionsDiv = document.getElementById('formula-suggestions');
//     suggestionsDiv.innerHTML = '';
//     formulaSuggestions = [];

//     if (!value.startsWith('=')) return;

//     const formulaPart = value.substring(1).toUpperCase();
//     const functions = ['СУММ', 'СРЗНАЧ', 'МАКС', 'МИН', 'СЧЁТ', 'СЧЁТЕСЛИ'];
//     const matchingFunctions = functions.filter(f => f.startsWith(formulaPart));

//     if (matchingFunctions.length > 0) {
//         suggestionsDiv.style.display = 'block';
//         suggestionsDiv.style.left = (document.getElementById('formula-input').offsetLeft) + 'px';
//         suggestionsDiv.style.top = (document.getElementById('formula-input').offsetTop + document.getElementById('formula-input').offsetHeight) + 'px';

//         matchingFunctions.forEach(func => {
//             formulaSuggestions.push(func);
//             const div = document.createElement('div');
//             div.className = 'formula-suggestion';
//             div.textContent = func;
//             div.addEventListener('click', () => {
//                 document.getElementById('formula-input').value = '=' + func + '(';
//                 suggestionsDiv.innerHTML = '';
//                 formulaSuggestions = [];
//             });
//             suggestionsDiv.appendChild(div);
//         });
//     } else {
//         suggestionsDiv.style.display = 'none';
//     }
// }

// Вставка формулы в строку формул
function insertFormula(func) {
    if (!selectedCell) return;

    const formulaInput = document.getElementById('formula-input');
    let formula = '=';

    switch (func) {
        case 'SUM':
            formula += 'СУММ(';
            break;
        case 'AVERAGE':
            formula += 'СРЗНАЧ(';
            break;
        case 'MAX':
            formula += 'МАКС(';
            break;
        case 'MIN':
            formula += 'МИН(';
            break;
        case 'COUNT':
            formula += 'СЧЁТ(';
            break;
        case 'COUNTIF':
            formula += 'СЧЁТЕСЛИ(';
            break;
    }

    formulaInput.value = formula;
    formulaInput.focus();
}