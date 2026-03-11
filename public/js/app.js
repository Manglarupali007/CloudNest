// State management
let currentUser = null;
let files = [];
let currentView = 'files';
let searchTerm = '';

// DOM elements
const authContainer = document.getElementById('auth-container');
const dashboard = document.getElementById('dashboard');
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');
const filesGrid = document.getElementById('files-grid');
const searchInput = document.getElementById('search-input');
const sortSelect = document.getElementById('sort-select');
const uploadBtn = document.getElementById('upload-btn');
const fileInput = document.getElementById('file-input');
const logoutBtn = document.getElementById('logout-btn');
const userName = document.getElementById('user-name');
const storageProgress = document.getElementById('storage-progress');
const storageUsed = document.getElementById('storage-used');
const uploadProgress = document.getElementById('upload-progress');
const uploadProgressBar = document.getElementById('upload-progress-bar');
const uploadFilename = document.getElementById('upload-filename');

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    setupEventListeners();
});

// Authentication functions
async function checkAuth() {
    try {
        const response = await fetch('/api/auth/me');
        const data = await response.json();
        
        if (data.authenticated) {
            currentUser = data.user;
            userName.textContent = data.user.name;
            showDashboard();
            loadFiles();
            loadStorageUsage();
        } else {
            showAuth();
        }
    } catch (error) {
        console.error('Auth check failed:', error);
        showAuth();
    }
}

function showAuth() {
    authContainer.style.display = 'flex';
    dashboard.style.display = 'none';
}

function showDashboard() {
    authContainer.style.display = 'none';
    dashboard.style.display = 'flex';
}

// Event listeners
function setupEventListeners() {
    // Auth
    document.getElementById('login-btn').addEventListener('click', login);
    document.getElementById('signup-btn').addEventListener('click', signup);
    logoutBtn.addEventListener('click', logout);

    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');
            currentView = item.dataset.view;
            renderFiles();
        });
    });

    // File operations
    uploadBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', uploadFile);
    searchInput.addEventListener('input', (e) => {
        searchTerm = e.target.value.toLowerCase();
        renderFiles();
    });
   // setupEventListeners function mein sortSelect event listener
sortSelect.addEventListener('change', (e) => {
    console.log('Sort changed to:', e.target.value); // Debug log
    renderFiles();
});
}

// Authentication API calls
async function login() {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    if (!email || !password) {
        alert('Please fill in all fields');
        return;
    }

    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (data.success) {
            currentUser = data.user;
            userName.textContent = data.user.name;
            showDashboard();
            loadFiles();
            loadStorageUsage();
        } else {
            alert(data.error || 'Login failed');
        }
    } catch (error) {
        console.error('Login error:', error);
        alert('Login failed. Please try again.');
    }
}

async function signup() {
    const name = document.getElementById('signup-name').value;
    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('signup-password').value;

    if (!name || !email || !password) {
        alert('Please fill in all fields');
        return;
    }

    try {
        const response = await fetch('/api/auth/signup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password })
        });

        const data = await response.json();

        if (data.success) {
            currentUser = data.user;
            userName.textContent = data.user.name;
            showDashboard();
            loadFiles();
            loadStorageUsage();
        } else {
            alert(data.error || 'Signup failed');
        }
    } catch (error) {
        console.error('Signup error:', error);
        alert('Signup failed. Please try again.');
    }
}

async function logout() {
    try {
        await fetch('/api/auth/logout', { method: 'POST' });
        currentUser = null;
        files = [];
        showAuth();
    } catch (error) {
        console.error('Logout error:', error);
        alert('Logout failed');
    }
}

// File operations
async function loadFiles() {
    try {
        const response = await fetch('/api/files');
        const data = await response.json();
        files = data.files || [];
        renderFiles();
    } catch (error) {
        console.error('Failed to load files:', error);
    }
}

async function uploadFile() {
    const file = fileInput.files[0];
    if (!file) return;

    // Check file size (max 100MB)
    if (file.size > 100 * 1024 * 1024) {
        alert('File size exceeds 100MB limit');
        fileInput.value = '';
        return;
    }

    const formData = new FormData();
    formData.append('file', file);

    // Show progress bar
    uploadProgress.style.display = 'block';
    uploadProgressBar.style.width = '0%';
    uploadFilename.textContent = `Uploading: ${file.name}`;

    // Simulate upload progress
    let progress = 0;
    const progressInterval = setInterval(() => {
        if (progress < 90) {
            progress += 10;
            uploadProgressBar.style.width = progress + '%';
        }
    }, 200);

    try {
        const response = await fetch('/api/files/upload', {
            method: 'POST',
            body: formData
        });

        clearInterval(progressInterval);
        
        const data = await response.json();

        if (data.success) {
            uploadProgressBar.style.width = '100%';
            uploadFilename.textContent = `Upload complete: ${file.name}`;
            
            // Add the new file to the list
            files.unshift(data.file);
            renderFiles();
            loadStorageUsage();
            
            // Hide progress after 2 seconds
            setTimeout(() => {
                uploadProgress.style.display = 'none';
                uploadProgressBar.style.width = '0%';
            }, 2000);
        } else {
            uploadProgress.style.display = 'none';
            alert(data.error || 'Upload failed');
        }
    } catch (error) {
        clearInterval(progressInterval);
        uploadProgress.style.display = 'none';
        console.error('Upload error:', error);
        alert('Upload failed. Please try again.');
    } finally {
        fileInput.value = '';
    }
}

async function deleteFile(fileId) {
    if (!confirm('Are you sure you want to delete this file?')) return;

    try {
        const response = await fetch(`/api/files/${fileId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            files = files.filter(f => f.id !== fileId);
            renderFiles();
            loadStorageUsage();
        } else {
            alert('Failed to delete file');
        }
    } catch (error) {
        console.error('Delete error:', error);
        alert('Delete failed');
    }
}

async function toggleFavorite(fileId) {
    try {
        const response = await fetch(`/api/files/${fileId}/favorite`, {
            method: 'POST'
        });

        const data = await response.json();

        if (data.success) {
            const file = files.find(f => f.id === fileId);
            if (file) {
                file.favorite = data.favorite;
                renderFiles();
            }
        }
    } catch (error) {
        console.error('Favorite error:', error);
        alert('Failed to update favorite');
    }
}

async function downloadFile(fileId, fileName) {
    try {
        window.location.href = `/api/files/download/${fileId}`;
    } catch (error) {
        console.error('Download error:', error);
        alert('Download failed');
    }
}

async function loadStorageUsage() {
    try {
        const response = await fetch('/api/storage/usage');
        const data = await response.json();
        
        const usedMB = (data.used / (1024 * 1024)).toFixed(2);
        const totalMB = (data.total / (1024 * 1024)).toFixed(2);
        
        storageProgress.style.width = `${data.percentage}%`;
        storageUsed.textContent = `${usedMB} MB / ${totalMB} MB`;
    } catch (error) {
        console.error('Failed to load storage usage:', error);
    }
}

// UI rendering
function renderFiles() {
    let filteredFiles = [...files];

    // Filter by search
    if (searchTerm) {
        filteredFiles = filteredFiles.filter(f => 
            f.name.toLowerCase().includes(searchTerm)
        );
    }

    // Filter by view
    if (currentView === 'favorites') {
        filteredFiles = filteredFiles.filter(f => f.favorite);
    } else if (currentView === 'recent') {
        filteredFiles = [...filteredFiles].sort((a, b) => 
            new Date(b.uploadDate) - new Date(a.uploadDate)
        ).slice(0, 10);
    }

    // Sort files
    // renderFiles function mein yeh part dhundho
// Sort files
const [sortBy, sortOrder] = sortSelect.value.split('-');
filteredFiles.sort((a, b) => {
    if (sortBy === 'name') {
        return sortOrder === 'asc' 
            ? a.name.localeCompare(b.name)
            : b.name.localeCompare(a.name);
    } else if (sortBy === 'date') {
        const dateA = new Date(a.uploadDate);
        const dateB = new Date(b.uploadDate);
        return sortOrder === 'asc'
            ? dateA - dateB
            : dateB - dateA;
    } else if (sortBy === 'size') {
        return sortOrder === 'asc'
            ? a.size - b.size
            : b.size - a.size;
    }
    return 0;
});

// ISSE REPLACE KARO with error handling:

// Sort files with error handling
try {
    const sortValue = sortSelect.value;
    if (!sortValue) {
        console.error('Sort value is empty');
        return;
    }
    
    const [sortBy, sortOrder] = sortValue.split('-');
    
    if (!sortBy || !sortOrder) {
        console.error('Invalid sort format:', sortValue);
        return;
    }
    
    filteredFiles.sort((a, b) => {
        if (sortBy === 'name') {
            return sortOrder === 'asc' 
                ? a.name.localeCompare(b.name)
                : b.name.localeCompare(a.name);
        } else if (sortBy === 'date') {
            const dateA = new Date(a.uploadDate || 0);
            const dateB = new Date(b.uploadDate || 0);
            return sortOrder === 'asc'
                ? dateA - dateB
                : dateB - dateA;
        } else if (sortBy === 'size') {
            return sortOrder === 'asc'
                ? (a.size || 0) - (b.size || 0)
                : (b.size || 0) - (a.size || 0);
        }
        return 0;
    });
} catch (error) {
    console.error('Sort error:', error);
}
    if (filteredFiles.length === 0) {
        renderEmptyState();
        return;
    }

    filesGrid.innerHTML = filteredFiles.map(file => createFileCard(file)).join('');
}

function createFileCard(file) {
    const fileType = getFileIcon(file.type);
    const size = formatFileSize(file.size);
    const date = new Date(file.uploadDate).toLocaleDateString();
    
    return `
        <div class="file-card" ondblclick="downloadFile('${file.id}', '${file.name}')">
            ${file.favorite ? '<i class="fas fa-star favorite-icon"></i>' : ''}
            <div class="file-icon">
                <i class="fas ${fileType}"></i>
            </div>
            <div class="file-info">
                <div class="file-name">${file.name}</div>
                <div class="file-meta">
                    <span>${size}</span>
                    <span>${date}</span>
                </div>
            </div>
            <div class="file-actions">
                <button class="file-action-btn ${file.favorite ? 'favorite' : ''}" 
                        onclick="event.stopPropagation(); toggleFavorite('${file.id}')">
                    <i class="fas fa-star"></i>
                </button>
                <button class="file-action-btn" 
                        onclick="event.stopPropagation(); downloadFile('${file.id}', '${file.name}')">
                    <i class="fas fa-download"></i>
                </button>
                <button class="file-action-btn delete" 
                        onclick="event.stopPropagation(); deleteFile('${file.id}')">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

function renderEmptyState() {
    filesGrid.innerHTML = `
        <div class="empty-state">
            <i class="fas fa-cloud-upload-alt"></i>
            <h3>No files yet</h3>
            <p>Upload your first file to get started</p>
        </div>
    `;
}

function hideProgress() {
    uploadProgress.style.display = 'none';
    uploadProgressBar.style.width = '0%';
}

// Utility functions
function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function getFileIcon(mimeType) {
    if (!mimeType) return 'fa-file';
    if (mimeType.startsWith('image/')) return 'fa-file-image';
    if (mimeType.startsWith('video/')) return 'fa-file-video';
    if (mimeType.startsWith('audio/')) return 'fa-file-audio';
    if (mimeType.includes('pdf')) return 'fa-file-pdf';
    if (mimeType.includes('word') || mimeType.includes('document')) return 'fa-file-word';
    if (mimeType.includes('excel') || mimeType.includes('sheet')) return 'fa-file-excel';
    if (mimeType.includes('powerpoint') || mimeType.includes('presentation')) return 'fa-file-powerpoint';
    if (mimeType.includes('zip') || mimeType.includes('compressed')) return 'fa-file-archive';
    if (mimeType.includes('text/')) return 'fa-file-alt';
    return 'fa-file';
}

// Global functions for onclick handlers
window.showLogin = () => {
    loginForm.classList.add('active');
    signupForm.classList.remove('active');
};

window.showSignup = () => {
    signupForm.classList.add('active');
    loginForm.classList.remove('active');
};

window.hideProgress = hideProgress;
window.toggleFavorite = toggleFavorite;
window.deleteFile = deleteFile;
window.downloadFile = downloadFile;




// Add drag and drop functionality
const filesContainer = document.querySelector('.files-container');

['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    filesContainer.addEventListener(eventName, preventDefaults, false);
});

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

['dragenter', 'dragover'].forEach(eventName => {
    filesContainer.addEventListener(eventName, highlight, false);
});

['dragleave', 'drop'].forEach(eventName => {
    filesContainer.addEventListener(eventName, unhighlight, false);
});

function highlight() {
    filesContainer.classList.add('highlight');
}

function unhighlight() {
    filesContainer.classList.remove('highlight');
}

filesContainer.addEventListener('drop', handleDrop, false);

async function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    
    for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);
        
        // Trigger upload for each file
        await uploadDroppedFile(formData, file);
    }
}

async function uploadDroppedFile(formData, file) {
    // Similar to uploadFile function but for multiple files
    showProgress(file.name);
    
    try {
        const response = await fetch('/api/files/upload', {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        if (data.success) {
            files.unshift(data.file);
            renderFiles();
            loadStorageUsage();
        }
    } catch (error) {
        console.error('Upload failed:', error);
    }
}



// Theme management
const themeToggle = document.createElement('button');
themeToggle.className = 'theme-toggle';
themeToggle.innerHTML = '<i class="fas fa-moon"></i>';
document.querySelector('.user-profile').prepend(themeToggle);

themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('light-theme');
    const isDark = document.body.classList.contains('light-theme');
    themeToggle.innerHTML = isDark ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    localStorage.setItem('theme', isDark ? 'light' : 'dark');
});

// Load saved theme
const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'light') {
    document.body.classList.add('light-theme');
    themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
}




// ============= ANALYTICS DASHBOARD =============

let storageChart, fileTypeChart, activityChart;
let currentTimeRange = '7d';

// Open Analytics Modal
document.getElementById('analytics-btn').addEventListener('click', () => {
    document.getElementById('analyticsModal').classList.add('active');
    loadAnalyticsData();
});

// Close Analytics Modal
function closeAnalytics() {
    document.getElementById('analyticsModal').classList.remove('active');
}

// Set Time Range
function setTimeRange(range) {
    currentTimeRange = range;
    document.querySelectorAll('.time-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    loadAnalyticsData();
}

// Load Analytics Data
async function loadAnalyticsData() {
    try {
        // Show loading
        document.getElementById('statsGrid').innerHTML = `
            <div class="analytics-loading" style="grid-column: 1/-1;">
                <i class="fas fa-circle-notch"></i>
                <p>Loading analytics...</p>
            </div>
        `;

        // Get files data
        const response = await fetch('/api/files');
        const data = await response.json();
        const files = data.files || [];

        // Calculate statistics
        const stats = calculateStats(files);
        
        // Update UI
        updateStatsCards(stats);
        updateFileTypesList(stats.fileTypes);
        updateForecast(stats);
        
        // Update charts
        updateCharts(files, stats);

    } catch (error) {
        console.error('Analytics error:', error);
    }
}

// Calculate Statistics
function calculateStats(files) {
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    
    // Basic stats
    const totalFiles = files.length;
    const totalSize = files.reduce((acc, f) => acc + (f.size || 0), 0);
    const avgFileSize = totalFiles > 0 ? totalSize / totalFiles : 0;
    
    // File types breakdown
    const fileTypes = {};
    files.forEach(file => {
        let type = 'other';
        if (file.type?.startsWith('image/')) type = 'images';
        else if (file.type?.startsWith('video/')) type = 'videos';
        else if (file.type?.startsWith('audio/')) type = 'audio';
        else if (file.type?.includes('pdf')) type = 'pdf';
        else if (file.type?.includes('document')) type = 'documents';
        else if (file.type?.includes('sheet') || file.type?.includes('excel')) type = 'spreadsheets';
        else if (file.type?.includes('zip') || file.type?.includes('rar')) type = 'archives';
        
        fileTypes[type] = (fileTypes[type] || 0) + 1;
    });
    
    // Recent activity (last 7 days)
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
        const day = new Date(now - i * oneDay).toLocaleDateString('en-US', { weekday: 'short' });
        const count = files.filter(f => {
            const uploadDate = new Date(f.uploadDate);
            const dayDiff = Math.floor((now - uploadDate) / oneDay);
            return dayDiff === i;
        }).length;
        last7Days.push({ day, count });
    }
    
    // Storage growth
    const maxStorage = 100 * 1024 * 1024; // 100MB
    const usedPercentage = (totalSize / maxStorage) * 100;
    
    // Daily average uploads
    const oldestFile = files.length > 0 
        ? Math.min(...files.map(f => new Date(f.uploadDate).getTime()))
        : now;
    const daysActive = Math.max(1, Math.ceil((now - oldestFile) / oneDay));
    const avgDailyUploads = (totalFiles / daysActive).toFixed(1);
    
    return {
        totalFiles,
        totalSize,
        totalSizeMB: (totalSize / (1024 * 1024)).toFixed(2),
        avgFileSizeKB: (avgFileSize / 1024).toFixed(2),
        fileTypes,
        last7Days,
        usedPercentage,
        avgDailyUploads,
        daysActive
    };
}

// Update Stats Cards
function updateStatsCards(stats) {
    document.getElementById('statsGrid').innerHTML = `
        <div class="stat-card">
            <i class="fas fa-file"></i>
            <div class="stat-info">
                <h4>Total Files</h4>
                <div>
                    <span class="stat-value">${stats.totalFiles}</span>
                </div>
            </div>
        </div>
        
        <div class="stat-card">
            <i class="fas fa-database"></i>
            <div class="stat-info">
                <h4>Storage Used</h4>
                <div>
                    <span class="stat-value">${stats.totalSizeMB}</span>
                    <span class="stat-unit">MB</span>
                </div>
            </div>
        </div>
        
        <div class="stat-card">
            <i class="fas fa-chart-line"></i>
            <div class="stat-info">
                <h4>Avg. File Size</h4>
                <div>
                    <span class="stat-value">${stats.avgFileSizeKB}</span>
                    <span class="stat-unit">KB</span>
                </div>
            </div>
        </div>
        
        <div class="stat-card">
            <i class="fas fa-calendar"></i>
            <div class="stat-info">
                <h4>Daily Uploads</h4>
                <div>
                    <span class="stat-value">${stats.avgDailyUploads}</span>
                    <span class="stat-unit">files/day</span>
                </div>
            </div>
        </div>
    `;
}

// Update File Types List
function updateFileTypesList(fileTypes) {
    const typeIcons = {
        images: 'fa-file-image',
        videos: 'fa-file-video',
        audio: 'fa-file-audio',
        pdf: 'fa-file-pdf',
        documents: 'fa-file-word',
        spreadsheets: 'fa-file-excel',
        archives: 'fa-file-archive',
        other: 'fa-file'
    };
    
    const typeNames = {
        images: 'Images',
        videos: 'Videos',
        audio: 'Audio',
        pdf: 'PDF Documents',
        documents: 'Word Documents',
        spreadsheets: 'Spreadsheets',
        archives: 'Archives',
        other: 'Other Files'
    };
    
    const sortedTypes = Object.entries(fileTypes)
        .sort((a, b) => b[1] - a[1]);
    
    document.getElementById('fileTypesList').innerHTML = sortedTypes.map(([type, count]) => `
        <div class="file-type-item">
            <div class="type-name">
                <i class="fas ${typeIcons[type] || 'fa-file'}"></i>
                <span>${typeNames[type] || type}</span>
            </div>
            <div class="type-count">${count} files</div>
        </div>
    `).join('');
}

// Update Forecast
function updateForecast(stats) {
    const maxStorage = 100 * 1024 * 1024;
    const remaining = maxStorage - stats.totalSize;
    const remainingMB = (remaining / (1024 * 1024)).toFixed(2);
    
    // Estimate days until full (if daily upload rate continues)
    const dailyBytes = stats.avgDailyUploads * (stats.totalSize / stats.totalFiles || 0);
    const daysUntilFull = dailyBytes > 0 ? Math.floor(remaining / dailyBytes) : '∞';
    
    let statusClass = '';
    let statusText = '';
    
    if (stats.usedPercentage > 90) {
        statusClass = 'danger-badge';
        statusText = 'Critical';
    } else if (stats.usedPercentage > 70) {
        statusClass = 'warning-badge';
        statusText = 'Warning';
    } else {
        statusClass = 'good-badge';
        statusText = 'Healthy';
    }
    
    document.getElementById('forecastCard').innerHTML = `
        <h3 style="margin-bottom: 20px;">
            <i class="fas fa-chart-line"></i> Storage Forecast
            <span class="${statusClass}" style="margin-left: 10px;">${statusText}</span>
        </h3>
        
        <div class="forecast-item">
            <div class="forecast-icon">
                <i class="fas fa-space-shuttle"></i>
            </div>
            <div class="forecast-text">
                <div class="forecast-label">Current Usage</div>
                <div class="forecast-value">${stats.totalSizeMB} MB / 100 MB (${stats.usedPercentage.toFixed(1)}%)</div>
            </div>
        </div>
        
        <div class="forecast-item">
            <div class="forecast-icon">
                <i class="fas fa-hourglass-half"></i>
            </div>
            <div class="forecast-text">
                <div class="forecast-label">Remaining Space</div>
                <div class="forecast-value">${remainingMB} MB</div>
            </div>
        </div>
        
        <div class="forecast-item">
            <div class="forecast-icon">
                <i class="fas fa-clock"></i>
            </div>
            <div class="forecast-text">
                <div class="forecast-label">Est. Days Remaining</div>
                <div class="forecast-value">${daysUntilFull} days</div>
            </div>
        </div>
        
        <div style="margin-top: 20px; padding: 15px; background: rgba(0,212,255,0.1); border-radius: 10px;">
            <i class="fas fa-lightbulb" style="color: #ffd700; margin-right: 10px;"></i>
            <strong>Recommendation:</strong> 
            ${stats.usedPercentage > 80 
                ? 'Consider deleting old files or upgrading storage.'
                : 'Your storage usage is healthy!'}
        </div>
    `;
}

// Update Charts
function updateCharts(files, stats) {
    // Destroy existing charts
    if (storageChart) storageChart.destroy();
    if (fileTypeChart) fileTypeChart.destroy();
    if (activityChart) activityChart.destroy();
    
    // Storage Usage Chart (Line)
    const storageCtx = document.getElementById('storageChart').getContext('2d');
    storageChart = new Chart(storageCtx, {
        type: 'line',
        data: {
            labels: stats.last7Days.map(d => d.day),
            datasets: [{
                label: 'Files Uploaded',
                data: stats.last7Days.map(d => d.count),
                borderColor: '#00d4ff',
                backgroundColor: 'rgba(0, 212, 255, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { color: 'rgba(255,255,255,0.7)' }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: 'rgba(255,255,255,0.7)' }
                }
            }
        }
    });
    
    // File Type Chart (Pie)
    const typeCtx = document.getElementById('fileTypeChart').getContext('2d');
    const typeData = Object.entries(stats.fileTypes);
    fileTypeChart = new Chart(typeCtx, {
        type: 'doughnut',
        data: {
            labels: typeData.map(([type]) => type),
            datasets: [{
                data: typeData.map(([, count]) => count),
                backgroundColor: [
                    '#00d4ff',
                    '#0077ff',
                    '#00ffaa',
                    '#ffaa00',
                    '#ff4444',
                    '#aa00ff',
                    '#ff66aa'
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: 'rgba(255,255,255,0.7)' }
                }
            }
        }
    });
    
    // Activity Chart (Bar)
    const activityCtx = document.getElementById('activityChart').getContext('2d');
    activityChart = new Chart(activityCtx, {
        type: 'bar',
        data: {
            labels: stats.last7Days.map(d => d.day),
            datasets: [{
                label: 'Uploads',
                data: stats.last7Days.map(d => d.count),
                backgroundColor: '#00d4ff',
                borderRadius: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { color: 'rgba(255,255,255,0.7)' }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: 'rgba(255,255,255,0.7)' }
                }
            }
        }
    });
}

// Global functions
window.closeAnalytics = closeAnalytics;
window.setTimeRange = setTimeRange;




// ============= VOICE COMMANDS FEATURE =============
// public/js/app.js ke END mein yeh code add karo

// Voice recognition for hands-free operation
let recognition = null;
let isListening = false;

// Check if browser supports voice recognition
if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    
    console.log('🎤 Voice recognition supported!');
} else {
    console.log('❌ Voice recognition not supported in this browser');
}

// Add voice button to UI
function addVoiceButton() {
    const userActions = document.querySelector('.user-actions');
    if (!userActions) return;
    
    const voiceBtn = document.createElement('button');
    voiceBtn.id = 'voice-btn';
    voiceBtn.className = 'voice-btn';
    voiceBtn.innerHTML = '<i class="fas fa-microphone"></i>';
    voiceBtn.title = 'Voice Commands';
    
    voiceBtn.addEventListener('click', toggleVoiceControl);
    userActions.insertBefore(voiceBtn, document.querySelector('.user-profile'));
}

// Toggle voice control
function toggleVoiceControl() {
    if (!recognition) {
        alert('Voice recognition not supported in your browser');
        return;
    }
    
    const voiceBtn = document.getElementById('voice-btn');
    
    if (isListening) {
        recognition.stop();
        isListening = false;
        voiceBtn.classList.remove('listening');
        voiceBtn.innerHTML = '<i class="fas fa-microphone"></i>';
        showNotification('Voice control stopped');
    } else {
        recognition.start();
        isListening = true;
        voiceBtn.classList.add('listening');
        voiceBtn.innerHTML = '<i class="fas fa-microphone-slash"></i>';
        showNotification('Voice control active - Speak now');
        
        // Add listening animation
        voiceBtn.style.animation = 'pulse 1.5s infinite';
    }
}

// Setup voice recognition events
function setupVoiceRecognition() {
    if (!recognition) return;
    
    recognition.onresult = (event) => {
        const command = event.results[event.results.length-1][0].transcript.toLowerCase();
        console.log('Voice command:', command);
        
        // Show what was heard
        showNotification(`Heard: "${command}"`, 2000);
        
        // Process commands
        if (command.includes('upload file') || command.includes('upload a file')) {
            document.getElementById('file-input').click();
            speakResponse('Opening file upload');
        }
        else if (command.includes('search for')) {
            const searchTerm = command.replace('search for', '').replace('search', '').trim();
            document.getElementById('search-input').value = searchTerm;
            document.getElementById('search-input').dispatchEvent(new Event('input'));
            speakResponse(`Searching for ${searchTerm}`);
        }
        else if (command.includes('show favorites') || command.includes('show favourite')) {
            document.querySelector('[data-view="favorites"]').click();
            speakResponse('Showing favorites');
        }
        else if (command.includes('show recent') || command.includes('recent files')) {
            document.querySelector('[data-view="recent"]').click();
            speakResponse('Showing recent files');
        }
        else if (command.includes('show all files') || command.includes('show my files')) {
            document.querySelector('[data-view="files"]').click();
            speakResponse('Showing all files');
        }
        else if (command.includes('delete last file') || command.includes('delete recent file')) {
            if (files.length > 0) {
                const lastFile = files[0];
                deleteFile(lastFile.id);
                speakResponse(`Deleting ${lastFile.name}`);
            }
        }
        else if (command.includes('how much storage') || command.includes('storage left')) {
            loadStorageUsage();
            speakResponse('Checking storage');
        }
        else if (command.includes('stop listening') || command.includes('stop voice')) {
            toggleVoiceControl();
        }
        else if (command.includes('help') || command.includes('what can I say')) {
            showVoiceHelp();
        }
    };
    
    recognition.onerror = (event) => {
        console.error('Voice error:', event.error);
        if (event.error === 'not-allowed') {
            showNotification('Microphone access denied', 3000);
        }
    };
    
    recognition.onend = () => {
        if (isListening) {
            // Restart if still listening
            recognition.start();
        }
    };
}

// Text to speech response
function speakResponse(text) {
    if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 0.9;
        utterance.pitch = 1;
        utterance.volume = 1;
        window.speechSynthesis.cancel(); // Stop any current speech
        window.speechSynthesis.speak(utterance);
    }
}

// Show voice help
function showVoiceHelp() {
    const helpText = `
        Available voice commands:
        • "Upload file" - Open file upload
        • "Search for [term]" - Search files
        • "Show favorites" - View favorite files
        • "Show recent" - View recent files
        • "Show all files" - View all files
        • "Delete last file" - Delete most recent file
        • "How much storage" - Check storage
        • "Stop listening" - Turn off voice control
        • "Help" - Show this menu
    `;
    
    alert(helpText);
    speakResponse('Here are the available commands');
}

// Show notification
function showNotification(message, duration = 3000) {
    // Create notification element if it doesn't exist
    let notif = document.getElementById('voice-notification');
    if (!notif) {
        notif = document.createElement('div');
        notif.id = 'voice-notification';
        notif.className = 'voice-notification glass';
        document.body.appendChild(notif);
    }
    
    notif.textContent = message;
    notif.style.display = 'block';
    
    setTimeout(() => {
        notif.style.display = 'none';
    }, duration);
}

// Add CSS for voice features
function addVoiceStyles() {
    const style = document.createElement('style');
    style.textContent = `
        .voice-btn {
            width: 40px;
            height: 40px;
            border-radius: 50%;
            background: rgba(255,255,255,0.1);
            border: 1px solid rgba(255,255,255,0.2);
            color: white;
            cursor: pointer;
            margin-right: 10px;
            transition: all 0.3s ease;
        }
        
        .voice-btn:hover {
            background: #00d4ff;
            transform: scale(1.1);
        }
        
        .voice-btn.listening {
            background: #ff4444;
            animation: pulse 1.5s infinite;
        }
        
        @keyframes pulse {
            0% { transform: scale(1); }
            50% { transform: scale(1.1); }
            100% { transform: scale(1); }
        }
        
        .voice-notification {
            position: fixed;
            bottom: 20px;
            right: 20px;
            padding: 10px 20px;
            background: rgba(0,212,255,0.9);
            color: white;
            border-radius: 8px;
            z-index: 9999;
            display: none;
            animation: slideIn 0.3s ease;
        }
        
        @keyframes slideIn {
            from {
                transform: translateX(100%);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
    `;
    document.head.appendChild(style);
}

// Initialize voice features
function initVoiceFeatures() {
    addVoiceButton();
    setupVoiceRecognition();
    addVoiceStyles();
}

// Call this after dashboard loads
if (document.getElementById('dashboard').style.display !== 'none') {
    initVoiceFeatures();
}






