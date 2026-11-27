/**
 * storage.js — 本地存档模块（localStorage 封装）
 */
import { GAME_CONFIG } from 'config/game.config.js';

const PREFIX = GAME_CONFIG.storage.prefix;

class Storage {
  get(key, fallback = null) {
    try {
      const v = localStorage.getItem(PREFIX + key);
      if (v == null) return fallback;
      return JSON.parse(v);
    } catch (e) {
      return fallback;
    }
  }

  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      /* storage unavailable */
    }
  }

  remove(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch (e) {
      /* ignore */
    }
  }

  getNumber(key, fallback = 0) {
    const v = this.get(key, fallback);
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  getBool(key, fallback = false) {
    const v = this.get(key, null);
    return v == null ? fallback : !!v;
  }

  // ---- 业务快捷方法 ----
  getTotalScore() { return this.getNumber(GAME_CONFIG.storage.keys.totalScore, 0); }
  setTotalScore(v) { this.set(GAME_CONFIG.storage.keys.totalScore, Math.max(0, Math.round(v))); }

  getLevel() { return this.getNumber(GAME_CONFIG.storage.keys.level, 1); }
  setLevel(v) { this.set(GAME_CONFIG.storage.keys.level, Math.max(1, Math.min(GAME_CONFIG.levels.count, Math.round(v)))); }

  getSoundEnabled() { return this.getBool(GAME_CONFIG.storage.keys.sound, true); }
  setSoundEnabled(v) { this.set(GAME_CONFIG.storage.keys.sound, !!v); }

  getMusicEnabled() { return this.getBool(GAME_CONFIG.storage.keys.music, true); }
  setMusicEnabled(v) { this.set(GAME_CONFIG.storage.keys.music, !!v); }

  getTutorialSeen() { return this.getBool(GAME_CONFIG.storage.keys.tutorialSeen, false); }
  setTutorialSeen(v) { this.set(GAME_CONFIG.storage.keys.tutorialSeen, !!v); }

  getNickname() { return String(this.get(GAME_CONFIG.storage.keys.nickname, '') || ''); }
  setNickname(v) { this.set(GAME_CONFIG.storage.keys.nickname, String(v || '').slice(0, 16)); }
}

export const storage = new Storage();
export default storage;