// Основные функции Excel
document.addEventListener('DOMContentLoaded', function() {
    // Инициализация таблицы
    initSheet(30, 30);

    // Обработчики событий для вкладок
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            document.querySelectorAll('.tab-content').forEach(content => {
                content.classList.remove('active');
            });

            const tabName = tab.getAttribute('data-tab');
            document.getElementById(`${tabName}-content`).classList.add('active');
        });
    });

    // Обработчики для переключения листов
    document.querySelectorAll('.sheet-tab:not(.add-sheet)').forEach(tab => {
        tab.addEventListener('click', () => {
            switchSheet(parseInt(tab.getAttribute('data-sheet')));
        });
    });

    // Добавление нового листа
    document.getElementById('add-sheet').addEventListener('click', addNewSheet);

    // Обработчики для кнопок файлового меню
    document.getElementById('new-workbook').addEventListener('click', newWorkbook);
    document.getElementById('save-workbook').addEventListener('click', saveWorkbook);
    document.getElementById('load-workbook').addEventListener('click', loadWorkbook);
    document.getElementById('logout').addEventListener('click', logout);

    // Обработчик для поля ввода формул
    document.getElementById('formula-input').addEventListener('input', function(e) {
        // showFormulaSuggestions(this.value);
    });

    document.getElementById('formula-input').addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
            applyFormula();
        } else if (e.key === 'Escape') {
            this.value = '';
            if (selectedCell) selectedCell.focus();
        } else if (e.key === 'Tab') {
            e.preventDefault();
            if (formulaSuggestions.length > 0) {
                this.value = '=' + formulaSuggestions[0] + '(';
                this.setSelectionRange(this.value.length, this.value.length);
                document.getElementById('formula-suggestions').innerHTML = '';
                formulaSuggestions = [];
            }
        }
    });

    // Загружаем данные при старте
    if (currentSheet) {
        loadSheetData();
    }
});

// Добавление нового листа
function addNewSheet() {
    // Отправляем запрос на сервер для создания нового листа
    fetch('php/sheets.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            action: 'create',
            workbook_id: workbookId
            // name больше не отправляем, сервер сам сгенерирует
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            // Обновляем страницу для отображения нового листа
            location.reload();
        } else {
            alert('Ошибка при создании листа: ' + data.error);
        }
    })
    .catch(error => {
        console.error('Error:', error);
    });
}

// Переключение на другой лист
function switchSheet(sheetId) {
    // Сохраняем данные текущего листа
    saveSheetData();

    // Меняем текущий лист
    currentSheet = sheetId;

    // Полностью очищаем контейнеры перед загрузкой новых данных
    const imagesContainer = document.getElementById('images-container');
    const sheetContainer = document.querySelector('.sheet-container');
    
    // Удаляем все диаграммы и уничтожаем экземпляры Chart.js
    document.querySelectorAll('.chart-container').forEach(container => {
        const canvas = container.querySelector('canvas');
        if (canvas) {
            const chart = Chart.getChart(canvas);
            if (chart) {
                chart.destroy(); // Важно: уничтожаем экземпляр Chart.js
            }
        }
        container.remove();
    });

    // Очищаем контейнер изображений
    imagesContainer.innerHTML = '';

    // Обновляем активную вкладку
    document.querySelectorAll('.sheet-tab').forEach(tab => {
        tab.classList.remove('active');
    });

    const activeTab = document.querySelector(`.sheet-tab[data-sheet="${sheetId}"]`);
    if (activeTab) {
        activeTab.classList.add('active');
    }

    // Перерисовываем таблицу
    initSheet(30, 30);

    // Сохраняем текущий лист в сессии
    fetch('php/session.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            current_sheet_id: sheetId
        })
    })
    .catch(error => {
        console.error('Ошибка сохранения сессии:', error);
    });
}

// Создание новой книги
function newWorkbook() {
    showWorkbookModal('new', 'Создать новую книгу');
}

// Сохранение книги
function saveWorkbook() {
    // Сохраняем данные текущего листа
    saveSheetData();

    // Получаем название книги от пользователя
    const workbookName = prompt('Введите название книги:', document.getElementById('workbook-name').textContent);
    if (!workbookName) return;

    // Сохраняем книгу в базу данных
    fetch('php/workbooks.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            action: 'save',
            workbook_id: workbookId,
            name: workbookName
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            document.getElementById('workbook-name').textContent = workbookName;
            document.getElementById('status').textContent = 'Сохранено';
        } else {
            alert('Ошибка при сохранении книги: ' + data.error);
        }
    })
    .catch(error => {
        console.error('Error:', error);
    });
}

// Загрузка книги
function loadWorkbook() {
    showWorkbookModal('load', 'Выберите книгу для загрузки');
}

// Показ модального окна для работы с книгами
function showWorkbookModal(action, title) {
    document.getElementById('workbook-modal-title').textContent = title;
    const modalBody = document.getElementById('workbook-modal-body');
    const modalAction = document.getElementById('workbook-modal-action');

    if (action === 'new') {
        modalBody.innerHTML = `
            <div class="form-group">
                <label class="form-label">Название книги:</label>
                <input type="text" id="new-workbook-name" class="form-input" placeholder="Новая книга">
            </div>
        `;
        modalAction.textContent = 'Создать';
        modalAction.onclick = createNewWorkbook;
    } else if (action === 'load') {
        // Загружаем список книг пользователя
        fetch(`php/workbooks.php?user_id=${userId}`)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                let html = '<div class="workbook-list">';
                data.workbooks.forEach(workbook => {
                    html += `
                        <div class="workbook-item" data-id="${workbook.id}">
                            ${workbook.name} (${new Date(workbook.created_at).toLocaleDateString()})
                        </div>
                    `;
                });
                html += '</div>';
                modalBody.innerHTML = html;

                // Добавляем обработчики для выбора книги
                document.querySelectorAll('.workbook-item').forEach(item => {
                    item.addEventListener('click', function() {
                        document.querySelectorAll('.workbook-item').forEach(i => i.classList.remove('selected'));
                        this.classList.add('selected');
                    });
                });

                modalAction.textContent = 'Загрузить';
                modalAction.onclick = loadSelectedWorkbook;
            } else {
                modalBody.innerHTML = '<p>Ошибка загрузки списка книг: ' + data.error + '</p>';
            }
        })
        .catch(error => {
            modalBody.innerHTML = '<p>Ошибка загрузки списка книг</p>';
            console.error('Error:', error);
        });
    }

    document.getElementById('workbook-modal').style.display = 'flex';
}

// Создание новой книги (из модального окна)
function createNewWorkbook() {
    const name = document.getElementById('new-workbook-name').value || 'Новая книга';

    fetch('php/workbooks.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            action: 'create',
            name: name,
            user_id: userId
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            location.reload(); // Перезагружаем страницу для обновления данных
        } else {
            alert('Ошибка при создании книги: ' + data.error);
        }
    })
    .catch(error => {
        console.error('Error:', error);
    });
}

// Загрузка выбранной книги
function loadSelectedWorkbook() {
    const selected = document.querySelector('.workbook-item.selected');
    if (!selected) {
        alert('Выберите книгу для загрузки');
        return;
    }

    const workbookId = selected.getAttribute('data-id');

    fetch('php/session.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            current_workbook_id: workbookId
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            location.reload(); // Перезагружаем страницу для обновления данных
        } else {
            alert('Ошибка при загрузке книги: ' + data.error);
        }
    })
    .catch(error => {
        console.error('Error:', error);
    });
}

// Выход из системы
function logout() {
    // Сохраняем данные перед выходом
    saveSheetData();

    // Перенаправляем на страницу выхода
    window.location.href = 'php/logout.php';
}

// Функция для вставки изображения
function insertImage() {
    document.getElementById('image-modal').style.display = 'flex';
}

// Функция для подтверждения вставки изображения
function confirmInsertImage() {
    const url = document.getElementById('image-url').value;

    if (!url) {
        alert('Введите URL изображения');
        return;
    }

    // Проверяем валидность URL
    if (!isValidUrl(url)) {
        alert('Введите корректный URL изображения');
        return;
    }

    createImageElement(url);
    closeModal('image-modal');
    document.getElementById('image-url').value = '';
}

function isValidUrl(string) {
    try {
        new URL(string);
        return true;
    } catch (_) {
        return false;
    }
}

// Функция создания элемента изображения
function createImageElement(src) {
    const imgContainer = document.createElement('div');
    imgContainer.className = 'image-item';
    imgContainer.style.left = '50px';
    imgContainer.style.top = '50px';

    const img = document.createElement('img');
    img.src = src;
    img.onload = function() {
        // Сохраняем изображение в БД
        saveImageToDB(src, 50, 50, img.naturalWidth, img.naturalHeight, imgContainer);
    };
    img.onerror = function() {
        console.error('Ошибка загрузки изображения');
        imgContainer.remove();
    };

    const closeBtn = document.createElement('button');
    closeBtn.className = 'close-btn';
    closeBtn.innerHTML = '×';
    closeBtn.onclick = function(e) {
        e.stopPropagation();
        if (imgContainer.dataset.imageId) {
            deleteImage(imgContainer.dataset.imageId);
        }
        imgContainer.remove();
    };

    imgContainer.appendChild(closeBtn);
    imgContainer.appendChild(img);
    document.getElementById('images-container').appendChild(imgContainer);

    // Делаем изображение перемещаемым
    makeDraggable(imgContainer);
}

// Функция сохранения изображения в БД
function saveImageToDB(src, x, y, width, height, element) {
    // Если src является data URL (base64), преобразуем его в blob для уменьшения размера
    let processedSrc = src;
    let isBase64 = src.startsWith('data:image');
    
    if (isBase64) {
        // Для base64 изображений рекомендуется сохранять их на сервер как файлы
        console.log('Изображение в формате base64, размер:', src.length, 'символов');
    }
    
    fetch('php/images.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            action: 'save',
            sheet_id: currentSheet,
            src: processedSrc,
            x: x,
            y: y,
            width: width,
            height: height,
            // Добавляем image_id если он уже существует
            image_id: element.dataset.imageId || null
        })
    })
    .then(response => {
        // Проверяем, является ли ответ JSON
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
            throw new TypeError('Сервер вернул не JSON ответ');
        }
        return response.json();
    })
    .then(data => {
        if (data.success) {
            element.dataset.imageId = data.image_id;
            console.log('Изображение сохранено с ID:', data.image_id);
        } else {
            console.error('Ошибка сохранения изображения:', data.error);
        }
    })
    .catch(error => {
        console.error('Ошибка сети:', error);
    });
}

// Функция удаления изображения
function deleteImage(imageId) {
    fetch('php/images.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            action: 'delete',
            image_id: imageId
        })
    })
    .then(response => response.json())
    .then(data => {
        if (!data.success) {
            console.error('Ошибка удаления изображения:', data.error);
        }
    })
    .catch(error => {
        console.error('Ошибка сети:', error);
    });
}

// Функция загрузки изображений для текущего листа
function loadImages() {
    fetch(`php/images.php?sheet_id=${currentSheet}`)
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            data.images.forEach(imageData => {
                const imgContainer = document.createElement('div');
                imgContainer.className = 'image-item';
                imgContainer.style.left = imageData.x + 'px';
                imgContainer.style.top = imageData.y + 'px';
                imgContainer.dataset.imageId = imageData.id;

                const img = document.createElement('img');
                img.src = imageData.src;

                const closeBtn = document.createElement('button');
                closeBtn.className = 'close-btn';
                closeBtn.innerHTML = '×';
                closeBtn.onclick = function(e) {
                    e.stopPropagation();
                    deleteImage(imgContainer.dataset.imageId);
                    imgContainer.remove();
                };

                imgContainer.appendChild(closeBtn);
                imgContainer.appendChild(img);
                document.getElementById('images-container').appendChild(imgContainer);

                // Делаем изображение перемещаемым
                makeDraggable(imgContainer);
            });
        }
    });
}

// Функция для создания перетаскиваемого элемента
function makeDraggable(element) {
    let isDragging = false;
    let startX, startY, initialX, initialY;

    element.addEventListener('mousedown', function(e) {
        if (e.target.tagName === 'BUTTON') return;
        
        isDragging = true;
        startX = e.clientX;
        startY = e.clientY;
        initialX = parseInt(element.style.left) || 0;
        initialY = parseInt(element.style.top) || 0;
        
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', stopDrag);
        
        e.preventDefault();
    });

    function drag(e) {
        if (!isDragging) return;
        
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        
        element.style.left = (initialX + dx) + 'px';
        element.style.top = (initialY + dy) + 'px';
    }

    function stopDrag(e) {
        isDragging = false;
        document.removeEventListener('mousemove', drag);
        document.removeEventListener('mouseup', stopDrag);
        
        // Сохраняем новое положение в БД
        if (element.dataset.imageId) {
            const x = parseInt(element.style.left) || 0;
            const y = parseInt(element.style.top) || 0;
            const img = element.querySelector('img');
            
            // Немедленное обновление UI
            element.style.left = x + 'px';
            element.style.top = y + 'px';
            
            // Сохраняем в БД
            fetch('php/images.php', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    action: 'save',
                    sheet_id: currentSheet,
                    image_id: element.dataset.imageId, // обязательно передаем ID
                    src: img.src,
                    x: x,
                    y: y,
                    width: img.width,
                    height: img.height
                })
            })
            .then(response => response.json())
            .then(data => {
                if (!data.success) {
                    console.error('Ошибка сохранения позиции:', data.error);
                }
            });
        }
    }
}

// Функция для вставки ссылки
function insertLink() {
    document.getElementById('link-modal').style.display = 'flex';
}

// Функция для подтверждения вставки ссылки
function confirmInsertLink() {
    const text = document.getElementById('link-text').value;
    const url = document.getElementById('link-url').value;

    if (!text || !url) {
        alert('Заполните все поля');
        return;
    }

    if (!selectedCell) {
        alert('Выберите ячейку для вставки ссылки');
        return;
    }

    selectedCell.value = text;
    selectedCell.style.color = 'blue';
    selectedCell.style.textDecoration = 'underline';
    selectedCell.dataset.link = url;

    // Добавляем обработчик клика для открытия ссылки
    selectedCell.addEventListener('click', function(e) {
        if (e.ctrlKey && this.dataset.link) {
            window.open(this.dataset.link, '_blank');
        }
    });

    saveCellData(selectedCell);
    closeModal('link-modal');
    document.getElementById('status').textContent = 'Ссылка вставлена';
}

// Закрытие модального окна
function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}
document.getElementById('delete-workbook').addEventListener('click', deleteWorkbook);

// Функция удаления книги
function deleteWorkbook() {
    if (!confirm('Вы уверены, что хотите удалить эту книгу? Это действие нельзя отменить.')) {
        return;
    }

    fetch('php/workbooks.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            action: 'delete',
            workbook_id: workbookId
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            // Перенаправляем на страницу выбора/создания новой книги
            window.location.href = 'index.php';
        } else {
            alert('Ошибка при удалении книги: ' + data.error);
        }
    })
    .catch(error => {
        console.error('Error:', error);
    });
}

 // Функция для переименования листа
 function renameSheet(sheetId) {
    const sheetTab = document.querySelector(`.sheet-tab[data-sheet="${sheetId}"]`);
    const currentName = sheetTab.querySelector('.sheet-name').textContent;
    
    document.getElementById('new-sheet-name').value = currentName;
    renameSheetId = sheetId;
    
    document.getElementById('rename-sheet-modal').style.display = 'flex';
}

// Функция для подтверждения переименования
function confirmRenameSheet() {
    const newName = document.getElementById('new-sheet-name').value.trim();
    
    if (!newName) {
        alert('Введите название листа');
        return;
    }
    
    fetch('php/rename_sheet.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            sheet_id: renameSheetId,
            name: newName
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            const sheetTab = document.querySelector(`.sheet-tab[data-sheet="${renameSheetId}"]`);
            sheetTab.querySelector('.sheet-name').textContent = newName;
            
            // ОБНОВЛЯЕМ ТЕКУЩИЙ ЛИСТ
            currentSheet = renameSheetId;
            
            closeModal('rename-sheet-modal');
            document.getElementById('status').textContent = 'Лист переименован';
        } else {
            alert('Ошибка при переименовании: ' + data.error);
        }
    })
    .catch(error => {
        console.error('Error:', error);
    });
}

// Функция для удаления листа
function deleteSheet(sheetId) {
    if (!confirm('Вы уверены, что хотите удалить этот лист? Это действие нельзя отменить.')) {
        return;
    }
    
    // Нельзя удалить последний лист
    const sheetTabs = document.querySelectorAll('.sheet-tab:not(.add-sheet)');
    if (sheetTabs.length <= 1) {
        alert('Нельзя удалить последний лист. Создайте новый лист перед удалением этого.');
        return;
    }
    
    // Очищаем pendingSaves для удаляемого листа
    pendingSaves.forEach((value, key) => {
        if (value.sheet_id == sheetId) {
            pendingSaves.delete(key);
        }
    });
    
    fetch('php/delete_sheet.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            sheet_id: sheetId
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            const sheetTab = document.querySelector(`.sheet-tab[data-sheet="${sheetId}"]`);
            
            // Если удаляемый лист активный, переключаемся на первый доступный
            if (currentSheet == sheetId) {
                const otherSheets = document.querySelectorAll('.sheet-tab:not(.add-sheet):not([data-sheet="' + sheetId + '"])');
                if (otherSheets.length > 0) {
                    const newSheetId = parseInt(otherSheets[0].getAttribute('data-sheet'));
                    // Меняем текущий лист без сохранения (потому что удаляем)
                    currentSheet = newSheetId;
                    // Обновляем активную вкладку
                    document.querySelectorAll('.sheet-tab').forEach(tab => {
                        tab.classList.remove('active');
                    });
                    const newTab = document.querySelector(`.sheet-tab[data-sheet="${newSheetId}"]`);
                    if (newTab) {
                        newTab.classList.add('active');
                    }
                    // Перерисовываем таблицу
                    initSheet(30, 30);
                }
            }
            
            // Удаляем вкладку
            sheetTab.remove();
            document.getElementById('status').textContent = 'Лист удален';
        } else {
            alert('Ошибка при удалении листа: ' + data.error);
        }
    })
    .catch(error => {
        console.error('Error:', error);
    });
}
// Добавляем обработчики событий после загрузки DOM
document.addEventListener('DOMContentLoaded', function() {
    // Делегирование событий для кнопок на вкладках листов
    document.getElementById('sheet-tabs').addEventListener('click', function(e) {
        const sheetTab = e.target.closest('.sheet-tab');
        if (!sheetTab) return;
        
        const sheetId = parseInt(sheetTab.getAttribute('data-sheet'));
        
        // Обработка клика на кнопку переименования
        if (e.target.closest('.rename-sheet')) {
            e.stopPropagation();
            renameSheet(sheetId);
        }
        
        // Обработка клика на кнопку удаления
        if (e.target.closest('.delete-sheet')) {
            e.stopPropagation();
            deleteSheet(sheetId);
        }
    });
});