    const express = require('express');
    const http = require('http');
    const socketIo = require('socket.io');
    const path = require('path');
    const os = require('os');
    const { SitemapStream, streamToPromise } = require('sitemap');
    const multer = require('multer');
    const bcrypt = require('bcryptjs');
    const session = require('express-session');
    const MySQLStore = require('express-mysql-session')(session);
    const rateLimit = require('express-rate-limit');
    const { validateIntParam, validateParams } = require('./server/utils/paramValidator');
    const { errorHandler, logError } = require('./server/utils/errorHandler');
    const { cacheMiddleware, invalidateCache } = require('./server/utils/cache');
    require('dotenv').config();
    const { pool, isPostgres, createPgSessionStore } = require('./server/db');
    const { useSupabaseStorage, isRemoteUrl, saveUploadedImage, deleteStoredFile } = require('./server/storage');
    const { attachRealtimeBridge, isSupabaseRealtimeEnabled, publishRealtimeEvent, flushRealtimeEvents, supabaseUrl } = require('./server/realtime');
    // const { SerialPort } = require('serialport'); // Uncomment ketika hardware ready

    const IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
    const app = express();
    app.set('trust proxy', 1);
    const server = http.createServer(app);
    const io = socketIo(server);
    attachRealtimeBridge(io);

    // Middleware
    // Compression untuk mengurangi ukuran response (gzip/brotli)
    const compression = require('compression');
    app.use(compression({
        level: 6, // Level kompresi (1-9, 6 adalah balance yang baik)
        filter: (req, res) => {
            // Jangan compress jika client tidak support atau untuk file tertentu
            if (req.headers['x-no-compression']) {
                return false;
            }
            // Compress semua response kecuali file binary yang sudah di-compress
            return compression.filter(req, res);
        }
    }));
    
    app.use(express.json({ limit: '10mb' })); // Limit JSON payload size
    app.use(express.urlencoded({ extended: true, limit: '10mb' }));
    const fs = require('fs');

    // ============================================
    // DATABASE CONNECTION & MONITORING
    // ============================================
    if (!isPostgres) {
        pool.on('connection', (connection) => {
            console.log('[DB] New connection established:', connection.threadId);
        });

        pool.on('error', (err) => {
            console.error('[DB] Pool error:', err);
            if (err.code === 'PROTOCOL_CONNECTION_LOST') {
                console.log('[DB] Attempting to reconnect...');
            }
        });

        if (!IS_VERCEL) {
            setInterval(() => {
                const poolStats = {
                    totalConnections: pool.pool._allConnections.length,
                    freeConnections: pool.pool._freeConnections.length,
                    queuedRequests: pool.pool._connectionQueue.length
                };
                console.log('[DB] Pool stats:', poolStats);
            }, 300000);
        }
    }

    // Session store configuration (Postgres in Supabase/Vercel, MySQL locally)
    const sessionStore = isPostgres
        ? createPgSessionStore(session, pool)
        : new MySQLStore({
            ...pool.dbConfig,
            createDatabaseTable: true,
            schema: {
                tableName: 'sessions',
                columnNames: {
                    session_id: 'session_id',
                    expires: 'expires',
                    data: 'data'
                }
            },
            clearExpired: true,
            checkExpirationInterval: 900000,
            expiration: 7200000,
            connectionLimit: 10,
            reconnect: true
        }, pool);

    // Session configuration (scoped strictly to auth-sensitive routes so static/public GETs never exhaust DB pool)
    const isPassenger = Boolean(process.env.PASSENGER_APP_ENV || process.env.IN_PASSENGER);
    const sessionMiddleware = session({
        secret: process.env.SESSION_SECRET || 'fpti-karanganyar-secret-key-change-in-production',
        store: sessionStore,
        resave: false,
        saveUninitialized: false,
        proxy: IS_VERCEL || isPassenger,
        cookie: {
            secure: IS_VERCEL ? true : 'auto',
            maxAge: 2 * 60 * 60 * 1000, // 2 hours
            httpOnly: true,
            sameSite: 'lax'
        },
        name: 'fpti.session' // Custom session name
    });

    app.use((req, res, next) => {
        const p = req.path || '';
        const isAuthGet =
            p === '/api/check-auth' ||
            p.startsWith('/api/users') ||
            p.startsWith('/admin-dashboard') ||
            p.startsWith('/judge-interface');
        const isApiWrite = p.startsWith('/api/') && req.method !== 'GET' && req.method !== 'HEAD';
        if (!isAuthGet && !isApiWrite) {
            return next();
        }
        return sessionMiddleware(req, res, next);
    });

    let lastHydratedAt = 0;
    async function hydrateStageAndBoulderFromDb(force = false) {
        if (!force && Date.now() - lastHydratedAt < 1500) {
            return;
        }
        try {
            const [settingsRows] = await pool.execute(
                'SELECT setting_key, setting_value FROM broadcast_settings WHERE setting_key IN (?, ?, ?, ?)',
                ['branding', 'presets', 'stage_state', 'boulder_timer_state']
            );
            lastHydratedAt = Date.now();
            for (const row of settingsRows) {
                if (!row.setting_value) continue;
                try {
                    const parsed = JSON.parse(row.setting_value);
                    if (row.setting_key === 'branding') {
                        mergeBroadcastState({ branding: parsed, skipPresetPersist: true });
                    } else if (row.setting_key === 'presets') {
                        mergeBroadcastState({
                            ...(parsed.layers ? { layers: parsed.layers } : {}),
                            ...(parsed.stinger ? { stinger: parsed.stinger } : {}),
                            ...(parsed.boulderFormat ? { boulderFormat: parsed.boulderFormat } : {}),
                            skipPresetPersist: true
                        });
                    } else if (row.setting_key === 'stage_state') {
                        mergeBroadcastState({ ...parsed, skipPresetPersist: true });
                    } else if (row.setting_key === 'boulder_timer_state') {
                        boulderState = {
                            ...boulderState,
                            ...parsed,
                            config: { ...boulderState.config, ...(parsed.config || {}) }
                        };
                    }
                } catch (e) {
                    console.warn(`[DB] Invalid ${row.setting_key} JSON:`, e.message);
                }
            }
        } catch (err) {
            console.warn('[DB] ⚠️ Failed hydrating broadcast settings:', err.message);
        }
    }

    // Ensure broadcast tables & hydrate stage/timer state (idempotent, cold-start safe)
    let broadcastInitPromise = null;
    async function ensureBroadcastTables() {
        try {
            if (!isPostgres) {
                await pool.execute(`
                    CREATE TABLE IF NOT EXISTS broadcast_sponsors (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        name VARCHAR(255) NOT NULL,
                        tagline VARCHAR(255) DEFAULT NULL,
                        logo_url VARCHAR(500) NOT NULL,
                        placement ENUM('bug', 'ticker', 'bumper', 'all') DEFAULT 'all',
                        tier ENUM('title', 'official', 'partner') DEFAULT 'partner',
                        display_order INT DEFAULT 0,
                        is_active BOOLEAN DEFAULT TRUE,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                `);
                await pool.execute(`
                    CREATE TABLE IF NOT EXISTS broadcast_settings (
                        setting_key VARCHAR(100) PRIMARY KEY,
                        setting_value LONGTEXT NOT NULL,
                        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                `);
                await pool.execute(`
                    CREATE TABLE IF NOT EXISTS broadcast_highlights (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        competition_id INT DEFAULT NULL,
                        category VARCHAR(30) DEFAULT 'boulder',
                        moment_type VARCHAR(50) DEFAULT 'HIGHLIGHT',
                        athlete_name VARCHAR(255) DEFAULT NULL,
                        route_or_lane VARCHAR(50) DEFAULT NULL,
                        metric_value VARCHAR(50) DEFAULT NULL,
                        clip_path VARCHAR(700) NOT NULL,
                        duration_sec INT DEFAULT 10,
                        is_starred BOOLEAN DEFAULT FALSE,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                `);
            }
            await hydrateStageAndBoulderFromDb();
            if (!IS_VERCEL) broadcastStageState();
            console.log(`[DB] ✅ ${isPostgres ? 'PostgreSQL' : 'MySQL'} broadcast tables ready`);
        } catch (err) {
            console.error('[DB] ⚠️ Failed ensuring broadcast tables:', err.message);
        }
    }

    function ensureInitialized() {
        if (!broadcastInitPromise) {
            broadcastInitPromise = ensureBroadcastTables();
        }
        return broadcastInitPromise;
    }

    // Warm database connection locally; on Vercel serverless ensureInitialized() runs lazily per request
    if (!IS_VERCEL) {
        pool.getConnection()
            .then(connection => {
                console.log(`[DB] ✅ ${isPostgres ? 'PostgreSQL' : 'MySQL'} connected successfully`);
                connection.release();
                ensureInitialized();
            })
            .catch(err => {
                console.error(`[DB] ❌ ${isPostgres ? 'PostgreSQL' : 'MySQL'} connection error:`, err.message);
            });
    }

    // ============================================
    // MULTER CONFIGURATION (File Upload)
    // ============================================
    const uploadsDir = path.join(__dirname, 'public', 'uploads');
    if (!IS_VERCEL && !useSupabaseStorage && !fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const storage = (useSupabaseStorage || IS_VERCEL)
        ? multer.memoryStorage()
        : multer.diskStorage({
            destination: function (req, file, cb) {
                cb(null, uploadsDir);
            },
            filename: function (req, file, cb) {
                const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
                cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
            }
        });

    const fileFilter = (req, file, cb) => {
        // Allow optional file upload
        if (!file) {
            return cb(null, true);
        }
        const allowedTypes = /jpeg|jpg|png|gif|webp/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only image files are allowed!'));
        }
    };

    const upload = multer({
        storage: storage,
        limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
        fileFilter: fileFilter
    });

    // Multer for CSV/Excel files (for bulk upload)
    const csvFileFilter = (req, file, cb) => {
        const allowedTypes = /csv|xls|xlsx/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = /text\/csv|application\/vnd\.ms-excel|application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet/;
        
        if (mimetype.test(file.mimetype) || extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only CSV, XLS, or XLSX files are allowed!'));
        }
    };

    const uploadCSV = multer({
        storage: multer.diskStorage({
            destination: function (req, file, cb) {
                const tempDir = IS_VERCEL ? path.join(os.tmpdir(), 'fpti-temp') : path.join(__dirname, 'temp');
                if (!fs.existsSync(tempDir)) {
                    fs.mkdirSync(tempDir, { recursive: true });
                }
                cb(null, tempDir);
            },
            filename: function (req, file, cb) {
                const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
                cb(null, 'climbers-' + uniqueSuffix + path.extname(file.originalname));
            }
        }),
        limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
        fileFilter: csvFileFilter
    });

    // Serve uploaded files dengan caching headers
    // IMPORTANT: This must be before other static middleware
    app.use('/uploads', (req, res, next) => {
        // Log request for debugging
        console.log(`[STATIC] Upload request: ${req.path}`);
        next();
    }, express.static(uploadsDir, {
        maxAge: '1d', // Cache untuk 1 hari
        etag: true,
        lastModified: true,
        setHeaders: (res, filePath) => {
            // Set proper content type untuk images
            if (filePath.endsWith('.jpg') || filePath.endsWith('.jpeg')) {
                res.setHeader('Content-Type', 'image/jpeg');
            } else if (filePath.endsWith('.png')) {
                res.setHeader('Content-Type', 'image/png');
            } else if (filePath.endsWith('.gif')) {
                res.setHeader('Content-Type', 'image/gif');
            } else if (filePath.endsWith('.webp')) {
                res.setHeader('Content-Type', 'image/webp');
            }
            // Cache headers
            res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
        },
        fallthrough: false // Don't fall through if file not found
    }));
    
    // Serve static files dengan caching
    // JANGAN serve index.html dari public folder (itu untuk timer system)
    // Route handler akan handle routing untuk React app
    app.use(express.static(path.join(__dirname, 'public'), {
        index: false, // Jangan serve index.html otomatis
        maxAge: '1d', // Cache static files untuk 1 hari
        etag: true,
        lastModified: true,
        setHeaders: (res, filePath) => {
            // Jangan serve HTML files dari public folder (kecuali yang di-handle oleh route handler)
            if (path.extname(filePath) === '.html') {
                return; // Skip HTML files, let route handlers serve them
            }
            // Cache lebih lama untuk assets yang tidak berubah
            if (filePath.endsWith('.js') || filePath.endsWith('.css') || filePath.endsWith('.woff2')) {
                res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); // 1 tahun untuk assets
            } else if (path.basename(filePath) === 'simwall.jpg') {
                res.setHeader('Cache-Control', 'no-cache, must-revalidate');
            } else if (filePath.endsWith('.jpg') || filePath.endsWith('.jpeg') || filePath.endsWith('.png') || filePath.endsWith('.gif') || filePath.endsWith('.webp')) {
                res.setHeader('Cache-Control', 'public, max-age=86400, immutable'); // 1 hari untuk images
            }
        }
    }));

    // Block direct access to public/index.html (timer system should be accessed via /timersistem)
    // This prevents the timer system page from being served when accessing root
    app.use((req, res, next) => {
        if (req.path === '/index.html' || req.path === '/index') {
            // Redirect to timer system if they explicitly want index.html
            if (req.path === '/index.html') {
                return res.redirect('/timersistem');
            }
            // If they're trying to access /index, let the route handler for / handle it
            return next();
        }
        next();
    });

    // ============================================
    // RATE LIMITING
    // ============================================
    // General API rate limiter
    const apiLimiter = rateLimit({
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 2000, // Significantly increased: 2000 requests per 15 minutes (for multiple judges and participants)
        message: 'Too many requests from this IP, please try again later.',
        standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
        legacyHeaders: false, // Disable the `X-RateLimit-*` headers
        skip: (req) => {
            // Skip rate limiting for static files and check-auth (called frequently)
            // Also skip boulder batch endpoint (has its own limiter)
            return req.path.startsWith('/uploads/') || 
                   req.path.startsWith('/sounds/') ||
                   req.path.startsWith('/react-build/') ||
                   req.path === '/api/check-auth' ||
                   req.path.includes('/boulders/batch'); // Skip - has dedicated limiter
        }
    });

    // Stricter rate limiter for authentication endpoints
    const authLimiter = rateLimit({
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 5, // Limit each IP to 5 login attempts per 15 minutes
        message: 'Too many login attempts, please try again later.',
        standardHeaders: true,
        legacyHeaders: false,
        skipSuccessfulRequests: true // Don't count successful requests
    });

    // Rate limiter for upload endpoints (more restrictive)
    const uploadLimiter = rateLimit({
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 20, // Limit each IP to 20 uploads per 15 minutes
        message: 'Too many upload requests, please try again later.',
        standardHeaders: true,
        legacyHeaders: false
    });

    // Rate limiter for bulk operations
    const bulkLimiter = rateLimit({
        windowMs: 60 * 60 * 1000, // 1 hour
        max: 10, // Limit each IP to 10 bulk operations per hour
        message: 'Too many bulk operations, please try again later.',
        standardHeaders: true,
        legacyHeaders: false
    });

    // More lenient rate limiter for read-only boulder score endpoints (frequently accessed)
    const boulderScoreReadLimiter = rateLimit({
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 3000, // Very high limit: 3000 requests per 15 minutes for read operations (multiple judges refreshing scores)
        message: 'Too many requests from this IP, please try again later.',
        standardHeaders: true,
        legacyHeaders: false,
        skip: (req) => {
            // Skip rate limiting for static files
            return req.path.startsWith('/uploads/') || 
                   req.path.startsWith('/sounds/') ||
                   req.path.startsWith('/react-build/');
        }
    });

    // Apply general rate limiting to all API routes
    app.use('/api/', apiLimiter);

    // ============================================
    // AUTHENTICATION MIDDLEWARE
    // ============================================
    function requireAuth(req, res, next) {
        if (req.session && req.session.userId) {
            return next();
        } else {
            return res.status(401).json({ error: 'Unauthorized. Please login first.' });
        }
    }

    // ============================================
    // HTML SANITIZATION HELPER
    // ============================================
    // Basic HTML sanitization to prevent malicious content
    // Full sanitization happens on client-side with DOMPurify
    function sanitizeHtmlContent(html) {
        if (!html || typeof html !== 'string') {
            return '';
        }

        // Limit content length to prevent DoS (max 1MB of HTML)
        if (html.length > 1000000) {
            console.warn('[SANITIZE] HTML content too long, truncating');
            html = html.substring(0, 1000000);
        }

        // Remove script tags and event handlers (basic protection)
        let cleaned = html
            .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
            .replace(/on\w+\s*=\s*["'][^"']*["']/gi, '')
            .replace(/on\w+\s*=\s*[^\s>]*/gi, '')
            .replace(/javascript:/gi, '')
            .replace(/data:text\/html/gi, '')
            .replace(/vbscript:/gi, '');

        // Remove iframe and object tags that could be dangerous
        cleaned = cleaned
            .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
            .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
            .replace(/<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi, '');

        return cleaned;
    }

    // ============================================
    // AUTHENTICATION ROUTES
    // ============================================
    app.post('/api/login', async (req, res) => {
        try {
            const { username, password } = req.body;
            
            console.log('[AUTH] Login attempt:', { username, hasPassword: !!password });
            
            if (!username || !password) {
                return res.status(400).json({ error: 'Username and password are required' });
            }

            const [users] = await pool.execute(
                'SELECT * FROM users WHERE username = ?',
                [username]
            );

            console.log('[AUTH] User found:', users.length > 0);

            if (users.length === 0) {
                return res.status(401).json({ error: 'Invalid username or password' });
            }

            const user = users[0];
            const isValidPassword = await bcrypt.compare(password, user.password);

            console.log('[AUTH] Password valid:', isValidPassword);

            if (!isValidPassword) {
                return res.status(401).json({ error: 'Invalid username or password' });
            }

            req.session.userId = user.id;
            req.session.username = user.username;
            
            console.log('[AUTH] Session created:', { userId: req.session.userId, username: req.session.username });
            
            res.json({ 
                success: true, 
                message: 'Login successful',
                user: { id: user.id, username: user.username }
            });
        } catch (error) {
            console.error('[AUTH] Login error:', error);
            res.status(500).json({ error: 'Internal server error: ' + error.message });
        }
    });

    app.post('/api/logout', (req, res) => {
        req.session.destroy((err) => {
            if (err) {
                return res.status(500).json({ error: 'Failed to logout' });
            }
            res.json({ success: true, message: 'Logout successful' });
        });
    });

    app.get('/api/check-auth', (req, res) => {
        console.log('[AUTH] Check auth - Session:', req.session ? { userId: req.session.userId, username: req.session.username } : 'No session');
        if (req.session && req.session.userId) {
            res.json({ authenticated: true, user: { id: req.session.userId, username: req.session.username } });
        } else {
            res.json({ authenticated: false });
        }
    });

    // ============================================
    // API ENDPOINTS - USER MANAGEMENT
    // ============================================
    // Get all users (Admin only)
    app.get('/api/users', requireAuth, async (req, res) => {
        try {
            const [users] = await pool.execute(
                'SELECT id, username, role, created_at FROM users ORDER BY created_at DESC'
            );
            res.json(users);
        } catch (error) {
            console.error('[API] Error fetching users:', error);
            res.status(500).json({ error: 'Failed to fetch users' });
        }
    });

    // Get user by ID (Admin only)
    app.get('/api/users/:id', requireAuth, async (req, res) => {
        try {
            const [users] = await pool.execute(
                'SELECT id, username, role, created_at FROM users WHERE id = ?',
                [req.params.id]
            );
            if (users.length === 0) {
                return res.status(404).json({ error: 'User not found' });
            }
            res.json(users[0]);
        } catch (error) {
            console.error('[API] Error fetching user:', error);
            res.status(500).json({ error: 'Failed to fetch user' });
        }
    });

    // Create new user (Admin only)
    app.post('/api/users', requireAuth, async (req, res) => {
        try {
            const { username, password, role } = req.body;
            
            if (!username || !password) {
                return res.status(400).json({ error: 'Username and password are required' });
            }

            if (!role || !['admin', 'judge', 'timer'].includes(role)) {
                return res.status(400).json({ error: 'Valid role is required (admin, judge, or timer)' });
            }

            // Check if username already exists
            const [existingUsers] = await pool.execute(
                'SELECT id FROM users WHERE username = ?',
                [username]
            );

            if (existingUsers.length > 0) {
                return res.status(400).json({ error: 'Username already exists' });
            }

            // Hash password
            const hashedPassword = await bcrypt.hash(password, 10);

            // Insert user
            const [result] = await pool.execute(
                'INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
                [username, hashedPassword, role]
            );

            // Return user without password
            const [users] = await pool.execute(
                'SELECT id, username, role, created_at FROM users WHERE id = ?',
                [result.insertId]
            );

            res.status(201).json(users[0]);
        } catch (error) {
            console.error('[API] Error creating user:', error);
            if (error.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ error: 'Username already exists' });
            }
            res.status(500).json({ error: 'Failed to create user' });
        }
    });

    // Update user (Admin only)
    app.put('/api/users/:id', requireAuth, async (req, res) => {
        try {
            const { username, password, role } = req.body;
            const userId = req.params.id;

            // Check if user exists
            const [existingUsers] = await pool.execute(
                'SELECT id, username FROM users WHERE id = ?',
                [userId]
            );

            if (existingUsers.length === 0) {
                return res.status(404).json({ error: 'User not found' });
            }

            // Build update query dynamically
            const updates = [];
            const values = [];

            if (username !== undefined) {
                // Check if new username already exists (excluding current user)
                const [duplicateUsers] = await pool.execute(
                    'SELECT id FROM users WHERE username = ? AND id != ?',
                    [username, userId]
                );

                if (duplicateUsers.length > 0) {
                    return res.status(400).json({ error: 'Username already exists' });
                }

                updates.push('username = ?');
                values.push(username);
            }

            if (password !== undefined && password !== '') {
                const hashedPassword = await bcrypt.hash(password, 10);
                updates.push('password = ?');
                values.push(hashedPassword);
            }

            if (role !== undefined) {
                if (!['admin', 'judge', 'timer'].includes(role)) {
                    return res.status(400).json({ error: 'Valid role is required (admin, judge, or timer)' });
                }
                updates.push('role = ?');
                values.push(role);
            }

            if (updates.length === 0) {
                return res.status(400).json({ error: 'No fields to update' });
            }

            values.push(userId);

            const [result] = await pool.execute(
                `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
                values
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'User not found' });
            }

            // Return updated user without password
            const [users] = await pool.execute(
                'SELECT id, username, role, created_at FROM users WHERE id = ?',
                [userId]
            );

            res.json(users[0]);
        } catch (error) {
            console.error('[API] Error updating user:', error);
            if (error.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ error: 'Username already exists' });
            }
            res.status(500).json({ error: 'Failed to update user' });
        }
    });

    // Delete user (Admin only)
    app.delete('/api/users/:id', requireAuth, async (req, res) => {
        try {
            const userId = req.params.id;

            // Prevent deleting yourself
            if (req.session.userId === parseInt(userId)) {
                return res.status(400).json({ error: 'Cannot delete your own account' });
            }

            const [result] = await pool.execute('DELETE FROM users WHERE id = ?', [userId]);

            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'User not found' });
            }

            res.json({ message: 'User deleted successfully' });
        } catch (error) {
            console.error('[API] Error deleting user:', error);
            res.status(500).json({ error: 'Failed to delete user' });
        }
    });

    // ============================================
    // API ENDPOINTS - ATHLETES CRUD (MySQL)
    // ============================================
    app.get('/api/athletes', async (req, res) => {
        try {
            const [athletes] = await pool.execute('SELECT * FROM athletes ORDER BY id DESC');
            
            // Check if image files exist, set to null if not found
            const athletesWithValidImages = athletes.map(athlete => {
                if (athlete.image) {
                    if (isRemoteUrl(athlete.image)) return athlete;
                    const imagePath = path.join(__dirname, 'public', athlete.image);
                    if (!fs.existsSync(imagePath)) {
                        console.warn(`[API] Image not found: ${athlete.image} for athlete ${athlete.id}`);
                        return { ...athlete, image: null };
                    }
                }
                return athlete;
            });
            
            res.json(athletesWithValidImages);
        } catch (error) {
            console.error('[API] Error fetching athletes:', error);
            res.status(500).json({ error: 'Failed to fetch athletes' });
        }
    });

    app.get('/api/athletes/:id', async (req, res) => {
        try {
            const [athletes] = await pool.execute('SELECT * FROM athletes WHERE id = ?', [req.params.id]);
            if (athletes.length === 0) {
                return res.status(404).json({ error: 'Athlete not found' });
            }
            res.json(athletes[0]);
        } catch (error) {
            console.error('[API] Error fetching athlete:', error);
            res.status(500).json({ error: 'Failed to fetch athlete' });
        }
    });

    app.post('/api/athletes', requireAuth, (req, res, next) => {
        // Only use multer if content-type is multipart/form-data
        if (req.headers['content-type'] && req.headers['content-type'].includes('multipart/form-data')) {
            // Use optional() to make image field optional
            return upload.single('image')(req, res, (err) => {
                // Ignore multer errors for missing file (it's optional)
                if (err && err.code !== 'LIMIT_FILE_SIZE' && err.code !== 'LIMIT_UNEXPECTED_FILE') {
                    return next(err);
                }
                next();
            });
        } else {
            // Parse JSON body for non-multipart requests
            return express.json()(req, res, next);
        }
    }, async (req, res) => {
        try {
            const { name, category, school, achievement } = req.body;
            
            if (!name || !category || !school) {
                return res.status(400).json({ error: 'Name, category, and school are required' });
            }

            // Image is optional - req.file will be undefined if no file is uploaded
            const image = req.file ? await saveUploadedImage(req.file, uploadsDir) : null;

            const [result] = await pool.execute(
                'INSERT INTO athletes (name, category, school, achievement, image) VALUES (?, ?, ?, ?, ?)',
                [name, category, school || '', achievement || '', image]
            );

            const [athletes] = await pool.execute('SELECT * FROM athletes WHERE id = ?', [result.insertId]);
            res.status(201).json(athletes[0]);
        } catch (error) {
            console.error('[API] Error creating athlete:', error);
            res.status(500).json({ error: 'Failed to create athlete' });
        }
    });

    app.put('/api/athletes/:id', requireAuth, (req, res, next) => {
        // Only use multer if content-type is multipart/form-data
        if (req.headers['content-type'] && req.headers['content-type'].includes('multipart/form-data')) {
            return upload.single('image')(req, res, next);
        }
        next();
    }, async (req, res) => {
        try {
            console.log('[API] Update athlete request:', {
                id: req.params.id,
                contentType: req.headers['content-type'],
                body: req.body,
                hasFile: !!req.file
            });

            // Parse body - handle both JSON and FormData
            let name, category, school, achievement, existingImage;
            
            if (req.headers['content-type'] && req.headers['content-type'].includes('multipart/form-data')) {
                // FormData - values are strings
                name = req.body.name;
                category = req.body.category;
                school = req.body.school || '';
                achievement = req.body.achievement || '';
                existingImage = req.body.existingImage;
            } else {
                // JSON
                name = req.body.name;
                category = req.body.category;
                school = req.body.school || '';
                achievement = req.body.achievement || '';
                existingImage = req.body.existingImage;
            }
            
            let image = existingImage || null;

            if (req.file) {
                if (existingImage) {
                    await deleteStoredFile(existingImage, path.join(__dirname, 'public'));
                }
                image = await saveUploadedImage(req.file, uploadsDir);
            }

            // Validate required fields
            if (!name || !category) {
                return res.status(400).json({ error: 'Name and category are required' });
            }

            // Ensure school has a value (can be empty string but not null for NOT NULL constraint)
            const schoolValue = (school !== undefined && school !== null && school !== '') 
                ? String(school).trim() 
                : '';

            console.log('[API] Updating athlete with:', {
                name,
                category,
                school: schoolValue,
                achievement: achievement || '',
                image: image || null
            });

            // Check if school column exists, if not, add it first
            try {
                const [columns] = await pool.execute(
                    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'athletes' AND COLUMN_NAME = 'school'"
                );
                
                if (columns.length === 0) {
                    console.log('[API] School column not found, adding it...');
                    await pool.execute('ALTER TABLE athletes ADD COLUMN school VARCHAR(255) NOT NULL DEFAULT ""');
                }
            } catch (alterError) {
                console.warn('[API] Could not check/add school column:', alterError.message);
                // Continue anyway, might already exist
            }

            // Validate that all required fields are present
            if (!name || name.trim() === '') {
                return res.status(400).json({ error: 'Name is required' });
            }
            if (!category || category.trim() === '') {
                return res.status(400).json({ error: 'Category is required' });
            }

            const [result] = await pool.execute(
                'UPDATE athletes SET name = ?, category = ?, school = ?, achievement = ?, image = ? WHERE id = ?',
                [name.trim(), category.trim(), schoolValue, (achievement || '').trim(), image || null, req.params.id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Athlete not found' });
            }

            const [athletes] = await pool.execute('SELECT * FROM athletes WHERE id = ?', [req.params.id]);
            res.json(athletes[0]);
        } catch (error) {
            console.error('[API] Error updating athlete:', error);
            console.error('[API] Error stack:', error.stack);
            console.error('[API] Error details:', {
                message: error.message,
                code: error.code,
                sqlState: error.sqlState,
                sqlMessage: error.sqlMessage
            });
            res.status(500).json({ error: 'Failed to update athlete: ' + error.message });
        }
    });

    app.delete('/api/athletes/:id', requireAuth, async (req, res) => {
        try {
            // Get athlete to delete image
            const [athletes] = await pool.execute('SELECT * FROM athletes WHERE id = ?', [req.params.id]);
            if (athletes.length === 0) {
                return res.status(404).json({ error: 'Athlete not found' });
            }

            // Delete image file
            if (athletes[0].image) {
                await deleteStoredFile(athletes[0].image, path.join(__dirname, 'public'));
            }

            const [result] = await pool.execute('DELETE FROM athletes WHERE id = ?', [req.params.id]);
            res.json({ message: 'Athlete deleted successfully' });
        } catch (error) {
            console.error('[API] Error deleting athlete:', error);
            res.status(500).json({ error: 'Failed to delete athlete' });
        }
    });

    // Bulk upload athletes from CSV/Excel
    app.post('/api/athletes/bulk-upload', requireAuth, upload.single('file'), async (req, res) => {
        let filePath = null;
        try {
            if (!req.file) {
                return res.status(400).json({ error: 'File is required' });
            }

            filePath = req.file.path;
            const fileExt = path.extname(req.file.originalname).toLowerCase();
            
            let rows = [];
            
            // Parse CSV
            if (fileExt === '.csv') {
                try {
                    const csv = require('csv-parser');
                    const results = [];
                    
                    await new Promise((resolve, reject) => {
                        fs.createReadStream(filePath)
                            .pipe(csv())
                            .on('data', (data) => results.push(data))
                            .on('end', resolve)
                            .on('error', reject);
                    });
                    
                    rows = results;
                } catch (csvError) {
                    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                    return res.status(400).json({ error: 'Error parsing CSV file: ' + csvError.message });
                }
            } 
            // Parse Excel (XLS/XLSX)
            else if (fileExt === '.xls' || fileExt === '.xlsx') {
                try {
                    const ExcelJS = require('exceljs');
                    const workbook = new ExcelJS.Workbook();
                    await workbook.xlsx.readFile(filePath);
                    
                    // Get first worksheet
                    const worksheet = workbook.worksheets[0];
                    
                    // Convert to JSON array
                    rows = [];
                    worksheet.eachRow((row, rowNumber) => {
                        if (rowNumber === 1) {
                            // Skip header row, but we'll use it to map column names
                            return;
                        }
                        
                        const rowData = {};
                        row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
                            const headerCell = worksheet.getRow(1).getCell(colNumber);
                            const headerName = headerCell ? headerCell.value?.toString().trim() : `col${colNumber}`;
                            rowData[headerName] = cell.value !== null && cell.value !== undefined ? cell.value.toString() : '';
                        });
                        
                        // Only add row if it has at least one non-empty value
                        if (Object.values(rowData).some(val => val && val.trim() !== '')) {
                            rows.push(rowData);
                        }
                    });
                } catch (excelError) {
                    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                    return res.status(400).json({ error: 'Error parsing Excel file: ' + excelError.message });
                }
            } 
            else {
                // Clean up file
                if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                return res.status(400).json({ error: 'Unsupported file format. Please use CSV, XLS, or XLSX.' });
            }

            if (rows.length === 0) {
                if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                return res.status(400).json({ error: 'File is empty or has no data rows' });
            }

            // Validate and insert data
            const errors = [];
            const success = [];
            
            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                const rowNum = i + 2; // +2 because header is row 1, and array is 0-indexed
                
                // Normalize column names (case-insensitive, handle spaces)
                const name = row.name || row.Name || row.NAME || row['Nama'] || row['NAMA'] || row['nama'];
                const team = row.team || row.Team || row.TEAM || row['Tim'] || row['TIM'] || row['tim'] || null;
                const bibNumber = row.bib_number || row['Bib Number'] || row['BIB_NUMBER'] || row['bib number'] || row['Nomor Bib'] || row['nomor bib'] || row.bib || row.Bib || null;
                
                if (!name || name.toString().trim() === '') {
                    errors.push(`Row ${rowNum}: Name is required`);
                    continue;
                }

                try {
                    // Check if athlete already exists (by name or bib_number if provided)
                    let existingQuery = 'SELECT * FROM athletes WHERE name = ?';
                    let existingParams = [name.toString().trim()];
                    
                    if (bibNumber && bibNumber.toString().trim() !== '') {
                        existingQuery += ' OR bib_number = ?';
                        existingParams.push(bibNumber.toString().trim());
                    }
                    
                    const [existing] = await pool.execute(existingQuery, existingParams);
                    
                    if (existing.length > 0) {
                        // Update existing athlete
                        await pool.execute(
                            'UPDATE athletes SET name = ?, team = ?, bib_number = ? WHERE id = ?',
                            [name.toString().trim(), team ? team.toString().trim() : null, bibNumber ? bibNumber.toString().trim() : null, existing[0].id]
                        );
                        success.push(`Row ${rowNum}: Updated ${name}`);
                    } else {
                        // Insert new athlete
                        const [result] = await pool.execute(
                            'INSERT INTO athletes (name, team, bib_number) VALUES (?, ?, ?)',
                            [name.toString().trim(), team ? team.toString().trim() : null, bibNumber ? bibNumber.toString().trim() : null]
                        );
                        success.push(`Row ${rowNum}: Added ${name}`);
                    }
                } catch (dbError) {
                    errors.push(`Row ${rowNum}: Database error - ${dbError.message}`);
                }
            }

            // Clean up uploaded file
            if (fs.existsSync(filePath)) {
                try {
                    fs.unlinkSync(filePath);
                } catch (cleanupError) {
                    console.error('[API] Error cleaning up file:', cleanupError);
                }
            }

            res.json({
                success: true,
                message: `Processed ${rows.length} rows`,
                added: success.length,
                errors: errors.length,
                details: {
                    success: success.slice(0, 10), // Show first 10 successes
                    errors: errors.slice(0, 10)    // Show first 10 errors
                }
            });
        } catch (error) {
            console.error('[API] Error bulk uploading athletes:', error);
            
            // Clean up file if it exists
            if (filePath && fs.existsSync(filePath)) {
                try {
                    fs.unlinkSync(filePath);
                } catch (cleanupError) {
                    console.error('[API] Error cleaning up file:', cleanupError);
                }
            }
            
            res.status(500).json({ error: 'Failed to process file: ' + error.message });
        }
    });

    // ============================================
    // API ENDPOINTS - SCHEDULES CRUD (MySQL)
    // ============================================
    // Helper function to parse Indonesian date string to Date object
    function parseIndonesianDate(dateStr) {
        if (!dateStr) return null;
        
        // Map Indonesian month names to numbers
        const monthMap = {
            'januari': 0, 'februari': 1, 'maret': 2, 'april': 3, 'mei': 4, 'juni': 5,
            'juli': 6, 'agustus': 7, 'september': 8, 'oktober': 9, 'november': 10, 'desember': 11
        };
        
        // Try to parse format like "15 Desember 2024"
        const parts = dateStr.toLowerCase().trim().split(/\s+/);
        if (parts.length >= 3) {
            const day = parseInt(parts[0]);
            const monthName = parts[1];
            const year = parseInt(parts[2]);
            
            if (monthMap[monthName] !== undefined && !isNaN(day) && !isNaN(year)) {
                return new Date(year, monthMap[monthName], day);
            }
        }
        
        // Try to parse ISO date format (YYYY-MM-DD)
        const isoDate = new Date(dateStr);
        if (!isNaN(isoDate.getTime())) {
            return isoDate;
        }
        
        return null;
    }

    // Helper function to determine status based on date
    function determineEventStatus(dateStr) {
        const eventDate = parseIndonesianDate(dateStr);
        if (!eventDate) return 'upcoming'; // Default to upcoming if can't parse
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        eventDate.setHours(0, 0, 0, 0);
        
        return eventDate < today ? 'past' : 'upcoming';
    }

    app.get('/api/schedules', async (req, res) => {
        try {
            const [schedules] = await pool.execute('SELECT * FROM schedules ORDER BY id DESC');
            
            // Automatically update status based on date
            const updatedSchedules = schedules.map(schedule => {
                const autoStatus = determineEventStatus(schedule.date);
                
                // If status in DB doesn't match calculated status, update it
                if (schedule.status !== autoStatus) {
                    // Update in database asynchronously (don't wait for it)
                    pool.execute(
                        'UPDATE schedules SET status = ? WHERE id = ?',
                        [autoStatus, schedule.id]
                    ).catch(err => {
                        console.error('[API] Error auto-updating schedule status:', err);
                    });
                }
                
                // Parse date for sorting
                const eventDate = parseIndonesianDate(schedule.date);
                
                return {
                    ...schedule,
                    status: autoStatus,
                    _parsedDate: eventDate ? eventDate.getTime() : null // Add timestamp for sorting
                };
            });
            
            // Sort by date: upcoming events first (ascending), then past events (descending)
            updatedSchedules.sort((a, b) => {
                // If both have parsed dates, sort by date
                if (a._parsedDate && b._parsedDate) {
                    if (a.status === 'upcoming' && b.status === 'upcoming') {
                        return a._parsedDate - b._parsedDate; // Upcoming: ascending (nearest first)
                    } else if (a.status === 'past' && b.status === 'past') {
                        return b._parsedDate - a._parsedDate; // Past: descending (most recent first)
                    } else {
                        // Upcoming before past
                        return a.status === 'upcoming' ? -1 : 1;
                    }
                }
                // If one has date and other doesn't, prioritize the one with date
                if (a._parsedDate && !b._parsedDate) return -1;
                if (!a._parsedDate && b._parsedDate) return 1;
                // If neither has date, maintain original order
                return 0;
            });
            
            // Remove temporary _parsedDate field before sending
            const cleanedSchedules = updatedSchedules.map(({ _parsedDate, ...rest }) => rest);
            
            res.json(cleanedSchedules);
        } catch (error) {
            console.error('[API] Error fetching schedules:', error);
            res.status(500).json({ error: 'Failed to fetch schedules' });
        }
    });

    app.get('/api/schedules/:id', async (req, res) => {
        try {
            const [schedules] = await pool.execute('SELECT * FROM schedules WHERE id = ?', [req.params.id]);
            if (schedules.length === 0) {
                return res.status(404).json({ error: 'Schedule not found' });
            }
            res.json(schedules[0]);
        } catch (error) {
            console.error('[API] Error fetching schedule:', error);
            res.status(500).json({ error: 'Failed to fetch schedule' });
        }
    });

    app.post('/api/schedules', requireAuth, async (req, res) => {
        try {
            const { date, title, location, time, status, category, description } = req.body;

            if (!date || !title || !location || !time || !category) {
                return res.status(400).json({ error: 'Date, title, location, time, and category are required' });
            }

            const [result] = await pool.execute(
                'INSERT INTO schedules (date, title, location, time, status, category, description) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [date, title, location, time, status || 'upcoming', category, description || '']
            );

            const [schedules] = await pool.execute('SELECT * FROM schedules WHERE id = ?', [result.insertId]);
            res.status(201).json(schedules[0]);
        } catch (error) {
            console.error('[API] Error creating schedule:', error);
            res.status(500).json({ error: 'Failed to create schedule' });
        }
    });

    app.put('/api/schedules/:id', requireAuth, async (req, res) => {
        try {
            const { date, title, location, time, status, category, description } = req.body;

            const [result] = await pool.execute(
                'UPDATE schedules SET date = ?, title = ?, location = ?, time = ?, status = ?, category = ?, description = ? WHERE id = ?',
                [date, title, location, time, status, category, description || '', req.params.id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Schedule not found' });
            }

            const [schedules] = await pool.execute('SELECT * FROM schedules WHERE id = ?', [req.params.id]);
            res.json(schedules[0]);
        } catch (error) {
            console.error('[API] Error updating schedule:', error);
            res.status(500).json({ error: 'Failed to update schedule' });
        }
    });

    app.delete('/api/schedules/:id', requireAuth, async (req, res) => {
        try {
            const [result] = await pool.execute('DELETE FROM schedules WHERE id = ?', [req.params.id]);
            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Schedule not found' });
            }
            res.json({ message: 'Schedule deleted successfully' });
        } catch (error) {
            console.error('[API] Error deleting schedule:', error);
            res.status(500).json({ error: 'Failed to delete schedule' });
        }
    });

    // ============================================
    // API ENDPOINTS - NEWS CRUD (MySQL)
    // ============================================
    app.get('/api/news', async (req, res) => {
        try {
            const [news] = await pool.execute('SELECT * FROM news ORDER BY id DESC');
            
            // Check if image files exist, set to null if not found
            const newsWithValidImages = news.map(item => {
                if (item.image) {
                    if (isRemoteUrl(item.image)) return item;
                    const imagePath = path.join(__dirname, 'public', item.image);
                    if (!fs.existsSync(imagePath)) {
                        console.warn(`[API] Image not found: ${item.image} for news ${item.id}`);
                        return { ...item, image: null };
                    }
                }
                return item;
            });
            
            res.json(newsWithValidImages);
        } catch (error) {
            console.error('[API] Error fetching news:', error);
            res.status(500).json({ error: 'Failed to fetch news' });
        }
    });

    app.get('/api/news/:id', async (req, res) => {
        try {
            const [news] = await pool.execute('SELECT * FROM news WHERE id = ?', [req.params.id]);
            if (news.length === 0) {
                return res.status(404).json({ error: 'News article not found' });
            }
            res.json(news[0]);
        } catch (error) {
            console.error('[API] Error fetching news article:', error);
            res.status(500).json({ error: 'Failed to fetch news article' });
        }
    });

    app.post('/api/news', requireAuth, upload.single('image'), async (req, res) => {
        try {
            const { title, category, color, date, description } = req.body;
            
            if (!title || !category || !date) {
                return res.status(400).json({ error: 'Title, category, and date are required' });
            }

            if (!req.file) {
                return res.status(400).json({ error: 'Image is required' });
            }

            // Sanitize HTML content before saving
            const sanitizedDescription = sanitizeHtmlContent(description || '');
            
            // Validate title length
            if (title.length > 500) {
                return res.status(400).json({ error: 'Title terlalu panjang (maksimal 500 karakter)' });
            }

            const image = await saveUploadedImage(req.file, uploadsDir);

            const [result] = await pool.execute(
                'INSERT INTO news (title, category, color, date, description, image) VALUES (?, ?, ?, ?, ?, ?)',
                [title.trim(), category.trim(), color || 'crimson', date, sanitizedDescription, image]
            );

            const [news] = await pool.execute('SELECT * FROM news WHERE id = ?', [result.insertId]);
            res.status(201).json(news[0]);
        } catch (error) {
            console.error('[API] Error creating news:', error);
            res.status(500).json({ error: 'Failed to create news article' });
        }
    });

    app.put('/api/news/:id', requireAuth, upload.single('image'), async (req, res) => {
        try {
            const { title, category, color, date, description, existingImage } = req.body;
            let image = existingImage || null;

            // Sanitize HTML content before saving
            const sanitizedDescription = sanitizeHtmlContent(description || '');
            
            // Validate title length
            if (title && title.length > 500) {
                return res.status(400).json({ error: 'Title terlalu panjang (maksimal 500 karakter)' });
            }

            if (req.file) {
                if (existingImage) {
                    await deleteStoredFile(existingImage, path.join(__dirname, 'public'));
                }
                image = await saveUploadedImage(req.file, uploadsDir);
            }

            const [result] = await pool.execute(
                'UPDATE news SET title = ?, category = ?, color = ?, date = ?, description = ?, image = ? WHERE id = ?',
                [title?.trim() || '', category?.trim() || '', color || 'crimson', date, sanitizedDescription, image, req.params.id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'News article not found' });
            }

            const [news] = await pool.execute('SELECT * FROM news WHERE id = ?', [req.params.id]);
            res.json(news[0]);
        } catch (error) {
            console.error('[API] Error updating news:', error);
            res.status(500).json({ error: 'Failed to update news article' });
        }
    });

    app.delete('/api/news/:id', requireAuth, async (req, res) => {
        try {
            // Get news to delete image
            const [news] = await pool.execute('SELECT * FROM news WHERE id = ?', [req.params.id]);
            if (news.length === 0) {
                return res.status(404).json({ error: 'News article not found' });
            }

            // Delete image file
            if (news[0].image) {
                await deleteStoredFile(news[0].image, path.join(__dirname, 'public'));
            }

            const [result] = await pool.execute('DELETE FROM news WHERE id = ?', [req.params.id]);
            res.json({ message: 'News article deleted successfully' });
        } catch (error) {
            console.error('[API] Error deleting news:', error);
            res.status(500).json({ error: 'Failed to delete news article' });
        }
    });

    // Upload image for rich text editor
    app.post('/api/upload-image', requireAuth, upload.single('image'), async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({ error: 'No file uploaded' });
            }
            const url = await saveUploadedImage(req.file, uploadsDir);
            res.json({ url });
        } catch (error) {
            console.error('[API] Error uploading image:', error);
            res.status(500).json({ error: 'Failed to upload image' });
        }
    });

    // ============================================
    // API ENDPOINTS - LIVE SCORE BOULDER SYSTEM
    // ============================================

    // Get all competitions (with caching - 2 minutes)
    app.get('/api/competitions', cacheMiddleware(120000, (req) => `cache:competitions:all`), async (req, res) => {
        try {
            // Format event_date as YYYY-MM-DD string to avoid timezone issues
            const [competitions] = await pool.execute(
                `SELECT id, name, status, total_boulders, location, 
                        COALESCE(DATE_FORMAT(event_date, '%Y-%m-%d'), NULL) as event_date, 
                        round, created_at, updated_at 
                 FROM competitions ORDER BY created_at DESC`
            );
            res.json(competitions);
        } catch (error) {
            logError(error, 'Fetch competitions');
            res.status(500).json({ error: 'Failed to fetch competitions' });
        }
    });

    // Get active competition (MUST be before /api/competitions/:id to avoid route conflict)
    app.get('/api/competitions/active', async (req, res) => {
        console.log('[API] GET /api/competitions/active requested');
        try {
            // Format event_date as YYYY-MM-DD string to avoid timezone issues
            const [competitions] = await pool.execute(
                `SELECT id, name, status, total_boulders, location, 
                        COALESCE(DATE_FORMAT(event_date, '%Y-%m-%d'), NULL) as event_date, 
                        round, created_at, updated_at 
                 FROM competitions WHERE status = ? ORDER BY created_at DESC LIMIT 1`, 
                ['active']
            );
            console.log('[API] Active competitions found:', competitions.length);
            if (competitions.length === 0) {
                console.log('[API] No active competition found');
                return res.status(404).json({ error: 'No active competition found' });
            }
            console.log('[API] Returning active competition:', competitions[0].id, competitions[0].name);
            res.json(competitions[0]);
        } catch (error) {
            console.error('[API] Error fetching active competition:', error);
            res.status(500).json({ error: 'Failed to fetch active competition' });
        }
    });

    // Get competition by ID (MUST be after /api/competitions/active)
    app.get('/api/competitions/:id', async (req, res) => {
        try {
            // Format event_date as YYYY-MM-DD string to avoid timezone issues
            const [competitions] = await pool.execute(
                `SELECT id, name, status, total_boulders, location, 
                        COALESCE(DATE_FORMAT(event_date, '%Y-%m-%d'), NULL) as event_date, 
                        round, created_at, updated_at 
                 FROM competitions WHERE id = ?`, 
                [req.params.id]
            );
            if (competitions.length === 0) {
                return res.status(404).json({ error: 'Competition not found' });
            }
            res.json(competitions[0]);
        } catch (error) {
            console.error('[API] Error fetching competition:', error);
            res.status(500).json({ error: 'Failed to fetch competition' });
        }
    });

    // Create competition (Admin only)
    app.post('/api/competitions', requireAuth, async (req, res) => {
        try {
            const { name, total_boulders, status, location, event_date, round } = req.body;
            
            if (!name) {
                return res.status(400).json({ error: 'Competition name is required' });
            }

            // Normalize event_date to prevent timezone issues - extract only YYYY-MM-DD part
            let normalizedEventDate = null;
            if (event_date && typeof event_date === 'string' && event_date.trim()) {
                const dateStr = event_date.trim().split('T')[0]; // Extract date part only (YYYY-MM-DD)
                // Validate date format (YYYY-MM-DD)
                if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
                    normalizedEventDate = dateStr;
                }
            }

            const [result] = await pool.execute(
                'INSERT INTO competitions (name, total_boulders, status, location, event_date, round) VALUES (?, ?, ?, ?, ?, ?)',
                [name, total_boulders || 4, status || 'active', location || null, normalizedEventDate, round || 'qualification']
            );

            // Format event_date as YYYY-MM-DD string to avoid timezone issues
            const [competitions] = await pool.execute(
                `SELECT id, name, status, total_boulders, location, 
                        COALESCE(DATE_FORMAT(event_date, '%Y-%m-%d'), NULL) as event_date, 
                        round, created_at, updated_at 
                 FROM competitions WHERE id = ?`, 
                [result.insertId]
            );
            if (competitions.length === 0) {
                return res.status(500).json({ error: 'Failed to retrieve created competition' });
            }
            // Invalidate competitions cache
            invalidateCache('cache:competitions:*');
            res.status(201).json(competitions[0]);
        } catch (error) {
            console.error('[API] Error creating competition:', error);
            const errorMessage = error.sqlMessage || error.message || 'Failed to create competition';
            res.status(500).json({ 
                error: errorMessage,
                details: process.env.NODE_ENV === 'development' ? {
                    message: error.message,
                    sqlMessage: error.sqlMessage,
                    code: error.code
                } : undefined
            });
        }
    });

    // Update competition (Admin only)
    app.put('/api/competitions/:id', requireAuth, async (req, res) => {
        try {
            const { name, status, total_boulders, location, event_date, round } = req.body;

            // Normalize event_date to prevent timezone issues - extract only YYYY-MM-DD part
            let normalizedEventDate = null;
            if (event_date && typeof event_date === 'string' && event_date.trim()) {
                const dateStr = event_date.trim().split('T')[0]; // Extract date part only (YYYY-MM-DD)
                // Validate date format (YYYY-MM-DD)
                if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
                    normalizedEventDate = dateStr;
                }
            }

            const [result] = await pool.execute(
                'UPDATE competitions SET name = ?, status = ?, total_boulders = ?, location = ?, event_date = ?, round = ? WHERE id = ?',
                [name, status, total_boulders, location || null, normalizedEventDate, round || 'qualification', req.params.id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Competition not found' });
            }

            // Invalidate competitions cache after update (both wildcard and specific key)
            invalidateCache('cache:competitions:*');
            invalidateCache('cache:competitions:all');

            // Format event_date as YYYY-MM-DD string to avoid timezone issues
            const [competitions] = await pool.execute(
                `SELECT id, name, status, total_boulders, location, 
                        COALESCE(DATE_FORMAT(event_date, '%Y-%m-%d'), NULL) as event_date, 
                        round, created_at, updated_at 
                 FROM competitions WHERE id = ?`, 
                [req.params.id]
            );
            if (competitions.length === 0) {
                return res.status(404).json({ error: 'Competition not found' });
            }
            res.json(competitions[0]);
        } catch (error) {
            console.error('[API] Error updating competition:', error);
            const errorMessage = error.sqlMessage || error.message || 'Failed to update competition';
            res.status(500).json({ 
                error: errorMessage,
                details: process.env.NODE_ENV === 'development' ? {
                    message: error.message,
                    sqlMessage: error.sqlMessage,
                    code: error.code
                } : undefined
            });
        }
    });

    // Delete competition (Admin only)
    app.delete('/api/competitions/:id', requireAuth, async (req, res) => {
        try {
            const [result] = await pool.execute('DELETE FROM competitions WHERE id = ?', [req.params.id]);
            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Competition not found' });
            }
            // Invalidate competitions cache
            invalidateCache('cache:competitions:*');
            res.json({ message: 'Competition deleted successfully' });
        } catch (error) {
            console.error('[API] Error deleting competition:', error);
            const errorMessage = error.sqlMessage || error.message || 'Failed to delete competition';
            // Check if it's a foreign key constraint error
            if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.errno === 1451) {
                return res.status(400).json({ 
                    error: 'Cannot delete competition: There are related records (climbers, scores, etc.) that must be deleted first',
                    details: errorMessage
                });
            }
            res.status(500).json({ 
                error: errorMessage,
                details: process.env.NODE_ENV === 'development' ? {
                    message: error.message,
                    sqlMessage: error.sqlMessage,
                    code: error.code
                } : undefined
            });
        }
    });

    // Get climbers for a competition (with caching - 1 minute, invalidate on update)
    app.get('/api/competitions/:id/climbers', cacheMiddleware(60000, (req) => `cache:competitions:${req.params.id}:climbers`), async (req, res) => {
        try {
            const [climbers] = await pool.execute(
                'SELECT * FROM climbers WHERE competition_id = ? ORDER BY bib_number ASC',
                [req.params.id]
            );
            res.json(climbers);
        } catch (error) {
            logError(error, 'Fetch climbers', { competitionId: req.params.id });
            res.status(500).json({ error: 'Failed to fetch climbers' });
        }
    });

    // Add climber to competition (Admin only)
    app.post('/api/competitions/:id/climbers', requireAuth, async (req, res) => {
        try {
            const { name, bib_number, team } = req.body;
            
            if (!name || !bib_number) {
                return res.status(400).json({ error: 'Name and bib number are required' });
            }

            const [result] = await pool.execute(
                'INSERT INTO climbers (competition_id, name, bib_number, team) VALUES (?, ?, ?, ?)',
                [req.params.id, name, parseInt(bib_number), team || '']
            );

            const [climbers] = await pool.execute('SELECT * FROM climbers WHERE id = ?', [result.insertId]);
            // Invalidate climbers cache for this competition
            invalidateCache(`cache:competitions:${req.params.id}:climbers`);
            res.status(201).json(climbers[0]);
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ error: 'Bib number already exists in this competition' });
            }
            logError(error, 'Create climber', { competitionId: req.params.id });
            res.status(500).json({ error: 'Failed to create climber' });
        }
    });

    // Bulk upload climbers for boulder competition (CSV/Excel)
    app.post('/api/competitions/:id/climbers/bulk-upload', requireAuth, bulkLimiter, (req, res, next) => {
        console.log('[API] Bulk upload request received:', req.path, 'Competition ID:', req.params.id);
        uploadCSV.single('file')(req, res, (err) => {
            if (err) {
                console.error('[API] Multer error:', err);
                if (err.code === 'LIMIT_FILE_SIZE') {
                    return res.status(400).json({ error: 'File size too large. Maximum size is 10MB.' });
                }
                if (err.message && err.message.includes('allowed')) {
                    return res.status(400).json({ error: err.message });
                }
                return res.status(400).json({ error: 'File upload error: ' + err.message });
            }
            next();
        });
    }, async (req, res) => {
        let filePath = null;
        try {
            console.log('[API] Processing bulk upload, file:', req.file ? req.file.originalname : 'NO FILE');
            if (!req.file) {
                return res.status(400).json({ error: 'File is required' });
            }

            filePath = req.file.path;
            const fileExt = path.extname(req.file.originalname).toLowerCase();
            let rows = [];

            // Parse CSV
            if (fileExt === '.csv') {
                try {
                    const csv = require('csv-parser');
                    const results = [];
                    await new Promise((resolve, reject) => {
                        fs.createReadStream(filePath)
                            .pipe(csv())
                            .on('data', (data) => {
                                const normalized = {};
                                Object.keys(data).forEach(key => {
                                    const normalizedKey = key.trim().toLowerCase();
                                    normalized[normalizedKey] = data[key] ? data[key].trim() : '';
                                });
                                results.push(normalized);
                            })
                            .on('end', resolve)
                            .on('error', reject);
                    });
                    rows = results;
                } catch (csvError) {
                    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                    return res.status(400).json({ error: 'Error parsing CSV file: ' + csvError.message });
                }
            } 
            // Parse Excel (XLS/XLSX)
            else if (fileExt === '.xls' || fileExt === '.xlsx') {
                try {
                    const ExcelJS = require('exceljs');
                    const workbook = new ExcelJS.Workbook();
                    await workbook.xlsx.readFile(filePath);
                    
                    const worksheet = workbook.worksheets[0];
                    rows = [];
                    worksheet.eachRow((row, rowNumber) => {
                        if (rowNumber === 1) return; // Skip header
                        
                        const rowData = {};
                        row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
                            const headerCell = worksheet.getRow(1).getCell(colNumber);
                            const headerName = headerCell ? headerCell.value?.toString().trim().toLowerCase() : `col${colNumber}`;
                            rowData[headerName] = cell.value !== null && cell.value !== undefined ? cell.value.toString().trim() : '';
                        });
                        
                        if (Object.values(rowData).some(val => val && val.trim() !== '')) {
                            rows.push(rowData);
                        }
                    });
                } catch (excelError) {
                    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                    return res.status(400).json({ error: 'Error parsing Excel file: ' + excelError.message });
                }
            } else {
                if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                return res.status(400).json({ error: 'Unsupported file format. Please use CSV, XLS, or XLSX' });
            }

            // Clean up file
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

            if (rows.length === 0) {
                return res.status(400).json({ error: 'No data found in file' });
            }

            // Validate and insert data
            const competitionId = parseInt(req.params.id);
            const inserted = [];
            const errors = [];
            const skipped = [];

            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                const rowNum = i + 2;

                // Normalize column names
                const name = row.name || row.nama || row['athlete name'] || row['nama atlet'] || '';
                const bibNumber = row.bib_number || row.bib || row['bib number'] || row.nomor || row['nomor bib'] || '';
                const team = row.team || row.tim || row['team name'] || row['nama tim'] || '';

                if (!name || !bibNumber) {
                    errors.push(`Row ${rowNum}: Missing required fields (name: ${name ? 'OK' : 'MISSING'}, bib_number: ${bibNumber ? 'OK' : 'MISSING'})`);
                    continue;
                }

                const bibNum = parseInt(bibNumber);
                if (isNaN(bibNum) || bibNum <= 0) {
                    errors.push(`Row ${rowNum}: Invalid bib number "${bibNumber}"`);
                    continue;
                }

                try {
                    const [result] = await pool.execute(
                        'INSERT INTO climbers (competition_id, name, bib_number, team) VALUES (?, ?, ?, ?)',
                        [competitionId, name, bibNum, team || '']
                    );
                    inserted.push({ id: result.insertId, name, bib_number: bibNum, team });
                } catch (error) {
                    if (error.code === 'ER_DUP_ENTRY') {
                        skipped.push(`Row ${rowNum}: Bib number ${bibNum} already exists`);
                    } else {
                        errors.push(`Row ${rowNum}: ${error.message}`);
                    }
                }
            }

            res.json({
                success: true,
                message: `Upload completed: ${inserted.length} inserted, ${skipped.length} skipped, ${errors.length} errors`,
                inserted: inserted.length,
                skipped: skipped.length,
                errors: errors.length,
                details: {
                    inserted,
                    skipped: skipped.slice(0, 10),
                    errors: errors.slice(0, 10)
                }
            });
        } catch (error) {
            if (filePath && fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
            console.error('[API] Error bulk uploading climbers:', error);
            res.status(500).json({ error: 'Failed to upload climbers: ' + error.message });
        }
    });

    // Get climber photo (Public endpoint)
    app.get('/api/competitions/:competitionId/climbers/:climberId/photo', async (req, res) => {
        try {
            const { competitionId, climberId } = req.params;

            // Check if climber exists and belongs to competition
            const [climbers] = await pool.execute(
                'SELECT * FROM climbers WHERE id = ? AND competition_id = ?',
                [climberId, competitionId]
            );

            if (climbers.length === 0) {
                console.warn(`[API] Photo request: Climber not found - Competition ID: ${competitionId}, Climber ID: ${climberId}`);
                return res.status(404).json({ error: 'Climber not found' });
            }

            const climber = climbers[0];

            // Check if climber has a photo
            if (!climber.photo) {
                console.warn(`[API] Photo request: No photo in database - Competition ID: ${competitionId}, Climber ID: ${climberId}`);
                return res.status(404).json({ error: 'Photo not found' });
            }

            if (isRemoteUrl(climber.photo)) {
                return res.redirect(climber.photo);
            }

            // Construct file path and validate it's within public directory (security check)
            const normalizedPhotoPath = path.normalize(climber.photo).replace(/^(\.\.(\/|\\|$))+/, '');
            const photoPath = path.join(__dirname, 'public', normalizedPhotoPath);
            const publicDir = path.join(__dirname, 'public');
            
            // Security check: ensure the resolved path is within public directory
            if (!photoPath.startsWith(publicDir)) {
                console.error(`[API] Photo request: Security violation - Path traversal attempt - Path: ${climber.photo}`);
                return res.status(400).json({ error: 'Invalid photo path' });
            }

            // Check if file exists
            if (!fs.existsSync(photoPath)) {
                console.error(`[API] Photo request: File not found on disk - Path: ${photoPath}, Database path: ${climber.photo}`);
                console.error(`[API] Photo request: Competition ID: ${competitionId}, Climber ID: ${climberId}, Climber name: ${climber.name}`);
                return res.status(404).json({ 
                    error: 'Photo file not found',
                    message: 'Photo path exists in database but file is missing on server'
                });
            }

            // Check if it's actually a file (not a directory)
            const stats = fs.statSync(photoPath);
            if (!stats.isFile()) {
                console.error(`[API] Photo request: Path is not a file - Path: ${photoPath}`);
                return res.status(500).json({ error: 'Invalid photo path' });
            }

            // Send the file
            console.log(`[API] Photo request: Successfully serving photo - Competition ID: ${competitionId}, Climber ID: ${climberId}, Path: ${climber.photo}`);
            res.sendFile(photoPath);
        } catch (error) {
            console.error('[API] Error fetching climber photo:', error);
            console.error('[API] Error details:', {
                message: error.message,
                stack: error.stack,
                competitionId: req.params.competitionId,
                climberId: req.params.climberId
            });
            res.status(500).json({ 
                error: 'Failed to fetch photo',
                message: error.message 
            });
        }
    });

    // Upload/Update climber photo (Admin only)
    app.put('/api/competitions/:competitionId/climbers/:climberId/photo', requireAuth, upload.single('photo'), async (req, res) => {
        try {
            const { competitionId, climberId } = req.params;

            // Check if climber exists and belongs to competition
            const [climbers] = await pool.execute(
                'SELECT * FROM climbers WHERE id = ? AND competition_id = ?',
                [climberId, competitionId]
            );

            if (climbers.length === 0) {
                if (req.file && fs.existsSync(req.file.path)) {
                    fs.unlinkSync(req.file.path);
                }
                return res.status(404).json({ error: 'Climber not found' });
            }

            const climber = climbers[0];
            let photoPath = climber.photo;

            // If new photo uploaded
            if (req.file) {
                if (climber.photo) {
                    await deleteStoredFile(climber.photo, path.join(__dirname, 'public'));
                }
                photoPath = await saveUploadedImage(req.file, uploadsDir);
            }

            // Update climber photo
            // Check if photo column exists first
            try {
                await pool.execute(
                    'UPDATE climbers SET photo = ? WHERE id = ?',
                    [photoPath, climberId]
                );
            } catch (error) {
                if (error.code === 'ER_BAD_FIELD_ERROR' && error.sqlMessage && error.sqlMessage.includes('photo')) {
                    console.error('[API] Photo column does not exist. Please run migration: node run_migration_photo.js');
                    if (req.file && fs.existsSync(req.file.path)) {
                        fs.unlinkSync(req.file.path);
                    }
                    return res.status(500).json({ 
                        error: 'Photo column not found', 
                        message: 'Please run migration: node run_migration_photo.js' 
                    });
                }
                throw error;
            }

            const [updated] = await pool.execute('SELECT * FROM climbers WHERE id = ?', [climberId]);
            res.json(updated[0]);
        } catch (error) {
            console.error('[API] Error uploading climber photo:', error);
            console.error('[API] Error details:', {
                message: error.message,
                code: error.code,
                sqlMessage: error.sqlMessage,
                competitionId: req.params.competitionId,
                climberId: req.params.climberId
            });
            if (req.file && fs.existsSync(req.file.path)) {
                fs.unlinkSync(req.file.path);
            }
            res.status(500).json({ 
                error: 'Failed to upload photo',
                message: error.message 
            });
        }
    });

    // Delete climber photo (Admin only)
    app.delete('/api/competitions/:competitionId/climbers/:climberId/photo', requireAuth, async (req, res) => {
        try {
            const { competitionId, climberId } = req.params;

            // Check if climber exists and belongs to competition
            const [climbers] = await pool.execute(
                'SELECT * FROM climbers WHERE id = ? AND competition_id = ?',
                [climberId, competitionId]
            );

            if (climbers.length === 0) {
                return res.status(404).json({ error: 'Climber not found' });
            }

            const climber = climbers[0];

            // Delete photo file if exists
            if (climber.photo) {
                await deleteStoredFile(climber.photo, path.join(__dirname, 'public'));
            }

            // Update climber photo to NULL
            try {
                await pool.execute(
                    'UPDATE climbers SET photo = NULL WHERE id = ?',
                    [climberId]
                );
            } catch (error) {
                if (error.code === 'ER_BAD_FIELD_ERROR' && error.sqlMessage.includes('photo')) {
                    console.error('[API] Photo column does not exist. Please run migration: node run_migration_photo.js');
                    throw new Error('Photo column not found. Please run migration: node run_migration_photo.js');
                }
                throw error;
            }

            const [updated] = await pool.execute('SELECT * FROM climbers WHERE id = ?', [climberId]);
            res.json(updated[0]);
        } catch (error) {
            console.error('[API] Error deleting climber photo:', error);
            res.status(500).json({ error: 'Failed to delete photo' });
        }
    });

    // Update climber (Admin only)
    app.put('/api/climbers/:id', requireAuth, async (req, res) => {
        try {
            const { name, bib_number, team } = req.body;

            const [result] = await pool.execute(
                'UPDATE climbers SET name = ?, bib_number = ?, team = ? WHERE id = ?',
                [name, parseInt(bib_number), team || '', req.params.id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Climber not found' });
            }

            const [climbers] = await pool.execute('SELECT * FROM climbers WHERE id = ?', [req.params.id]);
            res.json(climbers[0]);
        } catch (error) {
            console.error('[API] Error updating climber:', error);
            res.status(500).json({ error: 'Failed to update climber' });
        }
    });

    // Delete climber (Admin only)
    app.delete('/api/climbers/:id', requireAuth, async (req, res) => {
        try {
            const [result] = await pool.execute('DELETE FROM climbers WHERE id = ?', [req.params.id]);
            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Climber not found' });
            }
            res.json({ message: 'Climber deleted successfully' });
        } catch (error) {
            console.error('[API] Error deleting climber:', error);
            res.status(500).json({ error: 'Failed to delete climber' });
        }
    });

    // Import score calculator utilities
    const { calculateBoulderScore } = require('./server/utils/scoreCalculator');
    const { 
        calculateQualificationScore, 
        calculateFinalsWinner,
        calculateClassicFinalsTotal,
        calculateClassicFinalsWinner,
        rankQualificationScores 
    } = require('./server/utils/speedCalculator');

    // Import validation and transaction utilities
    const { 
        validate, 
        speedQualificationScoreSchema, 
        speedFinalsScoreSchema,
        speedClassicFinalsScoreSchema,
        boulderScoreActionSchema,
        generateBracketSchema,
        unlockScoreSchema,
        sanitizeString
    } = require('./server/utils/validation');
    const { withTransaction, executeQuery } = require('./server/utils/transaction');
    const { logAuditEvent, hasAppealPermission } = require('./server/utils/auditLogger');

    // Get leaderboard with Kejurnas FPTI Points System
    app.get('/api/competitions/:id/leaderboard', async (req, res) => {
        try {
            // Get all climbers for this competition
            const [climbers] = await pool.execute(
                'SELECT * FROM climbers WHERE competition_id = ? ORDER BY bib_number ASC',
                [req.params.id]
            );
            
            // Get competition to know total boulders
            // Format event_date as YYYY-MM-DD string to avoid timezone issues
            const [competitions] = await pool.execute(
                `SELECT id, name, status, total_boulders, location, 
                        COALESCE(DATE_FORMAT(event_date, '%Y-%m-%d'), NULL) as event_date, 
                        round, created_at, updated_at 
                 FROM competitions WHERE id = ?`,
                [req.params.id]
            );
            
            if (competitions.length === 0) {
                return res.status(404).json({ error: 'Competition not found' });
            }
            
            const competition = competitions[0];
            const totalBoulders = competition.total_boulders || 4;
            const isFinalRound = competition.round === 'final' || competition.round === 'Final';
            
            // Get all scores for this competition
            const [scores] = await pool.execute(
                'SELECT * FROM scores WHERE competition_id = ? ORDER BY climber_id, boulder_number ASC',
                [req.params.id]
            );
            
            // If this is a final round, get qualification scores
            let qualificationScoresMap = new Map(); // key: climber_id or "name_bib", value: qualification score
            let qualificationScoresByIdMap = new Map(); // key: climber_id, value: qualification score
            if (isFinalRound) {
                // Try multiple strategies to find qualification competition
                // Strategy 1: Remove " - Final" or " Final" from end of name
                let qualificationName = competition.name
                    .replace(/\s*-\s*Final\s*$/i, '')  // Remove " - Final" at end
                    .replace(/\s+Final\s*$/i, '')      // Remove " Final" at end
                    .replace(/\s*Final\s*/i, '')       // Remove "Final" anywhere
                    .trim();
                
                // Also try removing just the " - Final" part more carefully
                const baseName1 = competition.name.replace(/\s*-\s*Final$/i, '').trim();
                const baseName2 = competition.name.replace(/\s+Final$/i, '').trim();
                
                console.log('[API] Final round - qualification search patterns:', {
                    originalName: competition.name,
                    pattern1: qualificationName,
                    pattern2: baseName1,
                    pattern3: baseName2
                });
                
                // Search for qualification competition - try multiple patterns
                const [qualificationComps] = await pool.execute(
                    `SELECT id, name FROM competitions 
                     WHERE round = 'qualification' 
                     AND (
                         name = ? 
                         OR name = ?
                         OR name = ?
                         OR name LIKE ?
                         OR name LIKE ?
                     )
                     ORDER BY 
                         CASE 
                             WHEN name = ? THEN 1
                             WHEN name = ? THEN 2
                             WHEN name = ? THEN 3
                             ELSE 4
                         END,
                         created_at DESC 
                     LIMIT 1`,
                    [
                        qualificationName,           // Exact match
                        baseName1,                   // Without " - Final"
                        baseName2,                   // Without " Final"
                        `%${qualificationName}%`,    // Contains
                        `${qualificationName}%`,     // Starts with
                        qualificationName,           // Order priority
                        baseName1,
                        baseName2
                    ]
                );
                
                // Get all qualification competitions for debugging
                const [allQualComps] = await pool.execute(
                    'SELECT id, name FROM competitions WHERE round = ? ORDER BY created_at DESC',
                    ['qualification']
                );
                
                console.log('[API] Final round - searching for qualification competition:', {
                    finalName: competition.name,
                    searchPatterns: [qualificationName, baseName1, baseName2],
                    found: qualificationComps.length > 0 ? qualificationComps[0] : null,
                    allQualificationCompetitions: allQualComps.map(c => ({ id: c.id, name: c.name }))
                });
                
                if (qualificationComps.length > 0) {
                    const qualificationCompId = qualificationComps[0].id;
                    
                    // Get qualification leaderboard to get qualification scores
                    const [qualClimbers] = await pool.execute(
                        'SELECT * FROM climbers WHERE competition_id = ?',
                        [qualificationCompId]
                    );
                    const [qualScores] = await pool.execute(
                        'SELECT * FROM scores WHERE competition_id = ? ORDER BY climber_id, boulder_number ASC',
                        [qualificationCompId]
                    );
                    
                    console.log('[API] Found qualification competition:', {
                        id: qualificationCompId,
                        climbers: qualClimbers.length,
                        scores: qualScores.length
                    });
                    
                    // Calculate qualification scores for each climber
                    qualClimbers.forEach(climber => {
                        const climberScores = qualScores.filter(s => s.climber_id === climber.id);
                        let qualTotalScore = 0;
                        
                        for (let i = 1; i <= totalBoulders; i++) {
                            const score = climberScores.find(s => s.boulder_number === i);
                            const isDisqualified = score ? (score.is_disqualified === 1 || score.is_disqualified === true) : false;
                            if (isDisqualified) continue;
                            
                            const isTop = score ? (score.reached_top === 1 || score.reached_top === true) : false;
                            const topAttempts = score && score.top_attempt ? score.top_attempt : 0;
                            const isZone = score ? (score.reached_zone === 1 || score.reached_zone === true) : false;
                            const zoneAttempts = score && score.zone_attempt ? score.zone_attempt : 0;
                            const calculatedPoints = calculateBoulderScore(isTop, topAttempts, isZone, zoneAttempts);
                            qualTotalScore += calculatedPoints;
                        }
                        
                        const qualScore = parseFloat(qualTotalScore.toFixed(1));
                        
                        // Store by ID (preferred method)
                        qualificationScoresByIdMap.set(climber.id, qualScore);
                        
                        // Also store by name_bib as fallback (in case IDs differ between qualification and final)
                        const nameKey = `${climber.name.trim().toLowerCase()}_${climber.bib_number}`;
                        qualificationScoresMap.set(nameKey, qualScore);
                    });
                    
                    console.log('[API] Qualification scores map size:', qualificationScoresByIdMap.size, qualificationScoresMap.size);
                }
            }
            
            // Build leaderboard with calculated points
            const leaderboard = climbers.map(climber => {
                // Get scores for this climber
                const climberScores = scores.filter(s => s.climber_id === climber.id);
                
                // Build scores array for all boulders (1 to totalBoulders)
                const boulderScores = [];
                let totalScore = 0;
                
                for (let i = 1; i <= totalBoulders; i++) {
                    const score = climberScores.find(s => s.boulder_number === i);
                    
                    const isDisqualified = score ? (score.is_disqualified === 1 || score.is_disqualified === true) : false;
                    
                    // If disqualified, score is 0 for this boulder
                    if (isDisqualified) {
                        boulderScores.push({
                            boulderIndex: i,
                            topAttempts: 0,
                            zoneAttempts: 0,
                            isTop: false,
                            isZone: false,
                            isDisqualified: true,
                            calculatedPoints: 0.0
                        });
                        continue;
                    }
                    
                    const isTop = score ? (score.reached_top === 1 || score.reached_top === true) : false;
                    const topAttempts = score && score.top_attempt ? score.top_attempt : 0;
                    const isZone = score ? (score.reached_zone === 1 || score.reached_zone === true) : false;
                    const zoneAttempts = score && score.zone_attempt ? score.zone_attempt : 0;
                    
                    // Calculate points for this boulder
                    const calculatedPoints = calculateBoulderScore(isTop, topAttempts, isZone, zoneAttempts);
                    totalScore += calculatedPoints;
                    
                    boulderScores.push({
                        boulderIndex: i,
                        topAttempts: topAttempts,
                        zoneAttempts: zoneAttempts,
                        isTop: isTop,
                        isZone: isZone,
                        isDisqualified: false,
                        calculatedPoints: calculatedPoints
                    });
                }
                
                const entry = {
                    id: climber.id,
                    rank: 0, // Will be calculated after sorting
                    name: climber.name,
                    bib_number: climber.bib_number,
                    team: climber.team || '',
                    scores: boulderScores,
                    totalScore: parseFloat(totalScore.toFixed(1))
                };
                
                // Add qualification score if this is final round
                if (isFinalRound) {
                    // Try to find by ID first (most reliable - if climber IDs are same)
                    let qualScore = qualificationScoresByIdMap.get(climber.id);
                    
                    // If not found by ID, try by name_bib (fallback - needed when climbers are copied for final)
                    if (qualScore === undefined && qualificationScoresMap.size > 0) {
                        // Normalize name: trim and lowercase for comparison
                        const normalizedName = climber.name.trim().toLowerCase();
                        const nameKey = `${normalizedName}_${climber.bib_number}`;
                        qualScore = qualificationScoresMap.get(nameKey);
                        
                        // Also try with just name (in case bib doesn't match)
                        if (qualScore === undefined) {
                            // Try to find by name only (check all entries with same name)
                            for (const [key, score] of qualificationScoresMap.entries()) {
                                if (key.startsWith(normalizedName + '_')) {
                                    qualScore = score;
                                    console.log('[API] Found qualification score by name match:', climber.name, 'using key:', key);
                                    break;
                                }
                            }
                        }
                    }
                    
                    if (qualScore !== undefined && qualScore !== null) {
                        entry.qualification_score = qualScore;
                        entry.qualification_totalScore = qualScore;
                        console.log('[API] ✓ Added qualification score for climber:', climber.name, 'bib:', climber.bib_number, 'score:', qualScore);
                    } else {
                        console.log('[API] ✗ No qualification score found for climber:', climber.name, 'bib:', climber.bib_number, 'ID:', climber.id);
                        // Debug: show available keys
                        if (qualificationScoresMap.size > 0) {
                            console.log('[API] Available qualification score keys:', Array.from(qualificationScoresMap.keys()).slice(0, 5));
                        }
                    }
                }
                
                return entry;
            });
            
            // Sort by totalScore DESC (highest first)
            leaderboard.sort((a, b) => b.totalScore - a.totalScore);
            
            // Assign ranks
            leaderboard.forEach((climber, index) => {
                climber.rank = index + 1;
            });
            
            res.json(leaderboard);
        } catch (error) {
            console.error('[API] Error fetching leaderboard:', error);
            res.status(500).json({ error: 'Failed to fetch leaderboard' });
        }
    });

    // Get scores for a climber
    app.get('/api/climbers/:id/scores', async (req, res) => {
        try {
            const [scores] = await pool.execute(
                'SELECT * FROM scores WHERE climber_id = ? ORDER BY boulder_number ASC',
                [req.params.id]
            );
            res.json(scores);
        } catch (error) {
            console.error('[API] Error fetching scores:', error);
            res.status(500).json({ error: 'Failed to fetch scores' });
        }
    });

    // Generate final round from qualification (Admin only)
    // For Boulder: Creates a new competition with round='final' and copies qualified climbers (top 8 + ties)
    // Directly from qualification to final (no semifinal for boulder)
    app.post('/api/competitions/:id/generate-final', requireAuth, async (req, res) => {
        try {
            const qualificationId = parseInt(req.params.id);
            const { topCount = 8 } = req.body; // Default top 8, can be customized
            
            // Use transaction to ensure all-or-nothing operation
            const result = await withTransaction(pool, async (connection) => {
                // Get qualification competition
                const [qualificationComps] = await connection.execute(
                    'SELECT * FROM competitions WHERE id = ? AND round = ?',
                    [qualificationId, 'qualification']
                );
                
                if (qualificationComps.length === 0) {
                    throw new Error('Qualification competition not found or is not a qualification round');
                }
                
                const qualificationComp = qualificationComps[0];
                
                // Check if final already exists
                const [existingFinals] = await connection.execute(
                    'SELECT * FROM competitions WHERE name LIKE ? AND round = ?',
                    [`%${qualificationComp.name}%`, 'final']
                );
                
                if (existingFinals.length > 0) {
                    throw new Error('Final round already exists for this qualification');
                }
                
                // Get leaderboard from qualification
                const [climbers] = await connection.execute(
                    'SELECT * FROM climbers WHERE competition_id = ? ORDER BY bib_number ASC',
                    [qualificationId]
                );
                
                const [scores] = await connection.execute(
                    'SELECT * FROM scores WHERE competition_id = ? ORDER BY climber_id, boulder_number ASC',
                    [qualificationId]
                );
                
                const totalBoulders = qualificationComp.total_boulders || 4;
                
                // Calculate leaderboard (same logic as GET /api/competitions/:id/leaderboard)
                const leaderboard = climbers.map(climber => {
                    const climberScores = scores.filter(s => s.climber_id === climber.id);
                    let totalScore = 0;
                    
                    for (let i = 1; i <= totalBoulders; i++) {
                        const score = climberScores.find(s => s.boulder_number === i);
                        const isDisqualified = score ? (score.is_disqualified === 1 || score.is_disqualified === true) : false;
                        if (isDisqualified) continue;
                        
                        const isTop = score ? (score.reached_top === 1 || score.reached_top === true) : false;
                        const topAttempts = score && score.top_attempt ? score.top_attempt : 0;
                        const isZone = score ? (score.reached_zone === 1 || score.reached_zone === true) : false;
                        const zoneAttempts = score && score.zone_attempt ? score.zone_attempt : 0;
                        const calculatedPoints = calculateBoulderScore(isTop, topAttempts, isZone, zoneAttempts);
                        totalScore += calculatedPoints;
                    }
                    
                    return {
                        id: climber.id,
                        name: climber.name,
                        bib_number: climber.bib_number,
                        team: climber.team || '',
                        totalScore: parseFloat(totalScore.toFixed(1))
                    };
                });
                
                // Sort by totalScore DESC
                leaderboard.sort((a, b) => b.totalScore - a.totalScore);
                
                // Assign ranks
                leaderboard.forEach((climber, index) => {
                    climber.rank = index + 1;
                });
                
                // Get top 8 + ties (same logic as PDF cutoff)
                let qualifiedCount = topCount;
                if (leaderboard.length > topCount - 1) {
                    const cutoffClimber = leaderboard[topCount - 1];
                    const cutoffScore = cutoffClimber.totalScore;
                    
                    // Find all climbers with same score as cutoff
                    for (let i = topCount; i < leaderboard.length; i++) {
                        if (leaderboard[i].totalScore === cutoffScore) {
                            qualifiedCount++;
                        } else {
                            break;
                        }
                    }
                }
                
                const qualifiedClimbers = leaderboard.slice(0, qualifiedCount);
                
                if (qualifiedClimbers.length < 2) {
                    throw new Error(`Need at least 2 qualified climbers. Found ${qualifiedClimbers.length}`);
                }
                
                // Create final competition
                const finalName = `${qualificationComp.name} - Final`;
                const [finalResult] = await connection.execute(
                    'INSERT INTO competitions (name, status, total_boulders, location, event_date, round) VALUES (?, ?, ?, ?, ?, ?)',
                    [
                        finalName,
                        'active',
                        qualificationComp.total_boulders || 4,
                        qualificationComp.location || null,
                        qualificationComp.event_date || null,
                        'final'
                    ]
                );
                
                const finalCompetitionId = finalResult.insertId;
                
                // Copy qualified climbers to final competition
                for (const climber of qualifiedClimbers) {
                    // Get original climber data
                    const originalClimber = climbers.find(c => c.id === climber.id);
                    if (!originalClimber) continue;
                    
                    await connection.execute(
                        'INSERT INTO climbers (competition_id, name, bib_number, team) VALUES (?, ?, ?, ?)',
                        [finalCompetitionId, originalClimber.name, originalClimber.bib_number, originalClimber.team || '']
                    );
                }
                
                // Get created final competition with formatted event_date
                const [finalComps] = await connection.execute(
                    `SELECT id, name, status, total_boulders, location, 
                            COALESCE(DATE_FORMAT(event_date, '%Y-%m-%d'), NULL) as event_date, 
                            round, created_at, updated_at 
                     FROM competitions WHERE id = ?`,
                    [finalCompetitionId]
                );
                
                return {
                    finalCompetition: finalComps[0],
                    qualifiedCount: qualifiedClimbers.length,
                    qualifiedClimbers: qualifiedClimbers.map(c => ({
                        rank: c.rank,
                        name: c.name,
                        bib_number: c.bib_number,
                        totalScore: c.totalScore
                    }))
                };
            });
            
            // Emit WebSocket event
            io.emit('competition-updated', {
                competition_id: qualificationId,
                action: 'final_generated'
            });
            await flushRealtimeEvents();
            
            res.json({
                success: true,
                message: `Final round created with ${result.qualifiedCount} qualified climbers (top ${topCount} + ties)`,
                finalCompetition: result.finalCompetition,
                qualifiedClimbers: result.qualifiedClimbers
            });
        } catch (error) {
            console.error('[API] Error generating final round:', error);
            const statusCode = error.message.includes('not found') || 
                            error.message.includes('already exists') || 
                            error.message.includes('Need at least') ? 400 : 500;
            res.status(statusCode).json({ error: 'Failed to generate final round: ' + error.message });
        }
    });

    // Get score for a specific climber and boulder
    // Uses more lenient rate limiter and caching for frequently accessed endpoint
    app.get('/api/competitions/:competitionId/climbers/:climberId/boulders/:boulderNumber', 
        boulderScoreReadLimiter,
        cacheMiddleware(15000, (req) => `cache:score:${req.params.competitionId}:${req.params.climberId}:${req.params.boulderNumber}`), // 15 second cache for individual scores 
        async (req, res) => {
        try {
            const { competitionId, climberId, boulderNumber } = req.params;
            const [scores] = await pool.execute(
                'SELECT * FROM scores WHERE competition_id = ? AND climber_id = ? AND boulder_number = ?',
                [competitionId, climberId, boulderNumber]
            );
            
            if (scores.length === 0) {
                // Return default score if not exists
                return res.json({
                    id: null,
                    competition_id: parseInt(competitionId),
                    climber_id: parseInt(climberId),
                    boulder_number: parseInt(boulderNumber),
                    attempts: 0,
                    reached_zone: false,
                    reached_top: false,
                    zone_attempt: null,
                    top_attempt: null,
                    is_finalized: false,
                    is_disqualified: false
                });
            }
            
            res.json(scores[0]);
        } catch (error) {
            console.error('[API] Error fetching score:', error);
            res.status(500).json({ error: 'Failed to fetch score' });
        }
    });

    // Batch endpoint: Get multiple boulder scores for a climber or multiple climbers
    // Reduces number of requests when fetching scores for multiple boulders/climbers
    app.get('/api/competitions/:competitionId/boulders/batch', 
        boulderScoreReadLimiter,
        // Reduced cache time to 5 seconds for real-time updates (was 30 seconds)
        cacheMiddleware(5000, (req) => `cache:batch_scores:${req.params.competitionId}:${req.query.climberIds || 'all'}:${req.query.boulderNumbers || 'all'}`),
        async (req, res) => {
        try {
            const { competitionId } = req.params;
            const { climberIds, boulderNumbers } = req.query;
            
            // Parse query parameters
            const climberIdList = climberIds ? climberIds.split(',').map(id => parseInt(id.trim())) : null;
            const boulderNumberList = boulderNumbers ? boulderNumbers.split(',').map(num => parseInt(num.trim())) : null;
            
            let query = 'SELECT * FROM scores WHERE competition_id = ?';
            const params = [competitionId];
            
            if (climberIdList && climberIdList.length > 0) {
                query += ' AND climber_id IN (' + climberIdList.map(() => '?').join(',') + ')';
                params.push(...climberIdList);
            }
            
            if (boulderNumberList && boulderNumberList.length > 0) {
                query += ' AND boulder_number IN (' + boulderNumberList.map(() => '?').join(',') + ')';
                params.push(...boulderNumberList);
            }
            
            const [scores] = await pool.execute(query, params);
            
            // Group scores by climber_id and boulder_number for easy lookup
            const scoreMap = {};
            scores.forEach(score => {
                const key = `${score.climber_id}_${score.boulder_number}`;
                scoreMap[key] = score;
            });
            
            res.json(scoreMap);
        } catch (error) {
            console.error('[API] Error fetching batch scores:', error);
            res.status(500).json({ error: 'Failed to fetch batch scores' });
        }
    });

    // Update score (Judge only - requires authentication)
    // REFACTORED: Added validation and is_locked check
    app.put('/api/competitions/:competitionId/climbers/:climberId/boulders/:boulderNumber', requireAuth, validate(boulderScoreActionSchema), async (req, res) => {
        try {
            const { competitionId, climberId, boulderNumber } = req.params;
            const { action } = req.body; // Validated by schema: 'attempt', 'zone', 'top', 'finalize'

            // Get or create score record
            let [scores] = await pool.execute(
                'SELECT * FROM scores WHERE competition_id = ? AND climber_id = ? AND boulder_number = ?',
                [competitionId, climberId, boulderNumber]
            );

            let score = scores.length > 0 ? scores[0] : null;
            let attempts = score ? score.attempts : 0;
            let reached_zone = score ? score.reached_zone : false;
            let reached_top = score ? score.reached_top : false;
            let zone_attempt = score ? score.zone_attempt : null;
            let top_attempt = score ? score.top_attempt : null;
            let is_finalized = score ? (score.is_finalized === 1 || score.is_finalized === true) : false;
            let is_locked = score ? (score.is_locked === 1 || score.is_locked === true) : false;

            // Check if score is locked (requires unlock via appeals endpoint)
            // Allow disqualify and attempt actions even if finalized
            // - disqualify: to toggle disqualification status
            // - attempt: to add attempts for record keeping (even after finalized)
            if (is_locked && action !== 'disqualify' && action !== 'attempt') {
                return res.status(403).json({ 
                    error: 'Score is locked. Use appeals endpoint to unlock first.' 
                });
            }
            
            // Block zone/top/finalize actions if already finalized (but allow attempt)
            if (is_finalized && action !== 'disqualify' && action !== 'attempt') {
                return res.status(403).json({ 
                    error: 'Score is finalized. Cannot modify zone/top/finalize. Use appeals endpoint to unlock first.' 
                });
            }

            let is_disqualified = score ? (score.is_disqualified === 1 || score.is_disqualified === true) : false;

            // Handle actions
            // Note: For 'attempt', we'll increment from locked score in transaction to handle concurrency
            // So don't increment here - it will be handled in transaction
            if (action === 'zone') {
                if (reached_zone) {
                    return res.status(400).json({ error: 'Zone already reached' });
                }
                reached_zone = true;
                zone_attempt = attempts;
            } else if (action === 'top') {
                if (reached_top) {
                    return res.status(400).json({ error: 'Top already reached' });
                }
                reached_top = true;
                top_attempt = attempts;
                // Auto-set zone if not already set
                if (!reached_zone) {
                    reached_zone = true;
                    zone_attempt = attempts;
                }
                is_finalized = true; // Auto-finalize when top is reached
            } else if (action === 'finalize') {
                is_finalized = true;
            } else if (action === 'disqualify') {
                // Toggle disqualification status
                is_disqualified = !is_disqualified;
                if (is_disqualified) {
                    is_finalized = true; // Auto-finalize when disqualified
                    // Reset attempts and achievements when disqualifying
                    attempts = 0;
                    reached_zone = false;
                    reached_top = false;
                    zone_attempt = null;
                    top_attempt = null;
                } else {
                    // When removing disqualification, unlock the score
                    is_finalized = false;
                }
            }

            // Insert or update score (use transaction with row-level lock to prevent race conditions)
            await withTransaction(pool, async (connection) => {
                // Use SELECT FOR UPDATE to lock the row and prevent concurrent updates
                // This ensures data consistency when multiple judges update the same score simultaneously
                let [lockedScores] = await connection.execute(
                    'SELECT * FROM scores WHERE competition_id = ? AND climber_id = ? AND boulder_number = ? FOR UPDATE',
                    [competitionId, climberId, boulderNumber]
                );
                
                // Re-read score state after lock (in case it changed during lock acquisition)
                const lockedScore = lockedScores.length > 0 ? lockedScores[0] : null;
                
                // Re-validate state after lock (prevent lost updates)
                if (lockedScore) {
                    // Check if score was finalized/locked by another process
                    const isLocked = lockedScore.is_locked === 1 || lockedScore.is_locked === true;
                    const isFinalized = lockedScore.is_finalized === 1 || lockedScore.is_finalized === true;
                    
                    // Allow attempt and disqualify even if locked/finalized, but block other actions
                    if (isLocked && action !== 'disqualify' && action !== 'attempt') {
                        throw new Error('Score was locked by another process');
                    }
                    
                    // Allow attempt even if finalized, but block zone/top/finalize
                    if (isFinalized && action !== 'disqualify' && action !== 'attempt') {
                        throw new Error('Score was finalized by another process. Cannot modify zone/top/finalize.');
                    }
                    
                    // Merge current state with locked state (use latest values)
                    // For attempt action, we want to increment from the locked score's attempts
                    if (action === 'attempt') {
                        attempts = lockedScore.attempts + 1;
                    } else {
                        attempts = lockedScore.attempts || attempts;
                    }
                    reached_zone = lockedScore.reached_zone || reached_zone;
                    reached_top = lockedScore.reached_top || reached_top;
                    zone_attempt = lockedScore.zone_attempt || zone_attempt;
                    top_attempt = lockedScore.top_attempt || top_attempt;
                    is_disqualified = lockedScore.is_disqualified === 1 || lockedScore.is_disqualified === true;
                    
                    // Preserve finalized/locked status from database if action is attempt
                    if (action === 'attempt') {
                        is_finalized = isFinalized;
                        is_locked = isLocked;
                    }
                }
                
                if (lockedScore) {
                    await connection.execute(
                        'UPDATE scores SET attempts = ?, reached_zone = ?, reached_top = ?, zone_attempt = ?, top_attempt = ?, is_finalized = ?, is_disqualified = ? WHERE id = ?',
                        [attempts, reached_zone, reached_top, zone_attempt, top_attempt, is_finalized, is_disqualified, lockedScore.id]
                    );
                    // Update score object with latest values
                    score = {
                        ...lockedScore,
                        attempts: attempts,
                        reached_zone: reached_zone,
                        reached_top: reached_top,
                        zone_attempt: zone_attempt,
                        top_attempt: top_attempt,
                        is_finalized: is_finalized,
                        is_disqualified: is_disqualified
                    };
                } else {
                    // New score record - handle attempt action
                    let insertAttempts = 0;
                    if (action === 'attempt') {
                        insertAttempts = 1; // First attempt
                    }
                    
                    const [result] = await connection.execute(
                        'INSERT INTO scores (competition_id, climber_id, boulder_number, attempts, reached_zone, reached_top, zone_attempt, top_attempt, is_finalized, is_disqualified) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                        [competitionId, climberId, boulderNumber, insertAttempts, reached_zone, reached_top, zone_attempt, top_attempt, is_finalized, is_disqualified]
                    );
                    const [newScores] = await connection.execute('SELECT * FROM scores WHERE id = ?', [result.insertId]);
                    if (newScores.length === 0) {
                        throw new Error('Failed to retrieve created score');
                    }
                    score = newScores[0];
                }
            });

            // Invalidate cache for this specific score and related caches (including batch cache)
            invalidateCache(`cache:score:${competitionId}:${climberId}:${boulderNumber}`);
            invalidateCache(`cache:leaderboard:${competitionId}`);
            invalidateCache(`cache:batch_scores:${competitionId}:*`); // Invalidate all batch score caches for real-time updates
            
            // Emit WebSocket event for real-time update (use score from transaction)
            const socketData = {
                competition_id: parseInt(competitionId),
                climber_id: parseInt(climberId),
                boulder_number: parseInt(boulderNumber),
                score: score
            };
            console.log('[SOCKET] Emitting score-updated event:', socketData);
            io.emit('score-updated', socketData);

            // Bridge score achievements to Broadcast Stage flash banner
            if (req.body.action === 'top' && (score.reached_top === 1 || score.reached_top === true)) {
                io.emit('broadcast:flash-event', {
                    discipline: 'boulder',
                    type: 'TOP',
                    competitionId: parseInt(competitionId),
                    climberId: parseInt(climberId),
                    routeNumber: parseInt(boulderNumber),
                    attempts: score.top_attempt || score.attempts || 1,
                    timestamp: Date.now()
                });
            } else if (req.body.action === 'zone' && (score.reached_zone === 1 || score.reached_zone === true)) {
                io.emit('broadcast:flash-event', {
                    discipline: 'boulder',
                    type: 'ZONE',
                    competitionId: parseInt(competitionId),
                    climberId: parseInt(climberId),
                    routeNumber: parseInt(boulderNumber),
                    attempts: score.zone_attempt || score.attempts || 1,
                    timestamp: Date.now()
                });
            }

            // Return the updated score from transaction
            await flushRealtimeEvents();
            res.json(score);
        } catch (error) {
            logError(error, 'Update boulder score', {
                competitionId,
                climberId,
                boulderNumber,
                action: req.body.action
            });
            
            // Return sanitized error
            const isDevelopment = process.env.NODE_ENV === 'development';
            if (error.message && error.message.includes('locked or finalized')) {
                return res.status(409).json({ 
                    error: 'Score was updated by another process. Please refresh and try again.' 
                });
            }
            
            res.status(500).json({ 
                error: isDevelopment ? error.message : 'Failed to update score' 
            });
        }
    });

    // ============================================
    // API ENDPOINTS - SPEED CLIMBING (CLASSIC) SYSTEM
    // ============================================

    // Get all speed competitions
    app.get('/api/speed-competitions', async (req, res) => {
        try {
            const [competitions] = await pool.execute('SELECT * FROM speed_competitions ORDER BY created_at DESC');
            res.json(competitions);
        } catch (error) {
            console.error('[API] Error fetching speed competitions:', error);
            res.status(500).json({ error: 'Failed to fetch speed competitions' });
        }
    });

    // Get active speed competition
    app.get('/api/speed-competitions/active', async (req, res) => {
        try {
            const [competitions] = await pool.execute(
                'SELECT * FROM speed_competitions WHERE status != ? ORDER BY created_at DESC LIMIT 1',
                ['finished']
            );
            if (competitions.length === 0) {
                return res.status(404).json({ error: 'No active speed competition found' });
            }
            res.json(competitions[0]);
        } catch (error) {
            console.error('[API] Error fetching active speed competition:', error);
            res.status(500).json({ error: 'Failed to fetch active speed competition' });
        }
    });

    // Get speed competition by ID
    app.get('/api/speed-competitions/:id', async (req, res) => {
        try {
            const [competitions] = await pool.execute('SELECT * FROM speed_competitions WHERE id = ?', [req.params.id]);
            if (competitions.length === 0) {
                return res.status(404).json({ error: 'Speed competition not found' });
            }
            res.json(competitions[0]);
        } catch (error) {
            console.error('[API] Error fetching speed competition:', error);
            res.status(500).json({ error: 'Failed to fetch speed competition' });
        }
    });

    // Create speed competition (Admin only)
    app.post('/api/speed-competitions', requireAuth, async (req, res) => {
        try {
            const { name, status, location, event_date } = req.body;
            
            console.log('[API] Creating speed competition:', { name, status, location, event_date });
            
            if (!name) {
                return res.status(400).json({ error: 'Competition name is required' });
            }

            // Validate status
            const validStatuses = ['qualification', 'finals', 'finished'];
            const competitionStatus = status && validStatuses.includes(status) ? status : 'qualification';

            // Normalize event_date to prevent timezone issues - extract only YYYY-MM-DD part
            let normalizedEventDate = null;
            if (event_date && typeof event_date === 'string' && event_date.trim()) {
                const dateStr = event_date.trim().split('T')[0]; // Extract date part only (YYYY-MM-DD)
                // Validate date format (YYYY-MM-DD)
                if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
                    normalizedEventDate = dateStr;
                }
            }

            // Build INSERT query - check if columns exist by trying to insert with optional fields
            // First try with location and event_date if they're provided
            let result;
            try {
                // Try to insert with location and event_date first
                const insertQuery = 'INSERT INTO speed_competitions (name, status, location, event_date) VALUES (?, ?, ?, ?)';
                const insertValues = [name, competitionStatus, location || null, normalizedEventDate];
                [result] = await pool.execute(insertQuery, insertValues);
            } catch (insertError) {
                // If columns don't exist, fall back to basic insert
                if (insertError.code === 'ER_BAD_FIELD_ERROR') {
                    console.log('[API] location/event_date columns not found, using basic insert');
                    const insertQuery = 'INSERT INTO speed_competitions (name, status) VALUES (?, ?)';
                    const insertValues = [name, competitionStatus];
                    [result] = await pool.execute(insertQuery, insertValues);
                } else {
                    throw insertError;
                }
            }

            const [competitions] = await pool.execute('SELECT * FROM speed_competitions WHERE id = ?', [result.insertId]);
            
            if (competitions.length === 0) {
                console.error('[API] Speed competition created but not found after insert');
                return res.status(500).json({ error: 'Failed to retrieve created competition' });
            }
            
            console.log('[API] Speed competition created successfully:', competitions[0].id);
            res.status(201).json(competitions[0]);
        } catch (error) {
            console.error('[API] Error creating speed competition:', error);
            console.error('[API] Error details:', {
                message: error.message,
                code: error.code,
                sqlMessage: error.sqlMessage,
                sqlState: error.sqlState
            });
            
            // Return more detailed error message
            const errorMessage = error.sqlMessage || error.message || 'Failed to create speed competition';
            res.status(500).json({ 
                error: errorMessage,
                code: error.code,
                details: process.env.NODE_ENV === 'development' ? {
                    message: error.message,
                    sqlMessage: error.sqlMessage,
                    sqlState: error.sqlState
                } : undefined
            });
        }
    });

    // Update speed competition (Admin only)
    app.put('/api/speed-competitions/:id', requireAuth, async (req, res) => {
        try {
            const { name, status, location, event_date } = req.body;

            // Normalize event_date to prevent timezone issues - extract only YYYY-MM-DD part
            let normalizedEventDate = null;
            if (event_date && typeof event_date === 'string' && event_date.trim()) {
                const dateStr = event_date.trim().split('T')[0]; // Extract date part only (YYYY-MM-DD)
                // Validate date format (YYYY-MM-DD)
                if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
                    normalizedEventDate = dateStr;
                }
            }

            // Build update query dynamically based on what fields are provided
            const updateFields = [];
            const updateValues = [];
            
            if (name !== undefined) {
                updateFields.push('name = ?');
                updateValues.push(name);
            }
            if (status !== undefined) {
                updateFields.push('status = ?');
                updateValues.push(status);
            }
            if (location !== undefined) {
                updateFields.push('location = ?');
                updateValues.push(location || null);
            }
            if (event_date !== undefined) {
                updateFields.push('event_date = ?');
                updateValues.push(normalizedEventDate);
            }

            if (updateFields.length === 0) {
                return res.status(400).json({ error: 'No fields to update' });
            }

            updateValues.push(req.params.id);
            const updateQuery = `UPDATE speed_competitions SET ${updateFields.join(', ')} WHERE id = ?`;

            const [result] = await pool.execute(updateQuery, updateValues);

            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Speed competition not found' });
            }

            // Invalidate cache after update (if cache exists)
            // Note: speed_competitions might not have cache, but invalidate anyway for consistency

            const [competitions] = await pool.execute('SELECT * FROM speed_competitions WHERE id = ?', [req.params.id]);
            if (competitions.length === 0) {
                return res.status(404).json({ error: 'Speed competition not found' });
            }
            res.json(competitions[0]);
        } catch (error) {
            console.error('[API] Error updating speed competition:', error);
            const errorMessage = error.sqlMessage || error.message || 'Failed to update speed competition';
            res.status(500).json({ 
                error: errorMessage,
                details: process.env.NODE_ENV === 'development' ? {
                    message: error.message,
                    sqlMessage: error.sqlMessage,
                    code: error.code
                } : undefined
            });
        }
    });

    // Get speed climbers for a competition
    app.get('/api/speed-competitions/:id/climbers', async (req, res) => {
        try {
            const [climbers] = await pool.execute(
                'SELECT * FROM speed_climbers WHERE speed_competition_id = ? ORDER BY bib_number ASC',
                [req.params.id]
            );
            res.json(climbers);
        } catch (error) {
            console.error('[API] Error fetching speed climbers:', error);
            res.status(500).json({ error: 'Failed to fetch speed climbers' });
        }
    });

    // Get active (non-eliminated) speed climbers for a competition
    // This excludes climbers who have lost in finals matches
    app.get('/api/speed-competitions/:id/climbers/active', async (req, res) => {
        try {
            // Get competition status
            const [competitions] = await pool.execute(
                'SELECT status FROM speed_competitions WHERE id = ?',
                [req.params.id]
            );
            
            if (competitions.length === 0) {
                return res.status(404).json({ error: 'Competition not found' });
            }
            
            const competitionStatus = competitions[0].status;
            
            // If still in qualification, return all climbers
            if (competitionStatus === 'qualification') {
                const [climbers] = await pool.execute(
                    'SELECT * FROM speed_climbers WHERE speed_competition_id = ? ORDER BY bib_number ASC',
                    [req.params.id]
                );
                return res.json(climbers);
            }
            
            // If in finals or finished, filter out eliminated climbers
            // Get all finals matches with winners
            const [matches] = await pool.execute(
                `SELECT climber_a_id, climber_b_id, winner_id 
                FROM speed_finals_matches 
                WHERE speed_competition_id = ? AND winner_id IS NOT NULL`,
                [req.params.id]
            );
            
            // Collect all climber IDs that have lost (are not winners in any match)
            const winnerIds = new Set();
            const allMatchClimberIds = new Set();
            
            matches.forEach(match => {
                if (match.winner_id) {
                    winnerIds.add(match.winner_id);
                }
                if (match.climber_a_id) {
                    allMatchClimberIds.add(match.climber_a_id);
                }
                if (match.climber_b_id) {
                    allMatchClimberIds.add(match.climber_b_id);
                }
            });
            
            // Get all climbers
            const [allClimbers] = await pool.execute(
                'SELECT * FROM speed_climbers WHERE speed_competition_id = ? ORDER BY bib_number ASC',
                [req.params.id]
            );
            
            // Filter: keep climbers who:
            // 1. Are winners in at least one match, OR
            // 2. Are in a match but haven't lost yet (match doesn't have winner yet), OR
            // 3. Are not in any finals match yet (still in qualification)
            const activeClimbers = allClimbers.filter(climber => {
                // If climber is a winner, they're active
                if (winnerIds.has(climber.id)) {
                    return true;
                }
                
                // If climber is in a match that doesn't have a winner yet, they're active
                const hasUnfinishedMatch = matches.some(match => 
                    (match.climber_a_id === climber.id || match.climber_b_id === climber.id) && 
                    !match.winner_id
                );
                if (hasUnfinishedMatch) {
                    return true;
                }
                
                // If climber is not in any finals match, they're still active (qualification phase)
                if (!allMatchClimberIds.has(climber.id)) {
                    return true;
                }
                
                // Otherwise, they've been eliminated
                return false;
            });
            
            res.json(activeClimbers);
        } catch (error) {
            console.error('[API] Error fetching active speed climbers:', error);
            res.status(500).json({ error: 'Failed to fetch active speed climbers' });
        }
    });

    // Add speed climber to competition (Admin only)
    app.post('/api/speed-competitions/:id/climbers', requireAuth, async (req, res) => {
        try {
            const { name, bib_number, team } = req.body;
            
            if (!name || !bib_number) {
                return res.status(400).json({ error: 'Name and bib number are required' });
            }

            const [result] = await pool.execute(
                'INSERT INTO speed_climbers (speed_competition_id, name, bib_number, team) VALUES (?, ?, ?, ?)',
                [req.params.id, name, parseInt(bib_number), team || '']
            );

            const [climbers] = await pool.execute('SELECT * FROM speed_climbers WHERE id = ?', [result.insertId]);
            res.status(201).json(climbers[0]);
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ error: 'Bib number already exists in this competition' });
            }
            console.error('[API] Error creating speed climber:', error);
            res.status(500).json({ error: 'Failed to create speed climber' });
        }
    });

    // Bulk upload climbers for speed competition (CSV/Excel)
    app.post('/api/speed-competitions/:id/climbers/bulk-upload', requireAuth, (req, res, next) => {
        uploadCSV.single('file')(req, res, (err) => {
            if (err) {
                if (err.code === 'LIMIT_FILE_SIZE') {
                    return res.status(400).json({ error: 'File size too large. Maximum size is 10MB.' });
                }
                if (err.message && err.message.includes('allowed')) {
                    return res.status(400).json({ error: err.message });
                }
                return res.status(400).json({ error: 'File upload error: ' + err.message });
            }
            next();
        });
    }, async (req, res) => {
        let filePath = null;
        try {
            if (!req.file) {
                return res.status(400).json({ error: 'File is required' });
            }

            filePath = req.file.path;
            const fileExt = path.extname(req.file.originalname).toLowerCase();
            let rows = [];

            // Parse CSV
            if (fileExt === '.csv') {
                try {
                    const csv = require('csv-parser');
                    const results = [];
                    await new Promise((resolve, reject) => {
                        fs.createReadStream(filePath)
                            .pipe(csv())
                            .on('data', (data) => {
                                const normalized = {};
                                Object.keys(data).forEach(key => {
                                    const normalizedKey = key.trim().toLowerCase();
                                    normalized[normalizedKey] = data[key] ? data[key].trim() : '';
                                });
                                results.push(normalized);
                            })
                            .on('end', resolve)
                            .on('error', reject);
                    });
                    rows = results;
                } catch (csvError) {
                    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                    return res.status(400).json({ error: 'Error parsing CSV file: ' + csvError.message });
                }
            } 
            // Parse Excel (XLS/XLSX)
            else if (fileExt === '.xls' || fileExt === '.xlsx') {
                try {
                    const ExcelJS = require('exceljs');
                    const workbook = new ExcelJS.Workbook();
                    await workbook.xlsx.readFile(filePath);
                    
                    const worksheet = workbook.worksheets[0];
                    rows = [];
                    worksheet.eachRow((row, rowNumber) => {
                        if (rowNumber === 1) return; // Skip header
                        
                        const rowData = {};
                        row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
                            const headerCell = worksheet.getRow(1).getCell(colNumber);
                            const headerName = headerCell ? headerCell.value?.toString().trim().toLowerCase() : `col${colNumber}`;
                            rowData[headerName] = cell.value !== null && cell.value !== undefined ? cell.value.toString().trim() : '';
                        });
                        
                        if (Object.values(rowData).some(val => val && val.trim() !== '')) {
                            rows.push(rowData);
                        }
                    });
                } catch (excelError) {
                    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                    return res.status(400).json({ error: 'Error parsing Excel file: ' + excelError.message });
                }
            } else {
                if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                return res.status(400).json({ error: 'Unsupported file format. Please use CSV, XLS, or XLSX' });
            }

            // Clean up file
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

            if (rows.length === 0) {
                return res.status(400).json({ error: 'No data found in file' });
            }

            // Validate and insert data
            const competitionId = parseInt(req.params.id);
            const inserted = [];
            const errors = [];
            const skipped = [];

            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                const rowNum = i + 2;

                // Normalize column names
                const name = row.name || row.nama || row['athlete name'] || row['nama atlet'] || '';
                const bibNumber = row.bib_number || row.bib || row['bib number'] || row.nomor || row['nomor bib'] || '';
                const team = row.team || row.tim || row['team name'] || row['nama tim'] || '';

                if (!name || !bibNumber) {
                    errors.push(`Row ${rowNum}: Missing required fields (name: ${name ? 'OK' : 'MISSING'}, bib_number: ${bibNumber ? 'OK' : 'MISSING'})`);
                    continue;
                }

                const bibNum = parseInt(bibNumber);
                if (isNaN(bibNum) || bibNum <= 0) {
                    errors.push(`Row ${rowNum}: Invalid bib number "${bibNumber}"`);
                    continue;
                }

                try {
                    const [result] = await pool.execute(
                        'INSERT INTO speed_climbers (speed_competition_id, name, bib_number, team) VALUES (?, ?, ?, ?)',
                        [competitionId, name, bibNum, team || '']
                    );
                    inserted.push({ id: result.insertId, name, bib_number: bibNum, team });
                } catch (error) {
                    if (error.code === 'ER_DUP_ENTRY') {
                        skipped.push(`Row ${rowNum}: Bib number ${bibNum} already exists`);
                    } else {
                        errors.push(`Row ${rowNum}: ${error.message}`);
                    }
                }
            }

            res.json({
                success: true,
                message: `Upload completed: ${inserted.length} inserted, ${skipped.length} skipped, ${errors.length} errors`,
                inserted: inserted.length,
                skipped: skipped.length,
                errors: errors.length,
                details: {
                    inserted,
                    skipped: skipped.slice(0, 10),
                    errors: errors.slice(0, 10)
                }
            });
        } catch (error) {
            if (filePath && fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
            console.error('[API] Error bulk uploading speed climbers:', error);
            res.status(500).json({ error: 'Failed to upload climbers: ' + error.message });
        }
    });

    // Get qualification leaderboard
    app.get('/api/speed-competitions/:id/qualification', async (req, res) => {
        try {
            // Get all climbers
            const [climbers] = await pool.execute(
                'SELECT * FROM speed_climbers WHERE speed_competition_id = ? ORDER BY bib_number ASC',
                [req.params.id]
            );
            
            // Get all qualification scores
            const [scores] = await pool.execute(
                `SELECT sqs.*, sc.name, sc.bib_number, sc.team 
                FROM speed_qualification_scores sqs
                JOIN speed_climbers sc ON sqs.climber_id = sc.id
                WHERE sqs.speed_competition_id = ?`,
                [req.params.id]
            );
            
            // Build leaderboard
            const leaderboard = climbers.map(climber => {
                const score = scores.find(s => s.climber_id === climber.id);
                
                if (!score) {
                    return {
                        id: null,
                        climber_id: climber.id,
                        name: climber.name,
                        bib_number: climber.bib_number,
                        team: climber.team || '',
                        lane_a_time: null,
                        lane_b_time: null,
                        lane_a_status: 'VALID',
                        lane_b_status: 'VALID',
                        total_time: null,
                        status: 'INVALID',
                        rank: null,
                        is_finalized: false
                    };
                }
                
                return {
                    id: score.id,
                    climber_id: climber.id,
                    name: climber.name,
                    bib_number: climber.bib_number,
                    team: climber.team || '',
                    lane_a_time: score.lane_a_time ? parseFloat(score.lane_a_time) : null,
                    lane_b_time: score.lane_b_time ? parseFloat(score.lane_b_time) : null,
                    lane_a_status: score.lane_a_status,
                    lane_b_status: score.lane_b_status,
                    total_time: score.total_time ? parseFloat(score.total_time) : null,
                    totalTime: score.total_time ? parseFloat(score.total_time) : null, // Alias for rankQualificationScores
                    status: score.status,
                    rank: score.rank,
                    is_finalized: score.is_finalized === 1 || score.is_finalized === true || false
                };
            });
            
            // Rank the scores (waktu terendah = rank 1)
            const rankedLeaderboard = rankQualificationScores(leaderboard);
            
            // Update ranks in database to keep it consistent
            for (const score of rankedLeaderboard) {
                if (score.id) { // Only update if score exists in database
                    await pool.execute(
                        'UPDATE speed_qualification_scores SET rank = ? WHERE id = ?',
                        [score.rank, score.id]
                    );
                }
            }
            
            // Sort by rank (rank 1 first, then 2, 3, etc.), then by total_time for unranked
            rankedLeaderboard.sort((a, b) => {
                // Ranked climbers first (rank 1, 2, 3...)
                if (a.rank !== null && b.rank !== null) {
                    return a.rank - b.rank; // ASCENDING: rank 1 < rank 2 < rank 3...
                }
                // If only one has rank, ranked one comes first
                if (a.rank !== null) return -1;
                if (b.rank !== null) return 1;
                // Both unranked: sort by total_time (if available)
                if (a.total_time !== null && b.total_time !== null) {
                    return a.total_time - b.total_time; // Lower time first
                }
                if (a.total_time !== null) return -1;
                if (b.total_time !== null) return 1;
                return 0;
            });
            
            res.json(rankedLeaderboard);
        } catch (error) {
            console.error('[API] Error fetching qualification leaderboard:', error);
            res.status(500).json({ error: 'Failed to fetch qualification leaderboard' });
        }
    });

    // Update qualification score from timer system (no auth required)
    // IMPORTANT: This route must be defined BEFORE the more general route below
    app.put('/api/speed-competitions/:id/qualification/:climberId/timer', validate(speedQualificationScoreSchema), async (req, res) => {
        try {
            console.log('[TIMER API] Route hit:', req.method, req.path);
            console.log('[TIMER API] Received timer save request:', {
                competitionId: req.params.id,
                climberId: req.params.climberId,
                body: req.body
            });
            
            const { lane_a_time, lane_b_time, lane_a_status, lane_b_status } = req.body; // Validated by schema
            
            // Calculate total time and status
            const calculated = calculateQualificationScore(
                lane_a_time, 
                lane_b_time, 
                lane_a_status || 'VALID', 
                lane_b_status || 'VALID'
            );
            
            // Check if score exists
            const [existing] = await pool.execute(
                'SELECT * FROM speed_qualification_scores WHERE speed_competition_id = ? AND climber_id = ?',
                [req.params.id, req.params.climberId]
            );
            
            if (existing.length > 0) {
                // Update existing
                await pool.execute(
                    `UPDATE speed_qualification_scores 
                    SET lane_a_time = ?, lane_b_time = ?, lane_a_status = ?, lane_b_status = ?, 
                        total_time = ?, status = ?, rank = NULL
                    WHERE id = ?`,
                    [
                        lane_a_time || null,
                        lane_b_time || null,
                        lane_a_status || 'VALID',
                        lane_b_status || 'VALID',
                        calculated.totalTime,
                        calculated.status,
                        existing[0].id
                    ]
                );
            } else {
                // Insert new
                await pool.execute(
                    `INSERT INTO speed_qualification_scores 
                    (speed_competition_id, climber_id, lane_a_time, lane_b_time, lane_a_status, lane_b_status, total_time, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        req.params.id,
                        req.params.climberId,
                        lane_a_time || null,
                        lane_b_time || null,
                        lane_a_status || 'VALID',
                        lane_b_status || 'VALID',
                        calculated.totalTime,
                        calculated.status
                    ]
                );
            }
            
            // Recalculate all ranks
            const [allScores] = await pool.execute(
                'SELECT * FROM speed_qualification_scores WHERE speed_competition_id = ?',
                [req.params.id]
            );
            
            const scoresForRanking = allScores.map(s => ({
                id: s.id,
                climber_id: s.climber_id,
                total_time: s.total_time ? parseFloat(s.total_time) : null,
                status: s.status
            }));
            
            const ranked = rankQualificationScores(scoresForRanking);
            
            // Update ranks in database
            for (const score of ranked) {
                await pool.execute(
                    'UPDATE speed_qualification_scores SET rank = ? WHERE id = ?',
                    [score.rank, score.id]
                );
            }
            
            // Emit WebSocket event
            io.emit('speed-qualification-updated', {
                speed_competition_id: parseInt(req.params.id),
                climber_id: parseInt(req.params.climberId)
            });
            await flushRealtimeEvents();
            
            // Get updated score
            const [updated] = await pool.execute(
                `SELECT sqs.*, sc.name, sc.bib_number, sc.team 
                FROM speed_qualification_scores sqs
                JOIN speed_climbers sc ON sqs.climber_id = sc.id
                WHERE sqs.speed_competition_id = ? AND sqs.climber_id = ?`,
                [req.params.id, req.params.climberId]
            );
            
            if (updated.length === 0) {
                console.error('[TIMER API] No score found after update');
                return res.status(404).json({ error: 'Score not found after update' });
            }
            
            console.log('[TIMER API] Successfully saved score:', updated[0]);
            res.json(updated[0]);
        } catch (error) {
            console.error('[TIMER API] Error updating qualification score from timer:', error);
            console.error('[TIMER API] Error stack:', error.stack);
            res.status(500).json({ error: 'Failed to update qualification score', details: error.message });
        }
    });

    // Update qualification score (Admin only - requires auth)
    app.put('/api/speed-competitions/:id/qualification/:climberId', requireAuth, validate(speedQualificationScoreSchema), async (req, res) => {
        try {
            const { lane_a_time, lane_b_time, lane_a_status, lane_b_status } = req.body; // Validated by schema
            
            // Calculate total time and status
            const calculated = calculateQualificationScore(
                lane_a_time, 
                lane_b_time, 
                lane_a_status || 'VALID', 
                lane_b_status || 'VALID'
            );
            
            // Check if score exists and is locked
            const [existing] = await pool.execute(
                'SELECT * FROM speed_qualification_scores WHERE speed_competition_id = ? AND climber_id = ?',
                [req.params.id, req.params.climberId]
            );
            
            // Check if score is finalized/locked (requires unlock via appeals endpoint)
            if (existing.length > 0 && (existing[0].is_finalized === 1 || existing[0].is_finalized === true)) {
                return res.status(403).json({ 
                    error: 'Score is finalized. Use appeals endpoint to unlock first.' 
                });
            }
            
            if (existing.length > 0) {
                // Update existing
                await pool.execute(
                    `UPDATE speed_qualification_scores 
                    SET lane_a_time = ?, lane_b_time = ?, lane_a_status = ?, lane_b_status = ?, 
                        total_time = ?, status = ?, rank = NULL
                    WHERE id = ?`,
                    [
                        lane_a_time || null,
                        lane_b_time || null,
                        lane_a_status || 'VALID',
                        lane_b_status || 'VALID',
                        calculated.totalTime,
                        calculated.status,
                        existing[0].id
                    ]
                );
            } else {
                // Insert new
                await pool.execute(
                    `INSERT INTO speed_qualification_scores 
                    (speed_competition_id, climber_id, lane_a_time, lane_b_time, lane_a_status, lane_b_status, total_time, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        req.params.id,
                        req.params.climberId,
                        lane_a_time || null,
                        lane_b_time || null,
                        lane_a_status || 'VALID',
                        lane_b_status || 'VALID',
                        calculated.totalTime,
                        calculated.status
                    ]
                );
            }
            
            // Recalculate all ranks
            const [allScores] = await pool.execute(
                'SELECT * FROM speed_qualification_scores WHERE speed_competition_id = ?',
                [req.params.id]
            );
            
            const scoresForRanking = allScores.map(s => ({
                id: s.id,
                climber_id: s.climber_id,
                total_time: s.total_time ? parseFloat(s.total_time) : null,
                status: s.status
            }));
            
            const ranked = rankQualificationScores(scoresForRanking);
            
            // Update ranks in database
            for (const score of ranked) {
                await pool.execute(
                    'UPDATE speed_qualification_scores SET rank = ? WHERE id = ?',
                    [score.rank, score.id]
                );
            }
            
            // Emit WebSocket event
            io.emit('speed-qualification-updated', {
                speed_competition_id: parseInt(req.params.id),
                climber_id: parseInt(req.params.climberId)
            });
            await flushRealtimeEvents();
            
            // Get updated score
            const [updated] = await pool.execute(
                `SELECT sqs.*, sc.name, sc.bib_number, sc.team 
                FROM speed_qualification_scores sqs
                JOIN speed_climbers sc ON sqs.climber_id = sc.id
                WHERE sqs.speed_competition_id = ? AND sqs.climber_id = ?`,
                [req.params.id, req.params.climberId]
            );
            
            res.json(updated[0]);
        } catch (error) {
            console.error('[API] Error updating qualification score:', error);
            res.status(500).json({ error: 'Failed to update qualification score' });
        }
    });

    // Get finals matches
    app.get('/api/speed-competitions/:id/finals', async (req, res) => {
        try {
            // Get qualification ranks for seeding display
            const [qualificationRanks] = await pool.execute(
                `SELECT climber_id, rank 
                FROM speed_qualification_scores 
                WHERE speed_competition_id = ? AND rank IS NOT NULL`,
                [req.params.id]
            );
            
            const rankMap = {};
            qualificationRanks.forEach(q => {
                rankMap[q.climber_id] = q.rank;
            });
            
            const [matches] = await pool.execute(
                `SELECT 
                    m.*,
                    ca.name as climber_a_name,
                    ca.bib_number as climber_a_bib,
                    ca.team as climber_a_team,
                    ca.id as climber_a_id,
                    cb.name as climber_b_name,
                    cb.bib_number as climber_b_bib,
                    cb.team as climber_b_team,
                    cb.id as climber_b_id
                FROM speed_finals_matches m
                LEFT JOIN speed_climbers ca ON m.climber_a_id = ca.id
                LEFT JOIN speed_climbers cb ON m.climber_b_id = cb.id
                WHERE m.speed_competition_id = ?
                ORDER BY 
                    CASE m.stage
                        WHEN 'Round of 16' THEN 1
                        WHEN 'Quarter Final' THEN 2
                        WHEN 'Semi Final' THEN 3
                        WHEN 'Small Final' THEN 4
                        WHEN 'Big Final' THEN 5
                    END,
                    m.match_order ASC`,
                [req.params.id]
            );
            
            // Add qualification rank and recalculate total times if needed
            const matchesWithRanks = matches.map(match => {
                // Recalculate total times if run1 and run2 exist but total is null/0
                let climber_a_total_time = match.climber_a_total_time;
                let climber_b_total_time = match.climber_b_total_time;
                
                if (match.climber_a_run1_time && match.climber_a_run2_time && 
                    match.climber_a_run1_status === 'VALID' && match.climber_a_run2_status === 'VALID' &&
                    (!climber_a_total_time || climber_a_total_time === 0)) {
                    climber_a_total_time = parseFloat(match.climber_a_run1_time) + parseFloat(match.climber_a_run2_time);
                    console.log('[API] Recalculated climber_a_total_time:', climber_a_total_time, 'from', match.climber_a_run1_time, '+', match.climber_a_run2_time);
                }
                
                if (match.climber_b_run1_time && match.climber_b_run2_time && 
                    match.climber_b_run1_status === 'VALID' && match.climber_b_run2_status === 'VALID' &&
                    (!climber_b_total_time || climber_b_total_time === 0)) {
                    climber_b_total_time = parseFloat(match.climber_b_run1_time) + parseFloat(match.climber_b_run2_time);
                    console.log('[API] Recalculated climber_b_total_time:', climber_b_total_time, 'from', match.climber_b_run1_time, '+', match.climber_b_run2_time);
                }
                
                // Recalculate winner - BYE matches can win immediately, regular matches need both runs
                let winner_id = match.winner_id;
                
                // For BYE matches, climber_a wins automatically (no need to wait for runs)
                if (!match.climber_b_id) {
                    // BYE: climber_a wins automatically
                    if (winner_id !== match.climber_a_id) {
                        console.log('[API] BYE match - setting winner to climber_a:', {
                            match_id: match.id,
                            stored_winner_id: winner_id,
                            new_winner_id: match.climber_a_id
                        });
                        
                        // Update winner in database
                        pool.execute(
                            'UPDATE speed_finals_matches SET winner_id = ? WHERE id = ?',
                            [match.climber_a_id, match.id]
                        ).catch(err => {
                            console.error('[API] Error updating winner_id for BYE:', err);
                        });
                        
                        winner_id = match.climber_a_id;
                    }
                } else {
                    // Regular match: Only calculate winner if BOTH climbers have completed BOTH runs
                    const aHasBothRuns = match.climber_a_run1_time !== null && match.climber_a_run2_time !== null && 
                                         match.climber_a_run1_status === 'VALID' && match.climber_a_run2_status === 'VALID';
                    const bHasBothRuns = match.climber_b_run1_time !== null && match.climber_b_run2_time !== null && 
                                         match.climber_b_run1_status === 'VALID' && match.climber_b_run2_status === 'VALID';
                    
                    if (aHasBothRuns && bHasBothRuns) {
                        // Parse times to ensure they are numbers (database might return strings)
                        const run1TimeA = parseFloat(match.climber_a_run1_time);
                        const run2TimeA = parseFloat(match.climber_a_run2_time);
                        const run1TimeB = parseFloat(match.climber_b_run1_time);
                        const run2TimeB = parseFloat(match.climber_b_run2_time);
                        
                        const aTotal = calculateClassicFinalsTotal(
                            run1TimeA,
                            run2TimeA,
                            match.climber_a_run1_status,
                            match.climber_a_run2_status
                        );
                        const bTotal = calculateClassicFinalsTotal(
                            run1TimeB,
                            run2TimeB,
                            match.climber_b_run1_status,
                            match.climber_b_run2_status
                        );
                        
                        console.log('[API GET] Calling calculateClassicFinalsWinner with:', {
                            climberA: {
                                id: match.climber_a_id,
                                run1Time: run1TimeA,
                                run2Time: run2TimeA,
                                run1Status: match.climber_a_run1_status,
                                run2Status: match.climber_a_run2_status,
                                rank: rankMap[match.climber_a_id] || null,
                                calculatedTotal: aTotal.totalTime
                            },
                            climberB: {
                                id: match.climber_b_id,
                                run1Time: run1TimeB,
                                run2Time: run2TimeB,
                                run1Status: match.climber_b_run1_status,
                                run2Status: match.climber_b_run2_status,
                                rank: rankMap[match.climber_b_id] || null,
                                calculatedTotal: bTotal.totalTime
                            }
                        });
                        
                        const calculatedWinner = calculateClassicFinalsWinner(
                            {
                                id: match.climber_a_id,
                                run1Time: run1TimeA,
                                run2Time: run2TimeA,
                                run1Status: match.climber_a_run1_status,
                                run2Status: match.climber_a_run2_status,
                                rank: rankMap[match.climber_a_id] || null
                            },
                            {
                                id: match.climber_b_id,
                                run1Time: run1TimeB,
                                run2Time: run2TimeB,
                                run1Status: match.climber_b_run1_status,
                                run2Status: match.climber_b_run2_status,
                                rank: rankMap[match.climber_b_id] || null
                            }
                        );
                        
                        console.log('[API GET] calculateClassicFinalsWinner returned:', calculatedWinner);
                        
                        // If calculated winner differs from stored winner, update it
                        if (calculatedWinner !== winner_id) {
                            console.log('[API] Winner mismatch detected! Recalculating and updating:', {
                                match_id: match.id,
                                stored_winner_id: winner_id,
                                calculated_winner_id: calculatedWinner,
                                climber_a_total: aTotal.totalTime,
                                climber_b_total: bTotal.totalTime,
                                climber_a_id: match.climber_a_id,
                                climber_b_id: match.climber_b_id
                            });
                            
                            // Update winner in database
                            pool.execute(
                                'UPDATE speed_finals_matches SET winner_id = ? WHERE id = ?',
                                [calculatedWinner, match.id]
                            ).catch(err => {
                                console.error('[API] Error updating winner_id:', err);
                            });
                            
                            winner_id = calculatedWinner;
                        }
                    } else {
                        // Not all runs completed yet - clear winner_id if it exists
                        if (winner_id !== null) {
                            console.log('[API] Clearing winner_id - not all runs completed:', {
                                match_id: match.id,
                                aHasBothRuns: aHasBothRuns,
                                bHasBothRuns: bHasBothRuns
                            });
                            
                            // Clear winner in database
                            pool.execute(
                                'UPDATE speed_finals_matches SET winner_id = NULL WHERE id = ?',
                                [match.id]
                            ).catch(err => {
                                console.error('[API] Error clearing winner_id:', err);
                            });
                            
                            winner_id = null;
                        }
                    }
                }
                
                return {
                    ...match,
                    climber_a_rank: rankMap[match.climber_a_id] || null,
                    climber_b_rank: rankMap[match.climber_b_id] || null,
                    climber_a_total_time: climber_a_total_time,
                    climber_b_total_time: climber_b_total_time,
                    winner_id: winner_id
                };
            });
            
            // Sort: Small Final before Big Final (for display order)
            matchesWithRanks.sort((a, b) => {
                // First sort by stage priority
                const stageOrder = {
                    'Round of 16': 1,
                    'Quarter Final': 2,
                    'Semi Final': 3,
                    'Small Final': 4, // Small Final comes before Big Final
                    'Big Final': 5
                };
                const orderA = stageOrder[a.stage] || 99;
                const orderB = stageOrder[b.stage] || 99;
                
                if (orderA !== orderB) {
                    return orderA - orderB;
                }
                
                // Then by match_order
                return (a.match_order || 0) - (b.match_order || 0);
            });
            
            res.json(matchesWithRanks);
        } catch (error) {
            console.error('[API] Error fetching finals matches:', error);
            res.status(500).json({ error: 'Failed to fetch finals matches' });
        }
    });

    // Timer endpoint for finals match (No auth required) - Speed Classic (Two runs per climber)
    // This endpoint allows timer system to save single run data (run1 or run2) for a specific climber
    app.put('/api/speed-competitions/:id/finals/:matchId/timer', async (req, res) => {
        try {
            console.log('[TIMER API] Finals timer route hit:', req.method, req.path);
            console.log('[TIMER API] Received finals timer save request:', {
                competitionId: req.params.id,
                matchId: req.params.matchId,
                body: req.body
            });
            
            const { climber_id, lane, time, status, run_number } = req.body;
            
            if (!climber_id || !lane || !time || !run_number) {
                return res.status(400).json({ error: 'Missing required fields: climber_id, lane, time, run_number' });
            }
            
            // Get match data
            const [matches] = await pool.execute(
                'SELECT * FROM speed_finals_matches WHERE id = ? AND speed_competition_id = ?',
                [req.params.matchId, req.params.id]
            );
            
            if (matches.length === 0) {
                return res.status(404).json({ error: 'Match not found' });
            }
            
            const match = matches[0];
            
            // Check for BYE match (climber_b_id is null)
            if (!match.climber_b_id) {
                // BYE match: only climber_a can save data
                if (match.climber_a_id != climber_id) {
                    return res.status(400).json({ error: 'This is a BYE match. Only climber A can save data.' });
                }
                // For BYE matches, climber_a automatically wins, but we still allow saving their times
                // Note: winner_id should already be set to climber_a_id during bracket generation
            }
            
            // Verify climber_id matches either climber_a_id or climber_b_id
            const isClimberA = match.climber_a_id == climber_id;
            const isClimberB = match.climber_b_id == climber_id;
            
            if (!isClimberA && !isClimberB) {
                console.error('[TIMER API] Climber ID mismatch:', {
                    climber_id,
                    match_climber_a_id: match.climber_a_id,
                    match_climber_b_id: match.climber_b_id,
                    match_id: match.id,
                    stage: match.stage
                });
                return res.status(400).json({ error: 'Climber ID does not match this match' });
            }
            
            console.log('[TIMER API] Climber verification:', {
                climber_id,
                isClimberA,
                isClimberB,
                lane,
                run_number,
                match_id: match.id,
                stage: match.stage
            });
            
            // Speed Classic Rules:
            // - Run 1: Climber A in Lane A, Climber B in Lane B
            // - Run 2: Climber A in Lane B, Climber B in Lane A
            // So we DON'T validate lane against climber position because in Run 2 they swap lanes
            // The run_number from frontend already determines the correct mapping
            
            // Get current match data to preserve other runs
            const currentMatch = match;
            
            // Determine which fields to update based on run_number and climber
            let updateFields = {};
            if (isClimberA) {
                if (run_number === 1) {
                    updateFields.climber_a_run1_time = time;
                    updateFields.climber_a_run1_status = status || 'VALID';
                } else if (run_number === 2) {
                    updateFields.climber_a_run2_time = time;
                    updateFields.climber_a_run2_status = status || 'VALID';
                } else {
                    return res.status(400).json({ error: 'run_number must be 1 or 2' });
                }
            } else {
                if (run_number === 1) {
                    updateFields.climber_b_run1_time = time;
                    updateFields.climber_b_run1_status = status || 'VALID';
                } else if (run_number === 2) {
                    updateFields.climber_b_run2_time = time;
                    updateFields.climber_b_run2_status = status || 'VALID';
                } else {
                    return res.status(400).json({ error: 'run_number must be 1 or 2' });
                }
            }
            
            // Prepare update query - preserve existing values for other runs
            const run1TimeA = updateFields.climber_a_run1_time !== undefined ? updateFields.climber_a_run1_time : (currentMatch.climber_a_run1_time || null);
            const run2TimeA = updateFields.climber_a_run2_time !== undefined ? updateFields.climber_a_run2_time : (currentMatch.climber_a_run2_time || null);
            const run1StatusA = updateFields.climber_a_run1_status !== undefined ? updateFields.climber_a_run1_status : (currentMatch.climber_a_run1_status || 'VALID');
            const run2StatusA = updateFields.climber_a_run2_status !== undefined ? updateFields.climber_a_run2_status : (currentMatch.climber_a_run2_status || 'VALID');
            
            const run1TimeB = updateFields.climber_b_run1_time !== undefined ? updateFields.climber_b_run1_time : (currentMatch.climber_b_run1_time || null);
            const run2TimeB = updateFields.climber_b_run2_time !== undefined ? updateFields.climber_b_run2_time : (currentMatch.climber_b_run2_time || null);
            const run1StatusB = updateFields.climber_b_run1_status !== undefined ? updateFields.climber_b_run1_status : (currentMatch.climber_b_run1_status || 'VALID');
            const run2StatusB = updateFields.climber_b_run2_status !== undefined ? updateFields.climber_b_run2_status : (currentMatch.climber_b_run2_status || 'VALID');
            
            // Calculate total times
            const aTotal = calculateClassicFinalsTotal(run1TimeA, run2TimeA, run1StatusA, run2StatusA);
            // For BYE matches, climber_b times are always null/DNS
            const bTotal = match.climber_b_id 
                ? calculateClassicFinalsTotal(run1TimeB, run2TimeB, run1StatusB, run2StatusB)
                : { totalTime: null, status: 'DNS', isValid: false };
            
            console.log('[TIMER API] Calculating totals:', {
                climberA: {
                    run1Time: run1TimeA,
                    run2Time: run2TimeA,
                    run1Status: run1StatusA,
                    run2Status: run2StatusA,
                    totalTime: aTotal.totalTime,
                    isValid: aTotal.isValid,
                    calculation: run1TimeA && run2TimeA ? `${run1TimeA} + ${run2TimeA} = ${run1TimeA + run2TimeA}` : 'N/A'
                },
                climberB: {
                    run1Time: run1TimeB,
                    run2Time: run2TimeB,
                    run1Status: run1StatusB,
                    run2Status: run2StatusB,
                    totalTime: bTotal.totalTime,
                    isValid: bTotal.isValid,
                    calculation: run1TimeB && run2TimeB ? `${run1TimeB} + ${run2TimeB} = ${run1TimeB + run2TimeB}` : 'N/A'
                }
            });
            
            // Get qualification ranks for tiebreaker
            const [ranks] = await pool.execute(
                `SELECT climber_id, rank 
                FROM speed_qualification_scores 
                WHERE speed_competition_id = ? AND climber_id IN (?, ?)`,
                [req.params.id, match.climber_a_id, match.climber_b_id || -1]
            );
            
            const rankMap = {};
            ranks.forEach(r => {
                rankMap[r.climber_id] = r.rank;
            });
            
            // Calculate winner
            // Prepare climber data (always define for logging)
            const climberAData = {
                id: match.climber_a_id,
                run1Time: run1TimeA,
                run2Time: run2TimeA,
                run1Status: run1StatusA,
                run2Status: run2StatusA,
                rank: rankMap[match.climber_a_id] || null
            };
            
            const climberBData = match.climber_b_id ? {
                id: match.climber_b_id,
                run1Time: run1TimeB,
                run2Time: run2TimeB,
                run1Status: run1StatusB,
                run2Status: run2StatusB,
                rank: rankMap[match.climber_b_id] || null
            } : null;
            
            // For BYE matches, climber_a automatically wins
            let winnerId = match.winner_id; // Preserve existing winner_id
            
            // Only calculate winner if BOTH climbers have completed BOTH runs
            if (!match.climber_b_id) {
                // BYE: climber_a wins automatically (can set immediately)
                winnerId = match.climber_a_id;
            } else {
                // Check if both climbers have completed both runs
                const aHasBothRuns = run1TimeA !== null && run2TimeA !== null && 
                                     run1StatusA === 'VALID' && run2StatusA === 'VALID';
                const bHasBothRuns = run1TimeB !== null && run2TimeB !== null && 
                                     run1StatusB === 'VALID' && run2StatusB === 'VALID';
                
                if (aHasBothRuns && bHasBothRuns) {
                    // Both climbers have completed both runs - calculate winner
                    console.log('[TIMER API] Calling calculateClassicFinalsWinner with:', {
                        climberA: {
                            id: climberAData.id,
                            run1Time: climberAData.run1Time,
                            run2Time: climberAData.run2Time,
                            run1Status: climberAData.run1Status,
                            run2Status: climberAData.run2Status,
                            rank: climberAData.rank,
                            calculatedTotal: aTotal.totalTime
                        },
                        climberB: {
                            id: climberBData.id,
                            run1Time: climberBData.run1Time,
                            run2Time: climberBData.run2Time,
                            run1Status: climberBData.run1Status,
                            run2Status: climberBData.run2Status,
                            rank: climberBData.rank,
                            calculatedTotal: bTotal.totalTime
                        }
                    });
                    winnerId = calculateClassicFinalsWinner(climberAData, climberBData);
                    console.log('[TIMER API] calculateClassicFinalsWinner returned winnerId:', winnerId);
                } else {
                    // Not all runs completed yet - keep existing winner_id or set to null
                    // Don't set winner until both climbers complete both runs
                    winnerId = null;
                }
            }
            
            console.log('[TIMER API] Winner calculation:', {
                climberA: {
                    id: climberAData.id,
                    totalTime: aTotal.totalTime,
                    isValid: aTotal.isValid,
                    rank: climberAData.rank
                },
                climberB: climberBData ? {
                    id: climberBData.id,
                    totalTime: bTotal.totalTime,
                    isValid: bTotal.isValid,
                    rank: climberBData.rank
                } : { id: null, totalTime: null, isValid: false, rank: null, note: 'BYE match' },
                winnerId: winnerId,
                winnerIsA: winnerId === match.climber_a_id,
                winnerIsB: winnerId === match.climber_b_id,
                isBYE: !match.climber_b_id,
                comparison: aTotal.totalTime && bTotal && bTotal.totalTime 
                    ? `${aTotal.totalTime} vs ${bTotal.totalTime} = ${aTotal.totalTime < bTotal.totalTime ? 'A wins' : 'B wins'}`
                    : match.climber_b_id ? 'N/A (incomplete data)' : 'BYE - A wins automatically'
            });
            
            // Update match
            await pool.execute(
                `UPDATE speed_finals_matches 
                SET 
                    climber_a_run1_time = ?, 
                    climber_a_run2_time = ?, 
                    climber_a_total_time = ?,
                    climber_a_run1_status = ?,
                    climber_a_run2_status = ?,
                    climber_b_run1_time = ?, 
                    climber_b_run2_time = ?, 
                    climber_b_total_time = ?,
                    climber_b_run1_status = ?,
                    climber_b_run2_status = ?,
                    winner_id = ?
                WHERE id = ?`,
                [
                    run1TimeA || null,
                    run2TimeA || null,
                    aTotal.totalTime,
                    run1StatusA,
                    run2StatusA,
                    run1TimeB || null,
                    run2TimeB || null,
                    bTotal.totalTime,
                    run1StatusB,
                    run2StatusB,
                    winnerId,
                    req.params.matchId
                ]
            );
            
            // Emit WebSocket event
            io.emit('speed-finals-updated', {
                speed_competition_id: parseInt(req.params.id),
                match_id: parseInt(req.params.matchId)
            });
            await flushRealtimeEvents();
            
            // Get updated match
            const [updated] = await pool.execute(
                `SELECT 
                    m.*,
                    ca.name as climber_a_name,
                    ca.bib_number as climber_a_bib,
                    cb.name as climber_b_name,
                    cb.bib_number as climber_b_bib
                FROM speed_finals_matches m
                LEFT JOIN speed_climbers ca ON m.climber_a_id = ca.id
                LEFT JOIN speed_climbers cb ON m.climber_b_id = cb.id
                WHERE m.id = ?`,
                [req.params.matchId]
            );
            
            console.log('[TIMER API] Successfully saved finals match score');
            res.json(updated[0]);
        } catch (error) {
            console.error('[TIMER API] Error updating finals match score from timer:', error);
            console.error('[TIMER API] Error stack:', error.stack);
            res.status(500).json({ error: 'Failed to update finals match score', details: error.message });
        }
    });

    // Update finals match (Admin only) - Speed Classic (Two runs per climber)
    app.put('/api/speed-competitions/:id/finals/:matchId', requireAuth, validate(speedClassicFinalsScoreSchema), async (req, res) => {
        try {
            const { 
                climber_a_run1_time, 
                climber_a_run2_time, 
                climber_a_run1_status, 
                climber_a_run2_status,
                climber_b_run1_time, 
                climber_b_run2_time, 
                climber_b_run1_status, 
                climber_b_run2_status
            } = req.body;
            
            // Get match data
            const [matches] = await pool.execute(
                'SELECT * FROM speed_finals_matches WHERE id = ?',
                [req.params.matchId]
            );
            
            if (matches.length === 0) {
                return res.status(404).json({ error: 'Match not found' });
            }
            
            const match = matches[0];
            
            // Check if match is finalized/locked (requires unlock via appeals endpoint)
            if (match.is_finalized === 1 || match.is_finalized === true) {
                return res.status(403).json({ 
                    error: 'Match is finalized. Use appeals endpoint to unlock first.' 
                });
            }
            
            // Calculate total times for both climbers
            const aTotal = calculateClassicFinalsTotal(
                climber_a_run1_time,
                climber_a_run2_time,
                climber_a_run1_status || 'VALID',
                climber_a_run2_status || 'VALID'
            );
            
            const bTotal = calculateClassicFinalsTotal(
                climber_b_run1_time,
                climber_b_run2_time,
                climber_b_run1_status || 'VALID',
                climber_b_run2_status || 'VALID'
            );
            
            // Get qualification ranks for tiebreaker
            const [ranks] = await pool.execute(
                `SELECT climber_id, rank 
                FROM speed_qualification_scores 
                WHERE speed_competition_id = ? AND climber_id IN (?, ?)`,
                [req.params.id, match.climber_a_id, match.climber_b_id || -1]
            );
            
            const rankMap = {};
            ranks.forEach(r => {
                rankMap[r.climber_id] = r.rank;
            });
            
            // Calculate winner using classic finals logic
            const climberAData = {
                id: match.climber_a_id,
                run1Time: climber_a_run1_time,
                run2Time: climber_a_run2_time,
                run1Status: climber_a_run1_status || 'VALID',
                run2Status: climber_a_run2_status || 'VALID',
                rank: rankMap[match.climber_a_id] || null
            };
            const climberBData = {
                id: match.climber_b_id,
                run1Time: climber_b_run1_time,
                run2Time: climber_b_run2_time,
                run1Status: climber_b_run1_status || 'VALID',
                run2Status: climber_b_run2_status || 'VALID',
                rank: rankMap[match.climber_b_id] || null
            };
            
            // Only calculate winner if BOTH climbers have completed BOTH runs
            let winnerId = match.winner_id; // Preserve existing winner_id initially
            
            if (!match.climber_b_id) {
                // BYE: climber_a wins automatically
                winnerId = match.climber_a_id;
            } else {
                // Check if both climbers have completed both runs
                const aHasBothRuns = climber_a_run1_time !== null && climber_a_run2_time !== null && 
                                     climber_a_run1_status === 'VALID' && climber_a_run2_status === 'VALID';
                const bHasBothRuns = climber_b_run1_time !== null && climber_b_run2_time !== null && 
                                     climber_b_run1_status === 'VALID' && climber_b_run2_status === 'VALID';
                
                if (aHasBothRuns && bHasBothRuns) {
                    // Both climbers have completed both runs - calculate winner based on total time
                    winnerId = calculateClassicFinalsWinner(climberAData, climberBData);
                } else {
                    // Not all runs completed yet - don't set winner until both climbers complete both runs
                    winnerId = null;
                }
            }
            
            console.log('[API] Winner calculation (Admin):', {
                climberA: {
                    id: climberAData.id,
                    totalTime: aTotal.totalTime,
                    isValid: aTotal.isValid,
                    rank: climberAData.rank,
                    hasBothRuns: climber_a_run1_time !== null && climber_a_run2_time !== null && 
                                climber_a_run1_status === 'VALID' && climber_a_run2_status === 'VALID'
                },
                climberB: {
                    id: climberBData.id,
                    totalTime: bTotal.totalTime,
                    isValid: bTotal.isValid,
                    rank: climberBData.rank,
                    hasBothRuns: climber_b_run1_time !== null && climber_b_run2_time !== null && 
                                climber_b_run1_status === 'VALID' && climber_b_run2_status === 'VALID'
                },
                winnerId: winnerId,
                winnerIsA: winnerId === match.climber_a_id,
                winnerIsB: winnerId === match.climber_b_id,
                comparison: aTotal.totalTime && bTotal.totalTime 
                    ? `${aTotal.totalTime} vs ${bTotal.totalTime} = ${aTotal.totalTime < bTotal.totalTime ? 'A wins' : 'B wins'}`
                    : 'Waiting for both runs to complete'
            });
            
            // Update match with two-run data
            await pool.execute(
                `UPDATE speed_finals_matches 
                SET 
                    climber_a_run1_time = ?, 
                    climber_a_run2_time = ?, 
                    climber_a_total_time = ?,
                    climber_a_run1_status = ?,
                    climber_a_run2_status = ?,
                    climber_b_run1_time = ?, 
                    climber_b_run2_time = ?, 
                    climber_b_total_time = ?,
                    climber_b_run1_status = ?,
                    climber_b_run2_status = ?,
                    winner_id = ?
                WHERE id = ?`,
                [
                    climber_a_run1_time || null,
                    climber_a_run2_time || null,
                    aTotal.totalTime,
                    climber_a_run1_status || 'VALID',
                    climber_a_run2_status || 'VALID',
                    climber_b_run1_time || null,
                    climber_b_run2_time || null,
                    bTotal.totalTime,
                    climber_b_run1_status || 'VALID',
                    climber_b_run2_status || 'VALID',
                    winnerId,
                    req.params.matchId
                ]
            );
            
            // Emit WebSocket event
            io.emit('speed-finals-updated', {
                speed_competition_id: parseInt(req.params.id),
                match_id: parseInt(req.params.matchId)
            });
            await flushRealtimeEvents();
            
            // Get updated match with all details
            const [updated] = await pool.execute(
                `SELECT 
                    m.*,
                    ca.name as climber_a_name,
                    ca.bib_number as climber_a_bib,
                    ca.team as climber_a_team,
                    cb.name as climber_b_name,
                    cb.bib_number as climber_b_bib,
                    cb.team as climber_b_team
                FROM speed_finals_matches m
                JOIN speed_climbers ca ON m.climber_a_id = ca.id
                LEFT JOIN speed_climbers cb ON m.climber_b_id = cb.id
                WHERE m.id = ?`,
                [req.params.matchId]
            );
            
            if (updated.length === 0) {
                return res.status(404).json({ error: 'Match not found' });
            }
            res.json(updated[0]);
        } catch (error) {
            console.error('[API] Error updating finals match:', error);
            res.status(500).json({ error: 'Failed to update finals match' });
        }
    });

    // ============================================
    // APPEALS MANAGEMENT - Unlock/Edit Finalized Scores
    // ============================================

    // Unlock score for editing (All authenticated users)
    app.post('/api/scores/unlock', requireAuth, validate(unlockScoreSchema), async (req, res) => {
        try {
            const userId = req.session.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }
            
            const { reason, entity_type, entity_id } = req.body;
            const ipAddress = req.ip || req.connection.remoteAddress;
            const userAgent = req.get('user-agent');
            
            // Unlock based on entity type
            let unlockResult;
            if (entity_type === 'boulder_score') {
                // Reset boulder score (set all values to 0/default)
                const [scores] = await pool.execute(
                    'SELECT * FROM scores WHERE id = ?',
                    [entity_id]
                );
                
                if (scores.length === 0) {
                    return res.status(404).json({ error: 'Score not found' });
                }
                
                // Check if score is finalized
                if (!scores[0].is_finalized) {
                    return res.status(400).json({ error: 'Score is not finalized' });
                }
                
                // Reset all score values to 0/default and unlock
                await pool.execute(
                    'UPDATE scores SET attempts = 0, reached_zone = FALSE, reached_top = FALSE, zone_attempt = NULL, top_attempt = NULL, is_finalized = FALSE, is_disqualified = FALSE WHERE id = ?',
                    [entity_id]
                );
                
                // Get updated score to emit socket event
                const [updatedScores] = await pool.execute('SELECT * FROM scores WHERE id = ?', [entity_id]);
                if (updatedScores.length > 0) {
                    const socketData = {
                        competition_id: updatedScores[0].competition_id,
                        climber_id: updatedScores[0].climber_id,
                        boulder_number: updatedScores[0].boulder_number,
                        score: updatedScores[0]
                    };
                    io.emit('score-updated', socketData);
                    
                    // Invalidate cache
                    invalidateCache(`cache:score:${updatedScores[0].competition_id}:${updatedScores[0].climber_id}:${updatedScores[0].boulder_number}`);
                    invalidateCache(`cache:leaderboard:${updatedScores[0].competition_id}`);
                    invalidateCache(`cache:batch_scores:${updatedScores[0].competition_id}:*`);
                }
                
                unlockResult = { entity_type: 'boulder_score', entity_id, reset: true };
                
            } else if (entity_type === 'speed_qualification') {
                // Unlock speed qualification score
                const [scores] = await pool.execute(
                    'SELECT * FROM speed_qualification_scores WHERE id = ?',
                    [entity_id]
                );
                
                if (scores.length === 0) {
                    return res.status(404).json({ error: 'Score not found' });
                }
                
                if (!scores[0].is_finalized) {
                    return res.status(400).json({ error: 'Score is not finalized' });
                }
                
                await pool.execute(
                    'UPDATE speed_qualification_scores SET is_finalized = FALSE WHERE id = ?',
                    [entity_id]
                );
                
                unlockResult = { entity_type: 'speed_qualification', entity_id, unlocked: true };
                
            } else if (entity_type === 'speed_final') {
                // Unlock speed final match
                const [matches] = await pool.execute(
                    'SELECT * FROM speed_finals_matches WHERE id = ?',
                    [entity_id]
                );
                
                if (matches.length === 0) {
                    return res.status(404).json({ error: 'Match not found' });
                }
                
                if (!matches[0].is_finalized) {
                    return res.status(400).json({ error: 'Match is not finalized' });
                }
                
                await pool.execute(
                    'UPDATE speed_finals_matches SET is_finalized = FALSE, winner_id = NULL WHERE id = ?',
                    [entity_id]
                );
                
                unlockResult = { entity_type: 'speed_final', entity_id, unlocked: true };
                
            } else {
                return res.status(400).json({ error: 'Invalid entity_type' });
            }
            
            // Log audit event
            await logAuditEvent(pool, {
                userId,
                action: 'unlock_score',
                entityType: entity_type,
                entityId: entity_id,
                details: {
                    reason: sanitizeString(reason),
                    unlocked_at: new Date().toISOString()
                },
                ipAddress,
                userAgent
            });
            
            const successMessage = unlockResult.entity_type === 'boulder_score' 
                ? 'Score berhasil direset. Semua nilai dikembalikan ke 0.'
                : 'Score unlocked successfully. You can now edit it.';
            
            await flushRealtimeEvents();
            res.json({
                success: true,
                message: successMessage,
                ...unlockResult
            });
        } catch (error) {
            console.error('[API] Error unlocking score:', error);
            res.status(500).json({ error: 'Failed to unlock score: ' + error.message });
        }
    });

    // Create finals match (Admin only)
    // Recalculate all winners for finals matches (Admin only)
    // MUST be placed BEFORE the more general POST /api/speed-competitions/:id/finals route
    app.post('/api/speed-competitions/:id/finals/recalculate-winners', requireAuth, async (req, res) => {
        try {
            console.log('[API] Recalculating all winners for competition:', req.params.id);
            
            // Get all finals matches
            const [matches] = await pool.execute(
                `SELECT m.*, 
                    qa.rank as climber_a_rank, qb.rank as climber_b_rank
                FROM speed_finals_matches m
                LEFT JOIN speed_qualification_scores qa ON m.climber_a_id = qa.climber_id AND qa.speed_competition_id = ?
                LEFT JOIN speed_qualification_scores qb ON m.climber_b_id = qb.climber_id AND qb.speed_competition_id = ?
                WHERE m.speed_competition_id = ?
                ORDER BY m.stage, m.match_order`,
                [req.params.id, req.params.id, req.params.id]
            );
            
            console.log('[API] Found matches:', matches.length);
            
            if (matches.length === 0) {
                console.log('[API] No finals matches found for competition:', req.params.id);
                return res.status(404).json({ error: 'No finals matches found' });
            }
            
            console.log('[API] Processing', matches.length, 'matches for recalculation');
            
            const rankMap = {};
            matches.forEach(match => {
                if (match.climber_a_rank) rankMap[match.climber_a_id] = match.climber_a_rank;
                if (match.climber_b_rank) rankMap[match.climber_b_id] = match.climber_b_rank;
            });
            
            let updatedCount = 0;
            const updates = [];
            
            for (const match of matches) {
                // Handle BYE matches - climber_a wins automatically
                if (!match.climber_b_id) {
                    // BYE: climber_a wins automatically (set immediately)
                    if (match.winner_id !== match.climber_a_id) {
                        await pool.execute(
                            'UPDATE speed_finals_matches SET winner_id = ? WHERE id = ?',
                            [match.climber_a_id, match.id]
                        );
                        updatedCount++;
                        console.log('[API] BYE match - set winner to climber_a:', match.id);
                    }
                    continue;
                }
                
                // Parse times to ensure they are numbers (database might return strings)
                const run1TimeA = parseFloat(match.climber_a_run1_time);
                const run2TimeA = parseFloat(match.climber_a_run2_time);
                const run1TimeB = parseFloat(match.climber_b_run1_time);
                const run2TimeB = parseFloat(match.climber_b_run2_time);
                
                // Calculate totals
                const aTotal = calculateClassicFinalsTotal(
                    run1TimeA,
                    run2TimeA,
                    match.climber_a_run1_status || 'VALID',
                    match.climber_a_run2_status || 'VALID'
                );
                
                const bTotal = calculateClassicFinalsTotal(
                    run1TimeB,
                    run2TimeB,
                    match.climber_b_run1_status || 'VALID',
                    match.climber_b_run2_status || 'VALID'
                );
                
                console.log('[API] Processing match:', {
                    match_id: match.id,
                    stage: match.stage,
                    match_order: match.match_order,
                    climber_a_id: match.climber_a_id,
                    climber_b_id: match.climber_b_id,
                    a_run1: match.climber_a_run1_time,
                    a_run2: match.climber_a_run2_time,
                    a_status1: match.climber_a_run1_status,
                    a_status2: match.climber_a_run2_status,
                    a_total: aTotal.totalTime,
                    a_isValid: aTotal.isValid,
                    b_run1: match.climber_b_run1_time,
                    b_run2: match.climber_b_run2_time,
                    b_status1: match.climber_b_run1_status,
                    b_status2: match.climber_b_run2_status,
                    b_total: bTotal.totalTime,
                    b_isValid: bTotal.isValid,
                    current_winner_id: match.winner_id
                });
                
                // Only calculate winner if BOTH climbers have completed BOTH runs
                let calculatedWinner = match.winner_id; // Preserve existing winner_id initially
                
                // Check if both climbers have completed both runs
                const aHasBothRuns = match.climber_a_run1_time !== null && match.climber_a_run2_time !== null && 
                                     match.climber_a_run1_status === 'VALID' && match.climber_a_run2_status === 'VALID';
                const bHasBothRuns = match.climber_b_run1_time !== null && match.climber_b_run2_time !== null && 
                                     match.climber_b_run1_status === 'VALID' && match.climber_b_run2_status === 'VALID';
                
                if (aHasBothRuns && bHasBothRuns) {
                    // Parse times to ensure they are numbers (database might return strings)
                    const run1TimeA = parseFloat(match.climber_a_run1_time);
                    const run2TimeA = parseFloat(match.climber_a_run2_time);
                    const run1TimeB = parseFloat(match.climber_b_run1_time);
                    const run2TimeB = parseFloat(match.climber_b_run2_time);
                    
                    // Both climbers have completed both runs - calculate winner based on total time
                    calculatedWinner = calculateClassicFinalsWinner(
                        {
                            id: match.climber_a_id,
                            run1Time: run1TimeA,
                            run2Time: run2TimeA,
                            run1Status: match.climber_a_run1_status || 'VALID',
                            run2Status: match.climber_a_run2_status || 'VALID',
                            rank: rankMap[match.climber_a_id] || null
                        },
                        {
                            id: match.climber_b_id,
                            run1Time: run1TimeB,
                            run2Time: run2TimeB,
                            run1Status: match.climber_b_run1_status || 'VALID',
                            run2Status: match.climber_b_run2_status || 'VALID',
                            rank: rankMap[match.climber_b_id] || null
                        }
                    );
                } else {
                    // Not all runs completed yet - don't set winner until both climbers complete both runs
                    calculatedWinner = null;
                }
                
                console.log('[API] Calculated winner:', {
                    match_id: match.id,
                    calculated_winner_id: calculatedWinner,
                    current_winner_id: match.winner_id,
                    aHasBothRuns: aHasBothRuns,
                    bHasBothRuns: bHasBothRuns,
                    will_update: calculatedWinner !== match.winner_id && (calculatedWinner !== null || match.winner_id !== null)
                });
                
                // Update if different (only update if both runs are completed, or clear winner if runs not complete)
                if (calculatedWinner !== match.winner_id && (calculatedWinner !== null || match.winner_id !== null)) {
                    await pool.execute(
                        'UPDATE speed_finals_matches SET winner_id = ? WHERE id = ?',
                        [calculatedWinner, match.id]
                    );
                    
                    updatedCount++;
                    updates.push({
                        match_id: match.id,
                        stage: match.stage,
                        match_order: match.match_order,
                        old_winner_id: match.winner_id,
                        new_winner_id: calculatedWinner,
                        climber_a_total: aTotal.totalTime,
                        climber_b_total: bTotal.totalTime
                    });
                    
                    console.log('[API] ✅ Updated winner for match:', {
                        match_id: match.id,
                        stage: match.stage,
                        old_winner: match.winner_id,
                        new_winner: calculatedWinner,
                        a_total: aTotal.totalTime,
                        b_total: bTotal.totalTime
                    });
                } else {
                    console.log('[API] ⏭️ No update needed for match:', {
                        match_id: match.id,
                        stage: match.stage,
                        winner_id: match.winner_id,
                        calculated_winner: calculatedWinner
                    });
                }
            }
            
            console.log('[API] Recalculation complete:', {
                total_matches: matches.length,
                updated_count: updatedCount,
                updates: updates.length > 0 ? updates : 'No updates needed'
            });
            
            // Emit socket event to notify clients
            io.emit('speed-finals-updated', {
                competition_id: parseInt(req.params.id),
                recalculated: true
            });
            await flushRealtimeEvents();
            
            res.json({
                success: true,
                message: `Recalculated winners for ${matches.length} matches`,
                updated_count: updatedCount,
                total_matches: matches.length,
                updates: updates
            });
        } catch (error) {
            console.error('[API] Error recalculating winners:', error);
            console.error('[API] Error stack:', error.stack);
            res.status(500).json({ error: 'Failed to recalculate winners: ' + error.message });
        }
    });

    app.post('/api/speed-competitions/:id/finals', requireAuth, async (req, res) => {
        try {
            const { stage, climber_a_id, climber_b_id, match_order } = req.body;
            
            if (!stage || !climber_a_id || !climber_b_id) {
                return res.status(400).json({ error: 'Stage, climber_a_id, and climber_b_id are required' });
            }
            
            const [result] = await pool.execute(
                `INSERT INTO speed_finals_matches 
                (speed_competition_id, stage, climber_a_id, climber_b_id, match_order)
                VALUES (?, ?, ?, ?, ?)`,
                [req.params.id, stage, climber_a_id, climber_b_id, match_order || 0]
            );
            
            const [matches] = await pool.execute(
                `SELECT 
                    m.*,
                    ca.name as climber_a_name,
                    ca.bib_number as climber_a_bib,
                    ca.team as climber_a_team,
                    cb.name as climber_b_name,
                    cb.bib_number as climber_b_bib,
                    cb.team as climber_b_team
                FROM speed_finals_matches m
                JOIN speed_climbers ca ON m.climber_a_id = ca.id
                LEFT JOIN speed_climbers cb ON m.climber_b_id = cb.id
                WHERE m.id = ?`,
                [result.insertId]
            );
            
            res.status(201).json(matches[0]);
        } catch (error) {
            console.error('[API] Error creating finals match:', error);
            res.status(500).json({ error: 'Failed to create finals match' });
        }
    });

    // Delete finals match (Admin only)
    app.delete('/api/speed-competitions/:id/finals/:matchId', requireAuth, async (req, res) => {
        try {
            const [result] = await pool.execute(
                'DELETE FROM speed_finals_matches WHERE id = ? AND speed_competition_id = ?',
                [req.params.matchId, req.params.id]
            );
            
            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Match not found' });
            }
            
            res.json({ message: 'Match deleted successfully' });
        } catch (error) {
            console.error('[API] Error deleting finals match:', error);
            res.status(500).json({ error: 'Failed to delete finals match' });
        }
    });

    // Generate finals bracket automatically from qualification results (Admin only)
    // REFACTORED: Now uses MySQL transactions for ACID compliance
    app.post('/api/speed-competitions/:id/generate-bracket', requireAuth, validate(generateBracketSchema), async (req, res) => {
        try {
            const { topCount = 8 } = req.body; // Validated by schema
            
            // Use transaction to ensure all-or-nothing bracket generation
            const result = await withTransaction(pool, async (connection) => {
                // Double-click protection: Check if bracket already exists
                const [existing] = await connection.execute(
                    'SELECT COUNT(*) as count FROM speed_finals_matches WHERE speed_competition_id = ?',
                    [req.params.id]
                );
                
                if (existing[0].count > 0) {
                    throw new Error('Bracket already exists. Delete existing matches first.');
                }
                
                // Get qualification leaderboard
                const [qualification] = await connection.execute(
                    `SELECT sqs.*, sc.id as climber_id, sc.name, sc.bib_number, sc.team 
                    FROM speed_qualification_scores sqs
                    JOIN speed_climbers sc ON sqs.climber_id = sc.id
                    WHERE sqs.speed_competition_id = ? AND sqs.status = 'VALID' AND sqs.rank IS NOT NULL
                    ORDER BY sqs.rank ASC
                    LIMIT ?`,
                    [req.params.id, topCount]
                );
                
                if (qualification.length < 2) {
                    throw new Error('Need at least 2 qualified climbers to generate bracket');
                }
                
                const matches = [];
                
                // Generate bracket based on topCount
                // Speed Classic Seeding (FPTI/IFSC Standard):
                // - Seed #1 dan #2 harus di sisi berbeda agar hanya bertemu di Final
                // - Upper Bracket: #1 vs #8, #4 vs #5
                // - Lower Bracket: #3 vs #6, #2 vs #7
                // - BYE selalu diberikan ke Seed #1 jika peserta < 8
                if (topCount === 8) {
                    // Quarter Finals (4 matches) - Standard Tournament Seeding
                    // Match 1: Seed #1 vs Seed #8 (atau BYE jika < 8) - Upper Bracket Top
                    if (qualification.length >= 8) {
                        matches.push({ stage: 'Quarter Final', climber_a: qualification[0], climber_b: qualification[7], order: 1 });
                    } else if (qualification.length >= 1) {
                        // BYE: Seed #1 (Rank 1) advances automatically - HARUS Seed #1 yang dapat BYE
                        matches.push({ stage: 'Quarter Final', climber_a: qualification[0], climber_b: null, order: 1, is_bye: true });
                    }
                    
                    // Match 2: Seed #4 vs Seed #5 - Upper Bracket Bottom
                    if (qualification.length >= 5) {
                        matches.push({ stage: 'Quarter Final', climber_a: qualification[3], climber_b: qualification[4], order: 2 });
                    } else if (qualification.length >= 4) {
                        // Jika hanya 4 peserta, Seed #4 dapat BYE (tapi ini jarang, biasanya minimal 5)
                        matches.push({ stage: 'Quarter Final', climber_a: qualification[3], climber_b: null, order: 2, is_bye: true });
                    }
                    
                    // Match 3: Seed #3 vs Seed #6 - Lower Bracket Top
                    if (qualification.length >= 6) {
                        matches.push({ stage: 'Quarter Final', climber_a: qualification[2], climber_b: qualification[5], order: 3 });
                    } else if (qualification.length >= 3) {
                        // Jika hanya 3 peserta, Seed #3 dapat BYE
                        matches.push({ stage: 'Quarter Final', climber_a: qualification[2], climber_b: null, order: 3, is_bye: true });
                    }
                    
                    // Match 4: Seed #2 vs Seed #7 - Lower Bracket Bottom
                    // PENTING: Seed #2 TIDAK boleh dapat BYE jika ada Seed #1
                    // Seed #2 HARUS bertanding (kecuali hanya ada 1-2 peserta total)
                    if (qualification.length >= 7) {
                        matches.push({ stage: 'Quarter Final', climber_a: qualification[1], climber_b: qualification[6], order: 4 });
                    } else if (qualification.length >= 2) {
                        // Hanya jika peserta < 7, Seed #2 bisa dapat BYE (tapi ini sangat jarang)
                        // Untuk 7 peserta normal: Seed #1 dapat BYE, Seed #2 vs Seed #7
                        if (qualification.length === 2) {
                            // Hanya 2 peserta: Seed #2 dapat BYE
                            matches.push({ stage: 'Quarter Final', climber_a: qualification[1], climber_b: null, order: 4, is_bye: true });
                        } else {
                            // 3-6 peserta: Seed #2 harus bertanding dengan seed terendah yang tersedia
                            const opponentIndex = qualification.length - 1; // Seed terendah
                            matches.push({ stage: 'Quarter Final', climber_a: qualification[1], climber_b: qualification[opponentIndex], order: 4 });
                        }
                    }
                    
                    // Logika BYE yang benar untuk 7 peserta (paling umum):
                    // - Match 1: Seed #1 vs BYE ✓
                    // - Match 2: Seed #4 vs Seed #5 ✓
                    // - Match 3: Seed #3 vs Seed #6 ✓
                    // - Match 4: Seed #2 vs Seed #7 ✓
                    // Dengan ini, Seed #1 dan Seed #2 baru bertemu di Final
                } else if (topCount === 16) {
                    // Round of 16 (8 matches) - Mirror Seeding Pattern
                    // Pattern: 1 vs 16, 8 vs 9, 5 vs 12, 4 vs 13, 3 vs 14, 6 vs 11, 7 vs 10, 2 vs 15
                    const seedingPairs = [
                        [0, 15],   // 1 vs 16
                        [7, 8],    // 8 vs 9
                        [4, 11],   // 5 vs 12
                        [3, 12],   // 4 vs 13
                        [2, 13],   // 3 vs 14
                        [5, 10],   // 6 vs 11
                        [6, 9],    // 7 vs 10
                        [1, 14]    // 2 vs 15
                    ];
                    
                    for (let i = 0; i < seedingPairs.length; i++) {
                        const [indexA, indexB] = seedingPairs[i];
                        if (qualification.length > indexA && qualification.length > indexB) {
                            matches.push({
                                stage: 'Round of 16',
                                climber_a: qualification[indexA],
                                climber_b: qualification[indexB],
                                order: i + 1
                            });
                        } else if (qualification.length > indexA) {
                            // BYE: Higher seed (lower index) gets BYE
                            matches.push({
                                stage: 'Round of 16',
                                climber_a: qualification[indexA],
                                climber_b: null,
                                order: i + 1,
                                is_bye: true
                            });
                        }
                    }
                } else {
                    throw new Error('topCount must be 8 or 16');
                }
                
                // Insert matches within transaction
                const insertedMatches = [];
                for (const match of matches) {
                    // Handle BYE: if climber_b is null, set winner_id immediately to climber_a
                    let winnerId = null;
                    if (match.is_bye && match.climber_b === null) {
                        winnerId = match.climber_a.climber_id;
                    }
                    
                    const [result] = await connection.execute(
                        `INSERT INTO speed_finals_matches 
                        (speed_competition_id, stage, climber_a_id, climber_b_id, match_order, winner_id, status_b)
                        VALUES (?, ?, ?, ?, ?, ?, ?)`,
                        [
                            req.params.id, 
                            match.stage, 
                            match.climber_a.climber_id, 
                            match.climber_b ? match.climber_b.climber_id : null, 
                            match.order,
                            winnerId,
                            match.is_bye ? 'DNS' : 'VALID' // Mark BYE opponent as DNS
                        ]
                    );
                    
                    const [newMatch] = await connection.execute(
                        `SELECT 
                            m.*,
                            ca.name as climber_a_name,
                            ca.bib_number as climber_a_bib,
                            ca.team as climber_a_team,
                            cb.name as climber_b_name,
                            cb.bib_number as climber_b_bib,
                            cb.team as climber_b_team
                        FROM speed_finals_matches m
                        JOIN speed_climbers ca ON m.climber_a_id = ca.id
                        LEFT JOIN speed_climbers cb ON m.climber_b_id = cb.id
                        WHERE m.id = ?`,
                        [result.insertId]
                    );
                    
                    if (newMatch.length === 0) {
                        throw new Error('Failed to retrieve created match');
                    }
                    insertedMatches.push(newMatch[0]);
                }
                
                // Update competition status to 'finals' within transaction
                await connection.execute(
                    'UPDATE speed_competitions SET status = ? WHERE id = ?',
                    ['finals', req.params.id]
                );
                
                return { matches: insertedMatches, matchCount: matches.length, stage: matches[0]?.stage };
            });
            
            // Emit WebSocket event (only after successful transaction)
            io.emit('speed-finals-updated', {
                speed_competition_id: parseInt(req.params.id),
                action: 'bracket_generated'
            });
            await flushRealtimeEvents();
            
            res.json({
                success: true,
                message: `Generated ${result.matchCount} ${result.stage} matches`,
                matches: result.matches
            });
        } catch (error) {
            console.error('[API] Error generating bracket:', error);
            const statusCode = error.message.includes('already exists') || 
                            error.message.includes('Need at least') || 
                            error.message.includes('must be') ? 400 : 500;
            res.status(statusCode).json({ error: 'Failed to generate bracket: ' + error.message });
        }
    });

    // Generate next round matches (Semi Final, Small Final, Big Final) based on completed matches
    app.post('/api/speed-competitions/:id/generate-next-round', requireAuth, async (req, res) => {
        try {
            // Double-click protection: Check what rounds already exist
            const [existingRounds] = await pool.execute(
                `SELECT DISTINCT stage 
                FROM speed_finals_matches 
                WHERE speed_competition_id = ?`,
                [req.params.id]
            );
            
            const existingStages = existingRounds.map(r => r.stage);
            
            // Get all matches
            const [allMatches] = await pool.execute(
                `SELECT * FROM speed_finals_matches 
                WHERE speed_competition_id = ?
                ORDER BY 
                    CASE stage
                        WHEN 'Round of 16' THEN 1
                        WHEN 'Quarter Final' THEN 2
                        WHEN 'Semi Final' THEN 3
                        WHEN 'Small Final' THEN 4
                        WHEN 'Big Final' THEN 5
                    END,
                    match_order ASC`,
                [req.params.id]
            );
            
            const quarterFinals = allMatches.filter(m => m.stage === 'Quarter Final');
            const semiFinals = allMatches.filter(m => m.stage === 'Semi Final');
            const smallFinal = allMatches.find(m => m.stage === 'Small Final');
            const bigFinal = allMatches.find(m => m.stage === 'Big Final');
            
            // Double-click protection: Prevent duplicate generation
            if (existingStages.includes('Semi Final') && semiFinals.length > 0) {
                // Semi Finals already exist, check if we should generate Finals
                if (existingStages.includes('Small Final') || existingStages.includes('Big Final')) {
                    return res.status(400).json({ error: 'All rounds already generated. No new matches to create.' });
                }
            } else if (existingStages.includes('Small Final') && existingStages.includes('Big Final')) {
                return res.status(400).json({ error: 'All rounds already generated. No new matches to create.' });
            }
            
            const newMatches = [];
            
            // Generate Semi Finals if all Quarter Finals are completed
            if (quarterFinals.length > 0 && semiFinals.length === 0 && !existingStages.includes('Semi Final')) {
                const completedQuarterFinals = quarterFinals.filter(m => m.winner_id);
                
                if (completedQuarterFinals.length === quarterFinals.length) {
                    // Get qualification ranks for dynamic seeding
                    const [qualificationRanks] = await pool.execute(
                        `SELECT climber_id, rank 
                        FROM speed_qualification_scores 
                        WHERE speed_competition_id = ? AND rank IS NOT NULL`,
                        [req.params.id]
                    );
                    
                    const rankMap = {};
                    qualificationRanks.forEach(q => {
                        rankMap[q.climber_id] = q.rank;
                    });
                    
                    const qf1 = quarterFinals.find(m => m.match_order === 1);
                    const qf2 = quarterFinals.find(m => m.match_order === 2);
                    const qf3 = quarterFinals.find(m => m.match_order === 3);
                    const qf4 = quarterFinals.find(m => m.match_order === 4);
                    
                    // Semi Final 1: Winner of QF1 vs Winner of QF2
                    // Dynamic seeding: Higher seed (lower rank number) goes to Lane A
                    if (qf1?.winner_id && qf2?.winner_id) {
                        const rank1 = rankMap[qf1.winner_id] || 999;
                        const rank2 = rankMap[qf2.winner_id] || 999;
                        
                        newMatches.push({
                            stage: 'Semi Final',
                            climber_a_id: rank1 < rank2 ? qf1.winner_id : qf2.winner_id, // Higher seed in Lane A
                            climber_b_id: rank1 < rank2 ? qf2.winner_id : qf1.winner_id, // Lower seed in Lane B
                            order: 1
                        });
                    }
                    
                    // Semi Final 2: Winner of QF3 vs Winner of QF4
                    // Dynamic seeding: Higher seed (lower rank number) goes to Lane A
                    if (qf3?.winner_id && qf4?.winner_id) {
                        const rank3 = rankMap[qf3.winner_id] || 999;
                        const rank4 = rankMap[qf4.winner_id] || 999;
                        
                        newMatches.push({
                            stage: 'Semi Final',
                            climber_a_id: rank3 < rank4 ? qf3.winner_id : qf4.winner_id, // Higher seed in Lane A
                            climber_b_id: rank3 < rank4 ? qf4.winner_id : qf3.winner_id, // Lower seed in Lane B
                            order: 2
                        });
                    }
                }
            }
            
            // Generate Small Final and Big Final if both Semi Finals are completed
            if (semiFinals.length > 0 && !smallFinal && !bigFinal) {
                const completedSemiFinals = semiFinals.filter(m => m.winner_id);
                
                if (completedSemiFinals.length === semiFinals.length) {
                    // Get qualification ranks for dynamic seeding
                    const [qualificationRanks] = await pool.execute(
                        `SELECT climber_id, rank 
                        FROM speed_qualification_scores 
                        WHERE speed_competition_id = ? AND rank IS NOT NULL`,
                        [req.params.id]
                    );
                    
                    const rankMap = {};
                    qualificationRanks.forEach(q => {
                        rankMap[q.climber_id] = q.rank;
                    });
                    
                    const semiFinal1 = semiFinals.find(m => m.match_order === 1);
                    const semiFinal2 = semiFinals.find(m => m.match_order === 2);
                    
                    if (semiFinal1 && semiFinal2) {
                        // Small Final: Loser of SF1 vs Loser of SF2 (for 3rd place)
                        const loserSF1 = semiFinal1.winner_id === semiFinal1.climber_a_id ? semiFinal1.climber_b_id : semiFinal1.climber_a_id;
                        const loserSF2 = semiFinal2.winner_id === semiFinal2.climber_a_id ? semiFinal2.climber_b_id : semiFinal2.climber_a_id;
                        
                        // Dynamic seeding: Higher seed (lower rank number) goes to Lane A
                        if (loserSF1 && loserSF2) {
                            const rankLoser1 = rankMap[loserSF1] || 999;
                            const rankLoser2 = rankMap[loserSF2] || 999;
                            
                            newMatches.push({
                                stage: 'Small Final',
                                climber_a_id: rankLoser1 < rankLoser2 ? loserSF1 : loserSF2, // Higher seed in Lane A
                                climber_b_id: rankLoser1 < rankLoser2 ? loserSF2 : loserSF1, // Lower seed in Lane B
                                order: 1
                            });
                        }
                        
                        // Big Final: Winner of SF1 vs Winner of SF2 (for 1st place)
                        // Dynamic seeding: Higher seed (lower rank number) goes to Lane A
                        if (semiFinal1.winner_id && semiFinal2.winner_id) {
                            const rankWinner1 = rankMap[semiFinal1.winner_id] || 999;
                            const rankWinner2 = rankMap[semiFinal2.winner_id] || 999;
                            
                            newMatches.push({
                                stage: 'Big Final',
                                climber_a_id: rankWinner1 < rankWinner2 ? semiFinal1.winner_id : semiFinal2.winner_id, // Higher seed in Lane A
                                climber_b_id: rankWinner1 < rankWinner2 ? semiFinal2.winner_id : semiFinal1.winner_id, // Lower seed in Lane B
                                order: 1
                            });
                        }
                    }
                }
            }
            
            if (newMatches.length === 0) {
                // Provide more specific error message
                let errorMessage = 'No new matches to generate. ';
                
                if (quarterFinals.length > 0 && semiFinals.length === 0) {
                    const completedQF = quarterFinals.filter(m => m.winner_id).length;
                    errorMessage += `Complete Quarter Final first (${completedQF}/${quarterFinals.length} matches completed).`;
                } else if (semiFinals.length > 0 && !smallFinal && !bigFinal) {
                    const completedSF = semiFinals.filter(m => m.winner_id).length;
                    errorMessage += `Complete Semi Final first (${completedSF}/${semiFinals.length} matches completed).`;
                } else if (smallFinal && bigFinal) {
                    errorMessage += 'All rounds already generated.';
                } else {
                    errorMessage += 'Complete current round first.';
                }
                
                return res.status(400).json({ error: errorMessage });
            }
            
            // Use transaction to ensure all-or-nothing match generation
            const result = await withTransaction(pool, async (connection) => {
                // Insert new matches within transaction
                const insertedMatches = [];
                for (const match of newMatches) {
                    const [result] = await connection.execute(
                        `INSERT INTO speed_finals_matches 
                        (speed_competition_id, stage, climber_a_id, climber_b_id, match_order)
                        VALUES (?, ?, ?, ?, ?)`,
                        [req.params.id, match.stage, match.climber_a_id, match.climber_b_id, match.order]
                    );
                    
                    const [newMatch] = await connection.execute(
                        `SELECT 
                            m.*,
                            ca.name as climber_a_name,
                            ca.bib_number as climber_a_bib,
                            ca.team as climber_a_team,
                            cb.name as climber_b_name,
                            cb.bib_number as climber_b_bib,
                            cb.team as climber_b_team
                        FROM speed_finals_matches m
                        JOIN speed_climbers ca ON m.climber_a_id = ca.id
                        LEFT JOIN speed_climbers cb ON m.climber_b_id = cb.id
                        WHERE m.id = ?`,
                        [result.insertId]
                    );
                    
                    if (newMatch.length === 0) {
                        throw new Error('Failed to retrieve created match');
                    }
                    insertedMatches.push(newMatch[0]);
                }
                
                return insertedMatches;
            });
            
            // Emit WebSocket event (only after successful transaction)
            io.emit('speed-finals-updated', {
                speed_competition_id: parseInt(req.params.id),
                action: 'next_round_generated'
            });
            await flushRealtimeEvents();
            
            res.json({
                success: true,
                message: `Generated ${newMatches.length} new match(es)`,
                matches: result
            });
        } catch (error) {
            console.error('[API] Error generating next round:', error);
            res.status(500).json({ error: 'Failed to generate next round: ' + error.message });
        }
    });

    // Delete speed competition (Admin only)
    app.delete('/api/speed-competitions/:id', requireAuth, async (req, res) => {
        try {
            const [result] = await pool.execute('DELETE FROM speed_competitions WHERE id = ?', [req.params.id]);
            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Speed competition not found' });
            }
            res.json({ message: 'Speed competition deleted successfully' });
        } catch (error) {
            console.error('[API] Error deleting speed competition:', error);
            const errorMessage = error.sqlMessage || error.message || 'Failed to delete speed competition';
            // Check if it's a foreign key constraint error
            if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.errno === 1451) {
                return res.status(400).json({ 
                    error: 'Cannot delete speed competition: There are related records (climbers, scores, etc.) that must be deleted first',
                    details: errorMessage
                });
            }
            res.status(500).json({ 
                error: errorMessage,
                details: process.env.NODE_ENV === 'development' ? {
                    message: error.message,
                    sqlMessage: error.sqlMessage,
                    code: error.code
                } : undefined
            });
        }
    });

    // Update speed climber (Admin only)
    app.put('/api/speed-climbers/:id', requireAuth, async (req, res) => {
        try {
            const { name, bib_number, team } = req.body;

            const [result] = await pool.execute(
                'UPDATE speed_climbers SET name = ?, bib_number = ?, team = ? WHERE id = ?',
                [name, parseInt(bib_number), team || '', req.params.id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Speed climber not found' });
            }

            const [climbers] = await pool.execute('SELECT * FROM speed_climbers WHERE id = ?', [req.params.id]);
            if (climbers.length === 0) {
                return res.status(404).json({ error: 'Speed climber not found' });
            }
            res.json(climbers[0]);
        } catch (error) {
            console.error('[API] Error updating speed climber:', error);
            res.status(500).json({ error: 'Failed to update speed climber' });
        }
    });

    // Delete speed climber (Admin only)
    app.delete('/api/speed-climbers/:id', requireAuth, async (req, res) => {
        try {
            const [result] = await pool.execute('DELETE FROM speed_climbers WHERE id = ?', [req.params.id]);
            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Speed climber not found' });
            }
            res.json({ message: 'Speed climber deleted successfully' });
        } catch (error) {
            console.error('[API] Error deleting speed climber:', error);
            res.status(500).json({ error: 'Failed to delete speed climber' });
        }
    });

    // Helper function untuk serve HTML file dengan error handling
    function serveHtmlFile(req, res, filename) {
        const filePath = path.join(__dirname, 'public', filename);
        console.log(`[ROUTE] ${req.path} requested`);
        console.log(`[DEBUG] __dirname: ${__dirname}`);
        console.log(`[DEBUG] filePath: ${filePath}`);
        console.log(`[DEBUG] File exists: ${fs.existsSync(filePath)}`);
        
        if (!fs.existsSync(filePath)) {
            console.error(`[ERROR] File not found: ${filePath}`);
            const publicDir = path.join(__dirname, 'public');
            console.error(`[DEBUG] Public dir: ${publicDir}, exists: ${fs.existsSync(publicDir)}`);
            if (fs.existsSync(publicDir)) {
                try {
                    const files = fs.readdirSync(publicDir);
                    console.error(`[DEBUG] Files in public: ${files.join(', ')}`);
                } catch (e) {
                    console.error(`[DEBUG] Cannot read public dir: ${e.message}`);
                }
            }
            return res.status(404).send(`File not found: ${filename}`);
        }
        
        // Set Content-Type explicitly
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        // Disable caching for HTML files to ensure fresh content
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        
        res.sendFile(filePath, (err) => {
            if (err) {
                console.error(`[ERROR] Failed to send ${filename}:`, err);
                res.status(500).send(`Error loading file: ${err.message}`);
            } else {
                console.log(`[SUCCESS] ${filename} sent successfully`);
            }
        });
    }

    // ============================================
    // ROUTING: Landing Page (React) & Timer System
    // ============================================

    // Serve React build untuk root dan semua routes React (SPA)
    // React Router akan handle client-side routing
    app.get('/', (req, res) => {
        const reactIndexPath = path.join(__dirname, 'public', 'react-build', 'index.html');
        if (fs.existsSync(reactIndexPath)) {
            // Disable caching untuk React index.html agar selalu fresh
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
            res.sendFile(reactIndexPath);
        } else {
            // Fallback jika React build belum ada
            res.send(`
                <html>
                    <head><title>FPTI Karanganyar</title></head>
                    <body>
                        <h1>FPTI Karanganyar</h1>
                        <p>React build belum tersedia. Silakan jalankan: cd client && npm install && npm run build</p>
                        <p><a href="/timersistem">Akses Timer Sistem</a></p>
                    </body>
                </html>
            `);
        }
    });

    // Timer System Routes - semua di bawah /timersistem
    app.get('/timersistem', (req, res) => {
        serveHtmlFile(req, res, 'index.html');
    });

    app.get('/timersistem/index.html', (req, res) => {
        serveHtmlFile(req, res, 'index.html');
    });

    app.get('/timersistem/admin.html', (req, res) => {
        serveHtmlFile(req, res, 'admin.html');
    });

    app.get('/timersistem/display.html', (req, res) => {
        serveHtmlFile(req, res, 'display.html');
    });

    app.get('/timersistem/boulder-admin.html', (req, res) => {
        serveHtmlFile(req, res, 'boulder-admin.html');
    });

    app.get('/timersistem/boulder-display.html', (req, res) => {
        serveHtmlFile(req, res, 'boulder-display.html');
    });

    // Admin Login Route
    app.get('/admin-login', (req, res) => {
        serveHtmlFile(req, res, 'admin-login.html');
    });

    app.get('/admin-login.html', (req, res) => {
        serveHtmlFile(req, res, 'admin-login.html');
    });

    // Admin Dashboard Route (Protected)
    app.get('/admin-dashboard', (req, res, next) => {
        if (!req.session || !req.session.userId) {
            return res.redirect('/admin-login');
        }
        serveHtmlFile(req, res, 'admin-dashboard.html');
    });

    app.get('/admin-dashboard.html', (req, res) => {
        if (!req.session || !req.session.userId) {
            return res.redirect('/admin-login');
        }
        serveHtmlFile(req, res, 'admin-dashboard.html');
    });

    // Judge Interface Route (Protected)
    app.get('/judge-interface', (req, res, next) => {
        if (!req.session || !req.session.userId) {
            return res.redirect('/admin-login');
        }
        serveHtmlFile(req, res, 'judge-interface.html');
    });

    app.get('/judge-interface.html', (req, res) => {
        if (!req.session || !req.session.userId) {
            return res.redirect('/admin-login');
        }
        serveHtmlFile(req, res, 'judge-interface.html');
    });

    // Backward compatibility - redirect old routes ke /timersistem
    app.get('/admin.html', (req, res) => {
        res.redirect('/timersistem/admin.html');
    });

    app.get('/display.html', (req, res) => {
        res.redirect('/timersistem/display.html');
    });

    app.get('/boulder-admin.html', (req, res) => {
        res.redirect('/timersistem/boulder-admin.html');
    });

    app.get('/boulder-display.html', (req, res) => {
        res.redirect('/timersistem/boulder-display.html');
    });

    // Sitemap.xml route - HARUS SEBELUM static middleware
    app.get('/sitemap.xml', async (req, res) => {
        console.log('[SITEMAP] Request received for /sitemap.xml');
        try {
            const sitemap = new SitemapStream({
                hostname: 'https://fptikaranganyar.my.id'
            });

            // React Routes (Landing Page & Pages)
            sitemap.write({ url: '/', changefreq: 'weekly', priority: 1.0 });
            sitemap.write({ url: '/tentang', changefreq: 'monthly', priority: 0.8 });
            sitemap.write({ url: '/atlet', changefreq: 'weekly', priority: 0.8 });
            sitemap.write({ url: '/jadwal', changefreq: 'weekly', priority: 0.8 });
            sitemap.write({ url: '/berita', changefreq: 'weekly', priority: 0.8 });
            sitemap.write({ url: '/kontak', changefreq: 'monthly', priority: 0.7 });

            // Timer System Routes
            sitemap.write({ url: '/timersistem', changefreq: 'monthly', priority: 0.6 });
            sitemap.write({ url: '/timersistem/admin.html', changefreq: 'monthly', priority: 0.5 });
            sitemap.write({ url: '/timersistem/display.html', changefreq: 'monthly', priority: 0.5 });
            sitemap.write({ url: '/timersistem/boulder-admin.html', changefreq: 'monthly', priority: 0.5 });
            sitemap.write({ url: '/timersistem/boulder-display.html', changefreq: 'monthly', priority: 0.5 });

            sitemap.end();

            const xml = await streamToPromise(sitemap);
            res.header('Content-Type', 'application/xml');
            console.log('[SITEMAP] Sitemap generated successfully');
            res.send(xml);
        } catch (e) {
            console.error('[ERROR] Error membuat sitemap:', e);
            res.status(500).send('Error membuat sitemap');
        }
    });

    // Robots.txt route - HARUS SEBELUM static middleware
    app.get('/robots.txt', (req, res) => {
        console.log('[ROBOTS] Request received for /robots.txt');
        const robotsTxt = `User-agent: *
    Allow: /

    Sitemap: https://fptikaranganyar.my.id/sitemap.xml
    `;
        res.type('text/plain');
        res.send(robotsTxt);
    });

    // Static image routes - Ensure logo and images are accessible
    app.get('/logo.jpeg', (req, res) => {
        const logoPath = path.join(__dirname, 'public', 'logo.jpeg');
        if (fs.existsSync(logoPath)) {
            res.type('image/jpeg');
            res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
            res.sendFile(logoPath);
        } else {
            res.status(404).send('Logo not found');
        }
    });

    app.get('/beranda.jpeg', (req, res) => {
        const berandaPath = path.join(__dirname, 'public', 'beranda.jpeg');
        if (fs.existsSync(berandaPath)) {
            res.type('image/jpeg');
            res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
            res.sendFile(berandaPath);
        } else {
            res.status(404).send('Image not found');
        }
    });

    app.get('/simwall.jpg', (req, res) => {
        const simwallPath = path.join(__dirname, 'public', 'simwall.jpg');
        if (fs.existsSync(simwallPath)) {
            res.type('image/jpeg');
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
            res.sendFile(simwallPath);
        } else {
            res.status(404).send('Image not found');
        }
    });

    // Favicon route - Ensure favicon is accessible
    app.get('/favicon.ico', (req, res) => {
        const faviconPath = path.join(__dirname, 'public', 'favicon.ico');
        if (fs.existsSync(faviconPath)) {
            res.type('image/x-icon');
            res.sendFile(faviconPath);
        } else {
            // Fallback to logo.jpeg if favicon.ico doesn't exist
            const logoPath = path.join(__dirname, 'public', 'logo.jpeg');
            if (fs.existsSync(logoPath)) {
                res.type('image/jpeg');
                res.sendFile(logoPath);
            } else {
                res.status(404).send('Favicon not found');
            }
        }
    });

    // Site manifest route
    app.get('/site.webmanifest', (req, res) => {
        const manifestPath = path.join(__dirname, 'public', 'site.webmanifest');
        if (fs.existsSync(manifestPath)) {
            res.type('application/manifest+json');
            res.sendFile(manifestPath);
        } else {
            res.status(404).send('Manifest not found');
        }
    });

    // ============================================
    // BROADCAST CONTROL & SPONSOR API
    // ============================================
    let stageState = {
        activeCategory: 'speed', // 'speed' | 'boulder'
        competitionId: null,
        speedRound: 'qualification', // 'qualification' | 'finals'
        layoutMode: 'frame-leaderboard', // 'single' | 'frame-leaderboard' | 'observation' | 'split-2' | 'split-3' | 'split-4' | 'pip-leaderboard'
        splitRoutes: [1, 2, 3, 4],
        boulderFormat: 'rotation-single', // 'rotation-single' (Final bergantian) | 'concurrent' (Multi-wall serentak)
        boulderFocusMode: 'route', // 'route' | 'climber'
        boulderFocusRoute: 1,
        boulderFocusClimberId: null,
        boulderRotation: {
            roundPhase: 'climbing', // 'observation' | 'climbing' | 'changeover' | 'hold' | 'official'
            routeAssignments: { 1: null, 2: null, 3: null, 4: null }
        },
        branding: {
            kicker: 'Sirkuit',
            eventTitle: 'Panjat Tebing',
            eventSubtitle: 'Solo Raya 2026',
            channelName: 'Solo Raya Climbing',
            categoryBanner: '',
            roundBadge: '',
            headerLogos: ['/logo.jpeg']
        },
        layers: {
            headerBar: { visible: true },
            lowerThird: { visible: true },
            athleteIntro: { visible: false },
            timer: { visible: true, position: 'top-right' },
            leaderboard: { visible: false },
            startList: { visible: false, title: 'OFFICIAL START LIST', routeFilter: 0 },
            podium: { visible: false, title: 'OFFICIAL PODIUM', subtitle: 'JUARA KEJUARAAN RESMI' },
            splitHud: { visible: false, maskEmptySlots: true },
            sponsorBug: { visible: true, position: 'top-left', rotationSeconds: 18, pinnedSponsorId: null },
            sponsorShowcase: {
                visible: false,
                mode: 'slate', // 'slate' | 'strip' | 'partner-loop'
                heading: 'DIDUKUNG OLEH SPONSOR & MITRA RESMI',
                subheading: 'Terima kasih atas dukungan penuh bagi panjat tebing Indonesia',
                columns: 3,
                rotateSeconds: 8,
                accent: 'cobalt', // 'cobalt' | 'dark' | 'light'
                showQrNote: '',
                autoCycle: true
            },
            introSlate: {
                visible: false,
                durationSec: 12,
                theme: 'cobalt-rush', // 'cobalt-rush' | 'championship-gold' | 'midnight-neon' | 'clean-studio'
                eyebrow: 'SIRKUIT PANJAT TEBING',
                headline: 'SOLO RAYA 2026',
                subheadline: 'GRAND FINAL — BOULDER & SPEED CHAMPIONSHIP',
                venue: 'FPTI KARANGANYAR • JAWA TENGAH',
                dateLabel: 'LIVE STREAMING RESMI',
                ctaBadge: 'PERTANDINGAN SEGERA DIMULAI',
                showLogos: true,
                showSponsors: true
            },
            ticker: { visible: false, text: 'SIRKUIT PANJAT TEBING SOLO RAYA 2026 — LIVE STREAMING RESMI', showSponsors: true },
            bumper: { visible: false, title: 'SEGERA DIMULAI', subtitle: 'Sirkuit Panjat Tebing Solo Raya 2026', countdownEndTime: null, showSponsors: true },
            replay: { active: false, mode: 'replay', label: 'REPLAY', sublabel: '', metricLabel: '', speedLabel: 'SLOW-MO', savedPath: '', clipTimestamp: null, durationSec: 0, recapCurrent: 0, recapTotal: 0 },
            bgm: {
                playing: false,
                trackId: 'summit-horizon',
                title: 'Summit Horizon',
                artist: 'FPTI Broadcast Audio',
                volume: 0.35,
                customUrl: '',
                showNowPlaying: true,
                periodicSec: 45,
                announceNonce: 0
            },
            camera: {
                enabled: false,
                deviceId: '',
                deviceLabel: '',
                cam2DeviceId: '',
                cam2Label: '',
                streamUrl: '',
                mirror: false
            }
        },
        stinger: {
            nonce: 0,
            style: 'diagonal-wipe', // 'diagonal-wipe' | 'shutter-split' | 'peak-reveal' | 'kinetic-slam'
            label: 'SIRKUIT PANJAT TEBING SOLO RAYA 2026',
            sublabel: 'LIVE BROADCAST',
            accent: 'cobalt', // 'cobalt' | 'crimson' | 'gold' | 'emerald'
            speed: 'normal', // 'fast' | 'normal' | 'cinematic'
            autoOnLayout: true,
            mode: 'wipe'
        },
        obsSettings: {
            host: 'ws://127.0.0.1:4455',
            liveScene: 'Live',
            split2Scene: 'Boulder 2-Split',
            split4Scene: 'Boulder 4-Split',
            replayScene: 'Instant Replay',
            replayInputName: 'Replay Media',
            autoClipOnTop: false,
            autoClipOnSpeedFinish: false
        }
    };

    const pendingDbWrites = new Set();

    function persistSettingToDb(key, obj) {
        const task = pool.execute(
            `INSERT INTO broadcast_settings (setting_key, setting_value)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
            [key, JSON.stringify(obj)]
        ).catch((err) => console.warn(`[DB] Failed persisting ${key}:`, err.message));
        pendingDbWrites.add(task);
        task.finally(() => pendingDbWrites.delete(task));
        return task;
    }

    async function flushPendingSideEffects() {
        if (pendingDbWrites.size > 0) {
            await Promise.allSettled([...pendingDbWrites]);
        }
        await flushRealtimeEvents();
    }

    function persistBrandingToDb(branding) {
        persistSettingToDb('branding', branding);
    }

    function mergeBroadcastState(patch) {
        if (!patch || typeof patch !== 'object') return stageState;
        const next = { ...stageState };
        const scalarKeys = [
            'activeCategory', 'competitionId', 'speedRound', 'layoutMode',
            'boulderFormat', 'boulderFocusMode', 'boulderFocusRoute', 'boulderFocusClimberId'
        ];
        for (const key of scalarKeys) {
            if (patch[key] !== undefined) next[key] = patch[key];
        }
        if (Array.isArray(patch.splitRoutes) && patch.splitRoutes.length > 0) {
            next.splitRoutes = patch.splitRoutes.slice(0, 4).map(r => Math.max(1, parseInt(r, 10) || 1));
        }
        if (patch.boulderRotation && typeof patch.boulderRotation === 'object') {
            next.boulderRotation = {
                ...stageState.boulderRotation,
                ...patch.boulderRotation,
                routeAssignments: {
                    ...(stageState.boulderRotation?.routeAssignments || { 1: null, 2: null, 3: null, 4: null }),
                    ...(patch.boulderRotation.routeAssignments || {})
                }
            };
        }
        if (patch.branding && typeof patch.branding === 'object') {
            const mergedBranding = { ...stageState.branding, ...patch.branding };
            if (Array.isArray(patch.branding.headerLogos)) {
                mergedBranding.headerLogos = patch.branding.headerLogos
                    .filter((u) => typeof u === 'string' && u.trim())
                    .slice(0, 4);
            }
            next.branding = mergedBranding;
            if (!patch.skipPresetPersist) persistBrandingToDb(mergedBranding);
        }
        if (patch.layers && typeof patch.layers === 'object') {
            next.layers = { ...stageState.layers };
            for (const layerKey of Object.keys(stageState.layers)) {
                if (patch.layers[layerKey] && typeof patch.layers[layerKey] === 'object') {
                    next.layers[layerKey] = {
                        ...stageState.layers[layerKey],
                        ...patch.layers[layerKey]
                    };
                }
            }
        }
        if (patch.stinger && typeof patch.stinger === 'object') {
            next.stinger = { ...stageState.stinger, ...patch.stinger };
        }
        if (patch._triggerStinger && typeof patch._triggerStinger === 'object') {
            const st = patch._triggerStinger;
            next.stinger = {
                ...next.stinger,
                nonce: (next.stinger?.nonce || 0) + 1,
                clientId: st.clientId || null,
                style: st.style || next.stinger?.style || 'diagonal-wipe',
                label: st.label || next.stinger?.label,
                sublabel: st.sublabel ?? next.stinger?.sublabel,
                accent: st.accent || next.stinger?.accent,
                speed: st.speed || next.stinger?.speed || 'normal',
                mode: st.mode || next.stinger?.mode || 'wipe'
            };
        }
        if (patch.obsSettings && typeof patch.obsSettings === 'object') {
            next.obsSettings = { ...stageState.obsSettings, ...patch.obsSettings };
        }
        stageState = next;
        if (
            !patch.skipPresetPersist &&
            (patch.layers?.introSlate || patch.layers?.sponsorShowcase || patch.stinger || patch.boulderFormat)
        ) {
            const { nonce: _omitNonce, ...stingerPrefs } = next.stinger || {};
            const { visible: _omitIntroVis, ...introPrefs } = next.layers?.introSlate || {};
            const { visible: _omitSponsorVis, ...sponsorPrefs } = next.layers?.sponsorShowcase || {};
            persistSettingToDb('presets', {
                boulderFormat: next.boulderFormat,
                stinger: stingerPrefs,
                layers: { introSlate: introPrefs, sponsorShowcase: sponsorPrefs }
            });
        }
        return stageState;
    }

    function broadcastStageState() {
        persistSettingToDb('stage_state', stageState);
        io.emit('broadcast-state', stageState);
        return flushPendingSideEffects();
    }

    app.get('/api/health', async (req, res) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        try {
            await ensureInitialized();
            await pool.execute('SELECT 1 AS ok');
            res.json({
                ok: true,
                db: isPostgres ? 'postgres' : 'mysql',
                realtimeEnabled: isSupabaseRealtimeEnabled(),
                storage: useSupabaseStorage ? 'supabase' : 'local',
                vercel: IS_VERCEL
            });
        } catch (err) {
            res.status(500).json({ ok: false, error: err.message });
        }
    });

    app.get('/api/config/realtime', (req, res) => {
        res.json({
            realtimeEnabled: isSupabaseRealtimeEnabled(),
            supabaseUrl: supabaseUrl || '',
            supabaseAnonKey: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
        });
    });

    app.get('/api/broadcast/state', async (req, res) => {
        await ensureInitialized();
        if (IS_VERCEL) await hydrateStageAndBoulderFromDb();
        res.json(stageState);
    });

    app.post('/api/broadcast/state', requireAuth, async (req, res) => {
        await ensureInitialized();
        if (IS_VERCEL) await hydrateStageAndBoulderFromDb(true);
        const updated = mergeBroadcastState(req.body);
        await broadcastStageState();
        res.json(updated);
    });

    app.get('/api/timer/boulder/state', async (req, res) => {
        await ensureInitialized();
        if (IS_VERCEL) await hydrateStageAndBoulderFromDb();
        res.json(getComputedBoulderState());
    });

    app.post('/api/broadcast/action', async (req, res) => {
        try {
            await ensureInitialized();
            if (IS_VERCEL) await hydrateStageAndBoulderFromDb(true);
            const { event, payload = {} } = req.body || {};
            if (!event) return res.status(400).json({ error: 'event is required' });

            // Protect admin broadcast/timer mutations in production serverless; keep open only if session exists or read/ping
            const publicEvents = [];
            if (!publicEvents.includes(event) && (!req.session || !req.session.userId)) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            if (event === 'broadcast:update') {
                mergeBroadcastState(payload);
                await broadcastStageState();
                return res.json({ ok: true, state: stageState });
            }
            if (event === 'broadcast:toggle-layer') {
                if (payload?.layer && stageState.layers[payload.layer]) {
                    const currentLayer = stageState.layers[payload.layer];
                    const nextVisible = payload.visible !== undefined ? Boolean(payload.visible) : !currentLayer.visible;
                    mergeBroadcastState({ layers: { [payload.layer]: { visible: nextVisible } } });
                    await broadcastStageState();
                }
                return res.json({ ok: true, state: stageState });
            }
            if (event === 'broadcast:trigger-stinger') {
                mergeBroadcastState({
                    stinger: {
                        nonce: (stageState.stinger?.nonce || 0) + 1,
                        style: payload.style || stageState.stinger.style || 'diagonal-wipe',
                        label: payload.label || stageState.stinger.label,
                        sublabel: payload.sublabel ?? stageState.stinger.sublabel,
                        accent: payload.accent || stageState.stinger.accent,
                        speed: payload.speed || stageState.stinger.speed || 'normal',
                        mode: payload.mode || stageState.stinger.mode
                    }
                });
                await publishRealtimeEvent('/', 'broadcast:stinger', stageState.stinger);
                await broadcastStageState();
                return res.json({ ok: true, stinger: stageState.stinger });
            }
            if (event === 'broadcast:trigger-replay') {
                mergeBroadcastState({
                    layers: {
                        replay: {
                            active: payload.active !== undefined ? Boolean(payload.active) : !stageState.layers.replay.active,
                            mode: payload.mode || stageState.layers.replay.mode || 'replay',
                            label: payload.label || (payload.mode === 'highlight' ? 'HIGHLIGHT' : 'REPLAY'),
                            sublabel: payload.sublabel ?? stageState.layers.replay.sublabel,
                            metricLabel: payload.metricLabel ?? '',
                            speedLabel: payload.speedLabel || 'SLOW-MO',
                            savedPath: payload.savedPath ?? stageState.layers.replay.savedPath,
                            clipTimestamp: payload.clipTimestamp || Date.now(),
                            recapCurrent: payload.recapCurrent || 0,
                            recapTotal: payload.recapTotal || 0
                        }
                    }
                });
                await broadcastStageState();
                return res.json({ ok: true, state: stageState });
            }
            if (event === 'broadcast:flash-event') {
                const enriched = { ...(payload || {}), timestamp: payload?.timestamp || Date.now() };
                await publishRealtimeEvent('/', 'broadcast:flash-event', enriched);
                return res.json({ ok: true });
            }
            if (event === 'broadcast:timer-preset') {
                const nextTimer = applyBoulderTimerCommand(payload);
                await flushPendingSideEffects();
                return res.json({ ok: true, timer: nextTimer, state: stageState });
            }
            if (event.startsWith('boulder:')) {
                const cmd = event.slice('boulder:'.length);
                const nextTimer = applyBoulderTimerCommand({ action: cmd, config: payload });
                await flushPendingSideEffects();
                return res.json({ ok: true, timer: nextTimer });
            }

            return res.status(400).json({ error: `Unsupported action event: ${event}` });
        } catch (error) {
            logError(error, 'Broadcast action');
            res.status(500).json({ error: 'Failed executing broadcast action' });
        }
    });

    app.get('/api/broadcast/sponsors', async (req, res) => {
        try {
            await ensureInitialized();
            const activeOnly = req.query.active === 'true';
            const sql = activeOnly
                ? 'SELECT * FROM broadcast_sponsors WHERE is_active = TRUE ORDER BY display_order ASC, id ASC'
                : 'SELECT * FROM broadcast_sponsors ORDER BY display_order ASC, id ASC';
            const [rows] = await pool.execute(sql);
            res.json(rows);
        } catch (error) {
            logError(error, 'Fetch broadcast sponsors');
            res.status(500).json({ error: 'Failed to fetch sponsors' });
        }
    });

    app.post('/api/broadcast/sponsors', requireAuth, upload.single('logo'), async (req, res) => {
        try {
            const name = (req.body.name || '').trim();
            if (!name) {
                return res.status(400).json({ error: 'Sponsor name is required' });
            }

            let logoUrl = (req.body.logo_url || '').trim();
            if (req.file) {
                logoUrl = await saveUploadedImage(req.file, uploadsDir);
            }
            if (!logoUrl) {
                return res.status(400).json({ error: 'Sponsor logo image or logo_url is required' });
            }

            const tagline = req.body.tagline ? String(req.body.tagline).trim().slice(0, 255) : null;
            const placement = ['bug', 'ticker', 'bumper', 'all'].includes(req.body.placement) ? req.body.placement : 'all';
            const tier = ['title', 'official', 'partner'].includes(req.body.tier) ? req.body.tier : 'partner';
            const displayOrder = parseInt(req.body.display_order, 10) || 0;
            const isActive = !(req.body.is_active === 'false' || req.body.is_active === false || req.body.is_active === '0');

            const [result] = await pool.execute(
                `INSERT INTO broadcast_sponsors (name, tagline, logo_url, placement, tier, display_order, is_active)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [name, tagline, logoUrl, placement, tier, displayOrder, isActive]
            );
            const [rows] = await pool.execute('SELECT * FROM broadcast_sponsors WHERE id = ?', [result.insertId]);
            io.emit('broadcast-sponsors-updated', { action: 'created', id: result.insertId });
            await flushRealtimeEvents();
            res.status(201).json(rows[0]);
        } catch (error) {
            logError(error, 'Create broadcast sponsor');
            res.status(500).json({ error: 'Failed to create sponsor' });
        }
    });

    app.put('/api/broadcast/sponsors/:id', requireAuth, upload.single('logo'), async (req, res) => {
        try {
            const id = parseInt(req.params.id, 10);
            if (!id) return res.status(400).json({ error: 'Invalid sponsor ID' });

            const [existingRows] = await pool.execute('SELECT * FROM broadcast_sponsors WHERE id = ?', [id]);
            if (existingRows.length === 0) {
                return res.status(404).json({ error: 'Sponsor not found' });
            }
            const existing = existingRows[0];

            const name = req.body.name !== undefined ? String(req.body.name).trim() : existing.name;
            if (!name) return res.status(400).json({ error: 'Sponsor name is required' });

            let logoUrl = existing.logo_url;
            if (req.file) {
                if (existing.logo_url) {
                    await deleteStoredFile(existing.logo_url, path.join(__dirname, 'public'));
                }
                logoUrl = await saveUploadedImage(req.file, uploadsDir);
            } else if (req.body.logo_url !== undefined && String(req.body.logo_url).trim()) {
                logoUrl = String(req.body.logo_url).trim();
            }

            const tagline = req.body.tagline !== undefined
                ? (String(req.body.tagline).trim() || null)
                : existing.tagline;
            const placement = req.body.placement && ['bug', 'ticker', 'bumper', 'all'].includes(req.body.placement)
                ? req.body.placement
                : existing.placement;
            const tier = req.body.tier && ['title', 'official', 'partner'].includes(req.body.tier)
                ? req.body.tier
                : existing.tier;
            const displayOrder = req.body.display_order !== undefined
                ? (parseInt(req.body.display_order, 10) || 0)
                : existing.display_order;
            const isActive = req.body.is_active !== undefined
                ? !(req.body.is_active === 'false' || req.body.is_active === false || req.body.is_active === '0' || req.body.is_active === 0)
                : Boolean(existing.is_active);

            await pool.execute(
                `UPDATE broadcast_sponsors
                 SET name = ?, tagline = ?, logo_url = ?, placement = ?, tier = ?, display_order = ?, is_active = ?
                 WHERE id = ?`,
                [name, tagline, logoUrl, placement, tier, displayOrder, isActive, id]
            );
            const [rows] = await pool.execute('SELECT * FROM broadcast_sponsors WHERE id = ?', [id]);
            io.emit('broadcast-sponsors-updated', { action: 'updated', id });
            await flushRealtimeEvents();
            res.json(rows[0]);
        } catch (error) {
            logError(error, 'Update broadcast sponsor');
            res.status(500).json({ error: 'Failed to update sponsor' });
        }
    });

    app.delete('/api/broadcast/sponsors/:id', requireAuth, async (req, res) => {
        try {
            const id = parseInt(req.params.id, 10);
            if (!id) return res.status(400).json({ error: 'Invalid sponsor ID' });

            const [existingRows] = await pool.execute('SELECT * FROM broadcast_sponsors WHERE id = ?', [id]);
            if (existingRows.length === 0) {
                return res.status(404).json({ error: 'Sponsor not found' });
            }
            const existing = existingRows[0];

            await pool.execute('DELETE FROM broadcast_sponsors WHERE id = ?', [id]);

            if (existing.logo_url) {
                await deleteStoredFile(existing.logo_url, path.join(__dirname, 'public'));
            }

            io.emit('broadcast-sponsors-updated', { action: 'deleted', id });
            await flushRealtimeEvents();
            res.json({ message: 'Sponsor deleted' });
        } catch (error) {
            logError(error, 'Delete broadcast sponsor');
            res.status(500).json({ error: 'Failed to delete sponsor' });
        }
    });

    app.get('/api/broadcast/highlights', async (req, res) => {
        try {
            const compId = req.query.competition_id ? parseInt(req.query.competition_id, 10) : null;
            const starredOnly = req.query.starred === 'true';
            const clauses = [];
            const params = [];
            if (compId) {
                clauses.push('competition_id = ?');
                params.push(compId);
            }
            if (starredOnly) {
                clauses.push('is_starred = TRUE');
            }
            const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
            const [rows] = await pool.execute(
                `SELECT * FROM broadcast_highlights ${where} ORDER BY created_at DESC, id DESC LIMIT 100`,
                params
            );
            res.json(rows);
        } catch (error) {
            logError(error, 'Fetch broadcast highlights');
            res.status(500).json({ error: 'Failed to fetch highlights' });
        }
    });

    app.post('/api/broadcast/highlights', requireAuth, async (req, res) => {
        try {
            const clipPath = String(req.body.clip_path || '').trim();
            if (!clipPath) {
                return res.status(400).json({ error: 'clip_path is required' });
            }
            const compId = req.body.competition_id ? parseInt(req.body.competition_id, 10) : null;
            const category = String(req.body.category || 'boulder').slice(0, 30);
            const momentType = String(req.body.moment_type || 'HIGHLIGHT').toUpperCase().slice(0, 50);
            const athleteName = req.body.athlete_name ? String(req.body.athlete_name).trim().slice(0, 255) : null;
            const routeOrLane = req.body.route_or_lane ? String(req.body.route_or_lane).trim().slice(0, 50) : null;
            const metricValue = req.body.metric_value ? String(req.body.metric_value).trim().slice(0, 50) : null;
            const durationSec = Math.max(3, Math.min(60, parseInt(req.body.duration_sec, 10) || 10));
            const isStarred = req.body.is_starred === true || req.body.is_starred === 'true' || req.body.is_starred === 1;

            const [result] = await pool.execute(
                `INSERT INTO broadcast_highlights
                 (competition_id, category, moment_type, athlete_name, route_or_lane, metric_value, clip_path, duration_sec, is_starred)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [compId, category, momentType, athleteName, routeOrLane, metricValue, clipPath, durationSec, isStarred]
            );
            const [rows] = await pool.execute('SELECT * FROM broadcast_highlights WHERE id = ?', [result.insertId]);
            io.emit('broadcast-highlights-updated', { action: 'created', id: result.insertId });
            await flushRealtimeEvents();
            res.status(201).json(rows[0]);
        } catch (error) {
            logError(error, 'Create broadcast highlight');
            res.status(500).json({ error: 'Failed to save highlight clip' });
        }
    });

    app.patch('/api/broadcast/highlights/:id', requireAuth, async (req, res) => {
        try {
            const id = parseInt(req.params.id, 10);
            if (!id) return res.status(400).json({ error: 'Invalid highlight ID' });

            const [existingRows] = await pool.execute('SELECT * FROM broadcast_highlights WHERE id = ?', [id]);
            if (existingRows.length === 0) return res.status(404).json({ error: 'Highlight not found' });
            const existing = existingRows[0];

            const isStarred = req.body.is_starred !== undefined
                ? (req.body.is_starred === true || req.body.is_starred === 'true' || req.body.is_starred === 1)
                : Boolean(existing.is_starred);
            const momentType = req.body.moment_type !== undefined
                ? String(req.body.moment_type).toUpperCase().slice(0, 50)
                : existing.moment_type;
            const athleteName = req.body.athlete_name !== undefined
                ? (String(req.body.athlete_name).trim().slice(0, 255) || null)
                : existing.athlete_name;
            const routeOrLane = req.body.route_or_lane !== undefined
                ? (String(req.body.route_or_lane).trim().slice(0, 50) || null)
                : existing.route_or_lane;
            const durationSec = req.body.duration_sec !== undefined
                ? Math.max(3, Math.min(60, parseInt(req.body.duration_sec, 10) || existing.duration_sec))
                : existing.duration_sec;

            await pool.execute(
                `UPDATE broadcast_highlights
                 SET is_starred = ?, moment_type = ?, athlete_name = ?, route_or_lane = ?, duration_sec = ?
                 WHERE id = ?`,
                [isStarred, momentType, athleteName, routeOrLane, durationSec, id]
            );
            const [rows] = await pool.execute('SELECT * FROM broadcast_highlights WHERE id = ?', [id]);
            io.emit('broadcast-highlights-updated', { action: 'updated', id });
            await flushRealtimeEvents();
            res.json(rows[0]);
        } catch (error) {
            logError(error, 'Update broadcast highlight');
            res.status(500).json({ error: 'Failed to update highlight clip' });
        }
    });

    app.delete('/api/broadcast/highlights/:id', requireAuth, async (req, res) => {
        try {
            const id = parseInt(req.params.id, 10);
            if (!id) return res.status(400).json({ error: 'Invalid highlight ID' });
            await pool.execute('DELETE FROM broadcast_highlights WHERE id = ?', [id]);
            io.emit('broadcast-highlights-updated', { action: 'deleted', id });
            await flushRealtimeEvents();
            res.json({ message: 'Highlight deleted' });
        } catch (error) {
            logError(error, 'Delete broadcast highlight');
            res.status(500).json({ error: 'Failed to delete highlight clip' });
        }
    });

    // Middleware untuk skip API routes, sitemap.xml, robots.txt, favicon, dan manifest dari static serving
    // HARUS SEBELUM semua static middleware
    app.use((req, res, next) => {
        if (req.path.startsWith('/api/') || 
            req.path === '/sitemap.xml' || 
            req.path === '/robots.txt' ||
            req.path === '/favicon.ico' ||
            req.path === '/site.webmanifest') {
            console.log(`[STATIC] Skipping static serve for ${req.path}`);
            return next(); // Skip static serving, biarkan route handler yang handle
        }
        next();
    });

    // Serve React build static files (assets dari Vite build)
    const reactBuildPath = path.join(__dirname, 'public', 'react-build');
    if (fs.existsSync(reactBuildPath)) {
        app.use((req, res, next) => {
            // Skip API routes
            if (req.path.startsWith('/api/')) {
                return next();
            }
            // Skip jika file tidak ada di react-build (akan fallback ke public folder)
            next();
        }, express.static(reactBuildPath, {
            index: false, // Jangan serve index.html via static, sudah di-handle di route
            maxAge: '1y', // Cache static assets
            etag: true,
            lastModified: true,
            fallthrough: true, // Allow fallthrough ke middleware berikutnya jika file tidak ditemukan
            setHeaders: (res, filePath) => {
                if (path.basename(filePath) === 'simwall.jpg') {
                    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
                }
            }
        }));
    }

    // Serve static files dari folder public (CSS, JS, images, sounds, dll)
    // Diletakkan SETELAH explicit routes agar tidak meng-override routing HTML
    // Serve images dan static assets yang tidak ada di react-build
    app.use((req, res, next) => {
        // Skip API routes
        if (req.path.startsWith('/api/')) {
            return next();
        }
        // Skip react-build routes (sudah di-handle sebelumnya)
        if (req.path.startsWith('/react-build/')) {
            return next();
        }
        next();
    }, express.static(path.join(__dirname, 'public'), {
        index: false,
        setHeaders: (res, filePath) => {
            // Jangan serve HTML files via static middleware
            if (path.extname(filePath) === '.html') {
                return;
            }
            // Set proper cache headers untuk images
            if (path.basename(filePath) === 'simwall.jpg') {
                res.setHeader('Cache-Control', 'no-cache, must-revalidate');
            } else if (filePath.endsWith('.jpeg') || filePath.endsWith('.jpg') || filePath.endsWith('.png') || filePath.endsWith('.gif') || filePath.endsWith('.webp')) {
                res.setHeader('Cache-Control', 'public, max-age=86400, immutable'); // 1 hari untuk images
            }
        }
    }));

    // Fallback untuk React Router - semua routes yang bukan timer system
    // harus di-handle oleh React (untuk client-side routing)
    // Special route for news detail page with meta tags for social media crawlers
app.get('/berita/:id', async (req, res, next) => {
    console.log(`[Server] ===== Route /berita/:id triggered =====`);
    console.log(`[Server] Request path: ${req.path}`);
    console.log(`[Server] News ID: ${req.params.id}`);
    
    try {
        const newsId = req.params.id;
        const [news] = await pool.execute('SELECT * FROM news WHERE id = ?', [newsId]);
        
        console.log(`[Server] News found: ${news.length > 0 ? 'YES' : 'NO'}`);
            
            if (news.length === 0) {
                return next(); // Let React handle 404
            }
            
            const article = news[0];
            const baseUrl = 'https://fptikaranganyar.my.id';
            const articleUrl = `${baseUrl}/berita/${article.id}`;
            
            // Build image URL
            let imageUrl = `${baseUrl}/logo.jpeg`; // Default fallback
            if (article.image) {
                if (article.image.startsWith('http://') || article.image.startsWith('https://')) {
                    imageUrl = article.image;
                } else if (article.image.startsWith('/')) {
                    imageUrl = `${baseUrl}${article.image}`;
                } else {
                    imageUrl = `${baseUrl}/uploads/${article.image}`;
                }
            }
            
            // Strip HTML from description
            const description = article.description
                ? article.description.replace(/<[^>]*>/g, '').substring(0, 200) + '...'
                : 'Berita dari FPTI Karanganyar';
            
            // Escape HTML entities
            const escapeHtml = (text) => {
                if (!text) return '';
                return String(text)
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;')
                    .replace(/'/g, '&#039;');
            };
            
            // Check if request is from a social media crawler
            const userAgent = req.get('user-agent') || '';
            const isCrawler = /facebookexternalhit|Twitterbot|LinkedInBot|WhatsApp|Slackbot|SkypeUriPreview|Applebot|Googlebot|bingbot|facebook|twitter|linkedin|telegram|whatsapp|line|viber|discord/i.test(userAgent);
            
            // Read React index.html
            const reactIndexPath = path.join(__dirname, 'public', 'react-build', 'index.html');
            
            // ALWAYS inject meta tags for /berita/:id to ensure social media preview works
            // This works for both crawlers and regular users (React will take over after load)
            if (fs.existsSync(reactIndexPath)) {
                let html = fs.readFileSync(reactIndexPath, 'utf8');
                
                // Log for debugging
                console.log(`[Server] ===== Injecting meta tags for /berita/${newsId} =====`);
                console.log(`[Server] User-Agent: ${userAgent.substring(0, 100)}`);
                console.log(`[Server] Article ID: ${article.id}`);
                console.log(`[Server] Article title: ${article.title}`);
                console.log(`[Server] Article image path: ${article.image}`);
                console.log(`[Server] Final image URL: ${imageUrl}`);
                console.log(`[Server] Description: ${description.substring(0, 100)}...`);
                
                // Replace title - more robust
                html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(article.title)} - FPTI Karanganyar</title>`);
                
                // Replace description - more robust
                html = html.replace(/<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${escapeHtml(description)}" />`);
                
                // Remove ALL existing OG and Twitter tags (including multiline)
                html = html.replace(/<!--\s*Open Graph[^>]*-->[\s\S]*?(?=<!--|<\/head>)/gi, '');
                html = html.replace(/<!--\s*Twitter[^>]*-->[\s\S]*?(?=<!--|<\/head>)/gi, '');
                html = html.replace(/<meta\s+property=["']og:[^>]*>/gi, '');
                html = html.replace(/<meta\s+name=["']twitter:[^>]*>/gi, '');
                
                // Find the position after description meta tag
                const descriptionMatch = html.match(/(<meta\s+name=["']description["'][^>]*>)/i);
                if (descriptionMatch) {
                    const insertPosition = descriptionMatch.index + descriptionMatch[0].length;
                    
                    // Build all meta tags
                    const allMetaTags = `
    <!-- Open Graph / Facebook -->
    <meta property="og:type" content="article" />
    <meta property="og:url" content="${articleUrl}" />
    <meta property="og:title" content="${escapeHtml(article.title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${imageUrl}" />
    <meta property="og:image:secure_url" content="${imageUrl}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:site_name" content="FPTI Karanganyar" />
    <meta property="og:locale" content="id_ID" />
    
    <!-- Twitter Card -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${articleUrl}" />
    <meta name="twitter:title" content="${escapeHtml(article.title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${imageUrl}" />
    
    <!-- Article Meta -->
    <meta name="article:published_time" content="${article.date || new Date().toISOString()}" />`;
                    
                    // Insert after description
                    html = html.slice(0, insertPosition) + allMetaTags + html.slice(insertPosition);
                } else {
                    // If description not found, insert before </head>
                    const allMetaTags = `
    <!-- Open Graph / Facebook -->
    <meta property="og:type" content="article" />
    <meta property="og:url" content="${articleUrl}" />
    <meta property="og:title" content="${escapeHtml(article.title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${imageUrl}" />
    <meta property="og:image:secure_url" content="${imageUrl}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:site_name" content="FPTI Karanganyar" />
    <meta property="og:locale" content="id_ID" />
    
    <!-- Twitter Card -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${articleUrl}" />
    <meta name="twitter:title" content="${escapeHtml(article.title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${imageUrl}" />
    
    <!-- Article Meta -->
    <meta name="article:published_time" content="${article.date || new Date().toISOString()}" />`;
                    
                    html = html.replace(/(<\/head>)/i, `${allMetaTags}\n$1`);
                }
                
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
                res.setHeader('Pragma', 'no-cache');
                res.setHeader('Expires', '0');
                res.send(html);
            } else {
                // If React build doesn't exist, let it fall through
                console.warn(`[Server] React build not found at ${reactIndexPath}`);
                next();
            }
        } catch (error) {
            console.error('[Server] Error generating news meta tags:', error);
            next(); // Let React handle it if there's an error
        }
    });

    // Express 5 tidak support wildcard *, jadi kita gunakan catch-all dengan cara lain
    app.use((req, res, next) => {
        // Skip jika route adalah timer system, API, admin pages, sitemap, robots, atau static files
        if (req.path.startsWith('/timersistem') || 
            req.path.startsWith('/api/') ||
            req.path.startsWith('/admin-dashboard') ||
            req.path.startsWith('/admin-login') ||
            req.path.startsWith('/sounds/') || 
            req.path.startsWith('/socket.io/') ||
            req.path.startsWith('/uploads/') ||
            req.path === '/sitemap.xml' ||
            req.path === '/robots.txt' ||
            path.extname(req.path) !== '') {
            return next();
        }
        
        // Skip jika method bukan GET
        if (req.method !== 'GET') {
            return next();
        }
        
        // Serve React index.html untuk semua routes lainnya (SPA routing)
        const reactIndexPath = path.join(__dirname, 'public', 'react-build', 'index.html');
        if (fs.existsSync(reactIndexPath)) {
            // Disable caching for React index.html
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
            res.sendFile(reactIndexPath);
        } else {
            next();
        }
    });

    // ============================================
    // SIMULATION MODE FLAG
    // ============================================
    const IS_SIMULATION = true; // Set false ketika hardware Arduino ready

    // ============================================
    // RACE STATE MANAGEMENT
    // ============================================
    let raceState = {
        config: {
            readyDuration: 2000,    // Waktu injak sensor agar status jadi READY (2 detik)
            countdownTime: 3000,    // Durasi Beep 1..2..3 (3 detik)
        },
        matchStatus: "IDLE",        // IDLE, ARMED, COUNTDOWN, RUNNING, FINISHED
        globalStartTime: null,      // Timestamp saat sinyal GO (Beep ke-3 selesai)
        
        // Jalur Kiri (Lane A)
        laneA: {
            status: "IDLE",         // IDLE, READY, RUNNING, FINISHED, FALSE_START
            sensorBottom: false,    // Status Injak Pad
            sensorTop: false,       // Status Tombol Finish
            startTime: 0,
            finishTime: 0,
            finalDuration: "00:00.000",
            athleteName: "",        // Nama atlet
            athleteId: null,       // ID atlet
            readyStartTime: null    // Timestamp saat sensorBottom mulai true
        },
        
        // Jalur Kanan (Lane B)
        laneB: {
            status: "IDLE",
            sensorBottom: false,
            sensorTop: false,
            startTime: 0,
            finishTime: 0,
            finalDuration: "00:00.000",
            athleteName: "",        // Nama atlet
            athleteId: null,       // ID atlet
            readyStartTime: null
        }
    };

    // ============================================
    // SERIAL PORT SETUP (Hanya aktif jika IS_SIMULATION = false)
    // ============================================
    let serialPort = null;

    if (!IS_SIMULATION) {
        // Uncomment dan konfigurasi sesuai hardware Arduino Anda
        /*
        try {
            serialPort = new SerialPort({
                path: 'COM3', // Ganti dengan port Arduino Anda (Windows: COM3, Linux/Mac: /dev/ttyUSB0)
                baudRate: 9600,
                autoOpen: false
            });

            serialPort.open((err) => {
                if (err) {
                    console.error('Error opening serial port:', err);
                } else {
                    console.log('Serial port opened successfully');
                }
            });

            serialPort.on('data', (data) => {
                const message = data.toString().trim();
                console.log('Received from Arduino:', message);
                parseSerialData(message);
            });

            serialPort.on('error', (err) => {
                console.error('Serial port error:', err);
            });
        } catch (error) {
            console.error('Serial port setup error:', error);
        }
        */
    }

    // Fungsi untuk parse data dari Arduino
    function parseSerialData(message) {
        // Format: "A_TOP_HIT", "B_TOP_HIT" (hanya top sensor yang digunakan)
        const parts = message.split('_');
        if (parts.length < 2) return;

        const lane = parts[0]; // 'A' or 'B'
        const sensor = parts[1]; // 'TOP' (BOT tidak digunakan lagi)
        const action = parts[2]; // 'HIT'

        // Hanya handle TOP sensor (finish button)
        if (sensor === 'TOP' && action === 'HIT') {
            if (lane === 'A') {
                updateSensor('A', 'top', true);
                setTimeout(() => updateSensor('A', 'top', false), 100);
            } else if (lane === 'B') {
                updateSensor('B', 'top', true);
                setTimeout(() => updateSensor('B', 'top', false), 100);
            }
        }
        // BOT sensor diabaikan - tidak digunakan lagi
    }

    // ============================================
    // SENSOR UPDATE FUNCTION
    // ============================================
    function updateSensor(lane, sensorType, value) {
        const laneKey = lane === 'A' ? 'laneA' : 'laneB';
        
        // Hanya handle sensor top (finish button)
        if (sensorType === 'top') {
            const oldValue = raceState[laneKey].sensorTop;
            raceState[laneKey].sensorTop = value;
            
            // Logika untuk sensor top (finish button)
            if (value && !oldValue) {
                if (raceState[laneKey].status === 'RUNNING' && raceState[laneKey].startTime > 0) {
                    raceState[laneKey].status = 'FINISHED';
                    raceState[laneKey].finishTime = Date.now();
                    const duration = raceState[laneKey].finishTime - raceState[laneKey].startTime;
                    raceState[laneKey].finalDuration = formatDuration(duration);
                    console.log(`[FINISH] Lane ${lane}: ${raceState[laneKey].finalDuration}`);

                    io.emit('broadcast:flash-event', {
                        discipline: 'speed',
                        type: 'FINISH',
                        lane: lane,
                        athleteName: raceState[laneKey].athleteName || `Lane ${lane}`,
                        value: raceState[laneKey].finalDuration,
                        timestamp: Date.now()
                    });
                    
                    // Check jika kedua lane sudah finish
                    if (raceState.laneA.status === 'FINISHED' && raceState.laneB.status === 'FINISHED') {
                        raceState.matchStatus = 'FINISHED';
                    }
                }
            }
        }
        
        // Broadcast state setelah semua update selesai
        console.log(`[BROADCAST] Broadcasting state. Match status: ${raceState.matchStatus}`);
        broadcastState();
    }

    // ============================================
    // RACE CONTROL FUNCTIONS
    // ============================================
    function startMatch() {
        console.log('[START MATCH] Called with current status:', raceState.matchStatus);
        if (raceState.matchStatus !== 'IDLE') {
            console.log('[ERROR] Cannot start match. Status must be IDLE, current:', raceState.matchStatus);
            return;
        }

        console.log('[START MATCH] Setting status to COUNTDOWN (SKIPPING ARMED)');
        raceState.matchStatus = 'COUNTDOWN';
        console.log('[START MATCH] Status set to:', raceState.matchStatus);
        
        // Play beepstartspeed.MP3 (countdown audio) - MAJUKAN SEBELUM broadcastState untuk mengurangi delay
        // Kirim timestamp untuk sinkronisasi yang lebih akurat
        const countdownStartTime = Date.now();
        const audioDuration = 3000; // Durasi audio countdown (3 detik)
        
        // Emit play-sound dengan timestamp yang presisi
        io.emit('play-sound', { 
            type: 'countdown-start',
            startTime: countdownStartTime,
            audioDuration: audioDuration,
            timerStartTime: countdownStartTime + audioDuration // Kapan timer harus mulai
        });
        console.log('[COUNTDOWN] Playing beepstartspeed.MP3, startTime:', countdownStartTime, 'timerStartTime:', countdownStartTime + audioDuration);
        
        // Reset timer display ke 00:00.000 selama countdown
        raceState.laneA.finalDuration = '00:00.000';
        raceState.laneA.startTime = 0;
        raceState.laneB.finalDuration = '00:00.000';
        raceState.laneB.startTime = 0;
        
        broadcastState();
        console.log('[COUNTDOWN] Starting countdown, timer reset to 00:00.000');
        
        // Set global start time setelah audio selesai
        // Gunakan waktu yang sudah dihitung sebelumnya untuk sinkronisasi yang lebih akurat
        const scheduledTimerStart = countdownStartTime + audioDuration;
        
        setTimeout(() => {
            // Gunakan waktu yang sudah dijadwalkan, bukan Date.now() untuk konsistensi
            raceState.globalStartTime = scheduledTimerStart;
            raceState.matchStatus = 'RUNNING';
            
            // Timer mulai tanpa suara "tut" - hanya countdown saja
            console.log('[TIMER START] Race started at', raceState.globalStartTime, '(scheduled:', scheduledTimerStart, 'actual:', Date.now(), 'diff:', Date.now() - scheduledTimerStart, 'ms)');
            
            // Set start time untuk kedua lane langsung (tidak perlu wait bottom sensor)
            raceState.laneA.startTime = raceState.globalStartTime;
            raceState.laneA.status = 'RUNNING';
            raceState.laneB.startTime = raceState.globalStartTime;
            raceState.laneB.status = 'RUNNING';

            console.log('[GO] Race started at', raceState.globalStartTime);
            console.log('[GO] Lane A startTime:', raceState.laneA.startTime, 'status:', raceState.laneA.status);
            console.log('[GO] Lane B startTime:', raceState.laneB.startTime, 'status:', raceState.laneB.status);
            
            // Immediately update timer to start counting (setelah countdown selesai)
            // Set initial duration to 00:00.000 immediately
            raceState.laneA.finalDuration = '00:00.000';
            raceState.laneB.finalDuration = '00:00.000';
            
            console.log('[TIMER] Race started - Timer reset to 00:00.000');
            console.log('[TIMER] Lane A - startTime:', raceState.laneA.startTime, 'status:', raceState.laneA.status);
            console.log('[TIMER] Lane B - startTime:', raceState.laneB.startTime, 'status:', raceState.laneB.status);
            
            broadcastState();
            console.log('[BROADCAST] State broadcasted after race start - Timer mulai menghitung');
            console.log('[TIMER LOOP] Timer loop akan mulai update setiap 16ms');
            
            // Force timer update immediately and then every 16ms for first second
            // This ensures timer starts counting immediately without delay
            const updateTimer = () => {
                if (raceState.matchStatus === 'RUNNING') {
                    const now = Date.now();
                    if (raceState.laneA.status === 'RUNNING' && raceState.laneA.startTime > 0) {
                        const elapsedA = now - raceState.laneA.startTime;
                        raceState.laneA.finalDuration = formatDuration(elapsedA);
                    }
                    if (raceState.laneB.status === 'RUNNING' && raceState.laneB.startTime > 0) {
                        const elapsedB = now - raceState.laneB.startTime;
                        raceState.laneB.finalDuration = formatDuration(elapsedB);
                    }
                    broadcastState();
                }
            };
            
            // Update immediately
            updateTimer();
            
            // Then update every 16ms for first 100ms to ensure smooth start
            let updateCount = 0;
            const quickUpdateInterval = setInterval(() => {
                updateTimer();
                updateCount++;
                if (updateCount >= 6) { // 6 * 16ms = ~100ms
                    clearInterval(quickUpdateInterval);
                }
            }, 16);
        }, audioDuration); // Gunakan audioDuration yang sudah didefinisikan (3000ms)
        // Timer mulai tepat setelah countdown audio selesai
    }

    function resetMatch() {
        raceState.matchStatus = 'IDLE';
        raceState.globalStartTime = null;
        
        raceState.laneA = {
            status: 'IDLE',
            sensorBottom: false,
            sensorTop: false,
            startTime: 0,
            finishTime: 0,
            finalDuration: '00:00.000',
            athleteName: '',
            readyStartTime: null
        };
        
        raceState.laneB = {
            status: 'IDLE',
            sensorBottom: false,
            sensorTop: false,
            startTime: 0,
            finishTime: 0,
            finalDuration: '00:00.000',
            athleteName: '',
            readyStartTime: null
        };

        console.log('[RESET] Match reset');
        broadcastState();
    }

    function armMatch() {
        console.log('[ARM] Attempting to start match. Current status:', raceState.matchStatus);
        if (raceState.matchStatus !== 'IDLE') {
            console.log('[ERROR] Cannot start match. Status must be IDLE, current:', raceState.matchStatus);
            return false;
        }

        // Langsung start (tidak perlu status ARMED) - SKIP ARMED STATUS
        console.log('[START] Starting match immediately - going to COUNTDOWN (SKIPPING ARMED)...');
        console.log('[START] Calling startMatch() directly...');
        startMatch();
        console.log('[START] startMatch() called, status should be COUNTDOWN now');
        return true;
    }

    // ============================================
    // HELPER FUNCTIONS
    // ============================================
    function formatDuration(ms) {
        const totalSeconds = ms / 1000;
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = Math.floor(totalSeconds % 60);
        const milliseconds = Math.floor((ms % 1000));
        return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(milliseconds).padStart(3, '0')}`;
    }

    function broadcastState() {
        io.emit('race-state', raceState);
    }

    // Timer update loop (only runs on persistent long-lived local server; serverless uses timestamp sync)
    let lastBroadcastTime = 0;
    let timerLoopCount = 0;
    if (!IS_VERCEL) setInterval(() => {
        if (raceState.matchStatus === 'RUNNING') {
            // Timer HANYA mulai menghitung setelah status RUNNING (setelah countdown selesai)
            const now = Date.now();
            let updated = false;
            
            // Update Lane A timer - SELALU update saat RUNNING
            if (raceState.laneA.status === 'RUNNING' && raceState.laneA.startTime > 0) {
                const elapsed = now - raceState.laneA.startTime;
                const newDuration = formatDuration(elapsed);
                raceState.laneA.finalDuration = newDuration;
                updated = true;
            } else {
                // Debug log jika timer tidak update
                if (timerLoopCount % 100 === 0) {
                    console.log('[TIMER DEBUG] Lane A - status:', raceState.laneA.status, 'startTime:', raceState.laneA.startTime, 'matchStatus:', raceState.matchStatus);
                }
            }
            
            // Update Lane B timer - SELALU update saat RUNNING
            if (raceState.laneB.status === 'RUNNING' && raceState.laneB.startTime > 0) {
                const elapsed = now - raceState.laneB.startTime;
                const newDuration = formatDuration(elapsed);
                raceState.laneB.finalDuration = newDuration;
                updated = true;
            } else {
                // Debug log jika timer tidak update
                if (timerLoopCount % 100 === 0) {
                    console.log('[TIMER DEBUG] Lane B - status:', raceState.laneB.status, 'startTime:', raceState.laneB.startTime, 'matchStatus:', raceState.matchStatus);
                }
            }
            
            // Broadcast setiap 16ms (60fps) untuk smooth timer update tanpa delay - SELALU broadcast saat RUNNING
            if (raceState.matchStatus === 'RUNNING' && (now - lastBroadcastTime) >= 16) {
                broadcastState();
                lastBroadcastTime = now;
                // Log setiap detik untuk debugging
                if (timerLoopCount % 60 === 0) {
                    console.log('[TIMER LOOP] Broadcasting - Lane A:', raceState.laneA.finalDuration, 'status:', raceState.laneA.status, 'startTime:', raceState.laneA.startTime);
                    console.log('[TIMER LOOP] Broadcasting - Lane B:', raceState.laneB.finalDuration, 'status:', raceState.laneB.status, 'startTime:', raceState.laneB.startTime);
                }
            }
            
            timerLoopCount++;
        } else if (raceState.matchStatus === 'COUNTDOWN') {
            // Selama COUNTDOWN, timer TETAP 00:00.000 (tidak menghitung)
            // Timer baru mulai setelah countdown audio selesai
            let needsBroadcast = false;
            if (raceState.laneA.finalDuration !== '00:00.000' || raceState.laneA.startTime !== 0) {
                raceState.laneA.finalDuration = '00:00.000';
                raceState.laneA.startTime = 0;
                needsBroadcast = true;
            }
            if (raceState.laneB.finalDuration !== '00:00.000' || raceState.laneB.startTime !== 0) {
                raceState.laneB.finalDuration = '00:00.000';
                raceState.laneB.startTime = 0;
                needsBroadcast = true;
            }
            // Broadcast hanya jika ada perubahan
            if (needsBroadcast) {
                broadcastState();
            }
        }
    }, 16); // Update setiap ~16ms untuk smooth timer (60fps)

    // ============================================
    // BOULDER TIMER STATE (Terpisah dari Speed Climbing)
    // ============================================
    // Create namespace untuk Boulder Timer FIRST
    const boulderIo = io.of('/boulder');

    let boulderState = {
        config: {
            climbDuration: 240,    // 4 menit (dalam detik)
            restDuration: 10,      // 10 detik jeda
            warningTime: 60,       // Bunyi warning di sisa 1 menit
            countdownTime: 5       // Bunyi hitung mundur di 5 detik terakhir
        },
        phase: "IDLE",             // IDLE, CLIMBING, REST
        timeLeft: 0,               // Detik tersisa (countdown)
        isPaused: false,
        endsAt: null,
        lastSoundPlayed: null
    };

    let boulderTimerInterval = null;

    function getComputedBoulderState() {
        let computedLeft = boulderState.timeLeft;
        let phase = boulderState.phase;
        if (!boulderState.isPaused && phase !== 'IDLE' && boulderState.endsAt) {
            const diffSec = Math.ceil((boulderState.endsAt - Date.now()) / 1000);
            computedLeft = Math.max(0, diffSec);
        }
        return {
            phase,
            timeLeft: computedLeft,
            isPaused: boulderState.isPaused,
            endsAt: !boulderState.isPaused && phase !== 'IDLE' ? boulderState.endsAt : null,
            config: boulderState.config
        };
    }

    function boulderBroadcastState() {
        const snapshot = getComputedBoulderState();
        persistSettingToDb('boulder_timer_state', snapshot);
        boulderIo.emit('sync-time', snapshot);
    }

    function applyBoulderTimerCommand(payload = {}) {
        const preset = payload.preset;
        const action = payload.action;
        const newConfig = payload.config;
        const PRESETS = {
            'observation-2m': { climbDuration: 120, restDuration: 15, warningTime: 30, countdownTime: 5 },
            'observation-8m': { climbDuration: 480, restDuration: 15, warningTime: 60, countdownTime: 5 },
            'qual-5m': { climbDuration: 300, restDuration: 15, warningTime: 60, countdownTime: 5 },
            'final-4m': { climbDuration: 240, restDuration: 15, warningTime: 60, countdownTime: 5 }
        };
        if (preset && PRESETS[preset]) {
            boulderState.config = { ...boulderState.config, ...PRESETS[preset] };
            boulderState.phase = 'IDLE';
            boulderState.timeLeft = boulderState.config.climbDuration;
            boulderState.isPaused = false;
            boulderState.endsAt = null;
            boulderState.lastSoundPlayed = null;
            mergeBroadcastState({ boulderRotation: { roundPhase: preset.startsWith('observation') ? 'observation' : 'climbing' } });
            broadcastStageState();
            boulderBroadcastState();
            return getComputedBoulderState();
        }
        if (action === 'changeover-15s') {
            if (!IS_VERCEL && !boulderTimerInterval) startBoulderTimerLoop();
            boulderState.phase = 'REST';
            boulderState.timeLeft = 15;
            boulderState.isPaused = false;
            boulderState.endsAt = Date.now() + 15 * 1000;
            boulderState.lastSoundPlayed = null;
            mergeBroadcastState({ boulderRotation: { roundPhase: 'changeover' } });
            broadcastStageState();
            boulderBroadcastState();
            return getComputedBoulderState();
        }
        if (action === 'start' || action === 'startTimer') {
            if (!IS_VERCEL && !boulderTimerInterval) startBoulderTimerLoop();
            if (boulderState.phase === 'IDLE') {
                boulderState.phase = 'CLIMBING';
                boulderState.timeLeft = boulderState.config.climbDuration;
                boulderState.isPaused = false;
                boulderState.endsAt = Date.now() + boulderState.timeLeft * 1000;
                boulderState.lastSoundPlayed = null;
                boulderIo.emit('play-sound', { type: 'start' });
            } else if (boulderState.isPaused) {
                boulderState.isPaused = false;
                boulderState.endsAt = Date.now() + Math.max(0, boulderState.timeLeft) * 1000;
            }
            boulderBroadcastState();
        } else if (action === 'pause' || action === 'pauseTimer') {
            if (boulderState.phase !== 'IDLE' && !boulderState.isPaused) {
                if (boulderState.endsAt) {
                    boulderState.timeLeft = Math.max(0, Math.ceil((boulderState.endsAt - Date.now()) / 1000));
                }
                boulderState.isPaused = true;
                boulderState.endsAt = null;
                boulderBroadcastState();
            }
        } else if (action === 'reset' || action === 'resetTimer') {
            boulderState.phase = 'IDLE';
            boulderState.timeLeft = boulderState.config.climbDuration;
            boulderState.isPaused = false;
            boulderState.endsAt = null;
            boulderState.lastSoundPlayed = null;
            if (boulderTimerInterval) {
                clearInterval(boulderTimerInterval);
                boulderTimerInterval = null;
            }
            boulderBroadcastState();
        } else if (action === 'skipPhase') {
            if (boulderState.phase === 'CLIMBING') {
                boulderState.phase = 'REST';
                boulderState.timeLeft = boulderState.config.restDuration;
                boulderState.endsAt = Date.now() + boulderState.timeLeft * 1000;
                boulderState.lastSoundPlayed = null;
                boulderIo.emit('play-sound', { type: 'finish' });
            } else if (boulderState.phase === 'REST') {
                boulderState.phase = 'CLIMBING';
                boulderState.timeLeft = boulderState.config.climbDuration;
                boulderState.endsAt = Date.now() + boulderState.timeLeft * 1000;
                boulderState.lastSoundPlayed = null;
                boulderIo.emit('play-sound', { type: 'start' });
            }
            boulderBroadcastState();
        } else if (action === 'updateConfig' && newConfig) {
            if (newConfig.climbDuration && newConfig.climbDuration > 0) {
                boulderState.config.climbDuration = parseInt(newConfig.climbDuration, 10);
            }
            if (newConfig.restDuration !== undefined && newConfig.restDuration >= 0) {
                boulderState.config.restDuration = parseInt(newConfig.restDuration, 10);
            }
            if (newConfig.warningTime && newConfig.warningTime > 0) {
                boulderState.config.warningTime = parseInt(newConfig.warningTime, 10);
            }
            if (newConfig.countdownTime && newConfig.countdownTime > 0) {
                boulderState.config.countdownTime = parseInt(newConfig.countdownTime, 10);
            }
            if (boulderState.phase === 'IDLE') {
                boulderState.timeLeft = boulderState.config.climbDuration;
            }
            boulderBroadcastState();
        }
        return getComputedBoulderState();
    }

    function startBoulderTimerLoop() {
        if (boulderTimerInterval) {
            clearInterval(boulderTimerInterval);
        }

        boulderTimerInterval = setInterval(() => {
            if (boulderState.isPaused || boulderState.phase === "IDLE") {
                boulderBroadcastState();
                return;
            }

            const currentTime = boulderState.timeLeft;

            // LOGIKA AUDIO TRIGGERS
            if (boulderState.phase === "CLIMBING" && !boulderState.isPaused) {
                if (currentTime === boulderState.config.warningTime && boulderState.lastSoundPlayed !== 'warning') {
                    boulderIo.emit('play-sound', { type: 'warning' });
                    boulderState.lastSoundPlayed = 'warning';
                }
                
                if (currentTime === boulderState.config.countdownTime + 1) {
                    boulderState.lastSoundPlayed = null;
                }
                
                if (currentTime <= boulderState.config.countdownTime && currentTime > 0) {
                    const expectedSoundKey = `countdown-${currentTime}`;
                    if (boulderState.lastSoundPlayed !== expectedSoundKey) {
                        boulderIo.emit('play-sound', { type: 'countdown' });
                        boulderState.lastSoundPlayed = expectedSoundKey;
                    }
                }
            }

            if (boulderState.timeLeft > 0) {
                boulderState.timeLeft--;
            }

            // LOGIKA PERPINDAHAN FASE
            if (boulderState.timeLeft <= 0) {
                if (boulderState.phase === "CLIMBING") {
                    boulderState.phase = "REST";
                    boulderState.timeLeft = boulderState.config.restDuration;
                    boulderState.lastSoundPlayed = null;
                    setTimeout(() => {
                        boulderIo.emit('play-sound', { type: 'finish' });
                    }, 300);
                } else if (boulderState.phase === "REST") {
                    boulderState.phase = "CLIMBING";
                    boulderState.timeLeft = boulderState.config.climbDuration;
                    boulderState.lastSoundPlayed = null;
                    boulderIo.emit('play-sound', { type: 'start' });
                }
            }

            boulderBroadcastState();
        }, 1000);
    }

    // ============================================
    // SOCKET.IO CONNECTIONS - Speed Climbing (Default)
    // ============================================
    io.on('connection', (socket) => {
        console.log('[SPEED] Client connected:', socket.id);
        
        // Send current state to newly connected client
        socket.emit('race-state', raceState);
        socket.emit('broadcast-state', stageState);

        // Broadcast Control & Stage Overlay events
        socket.on('broadcast:get-state', () => {
            socket.emit('broadcast-state', stageState);
        });

        socket.on('broadcast:update', (patch) => {
            mergeBroadcastState(patch);
            broadcastStageState();
        });

        socket.on('broadcast:toggle-layer', (data) => {
            if (!data || !data.layer || !stageState.layers[data.layer]) return;
            const currentLayer = stageState.layers[data.layer];
            const nextVisible = data.visible !== undefined ? Boolean(data.visible) : !currentLayer.visible;
            mergeBroadcastState({
                layers: {
                    [data.layer]: { visible: nextVisible }
                }
            });
            broadcastStageState();
        });

        socket.on('broadcast:trigger-stinger', (payload = {}) => {
            if (payload.ephemeral) {
                io.emit('broadcast:stinger', {
                    ephemeral: true,
                    ephemeralId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                    style: payload.style || 'replay-wipe',
                    label: payload.label || 'INSTANT REPLAY',
                    sublabel: payload.sublabel ?? '',
                    accent: payload.accent || 'crimson',
                    speed: payload.speed || 'normal',
                    mode: payload.mode || 'wipe',
                    variant: payload.variant || 'replay-enter'
                });
                return;
            }
            mergeBroadcastState({
                stinger: {
                    nonce: (stageState.stinger?.nonce || 0) + 1,
                    style: payload.style || stageState.stinger.style || 'diagonal-wipe',
                    label: payload.label || stageState.stinger.label,
                    sublabel: payload.sublabel ?? stageState.stinger.sublabel,
                    accent: payload.accent || stageState.stinger.accent,
                    speed: payload.speed || stageState.stinger.speed || 'normal',
                    mode: payload.mode || stageState.stinger.mode
                }
            });
            io.emit('broadcast:stinger', stageState.stinger);
            broadcastStageState();
        });

        socket.on('broadcast:timer-preset', (payload = {}) => {
            applyBoulderTimerCommand(payload);
        });

        socket.on('broadcast:trigger-replay', (payload = {}) => {
            const nextActive = payload.active !== undefined ? Boolean(payload.active) : !stageState.layers.replay.active;
            mergeBroadcastState({
                layers: {
                    replay: {
                        active: nextActive,
                        mode: payload.mode || stageState.layers.replay.mode || 'replay',
                        label: payload.label || (payload.mode === 'highlight' ? 'HIGHLIGHT' : 'REPLAY'),
                        sublabel: payload.sublabel ?? stageState.layers.replay.sublabel,
                        metricLabel: payload.metricLabel ?? '',
                        speedLabel: payload.speedLabel || 'SLOW-MO',
                        savedPath: payload.savedPath ?? stageState.layers.replay.savedPath,
                        clipTimestamp: nextActive ? (payload.clipTimestamp || Date.now()) : null,
                        durationSec: nextActive
                            ? (payload.durationSec !== undefined ? Number(payload.durationSec) || 0 : (stageState.layers.replay.durationSec || 0))
                            : 0,
                        recapCurrent: payload.recapCurrent || 0,
                        recapTotal: payload.recapTotal || 0
                    }
                }
            });
            broadcastStageState();
        });

        socket.on('broadcast:flash-event', (payload) => {
            if (payload && typeof payload === 'object') {
                io.emit('broadcast:flash-event', {
                    ...payload,
                    timestamp: payload.timestamp || Date.now()
                });
            }
        });

        // Keyboard simulation (hanya di simulation mode)
        if (IS_SIMULATION) {
            socket.on('simulate-sensor', (data) => {
                const { lane, sensor, value } = data;
                console.log(`[SIMULATION] Lane ${lane}, Sensor ${sensor}, Value: ${value}`);
                updateSensor(lane, sensor, value);
            });
        }

        // Race control
        socket.on('arm-match', () => {
            armMatch();
        });

        socket.on('start-match', () => {
            startMatch();
        });

        socket.on('reset-match', () => {
            resetMatch();
        });

        // Update athlete name
        socket.on('update-athlete-name', (data) => {
            const { lane, name, athleteId } = data;
            const laneKey = lane === 'A' ? 'laneA' : 'laneB';
            raceState[laneKey].athleteName = name || '';
            if (athleteId) {
                raceState[laneKey].athleteId = athleteId;
            }
            console.log(`[ATHLETE] Lane ${lane} name set to: ${name}, athleteId: ${athleteId}`);
            broadcastState();
        });

        socket.on('disconnect', () => {
            console.log('[SPEED] Client disconnected:', socket.id);
        });
    });

    // ============================================
    // SOCKET.IO CONNECTIONS - Boulder Timer (Namespace /boulder)
    // ============================================
    boulderIo.on('connection', (socket) => {
        console.log('[BOULDER] Client connected:', socket.id);
        
        // Send current state to newly connected client
        socket.emit('sync-time', {
            phase: boulderState.phase,
            timeLeft: boulderState.timeLeft,
            isPaused: boulderState.isPaused,
            config: boulderState.config
        });

        socket.on('startTimer', () => applyBoulderTimerCommand({ action: 'startTimer' }));
        socket.on('pauseTimer', () => applyBoulderTimerCommand({ action: 'pauseTimer' }));
        socket.on('resetTimer', () => applyBoulderTimerCommand({ action: 'resetTimer' }));
        socket.on('skipPhase', () => applyBoulderTimerCommand({ action: 'skipPhase' }));
        socket.on('updateConfig', (newConfig) => applyBoulderTimerCommand({ action: 'updateConfig', config: newConfig }));

        socket.on('disconnect', () => {
            console.log('[BOULDER] Client disconnected:', socket.id);
        });
    });

    const PORT = process.env.PORT || 3000;
    function getLocalIPAddress() {
        const interfaces = os.networkInterfaces();
        for (const name of Object.keys(interfaces)) {
            for (const iface of interfaces[name]) {
                if (iface.family === 'IPv4' && !iface.internal) {
                    return iface.address;
                }
            }
        }
        return 'localhost';
    }
    const LOCAL_IP = getLocalIPAddress();

    app.use(errorHandler);

    if ((require.main === module || isPassenger) && !IS_VERCEL) {
        startBoulderTimerLoop();
        const onListen = () => {
            console.log('='.repeat(50));
            console.log(`Climbing Timer System`);
            console.log('');
            console.log(`Server running on:`);
            console.log(`  Local:    http://localhost:${PORT}`);
            console.log(`  Network:  http://${LOCAL_IP}:${PORT}`);
            console.log('');
            console.log('Speed Climbing (Dual Lane):');
            console.log(`  Display (Local):   http://localhost:${PORT}/display.html`);
            console.log(`  Display (Network): http://${LOCAL_IP}:${PORT}/display.html`);
            console.log(`  Admin (Local):     http://localhost:${PORT}/admin.html`);
            console.log(`  Admin (Network):   http://${LOCAL_IP}:${PORT}/admin.html`);
            console.log('');
            console.log('Boulder Timer (Countdown):');
            console.log(`  Display (Local):   http://localhost:${PORT}/boulder-display.html`);
            console.log(`  Display (Network): http://${LOCAL_IP}:${PORT}/boulder-display.html`);
            console.log(`  Admin (Local):     http://localhost:${PORT}/boulder-admin.html`);
            console.log(`  Admin (Network):   http://${LOCAL_IP}:${PORT}/boulder-admin.html`);
            console.log('');
            console.log(`Mode: ${IS_SIMULATION ? 'SIMULATION' : 'HARDWARE'}`);
            console.log('');
            console.log(`💡 Akses dari perangkat lain di WiFi yang sama:`);
            console.log(`   Gunakan alamat: http://${LOCAL_IP}:${PORT}`);
            console.log('='.repeat(50));
        };
        if (isPassenger) {
            server.listen(PORT, onListen);
        } else {
            server.listen(PORT, '0.0.0.0', onListen);
        }
    }

    module.exports = app;

