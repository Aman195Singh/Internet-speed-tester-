// server.js - High-Precision Speed Test Backend Server
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = 3000;

// ==================== MIDDLEWARE ====================
app.use(cors());
app.use(express.json());
app.use(express.raw({ limit: '100mb', type: 'application/octet-stream' }));

// Serve static files from 'public' directory
app.use(express.static('public'));

// Request logging
app.use((req, res, next) => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ${req.method} ${req.path}`);
    next();
});

// ==================== PING ENDPOINT ====================
// High-precision latency measurement
app.get('/api/ping', (req, res) => {
    const serverTime = Date.now();
    const clientTime = parseInt(req.query.t) || Date.now();
    
    res.json({
        serverTimestamp: serverTime,
        clientTimestamp: clientTime,
        roundTripTime: serverTime - clientTime,
        server: 'SpeedTest Server v2.0'
    });
});

// ==================== DOWNLOAD ENDPOINT ====================
// Optimized download speed testing with streaming
app.get('/api/download', (req, res) => {
    const size = parseInt(req.query.size) || 3; // Size in MB (default 3MB)
    const sizeInBytes = size * 1024 * 1024;
    
    const startTime = process.hrtime.bigint(); // Nanosecond precision
    
    console.log(`[DOWNLOAD START] Size: ${size}MB`);
    
    // Set headers for proper caching control and streaming
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Length', sizeInBytes);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('X-Download-Size', sizeInBytes);
    res.setHeader('X-Start-Time', Date.now());
    
    let sentBytes = 0;
    const chunkSize = 64 * 1024; // 64KB chunks for optimal performance
    
    const sendChunk = () => {
        if (sentBytes >= sizeInBytes) {
            const endTime = process.hrtime.bigint();
            const durationNs = endTime - startTime;
            const durationSeconds = Number(durationNs) / 1e9;
            const speedMbps = ((sizeInBytes * 8) / (1024 * 1024)) / durationSeconds;
            
            console.log(`[DOWNLOAD END] Size: ${size}MB | Speed: ${speedMbps.toFixed(2)} Mbps | Duration: ${durationSeconds.toFixed(3)}s`);
            
            res.end();
            return;
        }
        
        const remainingBytes = sizeInBytes - sentBytes;
        const currentChunkSize = Math.min(chunkSize, remainingBytes);
        
        // Generate cryptographically random data for realistic testing
        const chunk = crypto.randomBytes(currentChunkSize);
        
        sentBytes += currentChunkSize;
        
        // Use backpressure handling to prevent memory issues
        if (!res.write(chunk)) {
            res.once('drain', sendChunk);
        } else {
            setImmediate(sendChunk);
        }
    };
    
    sendChunk();
});

// ==================== UPLOAD ENDPOINT ====================
// Accurate upload speed measurement with streaming reception
app.post('/api/upload', (req, res) => {
    const startTime = process.hrtime.bigint(); // Nanosecond precision
    let receivedBytes = 0;
    let chunks = 0;
    
    console.log('[UPLOAD START]');
    
    req.on('data', (chunk) => {
        receivedBytes += chunk.length;
        chunks++;
    });
    
    req.on('end', () => {
        const endTime = process.hrtime.bigint();
        const durationNs = endTime - startTime;
        const durationSeconds = Number(durationNs) / 1e9;
        const speedMbps = ((receivedBytes * 8) / (1024 * 1024)) / durationSeconds;
        const sizeMB = (receivedBytes / (1024 * 1024)).toFixed(2);
        
        console.log(`[UPLOAD END] Size: ${sizeMB}MB | Speed: ${speedMbps.toFixed(2)} Mbps | Duration: ${durationSeconds.toFixed(3)}s | Chunks: ${chunks}`);
        
        res.json({
            success: true,
            receivedBytes: receivedBytes,
            receivedMB: parseFloat(sizeMB),
            durationSeconds: parseFloat(durationSeconds.toFixed(3)),
            speedMbps: parseFloat(speedMbps.toFixed(2)),
            chunks: chunks,
            timestamp: Date.now()
        });
    });
    
    req.on('error', (err) => {
        console.error('[UPLOAD ERROR]', err);
        res.status(500).json({ 
            success: false, 
            error: err.message 
        });
    });
});

// ==================== SERVER INFO ENDPOINT ====================
app.get('/api/info', (req, res) => {
    const uptime = process.uptime();
    const memoryUsage = process.memoryUsage();
    
    res.json({
        server: 'SpeedTest Server',
        version: '2.0.0',
        mode: 'Continuous Monitoring',
        status: 'Active',
        uptime: {
            seconds: Math.floor(uptime),
            formatted: `${Math.floor(uptime / 60)} minutes ${Math.floor(uptime % 60)} seconds`
        },
        memory: {
            usedMB: Math.round(memoryUsage.heapUsed / 1024 / 1024),
            totalMB: Math.round(memoryUsage.heapTotal / 1024 / 1024),
            rssMB: Math.round(memoryUsage.rss / 1024 / 1024)
        },
        platform: process.platform,
        nodeVersion: process.version,
        endpoints: {
            ping: '/api/ping',
            download: '/api/download?size=3',
            upload: '/api/upload',
            info: '/api/info',
            health: '/api/health'
        }
    });
});

// ==================== HEALTH CHECK ENDPOINT ====================
app.get('/api/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: Date.now(),
        uptime: process.uptime()
    });
});

// ==================== ROOT ENDPOINT ====================
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ==================== ERROR HANDLING ====================
app.use((err, req, res, next) => {
    console.error('[SERVER ERROR]', err);
    res.status(500).json({ 
        success: false, 
        error: 'Internal server error',
        message: err.message
    });
});

// ==================== 404 HANDLER ====================
app.use((req, res) => {
    res.status(404).json({
        error: 'Not Found',
        path: req.path
    });
});

// ==================== START SERVER ====================
const server = app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════╗
║                                                   ║
║        🚀 SPEED TEST SERVER RUNNING 🚀            ║
║                                                   ║
╠═══════════════════════════════════════════════════╣
║                                                   ║
║   Server URL: http://localhost:${PORT}                ║
║   Status: ✅ Active                               ║
║   Mode: Continuous Monitoring                     ║
║   Version: 2.0.0                                  ║
║                                                   ║
╠═══════════════════════════════════════════════════╣
║                                                   ║
║   📊 AVAILABLE ENDPOINTS:                         ║
║                                                   ║
║   GET  /api/ping          - Latency test          ║
║   GET  /api/download      - Download speed test   ║
║   POST /api/upload        - Upload speed test     ║
║   GET  /api/info          - Server information    ║
║   GET  /api/health        - Health check          ║
║                                                   ║
╠═══════════════════════════════════════════════════╣
║                                                   ║
║   🔧 OPTIMIZATIONS:                               ║
║                                                   ║
║   ✅ Nanosecond precision timing                  ║
║   ✅ Streaming data transfer                      ║
║   ✅ Memory-efficient chunking                    ║
║   ✅ Cryptographic random data                    ║
║   ✅ Backpressure handling                        ║
║   ✅ Detailed logging                             ║
║                                                   ║
╠═══════════════════════════════════════════════════╣
║                                                   ║
║   🌐 Open http://localhost:${PORT} in browser       ║
║                                                   ║
╚═══════════════════════════════════════════════════╝
    `);
    
    console.log('\n📝 Server Logs:\n');
});

// ==================== GRACEFUL SHUTDOWN ====================
const gracefulShutdown = () => {
    console.log('\n\n╔═══════════════════════════════════════════════════╗');
    console.log('║   🛑 SERVER SHUTTING DOWN GRACEFULLY...           ║');
    console.log('╚═══════════════════════════════════════════════════╝\n');
    
    server.close(() => {
        console.log('✅ Server closed successfully');
        process.exit(0);
    });
    
    // Force close after 10 seconds
    setTimeout(() => {
        console.error('⚠️  Forced shutdown after timeout');
        process.exit(1);
    }, 10000);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

// ==================== UNHANDLED ERRORS ====================
process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught Exception:', error);
    gracefulShutdown();
});