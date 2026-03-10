/* ── hud.js ── Score, timer, messages ── */

class HUD {
    constructor() {
        this.scoreEl = document.getElementById('score-display');
        this.playerScoreEl = document.getElementById('player-score');
        this.aiScoreEl = document.getElementById('ai-score');
        this.timerEl = document.getElementById('timer');
        this.messageEl = document.getElementById('message-display');
        this.meterContainer = document.getElementById('shot-meter-container');
        this.meterFill = document.getElementById('shot-meter-fill');
        this.sweetSpot = document.getElementById('shot-meter-sweet');
        this.messageTimeout = null;
    }

    updateScore(pScore, aScore) {
        this.playerScoreEl.textContent = pScore;
        this.aiScoreEl.textContent = aScore;
    }

    updateTimer(secondsLeft) {
        const m = Math.floor(secondsLeft / 60);
        const s = Math.floor(secondsLeft % 60);
        this.timerEl.textContent = m + ':' + String(s).padStart(2, '0');
    }

    showMessage(text, duration) {
        duration = duration || 1500;
        this.messageEl.textContent = text;
        this.messageEl.style.opacity = '1';
        clearTimeout(this.messageTimeout);
        this.messageTimeout = setTimeout(() => {
            this.messageEl.style.opacity = '0';
        }, duration);
    }

    showShotMeter(pct, sweetPct) {
        this.meterContainer.style.display = 'block';
        this.meterFill.style.width = (pct * 100) + '%';
        if (this.sweetSpot && sweetPct !== undefined) {
            this.sweetSpot.style.left = ((sweetPct * 100) - 4) + '%';
        }
    }

    hideShotMeter() {
        this.meterContainer.style.display = 'none';
        this.meterFill.style.width = '0%';
    }
}
