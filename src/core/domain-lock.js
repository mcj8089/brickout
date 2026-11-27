/**
 * domain-lock.js — 域名锁
 * 仅允许本地 localhost 与 pipygames.com 正常运行；
 * 其他域名加载完成后等待 redirectDelay 毫秒自动跳转。
 */
import { DOMAINS_CONFIG } from 'config/domains.config.js';

function isAllowed(host) {
  const h = (host || '').toLowerCase().replace(/:\d+$/, '');
  return DOMAINS_CONFIG.allowed.some((d) => {
    const dd = d.toLowerCase();
    return h === dd || h.endsWith('.' + dd) || h === '0.0.0.0' || h === '[::1]';
  });
}

/**
 * 校验域名并返回是否处于白名单。
 * 非白名单：延迟 redirectDelay 后跳转，返回 false。
 */
export function checkDomainLock() {
  if (!DOMAINS_CONFIG.enabled) return true;
  const host = window.location.hostname || '';
  if (isAllowed(host)) return true;

  if (DOMAINS_CONFIG.showNotice) {
    const el = document.getElementById('boot-health');
    if (el) el.textContent = `This game is available at ${DOMAINS_CONFIG.redirectUrl}`;
  }
  setTimeout(() => {
    try {
      window.location.replace(DOMAINS_CONFIG.redirectUrl);
    } catch (e) {
      /* ignore */
    }
  }, DOMAINS_CONFIG.redirectDelay);
  return false;
}

export function isDomainAllowed() {
  return isAllowed(window.location.hostname || '');
}

export default { checkDomainLock, isDomainAllowed };