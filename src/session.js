const fs = require('fs-extra');
const config = require('../config/config');

class SessionManager {
    constructor() {
        this.sessionData = null;
        this.sessionFile = config.telegram.sessionFile;
    }

    async loadSession() {
        try {
            if (await fs.pathExists(this.sessionFile)) {
                this.sessionData = await fs.readJson(this.sessionFile);
                console.log('📂 Session loaded from file');
                return this.sessionData;
            }
        } catch (error) {
            console.error('❌ Error loading session:', error);
        }
        return null;
    }

    async saveSession(sessionData) {
        try {
            // Ensure storage directory exists
            await fs.ensureDir('./storage');
            
            this.sessionData = {
                ...sessionData,
                timestamp: Date.now(),
                expires: Date.now() + (24 * 60 * 60 * 1000) // 24 hours
            };

            await fs.writeJson(this.sessionFile, this.sessionData, { spaces: 2 });
            console.log('💾 Session saved successfully');
        } catch (error) {
            console.error('❌ Error saving session:', error);
            throw error;
        }
    }

    isSessionValid() {
        if (!this.sessionData) return false;
        
        // Check if session has expired
        if (this.sessionData.expires && Date.now() > this.sessionData.expires) {
            console.log('⏰ Session expired');
            this.clearSession();
            return false;
        }

        return !!(this.sessionData.authToken || this.sessionData.loginToken);
    }

    getSession() {
        return this.sessionData;
    }

    async clearSession() {
        this.sessionData = null;
        try {
            if (await fs.pathExists(this.sessionFile)) {
                await fs.remove(this.sessionFile);
                console.log('🗑️ Session cleared');
            }
        } catch (error) {
            console.error('❌ Error clearing session:', error);
        }
    }

    updateSession(updates) {
        if (this.sessionData) {
            this.sessionData = { ...this.sessionData, ...updates };
            this.saveSession(this.sessionData);
        }
    }
}

module.exports = SessionManager;
