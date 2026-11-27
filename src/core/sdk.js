/**
 * sdk.js — 公共 SDK：埋点、域名校验、广告、存档、分享统一定位
 * track 独立到 core/track.js，避免 sdk <-> share / sdk <-> ads 循环导入 TDZ。
 * share.js / ads.js 已改为从 core/track.js 导入 track，图无环，同步引用安全。
 */
import { checkDomainLock } from 'core/domain-lock.js';
import { ads } from 'core/ads.js';
import { storage } from 'core/storage.js';
import { share } from 'core/share.js';
import { i18n } from 'core/i18n.js';
import { track } from 'core/track.js';

export { track };

export const sdk = {
  track,
  domainLock: checkDomainLock,
  ads,
  storage,
  share,
  i18n,
};

/** 启动公共 SDK：域名校验 -> 广告初始化 -> 埋点 */
export async function initSDK() {
  const allowed = checkDomainLock();
  track('game_load', { allowed });
  await ads.init();
  return { allowed };
}

export default sdk;