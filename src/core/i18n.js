/**
 * i18n.js — 多语言模块
 * 游戏内不显示语言切换按钮，语言由 config/locales.js 的 DEFAULT_LANG 控制。
 */
import { LOCALES, DEFAULT_LANG } from 'config/locales.js';

class I18n {
  constructor() {
    this.lang = DEFAULT_LANG in LOCALES ? DEFAULT_LANG : 'en';
    this.table = LOCALES[this.lang] || LOCALES.en;
  }

  setLang(lang) {
    if (LOCALES[lang]) {
      this.lang = lang;
      this.table = LOCALES[lang];
      document.documentElement.lang = lang;
    }
  }

  getLang() {
    return this.lang;
  }

  /** 取文案；支持 {placeholder} 替换 */
  t(key, params) {
    let s = this.table[key] != null ? this.table[key] : key;
    if (params) {
      for (const k of Object.keys(params)) {
        s = s.replace(new RegExp(`\\{${k}\\}`, 'g'), String(params[k]));
      }
    }
    return s;
  }
}

export const i18n = new I18n();
export default i18n;