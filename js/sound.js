/* ── sound.js ── Web Audio API synthesized sound effects ── */

class SoundManager {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.noiseBuffer = null;
        this._muted = false;
        this._volume = 0.5;

        // Cooldown tracking to prevent sound spam
        this._lastPlay = {};

        // Crowd ambient state
        this._crowdSource = null;
        this._crowdGain = null;
    }

    /* ── Initialize AudioContext (call on first user gesture) ── */
    init() {
        if (this.ctx) return;
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this._volume;
        this.masterGain.connect(this.ctx.destination);

        // Pre-generate white noise buffer (2 seconds)
        const sr = this.ctx.sampleRate;
        this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        // Resume context if suspended (autoplay policy)
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    /* ── Helpers ── */
    _canPlay(name, cooldown) {
        if (!this.ctx || this._muted) return false;
        const now = this.ctx.currentTime;
        if (this._lastPlay[name] && now - this._lastPlay[name] < cooldown) return false;
        this._lastPlay[name] = now;
        return true;
    }

    _noise(duration, filterType, filterFreq, volume, startTime) {
        const t = startTime || this.ctx.currentTime;
        const source = this.ctx.createBufferSource();
        source.buffer = this.noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = filterType || 'lowpass';
        filter.frequency.value = filterFreq || 1000;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(volume || 0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        source.start(t);
        source.stop(t + duration + 0.05);
        return { source, filter, gain };
    }

    _tone(freq, duration, type, volume, startTime) {
        const t = startTime || this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = type || 'sine';
        osc.frequency.value = freq;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(volume || 0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(t);
        osc.stop(t + duration + 0.05);
        return { osc, gain };
    }

    /* ── Volume control ── */
    setVolume(v) {
        this._volume = Math.max(0, Math.min(1, v));
        if (this.masterGain) {
            this.masterGain.gain.value = this._muted ? 0 : this._volume;
        }
    }

    mute() {
        this._muted = true;
        if (this.masterGain) this.masterGain.gain.value = 0;
    }

    unmute() {
        this._muted = false;
        if (this.masterGain) this.masterGain.gain.value = this._volume;
    }

    toggleMute() {
        if (this._muted) this.unmute(); else this.mute();
        return this._muted;
    }

    /* ═══════════════════════════════════════════════════
       BASKETBALL SOUNDS
       ═══════════════════════════════════════════════════ */

    /* Dribble — low thump */
    dribble() {
        if (!this._canPlay('dribble', 0.3)) return;
        this._noise(0.05, 'lowpass', 300, 0.12);
        this._tone(120, 0.04, 'sine', 0.08);
    }

    /* Floor bounce — scales with velocity */
    bounce(velocity) {
        if (!this._canPlay('bounce', 0.1)) return;
        const v = Math.min(1, (velocity || 3) / 10);
        const freq = 100 + v * 80;
        this._noise(0.06, 'lowpass', 250 + v * 200, 0.06 + v * 0.08);
        this._tone(freq, 0.05, 'sine', 0.04 + v * 0.06);
    }

    /* Rim hit — metallic ring */
    rimHit() {
        if (!this._canPlay('rimHit', 0.15)) return;
        const t = this.ctx.currentTime;

        // Metallic triangle wave sweep
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(800, t);
        osc.frequency.exponentialRampToValueAtTime(400, t + 0.15);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.25);

        // High-freq noise click
        this._noise(0.04, 'highpass', 2500, 0.06);
    }

    /* Backboard hit — deep thud */
    backboardHit() {
        if (!this._canPlay('backboard', 0.15)) return;
        this._noise(0.08, 'lowpass', 500, 0.1);
        this._tone(200, 0.06, 'sine', 0.08);
    }

    /* Swish — net swoosh (the satisfying score sound) */
    swish() {
        if (!this._canPlay('swish', 0.5)) return;
        const t = this.ctx.currentTime;

        // Bandpass filtered noise with sweeping frequency
        const source = this.ctx.createBufferSource();
        source.buffer = this.noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(3000, t);
        filter.frequency.exponentialRampToValueAtTime(6000, t + 0.05);
        filter.frequency.exponentialRampToValueAtTime(2000, t + 0.2);
        filter.Q.value = 1.5;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.15, t);
        gain.gain.linearRampToValueAtTime(0.12, t + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        source.start(t);
        source.stop(t + 0.3);
    }

    /* Shot release — quick whoosh */
    shotRelease() {
        if (!this._canPlay('shot', 0.3)) return;
        const t = this.ctx.currentTime;

        const source = this.ctx.createBufferSource();
        source.buffer = this.noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(500, t);
        filter.frequency.exponentialRampToValueAtTime(3000, t + 0.1);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        source.start(t);
        source.stop(t + 0.15);
    }

    /* ═══════════════════════════════════════════════════
       PLAYER SOUNDS
       ═══════════════════════════════════════════════════ */

    /* Jump — upward pitch sweep */
    jump() {
        if (!this._canPlay('jump', 0.2)) return;
        const t = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(200, t);
        osc.frequency.exponentialRampToValueAtTime(400, t + 0.08);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.06, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.12);
    }

    /* Land — muted thud */
    land() {
        if (!this._canPlay('land', 0.15)) return;
        this._noise(0.06, 'lowpass', 200, 0.08);
        this._tone(80, 0.04, 'sine', 0.05);
    }

    /* Steal — quick snatch */
    steal() {
        if (!this._canPlay('steal', 0.3)) return;
        this._noise(0.04, 'bandpass', 1500, 0.1);
        this._tone(600, 0.05, 'square', 0.04);
    }

    /* ═══════════════════════════════════════════════════
       GAME STATE SOUNDS
       ═══════════════════════════════════════════════════ */

    /* Countdown beep (3, 2, 1) */
    countdown() {
        if (!this._canPlay('countdown', 0.5)) return;
        this._tone(600, 0.15, 'sine', 0.12);
    }

    /* GO! — higher, longer beep */
    countdownGo() {
        if (!this._canPlay('go', 0.5)) return;
        const t = this.ctx.currentTime;

        // Two-note chord for "GO!"
        this._tone(900, 0.3, 'sine', 0.1);

        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.value = 1200;
        const gain2 = this.ctx.createGain();
        gain2.gain.setValueAtTime(0.06, t);
        gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        osc2.connect(gain2);
        gain2.connect(this.masterGain);
        osc2.start(t);
        osc2.stop(t + 0.35);
    }

    /* Game-over buzzer — classic horn */
    buzzer() {
        if (!this._canPlay('buzzer', 1.0)) return;
        const t = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 200;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.15, t);
        gain.gain.setValueAtTime(0.15, t + 0.5);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 1.0);

        // Second harmonic for richer buzz
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sawtooth';
        osc2.frequency.value = 201;  // slight detune for thickness
        const gain2 = this.ctx.createGain();
        gain2.gain.setValueAtTime(0.08, t);
        gain2.gain.setValueAtTime(0.08, t + 0.5);
        gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
        osc2.connect(gain2);
        gain2.connect(this.masterGain);
        osc2.start(t);
        osc2.stop(t + 1.0);
    }

    /* ═══════════════════════════════════════════════════
       POWERUP SOUNDS
       ═══════════════════════════════════════════════════ */

    /* Powerup pickup — rising chime */
    powerupPickup() {
        if (!this._canPlay('pickup', 0.3)) return;
        const t = this.ctx.currentTime;

        // First note
        this._tone(400, 0.12, 'sine', 0.1, t);
        // Second note (higher, slight delay)
        this._tone(600, 0.12, 'sine', 0.1, t + 0.08);
        // Third note (highest)
        this._tone(800, 0.15, 'sine', 0.08, t + 0.16);
    }

    /* Powerup activate — energy burst */
    powerupActivate() {
        if (!this._canPlay('activate', 0.3)) return;
        const t = this.ctx.currentTime;

        // Sawtooth sweep up
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, t);
        osc.frequency.exponentialRampToValueAtTime(1000, t + 0.12);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.2);

        // Noise burst
        this._noise(0.1, 'highpass', 1500, 0.08, t);
    }

    /* ═══════════════════════════════════════════════════
       CROWD SOUNDS
       ═══════════════════════════════════════════════════ */

    /* Start ambient crowd murmur (looping) */
    startCrowdAmbience() {
        if (!this.ctx || this._crowdSource) return;

        const source = this.ctx.createBufferSource();
        source.buffer = this.noiseBuffer;
        source.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 700;
        filter.Q.value = 0.8;

        // Second filter for more natural shape
        const filter2 = this.ctx.createBiquadFilter();
        filter2.type = 'lowpass';
        filter2.frequency.value = 1200;

        const gain = this.ctx.createGain();
        gain.gain.value = 0.04;

        source.connect(filter);
        filter.connect(filter2);
        filter2.connect(gain);
        gain.connect(this.masterGain);
        source.start();

        this._crowdSource = source;
        this._crowdGain = gain;
    }

    /* Stop ambient crowd noise */
    stopCrowdAmbience() {
        if (!this._crowdSource) return;
        const t = this.ctx.currentTime;
        this._crowdGain.gain.linearRampToValueAtTime(0, t + 0.5);
        const src = this._crowdSource;
        setTimeout(() => {
            try { src.stop(); } catch(e) {}
        }, 600);
        this._crowdSource = null;
        this._crowdGain = null;
    }

    /* Crowd cheer burst (on score) */
    crowdCheer(intensity) {
        if (!this._canPlay('cheer', 0.4)) return;
        const t = this.ctx.currentTime;
        intensity = intensity || 1;

        const duration = 0.5 + intensity * 0.3;
        const vol = 0.1 + intensity * 0.07;

        // Broadband cheer noise
        const source = this.ctx.createBufferSource();
        source.buffer = this.noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(800, t);
        filter.frequency.linearRampToValueAtTime(1500, t + 0.1);
        filter.frequency.linearRampToValueAtTime(1000, t + duration);
        filter.Q.value = 0.5;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(vol, t + 0.08);
        gain.gain.setValueAtTime(vol, t + duration * 0.3);
        gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        source.start(t);
        source.stop(t + duration + 0.1);

        // Brief bump to ambient crowd if running
        if (this._crowdGain) {
            this._crowdGain.gain.linearRampToValueAtTime(0.08, t + 0.1);
            this._crowdGain.gain.linearRampToValueAtTime(0.04, t + duration);
        }
    }
}
