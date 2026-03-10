/* ── net.js ── PeerJS networking for 2-player multiplayer ── */

const NetState = {
    DISCONNECTED: 'DISCONNECTED',
    CONNECTING: 'CONNECTING',
    WAITING: 'WAITING',
    CONNECTED: 'CONNECTED',
    IN_GAME: 'IN_GAME'
};

class NetworkManager {
    constructor() {
        this.peer = null;
        this.conn = null;
        this.state = NetState.DISCONNECTED;
        this.isHost = false;
        this.roomCode = '';
        this.onStateChange = null;
        this.onData = null;
        this.onError = null;
        this._sendInterval = null;
        this._retries = 0;
    }

    /* ── Room code generation (4 chars, no ambiguous letters) ── */
    _generateCode() {
        const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ';
        let code = '';
        for (let i = 0; i < 4; i++) {
            code += chars[Math.floor(Math.random() * chars.length)];
        }
        return code;
    }

    _setState(s) {
        this.state = s;
        if (this.onStateChange) this.onStateChange(s);
    }

    /* ── HOST: Create a room and wait for guest ── */
    createRoom() {
        return new Promise((resolve, reject) => {
            this.isHost = true;
            this.roomCode = this._generateCode();
            this._setState(NetState.CONNECTING);

            this.peer = new Peer('powerball-' + this.roomCode, { debug: 0 });

            this.peer.on('open', () => {
                this._setState(NetState.WAITING);
                resolve(this.roomCode);
            });

            this.peer.on('connection', (conn) => {
                this.conn = conn;
                this._setupConn();
            });

            this.peer.on('error', (err) => {
                if (err.type === 'unavailable-id' && this._retries < 3) {
                    // Code collision — retry with new code
                    this._retries++;
                    this.peer.destroy();
                    this.roomCode = this._generateCode();
                    this.peer = new Peer('powerball-' + this.roomCode, { debug: 0 });
                    this.peer.on('open', () => {
                        this._setState(NetState.WAITING);
                        resolve(this.roomCode);
                    });
                    this.peer.on('connection', (conn) => {
                        this.conn = conn;
                        this._setupConn();
                    });
                    this.peer.on('error', (e) => this._handleError(e));
                } else {
                    this._handleError(err);
                }
            });
        });
    }

    /* ── GUEST: Join a room by code ── */
    joinRoom(code) {
        this.isHost = false;
        this.roomCode = code.toUpperCase();
        this._setState(NetState.CONNECTING);

        this.peer = new Peer(undefined, { debug: 0 });

        this.peer.on('open', () => {
            this.conn = this.peer.connect('powerball-' + this.roomCode, {
                reliable: false,
                serialization: 'json'
            });
            this._setupConn();
        });

        this.peer.on('error', (err) => this._handleError(err));
    }

    /* ── Setup data connection handlers ── */
    _setupConn() {
        if (!this.conn) return;

        this.conn.on('open', () => {
            this._setState(NetState.CONNECTED);
        });

        this.conn.on('data', (data) => {
            if (this.onData) this.onData(data);
        });

        this.conn.on('close', () => {
            this._setState(NetState.DISCONNECTED);
            if (this.onError) this.onError('Connection lost');
        });

        this.conn.on('error', (err) => {
            if (this.onError) this.onError('Connection error: ' + err);
        });
    }

    /* ── Send data to peer ── */
    send(data) {
        if (this.conn && this.conn.open) {
            try { this.conn.send(data); } catch (e) { /* ignore send errors */ }
        }
    }

    /* ── Start periodic send loop ── */
    startSending(getDataFn, intervalMs) {
        intervalMs = intervalMs || 50;  // 20 ticks/sec
        this.stopSending();
        this._sendInterval = setInterval(() => {
            this.send(getDataFn());
        }, intervalMs);
    }

    /* ── Stop periodic send loop ── */
    stopSending() {
        if (this._sendInterval) {
            clearInterval(this._sendInterval);
            this._sendInterval = null;
        }
    }

    /* ── Clean disconnect ── */
    disconnect() {
        this.stopSending();
        if (this.conn) {
            try { this.conn.close(); } catch (e) {}
            this.conn = null;
        }
        if (this.peer) {
            try { this.peer.destroy(); } catch (e) {}
            this.peer = null;
        }
        this._setState(NetState.DISCONNECTED);
        this._retries = 0;
    }

    /* ── Error handler ── */
    _handleError(err) {
        console.warn('PeerJS error:', err);
        const msg = err.type === 'peer-unavailable'
            ? 'Room not found. Check the code and try again.'
            : err.type === 'network'
            ? 'Network error. Check your connection.'
            : 'Connection failed: ' + (err.message || err.type);
        this._setState(NetState.DISCONNECTED);
        if (this.onError) this.onError(msg);
    }
}
