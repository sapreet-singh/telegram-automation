const QRCode = require('qrcode-terminal');
const axios = require('axios');
const config = require('../config/config');

class QRHandler {
    constructor() {
        this.currentToken = null;
        this.tokenExpiry = null;
        this.refreshTimer = null;
    }

    async generateQR() {
        try {
            // Export login token from Telegram API
            const response = await this.exportLoginToken();
            
            if (response.data && response.data.token) {
                this.currentToken = response.data.token;
                this.tokenExpiry = Date.now() + (response.data.expires * 1000);
                
                // Generate QR code
                const qrData = this.createQRData(this.currentToken);
                
                // Display QR code in terminal
                console.log('\n📱 Scan this QR Code with your Telegram app:');
                QRCode.generate(qrData, { small: true });
                
                // Set up auto-refresh
                this.setupAutoRefresh();
                
                return {
                    token: this.currentToken,
                    qrData: qrData,
                    expires: this.tokenExpiry
                };
            }
            
            throw new Error('Failed to get login token from Telegram API');
            
        } catch (error) {
            console.error('❌ QR Generation Error:', error);
            throw error;
        }
    }

    async exportLoginToken() {
        const url = `https://api.telegram.org/bot${config.telegram.botToken}/exportLoginToken`;
        
        const params = {
            api_id: config.telegram.apiId,
            api_hash: config.telegram.apiHash,
            except_ids: []
        };

        return await axios.post(url, params);
    }

    createQRData(token) {
        // Create the QR code data format expected by Telegram
        return `tg://login?token=${Buffer.from(token).toString('base64')}`;
    }

    setupAutoRefresh() {
        // Clear existing timer
        if (this.refreshTimer) {
            clearTimeout(this.refreshTimer);
        }

        // Set up new refresh timer (refresh before expiry)
        const refreshTime = Math.max(config.qr.refreshInterval, 5000);
        
        this.refreshTimer = setTimeout(async () => {
            try {
                console.log('🔄 Refreshing QR code...');
                await this.generateQR();
            } catch (error) {
                console.error('❌ QR Refresh Error:', error);
            }
        }, refreshTime);
    }

    async acceptLoginToken(token) {
        try {
            const url = `https://api.telegram.org/bot${config.telegram.botToken}/acceptLoginToken`;
            const response = await axios.post(url, { token });
            
            if (response.data && response.data.ok) {
                console.log('✅ Login token accepted successfully');
                return response.data.result;
            }
            
            throw new Error('Failed to accept login token');
            
        } catch (error) {
            console.error('❌ Accept Token Error:', error);
            throw error;
        }
    }

    cleanup() {
        if (this.refreshTimer) {
            clearTimeout(this.refreshTimer);
            this.refreshTimer = null;
        }
    }
}

module.exports = QRHandler;
