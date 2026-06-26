// Функция для создания диаграммы
function createChart() {
    document.getElementById('chart-modal').style.display = 'flex';
}

// Функция для вставки диаграммы
function insertChart() {
    const type = document.getElementById('chart-type').value;
    const range = document.getElementById('chart-range').value;
    const title = document.getElementById('chart-title').value;

    if (!range || !range.includes(':')) {
        alert('Укажите корректный диапазон данных (например, A1:B10)');
        return;
    }

    // Парсим диапазон
    const [start, end] = range.split(':');
    const startCol = start.replace(/\d/g, '');
    const startRow = parseInt(start.replace(/\D/g, '')) - 1;
    const endCol = end.replace(/\d/g, '');
    const endRow = parseInt(end.replace(/\D/g, '')) - 1;

    // Конвертируем буквы столбцов в индексы
    const startColIndex = columnLetterToIndex(startCol);
    const endColIndex = columnLetterToIndex(endCol);

    // Собираем данные для диаграммы
    const labels = [];
    const datasets = [];

    // Предполагаем, что первый столбец - labels (метки)
    // Первая строка - заголовки серий, если они текст (не числа)
    let hasHeaders = true;
    for (let c = startColIndex + 1; c <= endColIndex; c++) {
        const headerCell = document.querySelector(`.sheet-cell[data-row="${startRow}"][data-col="${c}"]`);
        if (headerCell && isNaN(parseFloat(headerCell.value))) {
            hasHeaders = true;
        } else {
            hasHeaders = false;
            break;
        }
    }
    
    // Собираем labels из первого столбца
    for (let r = hasHeaders ? startRow + 1 : startRow; r <= endRow; r++) {
        const labelCell = document.querySelector(`.sheet-cell[data-row="${r}"][data-col="${startColIndex}"]`);
        labels.push(labelCell ? labelCell.value || `Row ${r + 1}` : `Row ${r + 1}`);
    }
    
    // Генерируем цветовую палитру на основе количества рядов
    const colorPalette = generateColorPalette(endColIndex - startColIndex);
    
    // Собираем datasets из остальных столбцов
for (let c = startColIndex + 1; c <= endColIndex; c++) {
    const data = [];
    let label = getColumnLetter(c);

    // Заголовок серии из первой строки, если hasHeaders
    if (hasHeaders) {
        const headerCell = document.querySelector(`.sheet-cell[data-row="${startRow}"][data-col="${c}"]`);
        label = headerCell ? headerCell.value || label : label;
    }

    // Данные начиная с (hasHeaders ? startRow + 1 : startRow)
    for (let r = hasHeaders ? startRow + 1 : startRow; r <= endRow; r++) {
        const cell = document.querySelector(`.sheet-cell[data-row="${r}"][data-col="${c}"]`);
        if (cell) {
            const value = parseFloat(cell.value.replace(',', '.'));
            data.push(isNaN(value) ? 0 : value);
        } else {
            data.push(0);
        }
    }
      // Генерируем цветовую палитру для каждого элемента данных
      const colorPalette = generateColorPalette(data.length);
      const backgroundColors = colorPalette.map(color => color.background);
      const borderColors = colorPalette.map(color => color.border);
  
      datasets.push({
          label: label,
          data: data,
          backgroundColor: backgroundColors,
          borderColor: borderColors,
          borderWidth: 1
      });
    }

    // Создаем конфигурацию диаграммы
    const chartConfig = {
        type: type,
        data: {
            labels: labels,
            datasets: datasets
        },
        options: {
            responsive: false,
            plugins: {
                title: {
                    display: true,
                    text: title
                }
            }
        }
    };

    if (type === 'pie' || type === 'doughnut') {
        chartConfig.options = {
            ...chartConfig.options,
            plugins: {
                ...chartConfig.options.plugins,
                legend: {
                    display: true,
                    position: 'right'
                }
            }
        };
    }

    // Создаем canvas для диаграммы
    const chartContainer = document.createElement('div');
    chartContainer.className = 'chart-container';
    chartContainer.style.margin = '20px';
    chartContainer.style.padding = '10px';
    chartContainer.style.border = '1px solid #ddd';
    chartContainer.style.borderRadius = '5px';
    chartContainer.style.position = 'relative';

    const closeBtn = document.createElement('button');
    closeBtn.style.position = 'absolute';
    closeBtn.style.right = '5px';
    closeBtn.style.top = '5px';
    closeBtn.style.background = '#ff4444';
    closeBtn.style.color = 'white';
    closeBtn.style.border = 'none';
    closeBtn.style.borderRadius = '50%';
    closeBtn.style.width = '20px';
    closeBtn.style.height = '20px';
    closeBtn.style.cursor = 'pointer';
    closeBtn.onclick = function() {
        deleteChart(chartId);
        chartContainer.remove();
    };

    const chartCanvas = document.createElement('canvas');
    chartCanvas.width = 500;
    chartCanvas.height = 300;
    chartContainer.appendChild(closeBtn);
    chartContainer.appendChild(chartCanvas);

    // Добавляем диаграмму на страницу
    // const sheetContainer = document.querySelector('.sheet-container');
    // sheetContainer.parentNode.insertBefore(chartContainer, sheetContainer.nextSibling);

    // // Создаем диаграмму
    // const chart = new Chart(chartCanvas, chartConfig);

    // Сохраняем диаграмму в БД
    saveChart({
        type: type,
        range: range,
        title: title,
        chart_config: JSON.stringify(chartConfig)
    })
    .then(data => {
        if (data.success) {
            const chartId = data.chart_id; // Получаем ID из ответа сервера
            
            // Создаем контейнер для диаграммы
            const chartContainer = document.createElement('div');
            chartContainer.className = 'chart-container';
            chartContainer.style.margin = '20px';
            chartContainer.style.padding = '10px';
            chartContainer.style.border = '1px solid #ddd';
            chartContainer.style.borderRadius = '5px';
            chartContainer.style.position = 'relative';
            chartContainer.dataset.chartId = chartId; // Сохраняем ID в data-атрибут

            const closeBtn = document.createElement('button');
            closeBtn.style.position = 'absolute';
            closeBtn.style.right = '5px';
            closeBtn.style.top = '5px';
            closeBtn.style.background = '#ff4444';
            closeBtn.style.color = 'white';
            closeBtn.style.border = 'none';
            closeBtn.style.borderRadius = '50%';
            closeBtn.style.width = '20px';
            closeBtn.style.height = '20px';
            closeBtn.style.cursor = 'pointer';
            closeBtn.onclick = function() {
                deleteChart(chartContainer.dataset.chartId); // Используем сохраненный ID
                chartContainer.remove();
            };

            const chartCanvas = document.createElement('canvas');
            chartCanvas.width = 500;
            chartCanvas.height = 300;
            chartContainer.appendChild(closeBtn);
            chartContainer.appendChild(chartCanvas);

            // Добавляем диаграмму на страницу
            const sheetContainer = document.querySelector('.sheet-container');
            sheetContainer.parentNode.insertBefore(chartContainer, sheetContainer.nextSibling);

            // Создаем диаграмму
            new Chart(chartCanvas, chartConfig);

            closeModal('chart-modal');
        } else {
            console.error('Ошибка сохранения диаграммы:', data.error);
        }
    })
    .catch(error => {
        console.error('Ошибка сети:', error);
    });
}
// Функция для генерации цветовой палитры
function generateColorPalette(count) {
    const palette = [];
    const hueStep = 360 / count;
    
    for (let i = 0; i < count; i++) {
        const hue = i * hueStep;
        const backgroundColor = `hsla(${hue}, 70%, 65%, 0.7)`;
        const borderColor = `hsla(${hue}, 70%, 45%, 1)`;
        palette.push({ background: backgroundColor, border: borderColor });
    }
    
    return palette;
}
// Функция для преобразования букв столбца в индекс
function columnLetterToIndex(letter) {
    let index = 0;
    for (let i = 0; i < letter.length; i++) {
        index = index * 26 + (letter.charCodeAt(i) - 64);
    }
    return index - 1;
}
// Функция для получения диапазона выделенных ячеек
function getSelectedRange() {
    if (selectedCells.length === 0) return null;
    
    let minRow = Number.MAX_SAFE_INTEGER;
    let maxRow = 0;
    let minCol = Number.MAX_SAFE_INTEGER;
    let maxCol = 0;

    selectedCells.forEach(cell => {
        const row = parseInt(cell.dataset.row);
        const col = parseInt(cell.dataset.col);
        if (row < minRow) minRow = row;
        if (row > maxRow) maxRow = row;
        if (col < minCol) minCol = col;
        if (col > maxCol) maxCol = col;
    });

    const startColLetter = getColumnLetter(minCol);
    const endColLetter = getColumnLetter(maxCol);
    return `${startColLetter}${minRow + 1}:${endColLetter}${maxRow + 1}`;
}

// Функция для создания диаграммы
function createChart() {
    // Автоматически заполняем диапазон, если есть выделение
    const selectedRange = getSelectedRange();
    if (selectedRange) {
        document.getElementById('chart-range').value = selectedRange;
    }
    
    document.getElementById('chart-modal').style.display = 'flex';
}

// Функция для сохранения диаграммы в БД
function saveChart(chartData) {
    return fetch('php/charts.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            action: 'save',
            sheet_id: currentSheet,
            chart_data: chartData
        })
    })
    .then(response => response.json());
}

// Функция для загрузки диаграмм листа
function loadCharts() {
    fetch(`php/charts.php?sheet_id=${currentSheet}`)
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            data.charts.forEach(chartData => {
                renderChartFromData(chartData);
            });
        }
    })
    .catch(error => {
        console.error('Ошибка загрузки диаграмм:', error);
    });
}

// Функция для отрисовки диаграммы из данных
function renderChartFromData(chartData) {
    const chartConfig = JSON.parse(chartData.chart_config);
    
    const chartContainer = document.createElement('div');
    chartContainer.className = 'chart-container';
    chartContainer.style.margin = '20px';
    chartContainer.style.padding = '10px';
    chartContainer.style.border = '1px solid #ddd';
    chartContainer.style.borderRadius = '5px';
    chartContainer.style.position = 'relative';
    chartContainer.dataset.chartId = chartData.id;

    const closeBtn = document.createElement('button');
    closeBtn.style.position = 'absolute';
    closeBtn.style.right = '5px';
    closeBtn.style.top = '5px';
    closeBtn.style.background = '#ff4444';
    closeBtn.style.color = 'white';
    closeBtn.style.border = 'none';
    closeBtn.style.borderRadius = '50%';
    closeBtn.style.width = '20px';
    closeBtn.style.height = '20px';
    closeBtn.style.cursor = 'pointer';
    closeBtn.onclick = function() {
        deleteChart(chartData.id);
        chartContainer.remove();
    };

    const chartCanvas = document.createElement('canvas');
    chartCanvas.width = 500;
    chartCanvas.height = 300;
    chartContainer.appendChild(closeBtn);
    chartContainer.appendChild(chartCanvas);

    // Добавляем диаграмму на страницу
    const sheetContainer = document.querySelector('.sheet-container');
    sheetContainer.parentNode.insertBefore(chartContainer, sheetContainer.nextSibling);

    // Создаем диаграмму
    new Chart(chartCanvas, chartConfig);
}

// Функция для удаления диаграммы
function deleteChart(chartId) {
    fetch('php/charts.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            action: 'delete',
            chart_id: chartId
        })
    })
    .catch(error => {
        console.error('Ошибка удаления диаграммы:', error);
    });
}