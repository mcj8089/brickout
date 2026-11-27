/**
 * ads.config.js
 * 广告 SDK 预设配置位：预留广告账号接入能力。当前 enabled=false，
 * 接入真实广告账号时只需填充 provider 与广告位 ID 并开启开关。
 */

export const ADS_CONFIG = {
  // 总开关：false 时不加载任何广告 SDK
  enabled: false,

  // 广告渠道：'none' | 'admob' | 'unity' | 'ironsource' | 'pangle' ...
  provider: 'none',

  // 插屏广告（关卡切换/暂停后展示）
  interstitial: {
    adUnitId: '',
    frequency: 3,       // 每 N 次关卡切换展示一次（0 表示不展示）
    cooldownSec: 60,    // 两次展示最小间隔
  },

  // Banner 广告
  banner: {
    adUnitId: '',
    enabled: false,
    position: 'bottom', // 'top' | 'bottom'
  },

  // 激励视频广告（复活/加倍奖励）
  rewarded: {
    adUnitId: '',
    enabled: false,
    rewardType: 'extraLife', // extraLife | doubleScore
  },

  // 广告节流与调试
  debug: {
    logEvents: true,
    simulate: true,     // 未接入真实 SDK 时模拟事件流，便于验证埋点链路
  },
};