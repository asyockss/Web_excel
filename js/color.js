// Глобальные переменные для управления выбором цвета
var currentFormatStyle = '';

// Инициализация обработчиков событий
document.addEventListener('DOMContentLoaded', function() {
    // Назначение обработчиков для кнопок форматирования
    document.getElementById('bold-btn').addEventListener('click', function() {
        formatSelection('bold');
    });
    
    document.getElementById('italic-btn').addEventListener('click', function() {
        formatSelection('italic');
    });
    
    document.getElementById('underline-btn').addEventListener('click', function() {
        formatSelection('underline');
    });
    
    // Назначение обработчиков для кнопок цвета
    document.getElementById('text-color-btn').addEventListener('click', function() {
        showColorPicker('color');
    });
    
    document.getElementById('bg-color-btn').addEventListener('click', function() {
        showColorPicker('backgroundColor');
    });
});

// Показать палитру цветов
function showColorPicker(style) {
    const picker = document.getElementById('colorPicker');
    currentFormatStyle = style;
    
    // Позиционируем палитру рядом с кнопкой
    const ribbonItem = event.currentTarget;
    const rect = ribbonItem.getBoundingClientRect();
    picker.style.top = `${rect.bottom + window.scrollY + 5}px`;
    picker.style.left = `${rect.left + window.scrollX}px`;
    picker.style.display = 'block';
}

// Применить выбранный цвет
function applyColor() {
    const colorInput = document.getElementById('colorInput');
    const color = colorInput.value;
    
    if (color && currentFormatStyle) {
        formatSelection(currentFormatStyle, color);
    }
    
    // Скрываем палитру
    document.getElementById('colorPicker').style.display = 'none';
}

// Форматирование выделенных ячеек
function formatSelection(style, value) {
    if (selectedCells.length === 0) return;

    selectedCells.forEach(cell => {
        switch (style) {
            case 'bold':
                cell.style.fontWeight = cell.style.fontWeight === 'bold' ? 'normal' : 'bold';
                break;
            case 'italic':
                cell.style.fontStyle = cell.style.fontStyle === 'italic' ? 'normal' : 'italic';
                break;
            case 'underline':
                cell.style.textDecoration = cell.style.textDecoration === 'underline' ? 'none' : 'underline';
                break;
            case 'color':
                cell.style.color = value;
                break;
            case 'backgroundColor':
                cell.style.backgroundColor = value;
                break;
        }
        
        // Сохраняем стили в dataset
        const cellStyle = {
            fontWeight: cell.style.fontWeight,
            fontStyle: cell.style.fontStyle,
            textDecoration: cell.style.textDecoration,
            color: cell.style.color,
            backgroundColor: cell.style.backgroundColor,
        };
        cell.dataset.style = JSON.stringify(cellStyle);
        
        // Сохраняем изменения ячейки
        saveCellData(cell);
    });
}

// Закрытие палитры при клике вне ее области
document.addEventListener('click', function(e) {
    const picker = document.getElementById('colorPicker');
    const ribbonItems = document.querySelectorAll('.ribbon-item');
    
    if (picker.style.display === 'block' && 
        !picker.contains(e.target) && 
        !Array.from(ribbonItems).some(item => item.contains(e.target))) {
        picker.style.display = 'none';
    }
});