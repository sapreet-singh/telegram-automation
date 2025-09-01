const TelegramBot = require('node-telegram-bot-api');
const config = require('../config/config');

class TelegramAutomation {
    constructor(sessionManager, qrHandler) {
        this.sessionManager = sessionManager;
        this.qrHandler = qrHandler;
        this.bot = null;
        this.isAuthenticated = false;
        this.retryCount = 0;
    }

    async startAutomation() {
        try {
            // Check if we have a valid session
            if (!this.sessionManager.isSessionValid()) {
                console.log('🔐 No valid session found, generating QR code...');
                await this.authenticateWithQR();
                return;
            }

            // Initialize bot with existing session
            await this.initializeBot();
            
            // Start listening for messages
            this.setupMessageHandlers();
            
            console.log('✅ Telegram automation started successfully');
            
        } catch (error) {
            console.error('❌ Automation start error:', error);
            await this.handleError(error);
        }
    }

    async authenticateWithQR() {
        try {
            // Generate and display QR code
            const qrData = await this.qrHandler.generateQR();
            
            // Wait for QR code scan (implement polling or webhook)
            await this.waitForQRScan(qrData.token);
            
        } catch (error) {
            console.error('❌ QR Authentication error:', error);
            throw error;
        }
    }

    async waitForQRScan(token) {
        return new Promise((resolve, reject) => {
            const checkInterval = 2000; // Check every 2 seconds
            const maxAttempts = 15; // 30 seconds total
            let attempts = 0;

            const checkToken = async () => {
                try {
                    attempts++;
                    
                    // Try to accept the login token
                    const result = await this.qrHandler.acceptLoginToken(token);
                    
                    if (result && result.authorization) {
                        console.log('🎉 QR Code scanned successfully!');
                        
                        // Save session
                        await this.sessionManager.saveSession({
                            authToken: result.authorization.hash,
                            loginToken: token,
                            user: result.authorization
                        });
                        
                        this.isAuthenticated = true;
                        await this.initializeBot();
                        resolve(result);
                        return;
                    }
                    
                    if (attempts >= maxAttempts) {
                        reject(new Error('QR code scan timeout'));
                        return;
                    }
                    
                    // Continue checking
                    setTimeout(checkToken, checkInterval);
                    
                } catch (error) {
                    if (error.response && error.response.data.error_code === 400) {
                        // Token not scanned yet, continue waiting
                        if (attempts < maxAttempts) {
                            setTimeout(checkToken, checkInterval);
                        } else {
                            reject(new Error('QR code scan timeout'));
                        }
                    } else {
                        reject(error);
                    }
                }
            };

            checkToken();
        });
    }

    async initializeBot() {
        try {
            if (!config.telegram.botToken) {
                throw new Error('Bot token not configured');
            }

            this.bot = new TelegramBot(config.telegram.botToken, {
                polling: {
                    interval: 1000,
                    autoStart: true,
                    params: {
                        timeout: 10
                    }
                }
            });

            // Handle polling errors
            this.bot.on('polling_error', (error) => {
                console.error('🚨 Polling error:', error);
                this.handleBotError(error);
            });

            this.isAuthenticated = true;
            console.log('🤖 Bot initialized successfully');
            
        } catch (error) {
            console.error('❌ Bot initialization error:', error);
            throw error;
        }
    }

    setupMessageHandlers() {
        if (!this.bot) return;

        // Handle /start command
        this.bot.onText(/\/start/, (msg) => {
            const chatId = msg.chat.id;
            this.bot.sendMessage(chatId, '👋 Hello! Your Telegram automation is active.');
        });

        // Handle all text messages
        this.bot.on('message', (msg) => {
            this.handleIncomingMessage(msg);
        });

        // Handle callback queries (inline keyboard buttons)
        this.bot.on('callback_query', (callbackQuery) => {
            this.handleCallbackQuery(callbackQuery);
        });

        console.log('📨 Message handlers set up');
    }

    async handleIncomingMessage(msg) {
        try {
            const chatId = msg.chat.id;
            const text = msg.text || '';
            
            console.log(`📥 Message from ${msg.from.first_name}: ${text}`);
            
            // Add your automation logic here
            // Example: Auto-reply to certain keywords
            if (text.toLowerCase().includes('hello')) {
                await this.bot.sendMessage(chatId, '👋 Hello there! How can I help you?');
            }
            
            // Example: Forward messages to another chat
            // await this.forwardMessage(msg, TARGET_CHAT_ID);
            
        } catch (error) {
            console.error('❌ Message handling error:', error);
        }
    }

    async handleCallbackQuery(callbackQuery) {
        try {
            const chatId = callbackQuery.message.chat.id;
            const data = callbackQuery.data;
            
            console.log(`🔘 Callback query: ${data}`);
            
            // Answer the callback query
            await this.bot.answerCallbackQuery(callbackQuery.id);
            
            // Add your callback handling logic here
            
        } catch (error) {
            console.error('❌ Callback query error:', error);
        }
    }

    async sendMessage(chatId, text, options = {}) {
        try {
            if (!this.bot || !this.isAuthenticated) {
                throw new Error('Bot not authenticated');
            }
            
            return await this.bot.sendMessage(chatId, text, options);
        } catch (error) {
            console.error('❌ Send message error:', error);
            throw error;
        }
    }

    async forwardMessage(msg, targetChatId) {
        try {
            return await this.bot.forwardMessage(
                targetChatId,
                msg.chat.id,
                msg.message_id
            );
        } catch (error) {
            console.error('❌ Forward message error:', error);
            throw error;
        }
    }

    async handleError(error) {
        this.retryCount++;
        
        if (this.retryCount <= config.qr.maxRetries) {
            console.log(`🔄 Retrying... (${this.retryCount}/${config.qr.maxRetries})`);
            
            // Wait before retry
            await new Promise(resolve => setTimeout(resolve, 5000));
            
            // Clear session and try again
            await this.sessionManager.clearSession();
            await this.startAutomation();
        } else {
            console.error('❌ Max retries reached. Manual intervention required.');
            throw error;
        }
    }

    handleBotError(error) {
        if (error.code === 'EFATAL') {
            console.log('🔄 Bot disconnected, attempting to reconnect...');
            setTimeout(() => {
                this.initializeBot();
            }, 5000);
        }
    }

    async stop() {
        if (this.bot) {
            await this.bot.stopPolling();
            console.log('🛑 Bot stopped');
        }
        
        this.qrHandler.cleanup();
        this.isAuthenticated = false;
    }
}

module.exports = TelegramAutomation;
