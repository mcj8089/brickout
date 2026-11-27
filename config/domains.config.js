/**
 * domains.config.js
 * 域名锁配置：游戏仅允许在本地 localhost 与 pipygames.com 下正常运行，
 * 其他域名加载完成后等待 redirectDelay 毫秒自动跳转至 redirectUrl。
 */

export const DOMAINS_CONFIG = {
  enabled: true,

  // 白名单域名（子串匹配，localhost / 127.0.0.1 用于本地开发）
  allowed: ['localhost', '127.0.0.1', 'pipygames.com'],

  // 跳转目标（非白名单域名访问时的落地页）
  redirectUrl: 'https://pipygames.com',

  // 加载完成后的等待时间（毫秒）
  redirectDelay: 3000,

  // 是否在跳转前显示提示（true 会在页面上短暂展示提示文案）
  showNotice: true,
};