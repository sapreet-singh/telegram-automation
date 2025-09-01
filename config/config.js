require('dotenv').config();

module.exports = {
    telegram: {
        botToken: process.env.BOT_TOKEN || 'YOUR_BOT_TOKEN_HERE',
        apiId: process.env.API_ID || 'YOUR_API_ID',
        apiHash: process.env.API_HASH || 'YOUR_API_HASH',
        sessionFile: './storage/session.json'
    },
    server: {
        port: process.env.PORT || 3000,
        webhook: process.env.WEBHOOK_URL || ''
    },
    qr: {
        refreshInterval: 25000, // 25 seconds (before 30s expiration)
        maxRetries: 5
    }
};
