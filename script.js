class ImageMaskingApp {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.originalImage = null;
        this.gridOverlay = null;
        this.gridCells = [];
        
        this.config = {
            cols: 4,
            rows: 5,
            zoom: 100,
            maxFileSize: 10 * 1024 * 1024, // 10MB
            supportedFormats: ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
        };
        
        this.state = {
            imageLoaded: false,
            gridGenerated: false,
            maskedCells: new Set(),
            history: []
        };
        
        this.elements = {};
        this.init();
    }
    
    init() {
        this.initializeElements();
        this.bindEvents();
        this.setupThemeToggle();
        this.updateUI();
    }
    
    initializeElements() {
        this.elements = {
            // Upload elements
            imageInput: document.getElementById('image-input'),
            uploadArea: document.getElementById('upload-area'),
            uploadStatus: document.getElementById('upload-status'),
            
            // Grid controls
            colsSlider: document.getElementById('cols-slider'),
            rowsSlider: document.getElementById('rows-slider'),
            colsInput: document.getElementById('cols-input'),
            rowsInput: document.getElementById('rows-input'),
            applyGridBtn: document.getElementById('apply-grid'),
            
            // Zoom controls
            zoomSlider: document.getElementById('zoom-slider'),
            zoomInput: document.getElementById('zoom-input'),
            zoomFitBtn: document.getElementById('zoom-fit'),
            zoomResetBtn: document.getElementById('zoom-reset'),
            
            // Canvas elements
            canvas: document.getElementById('image-canvas'),
            gridOverlay: document.getElementById('grid-overlay'),
            canvasWrapper: document.getElementById('canvas-wrapper'),
            canvasContainer: document.querySelector('.canvas-container'),
            placeholder: document.getElementById('canvas-placeholder'),
            
            // Control buttons
            undoBtn: document.getElementById('undo-btn'),
            resetBtn: document.getElementById('reset-btn'),
            downloadBtn: document.getElementById('download-btn'),
            
            // Progress elements
            maskedCount: document.getElementById('masked-count'),
            totalCount: document.getElementById('total-count'),
            progressFill: document.getElementById('progress-fill'),
            
            // UI elements
            themeToggle: document.getElementById('theme-toggle'),
            loadingOverlay: document.getElementById('loading-overlay'),
            toastContainer: document.getElementById('toast-container')
        };
        
        this.canvas = this.elements.canvas;
        this.ctx = this.canvas.getContext('2d');
        this.gridOverlay = this.elements.gridOverlay;
    }
    
    bindEvents() {
        // Upload events
        this.elements.imageInput.addEventListener('change', (e) => this.handleImageSelect(e));
        this.elements.uploadArea.addEventListener('click', () => this.elements.imageInput.click());
        this.elements.uploadArea.addEventListener('dragover', (e) => this.handleDragOver(e));
        this.elements.uploadArea.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        this.elements.uploadArea.addEventListener('drop', (e) => this.handleDrop(e));
        
        // Grid control events
        this.elements.colsSlider.addEventListener('input', (e) => this.syncSliderInput(e, this.elements.colsInput));
        this.elements.rowsSlider.addEventListener('input', (e) => this.syncSliderInput(e, this.elements.rowsInput));
        this.elements.colsInput.addEventListener('input', (e) => this.syncInputSlider(e, this.elements.colsSlider));
        this.elements.rowsInput.addEventListener('input', (e) => this.syncInputSlider(e, this.elements.rowsSlider));
        
        this.elements.applyGridBtn.addEventListener('click', () => this.generateGrid());
        
        // Zoom control events
        this.elements.zoomSlider.addEventListener('input', (e) => this.syncSliderInput(e, this.elements.zoomInput));
        this.elements.zoomInput.addEventListener('input', (e) => this.syncZoomInput(e));
        this.elements.zoomFitBtn.addEventListener('click', () => this.zoomToFit());
        this.elements.zoomResetBtn.addEventListener('click', () => this.zoomReset());
        
        // Control button events
        this.elements.undoBtn.addEventListener('click', () => this.undo());
        this.elements.resetBtn.addEventListener('click', () => this.reset());
        this.elements.downloadBtn.addEventListener('click', () => this.downloadImage());
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));
    }
    
    setupThemeToggle() {
        const themeToggle = this.elements.themeToggle;
        const currentTheme = localStorage.getItem('theme') || 'light';
        
        document.documentElement.setAttribute('data-theme', currentTheme);
        this.updateThemeIcon(currentTheme);
        
        themeToggle.addEventListener('click', () => {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
            this.updateThemeIcon(newTheme);
        });
    }
    
    updateThemeIcon(theme) {
        const icon = this.elements.themeToggle.querySelector('.material-icons');
        icon.textContent = theme === 'dark' ? 'light_mode' : 'dark_mode';
    }
    
    handleImageSelect(event) {
        const file = event.target.files[0];
        if (file) {
            this.processImageFile(file);
        }
    }
    
    handleDragOver(event) {
        event.preventDefault();
        this.elements.uploadArea.classList.add('dragover');
    }
    
    handleDragLeave(event) {
        event.preventDefault();
        this.elements.uploadArea.classList.remove('dragover');
    }
    
    handleDrop(event) {
        event.preventDefault();
        this.elements.uploadArea.classList.remove('dragover');
        
        const files = event.dataTransfer.files;
        if (files.length > 0) {
            this.processImageFile(files[0]);
        }
    }
    
    processImageFile(file) {
        // Validate file
        if (!this.validateFile(file)) {
            return;
        }
        
        this.showLoading(true);
        
        const reader = new FileReader();
        reader.onload = (e) => {
            this.loadImage(e.target.result);
        };
        reader.onerror = () => {
            this.showUploadStatus('ファイルの読み込みに失敗しました。', 'error');
            this.showLoading(false);
        };
        
        reader.readAsDataURL(file);
    }
    
    validateFile(file) {
        // Check file type
        if (!this.config.supportedFormats.includes(file.type)) {
            this.showUploadStatus('サポートされていないファイル形式です。JPEG、PNG、GIF、WebPに対応しています。', 'error');
            return false;
        }
        
        // Check file size
        if (file.size > this.config.maxFileSize) {
            this.showUploadStatus('ファイルサイズが大きすぎます。10MB以下のファイルを選択してください。', 'error');
            return false;
        }
        
        return true;
    }
    
    loadImage(dataUrl) {
        const img = new Image();
        img.onload = () => {
            this.originalImage = img;
            this.displayImage();
            this.state.imageLoaded = true;
            this.showUploadStatus(`画像をアップロードしました (${img.width}x${img.height})`, 'success');
            this.updateUI();
            this.showLoading(false);
        };
        img.onerror = () => {
            this.showUploadStatus('画像の読み込みに失敗しました。', 'error');
            this.showLoading(false);
        };
        img.src = dataUrl;
    }
    
    displayImage() {
        if (!this.originalImage) return;
        
        // For initial load, auto-fit to screen if zoom is 100%
        if (this.config.zoom === 100 && !this.state.gridGenerated) {
            this.autoFitInitialZoom();
        }
        
        // Calculate display dimensions with zoom
        const baseWidth = this.originalImage.width * (this.config.zoom / 100);
        const baseHeight = this.originalImage.height * (this.config.zoom / 100);
        
        // Set canvas size to actual zoom size
        this.canvas.width = Math.round(baseWidth);
        this.canvas.height = Math.round(baseHeight);
        this.canvas.style.display = 'block';
        
        const width = this.canvas.width;
        const height = this.canvas.height;
        
        // Draw image with proper transparency handling
        this.ctx.clearRect(0, 0, width, height);
        
        // Enable alpha blending for transparency support
        this.ctx.globalCompositeOperation = 'source-over';
        this.ctx.drawImage(this.originalImage, 0, 0, width, height);
        
        // Hide placeholder
        this.elements.placeholder.style.display = 'none';
        
        // Position grid overlay to exactly match canvas position
        this.updateGridOverlayPosition(width, height);
        
        this.showToast('画像が読み込まれました。グリッド設定を調整して「分割実行」をクリックしてください。', 'success');
    }
    
    calculateDisplaySize(originalWidth, originalHeight, maxWidth, maxHeight) {
        const aspectRatio = originalWidth / originalHeight;
        
        let width = originalWidth;
        let height = originalHeight;
        
        // Scale down if too large
        if (width > maxWidth) {
            width = maxWidth;
            height = width / aspectRatio;
        }
        
        if (height > maxHeight) {
            height = maxHeight;
            width = height * aspectRatio;
        }
        
        return { width: Math.round(width), height: Math.round(height) };
    }
    
    syncSliderInput(event, inputElement) {
        const value = parseInt(event.target.value);
        inputElement.value = value;
        this.updateGridConfig();
    }
    
    syncInputSlider(event, sliderElement) {
        let value = parseInt(event.target.value);
        
        // Validate range
        if (value < 1) value = 1;
        if (value > 20) value = 20;
        
        event.target.value = value;
        sliderElement.value = value;
        this.updateGridConfig();
    }
    
    updateGridConfig() {
        this.config.cols = parseInt(this.elements.colsInput.value);
        this.config.rows = parseInt(this.elements.rowsInput.value);
    }
    
    syncZoomInput(event) {
        let value = parseInt(event.target.value);
        
        // Validate range
        if (value < 25) value = 25;
        if (value > 300) value = 300;
        
        event.target.value = value;
        this.elements.zoomSlider.value = value;
        this.updateZoom(value);
    }
    
    updateZoom(zoomValue) {
        this.config.zoom = zoomValue;
        if (this.state.imageLoaded) {
            this.displayImage();
            if (this.state.gridGenerated) {
                this.createGridCells();
                // Clear all masked classes first
                this.gridCells.forEach(cell => {
                    cell.classList.remove('masked');
                });
                this.reapplyMasking();
            }
        }
    }
    
    zoomToFit() {
        if (!this.originalImage) return;
        
        const containerWidth = this.elements.canvasContainer.clientWidth - 80;
        const containerHeight = this.elements.canvasContainer.clientHeight - 80;
        
        const scaleX = containerWidth / this.originalImage.width;
        const scaleY = containerHeight / this.originalImage.height;
        const scale = Math.min(scaleX, scaleY);
        
        const fitZoom = Math.round(scale * 100);
        const clampedZoom = Math.max(25, Math.min(300, fitZoom));
        
        this.elements.zoomSlider.value = clampedZoom;
        this.elements.zoomInput.value = clampedZoom;
        this.updateZoom(clampedZoom);
    }
    
    zoomReset() {
        this.elements.zoomSlider.value = 100;
        this.elements.zoomInput.value = 100;
        this.updateZoom(100);
    }
    
    autoFitInitialZoom() {
        if (!this.originalImage) return;
        
        const containerWidth = this.elements.canvasContainer.clientWidth - 80;
        const containerHeight = this.elements.canvasContainer.clientHeight - 80;
        
        // Only auto-fit if image is larger than container
        if (this.originalImage.width > containerWidth || this.originalImage.height > containerHeight) {
            const scaleX = containerWidth / this.originalImage.width;
            const scaleY = containerHeight / this.originalImage.height;
            const scale = Math.min(scaleX, scaleY);
            
            const fitZoom = Math.round(scale * 100);
            const clampedZoom = Math.max(25, Math.min(300, fitZoom));
            
            this.config.zoom = clampedZoom;
            this.elements.zoomSlider.value = clampedZoom;
            this.elements.zoomInput.value = clampedZoom;
        }
    }
    
    updateGridOverlayPosition(width, height) {
        // Use requestAnimationFrame to ensure DOM has updated
        requestAnimationFrame(() => {
            const canvasRect = this.canvas.getBoundingClientRect();
            const wrapperRect = this.elements.canvasWrapper.getBoundingClientRect();
            
            // Calculate offset from wrapper to canvas
            const offsetX = canvasRect.left - wrapperRect.left;
            const offsetY = canvasRect.top - wrapperRect.top;
            
            this.gridOverlay.style.width = width + 'px';
            this.gridOverlay.style.height = height + 'px';
            this.gridOverlay.style.left = offsetX + 'px';
            this.gridOverlay.style.top = offsetY + 'px';
            this.gridOverlay.style.display = 'block';
        });
    }
    
    reapplyMasking() {
        // First redraw the clean image
        this.redrawCanvas();
        
        // Then apply masking on top
        this.state.maskedCells.forEach(cellKey => {
            const [row, col] = cellKey.split('-').map(Number);
            const cellElement = this.gridCells.find(cell => 
                cell.dataset.row == row && cell.dataset.col == col
            );
            if (cellElement) {
                cellElement.classList.add('masked');
                // Draw black rectangle on canvas with proper dimensions
                const cellWidth = this.canvas.width / this.config.cols;
                const cellHeight = this.canvas.height / this.config.rows;
                this.ctx.fillStyle = '#000000';
                this.ctx.fillRect(
                    col * cellWidth,
                    row * cellHeight,
                    cellWidth,
                    cellHeight
                );
            }
        });
    }
    
    generateGrid() {
        if (!this.state.imageLoaded) {
            this.showToast('先に画像をアップロードしてください。', 'error');
            return;
        }
        
        this.showLoading(true);
        
        // Use requestAnimationFrame for smooth UI
        requestAnimationFrame(() => {
            this.createGridCells();
            this.state.gridGenerated = true;
            this.resetMasking();
            this.updateUI();
            this.updateProgress();
            this.showLoading(false);
            this.showToast('グリッドを生成しました。セルをクリックしてマスキングしてください。', 'success');
        });
    }
    
    createGridCells() {
        // Clear existing cells
        this.gridOverlay.innerHTML = '';
        this.gridCells = [];
        
        // Update overlay position first
        this.updateGridOverlayPosition(this.canvas.width, this.canvas.height);
        
        const cellWidth = this.canvas.width / this.config.cols;
        const cellHeight = this.canvas.height / this.config.rows;
        
        for (let row = 0; row < this.config.rows; row++) {
            for (let col = 0; col < this.config.cols; col++) {
                const cell = document.createElement('div');
                cell.className = 'grid-cell';
                cell.style.left = (col * cellWidth) + 'px';
                cell.style.top = (row * cellHeight) + 'px';
                cell.style.width = cellWidth + 'px';
                cell.style.height = cellHeight + 'px';
                cell.dataset.row = row;
                cell.dataset.col = col;
                
                cell.addEventListener('click', (e) => this.handleCellClick(e));
                
                this.gridOverlay.appendChild(cell);
                this.gridCells.push(cell);
            }
        }
    }
    
    handleCellClick(event) {
        console.log('Cell clicked!', event.target);
        const cell = event.target;
        const row = parseInt(cell.dataset.row);
        const col = parseInt(cell.dataset.col);
        const cellKey = `${row}-${col}`;
        
        console.log('Cell info:', { row, col, cellKey });
        
        // Skip if already masked
        if (this.state.maskedCells.has(cellKey)) {
            console.log('Cell already masked');
            return;
        }
        
        // Add to history for undo
        this.state.history.push(cellKey);
        
        // Mask the cell
        this.maskCell(cell, row, col);
        this.state.maskedCells.add(cellKey);
        
        this.updateProgress();
        this.updateUI();
        
        // Check if all cells are masked
        const totalCells = this.config.rows * this.config.cols;
        if (this.state.maskedCells.size === totalCells) {
            setTimeout(() => {
                this.showToast('すべてのセルがマスキングされました！', 'success');
            }, 300);
        }
    }
    
    maskCell(cell, row, col) {
        // Add masked class for animation
        cell.classList.add('masked');
        
        // Draw black rectangle on canvas
        const cellWidth = this.canvas.width / this.config.cols;
        const cellHeight = this.canvas.height / this.config.rows;
        
        this.ctx.fillStyle = '#000000';
        this.ctx.fillRect(
            col * cellWidth,
            row * cellHeight,
            cellWidth,
            cellHeight
        );
    }
    
    undo() {
        if (this.state.history.length === 0) {
            this.showToast('戻す操作がありません。', 'warning');
            return;
        }
        
        const lastCellKey = this.state.history.pop();
        const [row, col] = lastCellKey.split('-').map(Number);
        
        // Remove from masked cells
        this.state.maskedCells.delete(lastCellKey);
        
        // Find and update the cell element
        const cellElement = this.gridCells.find(cell => 
            cell.dataset.row == row && cell.dataset.col == col
        );
        
        if (cellElement) {
            cellElement.classList.remove('masked');
        }
        
        // Restore the image portion
        this.restoreImagePortion(row, col);
        
        this.updateProgress();
        this.updateUI();
        this.showToast('1つ戻しました。', 'success');
    }
    
    restoreImagePortion(row, col) {
        const cellWidth = this.canvas.width / this.config.cols;
        const cellHeight = this.canvas.height / this.config.rows;
        
        const destX = col * cellWidth;
        const destY = row * cellHeight;
        
        // Clear the cell area first to handle transparent backgrounds
        this.ctx.clearRect(destX, destY, cellWidth, cellHeight);
        
        const sourceX = (col * this.originalImage.width) / this.config.cols;
        const sourceY = (row * this.originalImage.height) / this.config.rows;
        const sourceWidth = this.originalImage.width / this.config.cols;
        const sourceHeight = this.originalImage.height / this.config.rows;
        
        // Restore the original image portion
        this.ctx.drawImage(
            this.originalImage,
            sourceX, sourceY, sourceWidth, sourceHeight,
            destX, destY, cellWidth, cellHeight
        );
    }
    
    reset() {
        if (!this.state.gridGenerated) {
            this.showToast('リセットする項目がありません。', 'warning');
            return;
        }
        
        this.resetMasking();
        this.redrawCanvas(); // Redraw original image
        this.updateProgress();
        this.updateUI();
        this.showToast('すべてのマスキングをリセットしました。', 'success');
    }
    
    resetMasking() {
        this.state.maskedCells.clear();
        this.state.history = [];
        
        // Remove masked class from all cells
        this.gridCells.forEach(cell => {
            cell.classList.remove('masked');
        });
    }
    
    downloadImage() {
        if (!this.state.imageLoaded) {
            this.showToast('ダウンロードする画像がありません。', 'error');
            return;
        }
        
        try {
            // Create download link
            const link = document.createElement('a');
            link.download = `masked-image-${Date.now()}.png`;
            link.href = this.canvas.toDataURL('image/png');
            
            // Trigger download
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            this.showToast('画像をダウンロードしました。', 'success');
        } catch (error) {
            console.error('Download error:', error);
            this.showToast('ダウンロードに失敗しました。', 'error');
        }
    }
    
    redrawCanvas() {
        if (!this.originalImage || !this.canvas) return;
        
        // Clear the entire canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Set proper composite operation for transparency
        this.ctx.globalCompositeOperation = 'source-over';
        
        // Redraw the original image
        this.ctx.drawImage(this.originalImage, 0, 0, this.canvas.width, this.canvas.height);
    }
    
    updateProgress() {
        const maskedCount = this.state.maskedCells.size;
        const totalCount = this.state.gridGenerated ? this.config.rows * this.config.cols : 0;
        const percentage = totalCount > 0 ? (maskedCount / totalCount) * 100 : 0;
        
        this.elements.maskedCount.textContent = maskedCount;
        this.elements.totalCount.textContent = totalCount;
        this.elements.progressFill.style.width = percentage + '%';
    }
    
    updateUI() {
        // Enable/disable buttons based on state
        this.elements.applyGridBtn.disabled = !this.state.imageLoaded;
        this.elements.undoBtn.disabled = this.state.history.length === 0;
        this.elements.resetBtn.disabled = !this.state.gridGenerated || this.state.maskedCells.size === 0;
        this.elements.downloadBtn.disabled = !this.state.imageLoaded;
        
        // Enable/disable zoom controls
        const zoomDisabled = !this.state.imageLoaded;
        this.elements.zoomSlider.disabled = zoomDisabled;
        this.elements.zoomInput.disabled = zoomDisabled;
        this.elements.zoomFitBtn.disabled = zoomDisabled;
        this.elements.zoomResetBtn.disabled = zoomDisabled;
    }
    
    showUploadStatus(message, type) {
        this.elements.uploadStatus.textContent = message;
        this.elements.uploadStatus.className = `upload-status ${type}`;
        
        // Auto hide after 5 seconds
        setTimeout(() => {
            this.elements.uploadStatus.style.display = 'none';
        }, 5000);
    }
    
    showLoading(show) {
        this.elements.loadingOverlay.classList.toggle('show', show);
    }
    
    showToast(message, type = 'info', duration = 3000) {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        
        this.elements.toastContainer.appendChild(toast);
        
        // Remove toast after duration
        setTimeout(() => {
            toast.style.animation = 'toastOut 0.3s ease forwards';
            setTimeout(() => {
                if (this.elements.toastContainer.contains(toast)) {
                    this.elements.toastContainer.removeChild(toast);
                }
            }, 300);
        }, duration);
    }
    
    handleKeyboard(event) {
        // Keyboard shortcuts
        if (event.ctrlKey || event.metaKey) {
            switch (event.key.toLowerCase()) {
                case 'z':
                    event.preventDefault();
                    if (!event.shiftKey) {
                        this.undo();
                    }
                    break;
                case 'r':
                    event.preventDefault();
                    this.reset();
                    break;
                case 's':
                    event.preventDefault();
                    this.downloadImage();
                    break;
                case '0':
                    event.preventDefault();
                    this.zoomReset();
                    break;
            }
        }
        
        // Plus/Minus keys for zoom
        if (event.key === '+' || event.key === '=') {
            event.preventDefault();
            const currentZoom = this.config.zoom;
            const newZoom = Math.min(300, currentZoom + 25);
            this.elements.zoomSlider.value = newZoom;
            this.elements.zoomInput.value = newZoom;
            this.updateZoom(newZoom);
        }
        
        if (event.key === '-') {
            event.preventDefault();
            const currentZoom = this.config.zoom;
            const newZoom = Math.max(25, currentZoom - 25);
            this.elements.zoomSlider.value = newZoom;
            this.elements.zoomInput.value = newZoom;
            this.updateZoom(newZoom);
        }
        
        // Escape key to close loading
        if (event.key === 'Escape') {
            this.showLoading(false);
        }
    }
    
    // Handle window resize
    handleResize() {
        if (this.state.imageLoaded) {
            // Redisplay image with new dimensions
            requestAnimationFrame(() => {
                this.displayImage();
                if (this.state.gridGenerated) {
                    this.createGridCells();
                    // Clear all masked classes first
                    this.gridCells.forEach(cell => {
                        cell.classList.remove('masked');
                    });
                    // Reapply masking
                    this.reapplyMasking();
                }
            });
        }
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const app = new ImageMaskingApp();
    
    // Handle window resize
    let resizeTimeout;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            app.handleResize();
        }, 150);
    });
    
    // Add some helpful console messages
    console.log('🎨 Image Masking App initialized');
    console.log('📝 Keyboard shortcuts:');
    console.log('  • Ctrl+Z: Undo last masking');
    console.log('  • Ctrl+R: Reset all masking');
    console.log('  • Ctrl+S: Download image');
    console.log('  • Ctrl+0: Reset zoom to 100%');
    console.log('  • +/-: Zoom in/out');
    console.log('  • Escape: Close loading overlay');
});