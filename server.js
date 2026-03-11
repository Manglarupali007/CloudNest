const express = require('express');
const session = require('express-session');
const multer = require('multer');
const fs = require('fs').promises;
const path = require('path');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const mime = require('mime-types');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure directories exist
const dataDir = path.join(__dirname, 'data');
const filesDir = path.join(dataDir, 'files');
const usersFile = path.join(dataDir, 'users.json');

(async () => {
    try {
        await fs.mkdir(dataDir, { recursive: true });
        await fs.mkdir(filesDir, { recursive: true });
        
        try {
            await fs.access(usersFile);
        } catch {
            await fs.writeFile(usersFile, JSON.stringify([]));
        }
        
        console.log('✅ Directories created successfully');
    } catch (error) {
        console.error('Error creating directories:', error);
    }
})();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({
    secret: 'cloudnest-secret-key-2024',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000
    }
}));

// Multer configuration
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const tempDir = path.join(__dirname, 'temp');
        fs.mkdir(tempDir, { recursive: true }).then(() => {
            cb(null, tempDir);
        }).catch(err => {
            cb(err);
        });
    },
    filename: function (req, file, cb) {
        const uniqueId = uuidv4();
        const ext = path.extname(file.originalname);
        cb(null, `${uniqueId}${ext}`);
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 100 * 1024 * 1024 }
});

// ============= MIDDLEWARES =============
// Authentication middleware
const requireAuth = (req, res, next) => {
    if (!req.session.userId) {
        return res.status(401).json({ error: 'Authentication required' });
    }
    next();
};

// ✅ Admin middleware - FIXED: isAdmin defined here
// server.js mein isAdmin middleware dhundho (around line 60-80)

const isAdmin = (req, res, next) => {
    // 👇 YAHAN APNI EMAIL ADD KARO
    const adminEmails = [
        'rupal@gmail.com',           // ← Ye default hai
        'admin@cloudnest.com',
        'rupalimangla.9842@gmail.com',  // ← YAHAN APNI EMAIL DAALO
        'test@example.com'           
    ];
    
    console.log('🔍 Checking admin for:', req.session.userEmail);
    
    if (!adminEmails.includes(req.session.userEmail)) {
        console.log('❌ Access denied for:', req.session.userEmail);
        return res.status(403).json({ error: 'Admin access required' });
    }
    
    console.log('✅ Access granted for:', req.session.userEmail);
    next();
};

// ============= HELPER FUNCTIONS =============
async function findUserFile(userId, fileId) {
    const userDir = path.join(filesDir, userId);
    try {
        const files = await fs.readdir(userDir);
        return files.find(f => f.startsWith(fileId) && !f.endsWith('.meta'));
    } catch {
        return null;
    }
}

async function getUsers() {
    const data = await fs.readFile(usersFile, 'utf8');
    return JSON.parse(data);
}

async function saveUsers(users) {
    await fs.writeFile(usersFile, JSON.stringify(users, null, 2));
}

async function getUserFiles(userId) {
    const userDir = path.join(filesDir, userId);
    try {
        await fs.access(userDir);
        const files = await fs.readdir(userDir);
        const filesData = [];
        
        for (const file of files) {
            if (file.endsWith('.meta')) continue;
            
            const filePath = path.join(userDir, file);
            const stats = await fs.stat(filePath);
            const metadataPath = path.join(userDir, `${file}.meta`);
            
            let metadata = {};
            try {
                const metadataContent = await fs.readFile(metadataPath, 'utf8');
                metadata = JSON.parse(metadataContent);
            } catch {
                metadata = { 
                    favorite: false,
                    originalName: file,
                    uploadDate: stats.birthtime
                };
            }
            
            filesData.push({
                id: path.basename(file, path.extname(file)),
                name: metadata.originalName || file,
                originalName: metadata.originalName || file,
                size: stats.size,
                uploadDate: metadata.uploadDate || stats.birthtime,
                favorite: metadata.favorite || false,
                type: mime.lookup(file) || 'application/octet-stream'
            });
        }
        
        return filesData;
    } catch (error) {
        console.error('Error reading user files:', error);
        return [];
    }
}

// Helper function for time ago
function timeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);
    if (seconds < 60) return seconds + ' seconds ago';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return minutes + ' minutes ago';
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + ' hours ago';
    const days = Math.floor(hours / 24);
    return days + ' days ago';
}

// ============= AUTH ROUTES =============
app.post('/api/auth/signup', async (req, res) => {
    try {
        const { email, password, name } = req.body;
        
        if (!email || !password || !name) {
            return res.status(400).json({ error: 'All fields are required' });
        }
        
        const users = await getUsers();
        const existingUser = users.find(u => u.email === email);
        
        if (existingUser) {
            return res.status(400).json({ error: 'User already exists' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        const userId = uuidv4();
        
        const newUser = {
            id: userId,
            email,
            name,
            password: hashedPassword,
            createdAt: new Date().toISOString()
        };
        
        users.push(newUser);
        await saveUsers(users);
        
        const userDir = path.join(filesDir, userId);
        await fs.mkdir(userDir, { recursive: true });
        
        req.session.userId = userId;
        req.session.userEmail = email;
        req.session.userName = name;
        
        res.json({ success: true, user: { id: userId, email, name } });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        const users = await getUsers();
        const user = users.find(u => u.email === email);
        
        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const validPassword = await bcrypt.compare(password, user.password);
        
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        req.session.userId = user.id;
        req.session.userEmail = user.email;
        req.session.userName = user.name;
        
        res.json({ 
            success: true, 
            user: { id: user.id, email: user.email, name: user.name }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/auth/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

app.get('/api/auth/me', (req, res) => {
    if (req.session.userId) {
        res.json({
            authenticated: true,
            user: {
                id: req.session.userId,
                email: req.session.userEmail,
                name: req.session.userName
            }
        });
    } else {
        res.json({ authenticated: false });
    }
});

// ============= FILE ROUTES =============
app.post('/api/files/upload', requireAuth, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }
        
        const userId = req.session.userId;
        const userDir = path.join(filesDir, userId);
        
        await fs.mkdir(userDir, { recursive: true });
        
        const tempPath = req.file.path;
        const fileExt = path.extname(req.file.originalname);
        const fileId = uuidv4();
        const newFileName = `${fileId}${fileExt}`;
        const permanentPath = path.join(userDir, newFileName);
        
        const fileContent = await fs.readFile(tempPath);
        await fs.writeFile(permanentPath, fileContent);
        await fs.unlink(tempPath).catch(err => console.log('Temp file cleanup error:', err));
        
        const metadata = {
            id: fileId,
            originalName: req.file.originalname,
            favorite: false,
            uploadDate: new Date().toISOString()
        };
        
        await fs.writeFile(
            path.join(userDir, `${newFileName}.meta`),
            JSON.stringify(metadata, null, 2)
        );
        
        res.json({ 
            success: true, 
            file: {
                id: fileId,
                name: req.file.originalname,
                size: req.file.size,
                uploadDate: new Date(),
                favorite: false,
                type: req.file.mimetype
            }
        });
    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ error: 'Upload failed: ' + error.message });
    }
});

app.get('/api/files', requireAuth, async (req, res) => {
    try {
        const files = await getUserFiles(req.session.userId);
        res.json({ files });
    } catch (error) {
        console.error('Get files error:', error);
        res.status(500).json({ error: 'Failed to get files' });
    }
});

app.get('/api/files/download/:fileId', requireAuth, async (req, res) => {
    try {
        const userId = req.session.userId;
        const file = await findUserFile(userId, req.params.fileId);
        
        if (!file) {
            return res.status(404).json({ error: 'File not found' });
        }
        
        const filePath = path.join(filesDir, userId, file);
        const metadataPath = path.join(filesDir, userId, `${file}.meta`);
        
        let originalName = file;
        try {
            const metadata = JSON.parse(await fs.readFile(metadataPath, 'utf8'));
            originalName = metadata.originalName || file;
        } catch {}
        
        res.download(filePath, originalName);
    } catch (error) {
        console.error('Download error:', error);
        res.status(500).json({ error: 'Download failed' });
    }
});

app.delete('/api/files/:fileId', requireAuth, async (req, res) => {
    try {
        const userId = req.session.userId;
        const file = await findUserFile(userId, req.params.fileId);
        
        if (!file) {
            return res.status(404).json({ error: 'File not found' });
        }
        
        await fs.unlink(path.join(filesDir, userId, file));
        try {
            await fs.unlink(path.join(filesDir, userId, `${file}.meta`));
        } catch {}
        
        res.json({ success: true });
    } catch (error) {
        console.error('Delete error:', error);
        res.status(500).json({ error: 'Delete failed' });
    }
});

app.post('/api/files/:fileId/favorite', requireAuth, async (req, res) => {
    try {
        const userId = req.session.userId;
        const file = await findUserFile(userId, req.params.fileId);
        
        if (!file) {
            return res.status(404).json({ error: 'File not found' });
        }
        
        const metadataPath = path.join(filesDir, userId, `${file}.meta`);
        let metadata = {};
        
        try {
            metadata = JSON.parse(await fs.readFile(metadataPath, 'utf8'));
        } catch {}
        
        metadata.favorite = !metadata.favorite;
        await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));
        
        res.json({ success: true, favorite: metadata.favorite });
    } catch (error) {
        console.error('Favorite error:', error);
        res.status(500).json({ error: 'Failed to update favorite' });
    }
});

// ============= STORAGE ROUTES =============
app.get('/api/storage/usage', requireAuth, async (req, res) => {
    try {
        const files = await getUserFiles(req.session.userId);
        const totalSize = files.reduce((acc, file) => acc + file.size, 0);
        const maxSize = 100 * 1024 * 1024;
        
        res.json({
            used: totalSize,
            total: maxSize,
            percentage: (totalSize / maxSize) * 100,
            files: files.length
        });
    } catch (error) {
        console.error('Storage usage error:', error);
        res.status(500).json({ error: 'Failed to get storage usage' });
    }
});

// ============= ADMIN ROUTES - LIVE DATA =============

// 1. GET - Saare users ka live data
app.get('/api/admin/live/users', requireAuth, isAdmin, async (req, res) => {
    try {
        const users = await getUsers();
        const usersData = [];
        
        for (const user of users) {
            const files = await getUserFiles(user.id);
            const totalSize = files.reduce((acc, f) => acc + (f.size || 0), 0);
            
            usersData.push({
                id: user.id,
                name: user.name,
                email: user.email,
                joined: new Date(user.createdAt).toLocaleString(),
                filesCount: files.length,
                storageUsed: (totalSize / (1024 * 1024)).toFixed(2) + ' MB',
                lastActive: user.lastActive || 'Never',
                status: user.isOnline ? '🟢 Online' : '⚫ Offline'
            });
        }
        
        res.json({
            timestamp: new Date().toISOString(),
            totalUsers: users.length,
            users: usersData
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 2. GET - Kisi specific user ki live files
app.get('/api/admin/live/users/:userId/files', requireAuth, isAdmin, async (req, res) => {
    try {
        const { userId } = req.params;
        const files = await getUserFiles(userId);
        
        const users = await getUsers();
        const user = users.find(u => u.id === userId);
        
        const filesData = files.map(f => ({
            id: f.id,
            name: f.name,
            size: (f.size / 1024).toFixed(2) + ' KB',
            uploadDate: new Date(f.uploadDate).toLocaleString(),
            type: f.type || 'unknown',
            favorite: f.favorite ? '⭐' : '☆',
            downloadUrl: `/api/files/download/${f.id}`
        }));
        
        res.json({
            user: {
                name: user?.name || 'Unknown',
                email: user?.email || 'Unknown'
            },
            totalFiles: files.length,
            files: filesData
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 3. GET - Live system stats
app.get('/api/admin/live/stats', requireAuth, isAdmin, async (req, res) => {
    try {
        const users = await getUsers();
        let totalFiles = 0;
        let totalStorage = 0;
        
        for (const user of users) {
            const files = await getUserFiles(user.id);
            totalFiles += files.length;
            totalStorage += files.reduce((acc, f) => acc + (f.size || 0), 0);
        }
        
        res.json({
            timestamp: new Date().toISOString(),
            stats: {
                totalUsers: users.length,
                totalFiles: totalFiles,
                totalStorageMB: (totalStorage / (1024 * 1024)).toFixed(2),
                averageFilesPerUser: (totalFiles / users.length).toFixed(1),
                averageStoragePerUserMB: (totalStorage / (1024 * 1024) / users.length).toFixed(2),
                activeToday: users.filter(u => u.lastActive?.includes(new Date().toDateString())).length
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 4. GET - Real-time activity feed
app.get('/api/admin/live/activity', requireAuth, isAdmin, async (req, res) => {
    try {
        const activities = [];
        const users = await getUsers();
        
        for (const user of users) {
            const files = await getUserFiles(user.id);
            const recentFiles = files.slice(0, 3);
            
            recentFiles.forEach(file => {
                activities.push({
                    userName: user.name,
                    userEmail: user.email,
                    action: 'uploaded',
                    fileName: file.name,
                    time: new Date(file.uploadDate).toLocaleString(),
                    timeAgo: timeAgo(new Date(file.uploadDate))
                });
            });
        }
        
        activities.sort((a, b) => new Date(b.time) - new Date(a.time));
        
        res.json({
            activities: activities.slice(0, 20)
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Clean up temp directory
const tempDir = path.join(__dirname, 'temp');
fs.mkdir(tempDir, { recursive: true }).catch(console.error);

// Serve the main application
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`🚀 CloudNest running on http://localhost:${PORT}`);
    console.log(`📁 Data directory: ${dataDir}`);
    console.log(`📁 Files directory: ${filesDir}`);
});