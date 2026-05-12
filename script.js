const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const uploadContent = document.getElementById('upload-content');
const processingContent = document.getElementById('processing-content');
const resultContent = document.getElementById('result-content');
const fileListContent = document.getElementById('file-list-content');
const fileListEl = document.getElementById('file-list');
const progressBar = document.getElementById('progress-bar');
const processingStatus = document.getElementById('processing-status');

const originalSizeEl = document.getElementById('original-size');
const compressedSizeEl = document.getElementById('compressed-size');
const savingsPercentEl = document.getElementById('savings-percent');
const downloadBtn = document.getElementById('download-btn');
const resetBtn = document.getElementById('reset-btn');
const mergeBtn = document.getElementById('merge-btn');
const addMoreBtn = document.getElementById('add-more-btn');

const compressTab = document.getElementById('compress-tab');
const mergeTab = document.getElementById('merge-tab');

let currentPdfBlob = null;
let currentFileName = '';
let currentMode = 'compress'; // 'compress' or 'merge'
let selectedFiles = [];

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

// Mode Switching
compressTab.addEventListener('click', () => setMode('compress'));
mergeTab.addEventListener('click', () => setMode('merge'));

function setMode(mode) {
    currentMode = mode;
    compressTab.classList.toggle('active', mode === 'compress');
    mergeTab.classList.toggle('active', mode === 'merge');
    resetUI();
}

// Event Listeners
dropZone.addEventListener('click', (e) => {
    if (e.target.closest('.browse-btn') || e.target.id === 'drop-zone' || e.target.closest('.upload-content')) {
        fileInput.click();
    }
});

dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    handleFiles(e.dataTransfer.files);
});

fileInput.addEventListener('change', (e) => {
    handleFiles(e.target.files);
});

addMoreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
});

mergeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handleMerge();
});

async function handleFiles(files) {
    const pdfFiles = Array.from(files).filter(f => f.type === 'application/pdf');
    if (pdfFiles.length === 0) return;

    if (currentMode === 'compress') {
        handleCompress(pdfFiles[0]);
    } else {
        selectedFiles = [...selectedFiles, ...pdfFiles];
        updateFileListUI();
    }
}

function updateFileListUI() {
    uploadContent.classList.add('hidden');
    fileListContent.classList.remove('hidden');
    fileListEl.innerHTML = '';

    selectedFiles.forEach((file, index) => {
        const item = document.createElement('div');
        item.className = 'file-item';
        item.innerHTML = `
            <div class="order-btns">
                <button class="order-btn up" ${index === 0 ? 'disabled' : ''} title="Nach oben">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <polyline points="18 15 12 9 6 15"></polyline>
                    </svg>
                </button>
                <button class="order-btn down" ${index === selectedFiles.length - 1 ? 'disabled' : ''} title="Nach unten">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                </button>
            </div>
            <div class="file-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                </svg>
            </div>
            <div class="file-info">
                <span class="file-name">${file.name}</span>
                <span class="file-size">${formatBytes(file.size)}</span>
            </div>
            <button class="remove-file" data-index="${index}" title="Entfernen">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
            </button>
        `;
        
        item.querySelector('.up').addEventListener('click', (e) => {
            e.stopPropagation();
            moveFile(index, -1);
        });

        item.querySelector('.down').addEventListener('click', (e) => {
            e.stopPropagation();
            moveFile(index, 1);
        });

        item.querySelector('.remove-file').addEventListener('click', (e) => {
            e.stopPropagation();
            selectedFiles.splice(index, 1);
            if (selectedFiles.length === 0) {
                resetUI();
            } else {
                updateFileListUI();
            }
        });
        
        fileListEl.appendChild(item);
    });
}

function moveFile(index, direction) {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= selectedFiles.length) return;
    
    const temp = selectedFiles[index];
    selectedFiles[index] = selectedFiles[newIndex];
    selectedFiles[newIndex] = temp;
    
    updateFileListUI();
}

async function handleCompress(file) {
    currentFileName = file.name;
    const originalSize = file.size;
    
    showProcessing();
    updateProgress(5, 'Initialisierung...');
    
    try {
        const arrayBuffer = await file.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;
        const numPages = pdf.numPages;
        
        const { jsPDF } = window.jspdf;
        const outputPdf = new jsPDF('p', 'mm', 'a4');
        
        for (let i = 1; i <= numPages; i++) {
            updateProgress(
                10 + Math.floor((i / numPages) * 80), 
                `Seite ${i} von ${numPages} wird optimiert...`
            );
            
            const page = await pdf.getPage(i);
            const viewport = page.getViewport({ scale: 1.5 });
            
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            
            await page.render({ canvasContext: context, viewport: viewport }).promise;
            const imgData = canvas.toDataURL('image/jpeg', 0.6);
            
            if (i > 1) outputPdf.addPage();
            
            const imgProps = outputPdf.getImageProperties(imgData);
            const pdfWidth = outputPdf.internal.pageSize.getWidth();
            const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
            
            outputPdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
        }
        
        updateProgress(95, 'PDF wird finalisiert...');
        const pdfOutput = outputPdf.output('blob');
        currentPdfBlob = pdfOutput;
        showResult(originalSize, pdfOutput.size);
        
    } catch (error) {
        console.error('Error processing PDF:', error);
        alert('Fehler beim Verarbeiten der PDF.');
        resetUI();
    }
}

async function handleMerge() {
    if (selectedFiles.length < 2) {
        alert('Bitte wählen Sie mindestens 2 PDFs zum Zusammenführen aus.');
        return;
    }

    showProcessing();
    updateProgress(10, 'PDFs werden geladen...');
    
    try {
        const mergedPdf = await PDFLib.PDFDocument.create();
        let totalOriginalSize = 0;

        for (let i = 0; i < selectedFiles.length; i++) {
            const file = selectedFiles[i];
            totalOriginalSize += file.size;
            updateProgress(
                10 + Math.floor((i / selectedFiles.length) * 80),
                `Dokument ${i + 1} von ${selectedFiles.length} wird hinzugefügt...`
            );

            const arrayBuffer = await file.arrayBuffer();
            const pdf = await PDFLib.PDFDocument.load(arrayBuffer);
            const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
            copiedPages.forEach((page) => mergedPdf.addPage(page));
        }

        updateProgress(95, 'Zusammengeführte PDF wird erstellt...');
        const mergedPdfBytes = await mergedPdf.save();
        currentPdfBlob = new Blob([mergedPdfBytes], { type: 'application/pdf' });
        currentFileName = 'merged_document.pdf';
        
        showResult(totalOriginalSize, currentPdfBlob.size);
        savingsPercentEl.textContent = "Zusammengeführt";
        savingsPercentEl.style.background = "rgba(99, 102, 241, 0.1)";
        savingsPercentEl.style.color = "var(--accent-primary)";
        
    } catch (error) {
        console.error('Error merging PDFs:', error);
        alert('Fehler beim Zusammenführen der PDFs.');
        resetUI();
    }
}

function updateProgress(percent, status) {
    progressBar.style.width = `${percent}%`;
    if (status) processingStatus.textContent = status;
}

function showProcessing() {
    uploadContent.classList.add('hidden');
    fileListContent.classList.add('hidden');
    resultContent.classList.add('hidden');
    processingContent.classList.remove('hidden');
}

function showResult(original, compressed) {
    processingContent.classList.add('hidden');
    resultContent.classList.remove('hidden');
    
    originalSizeEl.textContent = formatBytes(original);
    compressedSizeEl.textContent = formatBytes(compressed);
    
    if (currentMode === 'compress') {
        const savings = Math.max(0, Math.round(((original - compressed) / original) * 100));
        savingsPercentEl.textContent = `-${savings}% gespart`;
        
        if (savings <= 0) {
            savingsPercentEl.textContent = "Bereits optimiert";
            savingsPercentEl.style.background = "rgba(148, 163, 184, 0.1)";
            savingsPercentEl.style.color = "#94a3b8";
        } else {
            savingsPercentEl.style.background = "rgba(16, 185, 129, 0.1)";
            savingsPercentEl.style.color = "#10b981";
        }
    }
}

function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

downloadBtn.addEventListener('click', () => {
    if (!currentPdfBlob) return;
    const url = URL.createObjectURL(currentPdfBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentMode === 'compress' ? `optimized_${currentFileName}` : currentFileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
});

resetBtn.addEventListener('click', resetUI);

function resetUI() {
    resultContent.classList.add('hidden');
    processingContent.classList.add('hidden');
    fileListContent.classList.add('hidden');
    uploadContent.classList.remove('hidden');
    fileInput.value = '';
    currentPdfBlob = null;
    selectedFiles = [];
}
