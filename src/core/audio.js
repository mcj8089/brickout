/**
 * audio.js — 音频模块
 * 优先播放 assets/audio/ 下的原创音效/BGM；文件未就绪时自动使用
 * WebAudio 程序化兜底合成（保证任何情况下都有声音）。
 */
import { GAME_CONFIG } from 'config/game.config.js';
import { storage } from 'core/storage.js';

class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.bgmGain = null;
    this.bgmSource = null;
    this.bgmBuffer = null;
    this.buffers = {};
    this.enabled = true;
    this.musicEnabled = true;
    this.nodes = {};
    this._oscStep = 0;
  }

  ensureCtx() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);
    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = 0.5;
    this.bgmGain.connect(this.master);
    return this.ctx;
  }

  /** 用户手势后调用（浏览器自动播放策略） */
  unlock() {
    this.ensureCtx();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  applyPrefs() {
    this.enabled = storage.getSoundEnabled();
    this.musicEnabled = storage.getMusicEnabled();
    if (this.bgmGain) {
      this.bgmGain.gain.value = this.musicEnabled ? 0.5 : 0;
    }
  }

  /** 预加载 assets/audio 下的文件（BGM 为 data url 或加载失败时忽略） */
  async load() {
    this.applyPrefs();
    const names = ['button', 'startgame', 'bounce', 'break', 'ironhit', 'explosion', 'rocket', 'boss_hit', 'bonus', 'fireball', 'shield', 'gamewon', 'gameover', 'levelclear', 'bgm'];
    const base = 'assets/audio/';
    for (const n of names) {
      try {
        const res = await fetch(base + n + '.wav');
        if (!res.ok) continue;
        const buf = await res.arrayBuffer();
        const audioBuf = this.ctx ? await this.ctx.decodeAudioData(buf) : null;
        if (audioBuf) this.buffers[n] = audioBuf;
      } catch (e) {
        /* 文件缺失时用合成兜底 */
      }
    }
  }

  /* ---------- 播放 ---------- */
  play(name, { vol = 0.8, loop = false, pitch = 1 } = {}) {
    if (!this.enabled && !loop) return;
    this.ensureCtx();
    if (!this.ctx) return;
    if (this.buffers[name]) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers[name];
      const g = this.ctx.createGain();
      g.gain.value = vol;
      g.connect(this.master);
      src.connect(g);
      src.loop = loop;
      src.playbackRate.value = pitch;
      src.start();
      return src;
    }
    // 合成兜底
    if (loop) return this.synthBgm();
    this.synthSfx(name, vol);
    return null;
  }

  /* ---------- WebAudio 程序化合成（原创、无版权问题） ---------- */
  synthSfx(name, vol) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const out = (freq, dur, type = 'sine', gain = vol, when = 0, slideTo = null) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0 + when);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + when + dur);
      g.gain.setValueAtTime(0.0001, t0 + when);
      g.gain.exponentialRampToValueAtTime(gain, t0 + when + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + when + dur);
      o.connect(g); g.connect(this.master);
      o.start(t0 + when); o.stop(t0 + when + dur + 0.05);
    };
    switch (name) {
      case 'button': out(660, 0.12, 'sine', vol); out(990, 0.1, 'triangle', vol * 0.6, 0.03); break;
      case 'startgame': out(440, 0.15, 'triangle', vol); out(660, 0.15, 'triangle', vol, 0.12); out(880, 0.2, 'triangle', vol, 0.24); break;
      case 'bounce': out(320, 0.1, 'sine', vol * 0.7, 0, 220); break;
      case 'break': out(520, 0.08, 'square', vol * 0.35, 0, 300); out(880, 0.12, 'sine', vol, 0.02, 520); break;
      case 'ironhit': out(180, 0.12, 'square', vol * 0.4, 0, 120); break;
      case 'explosion':
        out(120, 0.5, 'sawtooth', vol * 0.5, 0, 40);
        out(80, 0.7, 'sine', vol * 0.8, 0.02, 30);
        break;
      case 'bonus': out(660, 0.12, 'sine', vol); out(880, 0.12, 'sine', vol, 0.09); out(1320, 0.18, 'sine', vol, 0.18); break;
      case 'gamewon':
        [523, 659, 784, 1047].forEach((f, i) => out(f, 0.22, 'triangle', vol, i * 0.14));
        break;
      case 'gameover':
        [392, 330, 262, 196].forEach((f, i) => out(f, 0.3, 'sawtooth', vol * 0.45, i * 0.2));
        break;
      case 'levelclear':
        [523, 659, 784].forEach((f, i) => out(f, 0.18, 'triangle', vol, i * 0.12));
        break;
      default: out(440, 0.1, 'sine', vol);
    }
  }

  synthBgm() {
    // 简单田园风循环（C 大调琶音）
    const ctx = this.ctx;
    if (!ctx || this.bgmSource) return null;
    const dur = 8;
    const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const d = buf.getChannelData(0);
    const chords = [
      [261.6, 329.6, 392.0], [329.6, 392.0, 493.9], [349.2, 440.0, 523.3], [293.7, 349.2, 440.0],
    ];
    const steps = 64;
    for (let i = 0; i < steps; i++) {
      const chord = chords[Math.floor((i * 4) / steps) % chords.length];
      const f = chord[i % chord.length];
      const start = (i / steps) * dur;
      for (let s = 0; s < ctx.sampleRate * 0.45; s++) {
        const t = s / ctx.sampleRate;
        const idx = Math.floor((start + t) * ctx.sampleRate);
        if (idx >= d.length) break;
        const env = Math.exp(-3.5 * t);
        d[idx] += 0.12 * env * Math.sin(2 * Math.PI * f * t);
      }
      // 低音
      const bass = chord[0] / 2;
      const bStart = start; const bDur = dur / 4;
      for (let s = 0; s < ctx.sampleRate * bDur; s++) {
        const t = s / ctx.sampleRate;
        const idx = Math.floor((bStart + t) * ctx.sampleRate);
        if (idx >= d.length) break;
        d[idx] += 0.10 * Math.exp(-1.2 * t) * Math.sin(2 * Math.PI * bass * t);
      }
    }
    this.bgmBuffer = buf;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.bgmGain);
    src.start();
    this.bgmSource = src;
    return src;
  }

  startBgm() {
    if (!this.musicEnabled) return;
    this.ensureCtx();
    if (!this.ctx) return;
    if (this.bgmSource) return;
    if (this.buffers.bgm) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers.bgm;
      src.loop = true;
      src.connect(this.bgmGain);
      src.start();
      this.bgmSource = src;
    } else {
      this.synthBgm();
    }
    if (this.bgmGain) this.bgmGain.gain.value = 0.5;
  }

  stopBgm() {
    if (this.bgmGain) this.bgmGain.gain.value = 0;
  }
}

export const audio = new AudioManager();
export default audio;