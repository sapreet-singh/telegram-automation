const express = require('express');
const config = require('./config/config');
const TelegramAutomation = require('./src/telegram');
const SessionManager = require('./src/session');
const QRHandler = require('./src/qr-handler');

class TelegramWebAutomation {
    constructor() {
        this.app = express();
        this.sessionManager = new SessionManager();
        this.qrHandler = new QRHandler();
        this.telegramBot = null;
        
        this.setupMiddleware();
        this.setupRoutes();
        this.initialize();
    }

    setupMiddleware() {
        this.app.use(express.json());
        this.app.use(express.urlencoded({ extended: true }));
        
        // Error handling middleware
        this.app.use((err, req, res, next) => {
            console.error('Server Error:', err);
            res.status(500).json({ error: 'Internal server error' });
        });
    }

    setupRoutes() {
        // Health check endpoint
        this.app.get('/health', (req, res) => {
            res.json({ status: 'ok', timestamp: new Date().toISOString() });
        });

        // QR code generation endpoint
        this.app.post('/generate-qr', async (req, res) => {
            try {
                const qrData = await this.qrHandler.generateQR();
                res.json({ success: true, qrData });
            } catch (error) {
                console.error('QR Generation Error:', error);
                res.status(500).json({ error: 'Failed to generate QR code' });
            }
        });

        // Session status endpoint
        this.app.get('/session-status', (req, res) => {
            const isValid = this.sessionManager.isSessionValid();
            res.json({ sessionValid: isValid });
        });

        // Start automation endpoint
        this.app.post('/start-automation', async (req, res) => {
            try {
                await this.startAutomation();
                res.json({ success: true, message: 'Automation started' });
            } catch (error) {
                console.error('Automation Start Error:', error);
                res.status(500).json({ error: 'Failed to start automation' });
            }
        });
    }

    async initialize() {
        try {
            console.log('🚀 Initializing Telegram Web Automation...');
            
            // Load existing session if available
            await this.sessionManager.loadSession();
            
            // Initialize Telegram bot
            this.telegramBot = new TelegramAutomation(
                this.sessionManager,
                this.qrHandler
            );

            // Start the server
            this.app.listen(config.server.port, () => {
                console.log(`🌐 Server running on port ${config.server.port}`);
                console.log(`📱 QR Code endpoint: http://localhost:${config.server.port}/generate-qr`);
            });

            // Auto-start if session exists
            if (this.sessionManager.isSessionValid()) {
                console.log('✅ Valid session found, auto-starting automation...');
                await this.startAutomation();
            } else {
                console.log('⚠️ No valid session found. Generate QR code to login.');
            }

        } catch (error) {
            console.error('❌ Initialization failed:', error);
            process.exit(1);
        }
    }

    async startAutomation() {
        if (!this.telegramBot) {
            throw new Error('Telegram bot not initialized');
        }

        await this.telegramBot.startAutomation();
        console.log('🤖 Telegram automation started successfully');
    }
}

// Start the application
new TelegramWebAutomation();

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down gracefully...');
    process.exit(0);
});
