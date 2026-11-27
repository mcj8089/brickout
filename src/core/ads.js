/**
 * ads.js — 广告 SDK 预设（预留配置位，默认关闭）
 * 接入真实广告账号时：config/ads.config.js 填 provider 与广告位 ID 并开启开关，
 * 并在本模块 loadProvider() 中接入对应 SDK 初始化与展示逻辑。
 */
import { ADS_CONFIG } from 'config/ads.config.js';
import { track } from 'core/track.js';

class Ads {
  constructor() {
    this.config = ADS_CONFIG;
    this.ready = false;
    this.lastInterstitialAt = 0;
    this.levelSwitchCount = 0;
  }

  get enabled() {
    return !!this.config.enabled && this.config.provider !== 'none';
  }

  /** 初始化广告 SDK（不启用时不加载任何东西） */
  async init() {
    if (!this.enabled) {
      track('ad_init_skipped', { provider: this.config.provider });
      return;
    }
    // TODO: 在此调用渠道 SDK（如 admob/unity），并设置 ready=true
    if (this.config.debug.simulate) {
      await new Promise((r) => setTimeout(r, 100));
      this.ready = true;
      track('ad_init', { provider: this.config.provider });
    }
  }

  shouldShowInterstitial(levelSwitch = false) {
    if (!this.enabled || !this.ready) return false;
    if (levelSwitch) this.levelSwitchCount += 1;
    const cfg = this.config.interstitial;
    if (!cfg.frequency) return false;
    if (this.levelSwitchCount < cfg.frequency) return false;
    const now = Date.now();
    if (now - this.lastInterstitialAt < cfg.cooldownSec * 1000) return false;
    return true;
  }

  async showInterstitial() {
    if (!this.enabled || !this.ready) return false;
    this.levelSwitchCount = 0;
    this.lastInterstitialAt = Date.now();
    // TODO: 渠道插屏展示
    if (this.config.debug.simulate) {
      track('ad_interstitial', { shown: true, simulate: true });
      return true;
    }
    return false;
  }

  async showRewarded() {
    if (!this.enabled || !this.ready) return false;
    // TODO: 渠道激励视频
    if (this.config.debug.simulate) {
      track('ad_rewarded', { shown: true, simulate: true });
      return true;
    }
    return false;
  }
}

export const ads = new Ads();
export default ads;