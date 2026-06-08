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

// --- イベントリスナーの設定 ---

// ドラッグ＆ドロップの視覚効果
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

// クリックでファイル選択
dropZone.addEventListener('click', () => {
    fileInput.click();
});

fileInput.addEventListener('change', (e) => {
    handleFiles(e.target.files);
});

// 全消去ボタン
clearBtn.addEventListener('click', () => {
    selectedFiles = [];
    updateUI();
});

// 結合ボタン
mergeBtn.addEventListener('click', mergePDFs);

// --- 関数定義 ---

// 入力されたファイルを配列に追加
function handleFiles(files) {
    for (let file of files) {
        if (file.type === 'application/pdf') {
            selectedFiles.push(file);
        } else {
            alert(`${file.name} はPDFファイルではないため除外されました。`);
        }
    }
    updateUI();
    fileInput.value = ''; // 同じファイルを再度選択できるようにリセット
}

// UI（ファイルリスト）の更新
function updateUI() {
    fileList.innerHTML = '';
    
    if (selectedFiles.length === 0) {
        fileListContainer.style.display = 'none';
        statusDiv.style.display = 'none';
        return;
    }
    
    fileListContainer.style.display = 'block';
    
    selectedFiles.forEach((file, index) => {
        const li = document.createElement('li');
        li.className = 'file-item';
        li.draggable = true; // 並び替え用にドラッグ可能にする
        li.dataset.index = index;
        
        li.innerHTML = `
            <span class="file-name">${file.name}</span>
            <button class="remove-btn" onclick="removeFile(${index})">&times;</button>
        `;
        
        // ドラッグ＆ドロップによる並び替えイベントの登録
        setupDragAndDropForSort(li);
        
        fileList.appendChild(li);
    });
}

// 特定のファイルをリストから削除
window.removeFile = function(index) {
    selectedFiles.splice(index, 1);
    updateUI();
};

// リストアイテムのドラッグ＆ドロップ並び替えロジック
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
        const siblings = [...fileList.querySelectorAll('.file-item:not(.dragging)')];
        
        // マウス位置に最も近い兄弟要素を探す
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

    // ドロップ時に配列のデータを並び替える
    item.addEventListener('drop', () => {
        const newOrder = [...fileList.querySelectorAll('.file-item')].map(li => 
            selectedFiles[parseInt(li.dataset.index)]
        );
        selectedFiles = newOrder;
        updateUI(); // インデックスとUIを同期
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
        // 新しいPDFドキュメントを作成
        const mergedPdf = await PDFLib.PDFDocument.create();

        // 選択されたファイルを順番に処理
        for (const file of selectedFiles) {
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await PDFLib.PDFDocument.load(arrayBuffer);
            
            // 読み込んだPDFの全ページを取得
            const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
            
            // 新しいPDFにページを追加
            copiedPages.forEach((page) => mergedPdf.addPage(page));
        }

        // 結合データを保存してバイト配列化
        const mergedPdfBytes = await mergedPdf.save();

        // ダウンロード処理
        const blob = new Blob([mergedPdfBytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'merged_document.pdf';
        document.body.appendChild(a);
        a.click();
        
        // クリーンアップ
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