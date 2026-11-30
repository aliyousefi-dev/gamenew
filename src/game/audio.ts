class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public unlock() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(m: boolean) {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0
  ) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    const jitter = 0.94 + Math.random() * 0.12;
    osc.frequency.setValueAtTime(freqStart * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd * jitter), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, gainPeak: number, highpassHz = 600) {
    if (this.muted || !this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const frameCount = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frameCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpassHz;

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  public playSwing(heavy = false) {
    this.unlock();
    this.playNoise(heavy ? 0.16 : 0.1, heavy ? 0.14 : 0.09, heavy ? 420 : 900);
    this.playTone(heavy ? 240 : 340, heavy ? 90 : 140, heavy ? 0.15 : 0.09, 'triangle', 0.06);
  }

  public playHit(isCrit = false, shieldBlocked = false) {
    this.unlock();
    if (shieldBlocked) {
      this.playTone(760, 420, 0.11, 'square', 0.08);
      this.playTone(1140, 880, 0.09, 'triangle', 0.06);
      return;
    }
    if (isCrit) {
      this.playTone(150, 48, 0.22, 'sawtooth', 0.15);
      this.playTone(980, 1480, 0.18, 'sine', 0.1, 0.02);
      this.playNoise(0.14, 0.16, 300);
    } else {
      this.playTone(180, 62, 0.12, 'sawtooth', 0.11);
      this.playNoise(0.08, 0.1, 500);
    }
  }

  public playPlayerHurt() {
    this.unlock();
    this.playTone(130, 45, 0.24, 'sawtooth', 0.16);
    this.playNoise(0.15, 0.14, 250);
  }

  public playRoll() {
    this.unlock();
    this.playNoise(0.13, 0.08, 350);
    this.playTone(220, 120, 0.12, 'sine', 0.05);
  }

  public playCast() {
    this.unlock();
    this.playTone(540, 1080, 0.16, 'sine', 0.07);
    this.playTone(810, 1320, 0.12, 'triangle', 0.04, 0.02);
  }

  public playSkill() {
    this.unlock();
    this.playTone(320, 740, 0.24, 'sawtooth', 0.09);
    this.playNoise(0.18, 0.1, 600);
  }

  public playUltimate() {
    this.unlock();
    this.playTone(110, 440, 0.45, 'sawtooth', 0.14);
    this.playTone(220, 880, 0.4, 'triangle', 0.09, 0.04);
    this.playNoise(0.32, 0.16, 200);
  }

  public playFlask() {
    this.unlock();
    this.playTone(523, 784, 0.22, 'sine', 0.09);
    this.playTone(659, 1046, 0.28, 'sine', 0.08, 0.07);
  }

  public playRunePickup() {
    this.unlock();
    this.playTone(880, 1320, 0.1, 'sine', 0.05);
  }

  public playGraceRest() {
    this.unlock();
    this.playTone(293.66, 293.66, 0.5, 'sine', 0.08);
    this.playTone(440, 440, 0.55, 'sine', 0.07, 0.08);
    this.playTone(587.33, 587.33, 0.65, 'triangle', 0.06, 0.16);
  }

  public playBossAwaken() {
    this.unlock();
    this.playTone(92, 55, 0.85, 'sawtooth', 0.16);
    this.playTone(138, 82, 0.85, 'triangle', 0.12, 0.05);
  }

  public playEnemyTelegraph() {
    this.unlock();
    this.playTone(480, 760, 0.14, 'triangle', 0.045);
  }

  public playVictory() {
    this.unlock();
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.01, 0.55, 'triangle', 0.09, idx * 0.13);
    });
  }

  public playDefeat() {
    this.unlock();
    this.playTone(196, 130.81, 0.7, 'sawtooth', 0.11);
    this.playTone(146.83, 98, 0.9, 'triangle', 0.1, 0.22);
  }
}

export const soundEngine = new SoundEngine();
