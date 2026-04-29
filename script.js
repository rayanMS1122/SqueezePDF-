const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const uploadContent = document.getElementById('upload-content');
const processingContent = document.getElementById('processing-content');
const resultContent = document.getElementById('result-content');
const progressBar = document.getElementById('progress-bar');
const processingStatus = document.getElementById('processing-status');

const originalSizeEl = document.getElementById('original-size');
const compressedSizeEl = document.getElementById('compressed-size');
const savingsPercentEl = document.getElementById('savings-percent');
const downloadBtn = document.getElementById('download-btn');
const resetBtn = document.getElementById('reset-btn');

let currentPdfBlob = null;
let currentFileName = '';

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

// Event Listeners
dropZone.addEventListener('click', () => fileInput.click());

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
    const files = e.dataTransfer.files;
    if (files.length > 0 && files[0].type === 'application/pdf') {
        handleFile(files[0]);
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFile(e.target.files[0]);
    }
});

async function handleFile(file) {
    currentFileName = file.name;
    const originalSize = file.size;
    
    showProcessing();
    updateProgress(5, 'Initialisierung...');
    
    try {
        const arrayBuffer = await file.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;
        const numPages = pdf.numPages;
        
        // Initialize jsPDF
        const { jsPDF } = window.jspdf;
        const outputPdf = new jsPDF('p', 'mm', 'a4');
        
        for (let i = 1; i <= numPages; i++) {
            updateProgress(
                10 + Math.floor((i / numPages) * 80), 
                `Seite ${i} von ${numPages} wird optimiert...`
            );
            
            const page = await pdf.getPage(i);
            const viewport = page.getViewport({ scale: 1.5 }); // Balanced scale for quality vs size
            
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            
            await page.render({ canvasContext: context, viewport: viewport }).promise;
            
            // Convert to JPEG with compression
            const imgData = canvas.toDataURL('image/jpeg', 0.6); // 60% quality
            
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
        alert('Fehler beim Verarbeiten der PDF. Das Dokument ist möglicherweise geschützt oder beschädigt.');
        resetUI();
    }
}

function updateProgress(percent, status) {
    progressBar.style.width = `${percent}%`;
    if (status) processingStatus.textContent = status;
}

function showProcessing() {
    uploadContent.classList.add('hidden');
    resultContent.classList.add('hidden');
    processingContent.classList.remove('hidden');
}

function showResult(original, compressed) {
    processingContent.classList.add('hidden');
    resultContent.classList.remove('hidden');
    
    originalSizeEl.textContent = formatBytes(original);
    compressedSizeEl.textContent = formatBytes(compressed);
    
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
    a.download = `optimized_${currentFileName}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
});

resetBtn.addEventListener('click', resetUI);

function resetUI() {
    resultContent.classList.add('hidden');
    processingContent.classList.add('hidden');
    uploadContent.classList.remove('hidden');
    fileInput.value = '';
    currentPdfBlob = null;
}
