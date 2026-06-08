// 選択されたファイルを保持する配列
let selectedFiles = [];

// DOM要素の取得
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const fileListContainer = document.getElementById('file-list-container');
const fileList = document.getElementById('file-list');
const mergeBtn = document.getElementById('merge-btn');
const clearBtn = document.getElementById('clear-btn');
const statusDiv = document.getElementById('status');
const outputFilenameInput = document.getElementById('output-filename'); // 追加

// --- イベントリスナーの設定 ---

dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    handleFiles(e.dataTransfer.files);
});

dropZone.addEventListener('click', () => {
    fileInput.click();
});

fileInput.addEventListener('change', (e) => {
    handleFiles(e.target.files);
});

clearBtn.addEventListener('click', () => {
    selectedFiles = [];
    updateUI();
});

mergeBtn.addEventListener('click', mergePDFs);

// --- 関数定義 ---

function handleFiles(files) {
    for (let file of files) {
        if (file.type === 'application/pdf') {
            selectedFiles.push(file);
        } else {
            alert(`${file.name} はPDFファイルではないため除外されました。`);
        }
    }
    updateUI();
    fileInput.value = '';
}

// UI（ファイルリスト）の更新
function updateUI() {
    fileList.innerHTML = '';
    
    if (selectedFiles.length === 0) {
        fileListContainer.style.display = 'none';
        statusDiv.style.display = 'none';
        if (outputFilenameInput) outputFilenameInput.value = ''; // ファイル名入力欄もリセット
        return;
    }
    
    fileListContainer.style.display = 'block';
    
    selectedFiles.forEach((file, index) => {
        const li = document.createElement('li');
        li.className = 'file-item';
        li.draggable = true;
        li.dataset.index = index;
        
        const isFirst = index === 0;
        const isLast = index === selectedFiles.length - 1;

        li.innerHTML = `
            <div class="file-info">
                <span class="drag-handle">☰</span>
                <span class="file-name" title="${file.name}">${file.name}</span>
            </div>
            <div class="file-controls">
                <button class="order-btn" onclick="moveOrder(${index}, -1)" ${isFirst ? 'disabled' : ''}>▲</button>
                <button class="order-btn" onclick="moveOrder(${index}, 1)" ${isLast ? 'disabled' : ''}>▼</button>
                <button class="remove-btn" onclick="removeFile(${index})">&times;</button>
            </div>
        `;
        
        setupDragAndDropForSort(li);
        fileList.appendChild(li);
    });
}

// ボタンでの順番変更ロジック
window.moveOrder = function(index, direction) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= selectedFiles.length) return;
    
    const temp = selectedFiles[index];
    selectedFiles[index] = selectedFiles[targetIndex];
    selectedFiles[targetIndex] = temp;
    
    updateUI();
};

window.removeFile = function(index) {
    selectedFiles.splice(index, 1);
    updateUI();
};

// ドラッグ＆ドロップによる並び替えロジック
function setupDragAndDropForSort(item) {
    item.addEventListener('dragstart', (e) => {
        item.classList.add('dragging');
        e.dataTransfer.setData('text/plain', item.dataset.index);
    });

    item.addEventListener('dragend', () => {
        item.classList.remove('dragging');
    });

    item.addEventListener('dragover', (e) => {
        e.preventDefault();
        const draggingItem = document.querySelector('.dragging');
        if (!draggingItem) return;
        
        const siblings = [...fileList.querySelectorAll('.file-item:not(.dragging)')];
        
        const nextSibling = siblings.find(sibling => {
            const box = sibling.getBoundingClientRect();
            return e.clientY <= box.top + box.height / 2;
        });
        
        if (nextSibling) {
            fileList.insertBefore(draggingItem, nextSibling);
        } else {
            fileList.appendChild(draggingItem);
        }
    });

    item.addEventListener('drop', () => {
        const newOrder = [...fileList.querySelectorAll('.file-item')].map(li => 
            selectedFiles[parseInt(li.dataset.index)]
        );
        selectedFiles = newOrder;
        updateUI(); 
    });
}

// PDF結合メイン処理
async function mergePDFs() {
    if (selectedFiles.length < 2) {
        alert('結合するには2つ以上のPDFファイルを選択してください。');
        return;
    }

    showStatus('PDFを結合中... 少々お待ちください。');
    mergeBtn.disabled = true;

    try {
        const mergedPdf = await PDFLib.PDFDocument.create();

        for (const file of selectedFiles) {
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await PDFLib.PDFDocument.load(arrayBuffer);
            const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
            copiedPages.forEach((page) => mergedPdf.addPage(page));
        }

        const mergedPdfBytes = await mergedPdf.save();
        const blob = new Blob([mergedPdfBytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        
        // 【修正】ファイル名の決定ロジック
        let filename = outputFilenameInput.value.trim();
        if (!filename) {
            filename = 'merged_document'; // 入力がない場合はデフォルト名
        } else {
            // ユーザーが「.pdf」まで手入力してしまった場合に備えて末尾を削除
            if (filename.toLowerCase().endsWith('.pdf')) {
                filename = filename.slice(0, -4);
            }
        }
        const finalDownloadName = `${filename}.pdf`;

        const a = document.createElement('a');
        a.href = url;
        a.download = finalDownloadName; // 決定したファイル名をセット
        document.body.appendChild(a);
        a.click();
        
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showStatus('結合が完了し、ダウンロードされました！');
    } catch (error) {
        console.error(error);
        showStatus('エラーが発生しました。ファイルが破損していないか確認してください。');
    } finally {
        mergeBtn.disabled = false;
    }
}

function showStatus(message) {
    statusDiv.style.display = 'block';
    statusDiv.textContent = message;
}