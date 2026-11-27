/**
 * share.js — 社媒分享模块
 * - 移动端：优先 Web Share API
 * - 桌面端：官方分享 URL
 * - TikTok / Instagram / YouTube：生成分享卡片 + 复制链接
 * - 分享卡片：Canvas 截取当前画面 + 昵称 + logo + 站点网址，导出 PNG
 */
import { GAME_CONFIG } from 'config/game.config.js';
import { i18n } from 'core/i18n.js';
import { storage } from 'core/storage.js';
import { track } from 'core/track.js';

const PLATFORMS = [
  { id: 'facebook', name: 'Facebook', color: '#1877F2', short: 'Fa' },
  { id: 'x', name: 'X', color: '#000000', short: 'X' },
  { id: 'reddit', name: 'Reddit', color: '#FF4500', short: 'Re' },
  { id: 'whatsapp', name: 'WhatsApp', color: '#25D366', short: 'Wa' },
  { id: 'telegram', name: 'Telegram', color: '#229ED9', short: 'Tg' },
  { id: 'linkedin', name: 'LinkedIn', color: '#0A66C2', short: 'Li' },
  { id: 'youtube', name: 'YouTube', color: '#FF0000', short: 'Yt' },
  { id: 'tiktok', name: 'TikTok', color: '#FE2C55', short: 'Tk' },
  { id: 'instagram', name: 'Instagram', color: '#E1306C', short: 'Ig' },
];

class Share {
  constructor() {
    this.url = GAME_CONFIG.share.siteUrl + GAME_CONFIG.share.gamePath;
    this.panel = document.getElementById('share-panel');
    this.nickname = storage.getNickname();
    this.canvasProvider = null; // () => canvas 或 null
  }

  /** UI 层注入「当前画面 canvas」提供器 */
  setCanvasProvider(fn) {
    this.canvasProvider = fn;
  }

  get shareText() {
    return i18n.t('shareText', { score: storage.getTotalScore() });
  }

  buildText() {
    const nick = this.nickname ? `@${this.nickname} ` : '';
    return `${nick}${this.shareText} ${this.url}`;
  }

  buildPlatformUrl(id) {
    const u = encodeURIComponent(this.url);
    const t = encodeURIComponent(this.shareText);
    const full = encodeURIComponent(this.buildText());
    switch (id) {
      case 'facebook': return `https://www.facebook.com/sharer/sharer.php?u=${u}`;
      case 'x': return `https://twitter.com/intent/tweet?url=${u}&text=${t}`;
      case 'reddit': return `https://www.reddit.com/submit?url=${u}&title=${t}`;
      case 'whatsapp': return `https://api.whatsapp.com/send?text=${full}`;
      case 'telegram': return `https://t.me/share/url?url=${u}&text=${t}`;
      case 'linkedin': return `https://www.linkedin.com/sharing/share-offsite/?url=${u}`;
      case 'youtube':
      case 'tiktok':
      case 'instagram':
        return null; // 无通用网页分享接口 -> 分享卡片
      default: return null;
    }
  }

  /** 打开分享面板（先补昵称，再展示面板） */
  async show() {
    this.nickname = storage.getNickname();
    await this.askNickname();
    this.renderPanel();
    track('share_panel_open');
  }

  hide() {
    if (this.panel) this.panel.classList.add('hidden');
  }

  askNickname() {
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.className = 'nickname-modal';
      wrap.innerHTML = `
        <div class="nickname-box">
          <div class="title">${i18n.t('enterNickname')}</div>
          <input type="text" maxlength="16" value="${this.escapeHtml(this.nickname)}" placeholder="${i18n.t('enterNickname')}" />
          <div class="actions">
            <button class="cancel" data-act="cancel">${i18n.t('close')}</button>
            <button data-act="ok">${i18n.t('shareTitle')}</button>
          </div>
        </div>`;
      document.body.appendChild(wrap);
      const input = wrap.querySelector('input');
      input.focus();
      const done = (val) => {
        this.nickname = val || '';
        storage.setNickname(this.nickname);
        wrap.remove();
        resolve();
      };
      wrap.querySelector('[data-act=ok]').addEventListener('click', () => done(input.value.trim()));
      wrap.querySelector('[data-act=cancel]').addEventListener('click', () => done(this.nickname));
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') done(input.value.trim());
      });
    });
  }

  escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  renderPanel() {
    const panel = this.panel;
    if (!panel) return;
    const grid = PLATFORMS.map((p) => {
      const url = this.buildPlatformUrl(p.id);
      if (url) {
        return `
          <button class="share-btn" data-id="${p.id}" data-url="${this.escapeHtml(url)}">
            <span class="icon" style="background:${p.color};color:#fff;border-radius:12px;width:44px;height:44px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:900;">${p.short}</span>
            <span class="label">${p.name}</span>
          </button>`;
      }
      return `
        <button class="share-btn" data-id="${p.id}" data-card="1">
          <span class="icon" style="background:${p.color};color:#fff;border-radius:12px;width:44px;height:44px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:900;">${p.short}</span>
          <span class="label">${p.name}</span>
        </button>`;
    }).join('');

    panel.innerHTML = `
      <div class="share-title">${i18n.t('shareTitle')}</div>
      <div class="share-grid">${grid}</div>
      <div class="share-panel-foot">
        <button class="btn" data-act="card">${i18n.t('shareCard')}</button>
        <button class="btn" data-act="copy">${i18n.t('copyLink')}</button>
      </div>`;

    panel.classList.remove('hidden');
    panel.querySelectorAll('.share-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        if (btn.dataset.card) {
          await this.makeCard(id);
          return;
        }
        const url = btn.dataset.url;
        const ok = await this.nativeOrOpen(id, url);
        track('share_click', { platform: id, result: ok ? 'ok' : 'skip' });
        this.hide();
      });
    });
    panel.querySelector('[data-act=card]').addEventListener('click', () => this.makeCard('card'));
    panel.querySelector('[data-act=copy]').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(this.buildText());
        this.toast(i18n.t('copied'));
      } catch (e) {
        this.toast(i18n.t('copyLink'));
      }
      track('share_click', { platform: 'copy', result: 'ok' });
    });
  }

  /** 移动端优先 Web Share API；否则打开新标签页 */
  async nativeOrOpen(id, url) {
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    if (isMobile && navigator.share) {
      try {
        await navigator.share({ title: GAME_CONFIG.title, text: this.buildText(), url: this.url });
        return true;
      } catch (e) {
        /* 用户取消分享，回退打开链接 */
      }
    }
    if (url) {
      window.open(url, '_blank', 'noopener');
      return true;
    }
    return false;
  }

  /** 生成分享卡片：截取当前画面 + 昵称 + logo + 站点网址，导出 PNG */
  async makeCard(platform = 'card') {
    const src = this.canvasProvider ? this.canvasProvider() : null;
    const cvs = document.createElement('canvas');
    cvs.width = 1080;
    cvs.height = 1920;
    const ctx = cvs.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 1920);
    g.addColorStop(0, '#6fd0f5');
    g.addColorStop(0.55, '#a9e8ff');
    g.addColorStop(1, '#d9f7c8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1080, 1920);

    // 游戏画面
    if (src) {
      try {
        const sw = src.width, sh = src.height;
        const scale = 960 / sw;
        const dh = sh * scale;
        ctx.drawImage(src, 0, 0, sw, sh, 60, 120, 960, dh);
        // 圆角遮罩
        ctx.save();
        ctx.globalCompositeOperation = 'destination-in';
        this.roundRect(ctx, 60, 120, 960, Math.min(dh, 1200));
        ctx.fill();
        ctx.restore();
      } catch (e) {
        /* ignore */
      }
    }

    // 头部标题（按语言单一输出，禁止中英混排）
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    ctx.font = '900 84px "Segoe UI", "PingFang SC", sans-serif';
    ctx.shadowColor = 'rgba(40,120,70,.5)';
    ctx.shadowBlur = 24;
    ctx.fillText('BrickOut', 540, 90);
    ctx.font = '900 72px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(i18n.getLang() === 'zh' ? '农场打砖块' : 'Farm', 540, 176);
    ctx.shadowBlur = 0;

    // 邀请文案
    const nick = this.nickname ? `@${this.nickname} ` : '';
    ctx.fillStyle = '#2e7d54';
    ctx.font = '800 52px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillText(`${nick}${i18n.t('shareHint')}`, 540, 1480);

    ctx.font = '700 44px "Segoe UI", "PingFang SC", sans-serif';
    ctx.fillStyle = '#4a7a58';
    ctx.fillText(GAME_CONFIG.share.siteUrl, 540, 1580);

    // 底部二维码示意区（真实场景可替换为二维码库生成的 URL 二维码）
    ctx.fillStyle = '#fff';
    this.roundRect(ctx, 390, 1650, 300, 300);
    ctx.fill();
    ctx.strokeStyle = '#2e7d54';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = '#2e7d54';
    ctx.font = '800 34px "Segoe UI", sans-serif';
    ctx.fillText('pipygames.com', 540, 1800);

    const dataUrl = cvs.toDataURL('image/png');
    const a = document.createElement('a');
    a.download = `brickout-share-${platform}.png`;
    a.href = dataUrl;
    a.click();
    track('share_card', { platform });
    this.toast(i18n.t('shareCard') + ' ✓');
  }

  roundRect(ctx, x, y, w, h, r = 28) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  toast(msg) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), 1800);
  }
}

export const share = new Share();
export default share;