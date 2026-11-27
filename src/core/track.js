/**
 * track.js — 独立埋点模块
 * 从 sdk.js 拆出，避免 sdk <-> share / sdk <-> ads 的 ES Module 循环导入导致 TDZ 报错。
 * 所有需要埋点的模块统一从本模块导入 track。
 */
import { i18n } from 'core/i18n.js';
import { storage } from 'core/storage.js';

const EVENTS = [];
const DEBUG = true;

/** 通用埋点：记录事件与参数，供裂变/留存分析使用 */
export function track(event, data = {}) {
  const entry = {
    event,
    ts: Date.now(),
    lang: i18n.getLang(),
    ...data,
  };
  EVENTS.push(entry);
  if (DEBUG) {
    // eslint-disable-next-line no-console
    console.log('[SDK]', event, data);
  }
  // 可扩展：上报到自有分析服务
  try {
    const buf = storage.get('sdk_events', []);
    buf.push(entry);
    if (buf.length > 500) buf.splice(0, buf.length - 500);
    storage.set('sdk_events', buf);
  } catch (e) {
    /* ignore */
  }
}

export default track;