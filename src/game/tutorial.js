/**
 * tutorial.js — 玩法引导动画（新手教学 + 实时提示）
 * 分步新手教学：手指/鼠标/按键高亮动画 + 气泡文案；支持跳过与重看。
 * 实时提示：呼吸光环 + 指向箭头（可拾取物、可交互按钮、弱点、过关路径）。
 */
import { GAME_CONFIG } from 'config/game.config.js';
import { i18n } from 'core/i18n.js';
import { storage } from 'core/storage.js';

const W = GAME_CONFIG.layout.width;
const H = GAME_CONFIG.layout.height;

export class Tutorial {
  constructor(game) {
    this.game = game;
    this.steps = [
      { key: 'tutorialStep1Title', desc: 'tutorialStep1Desc', zone: 'paddle' },
      { key: 'tutorialStep2Title', desc: 'tutorialStep2Desc', zone: 'ball' },
      { key: 'tutorialStep3Title', desc: 'tutorialStep3Desc', zone: 'bonus' },
      { key: 'tutorialStep4Title', desc: 'tutorialStep4Desc', zone: 'level' },
    ];
    this.index = -1;
    this.active = false;
    this.t = 0;
    this.skipped = false;
    this.bubble = null;
  }

  get isMobile() {
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  }

  /** 首次进入游戏后调用一次 */
  startIfNeeded() {
    if (storage.getTutorialSeen()) return;
    this.start();
  }

  start() {
    this.active = true;
    this.index = 0;
    this.t = 0;
    this.showStep();
  }

  /** 设置 → 玩法教学：手动重看 */
  replay() {
    this.start();
  }

  skip() {
    this.active = false;
    this.index = -1;
    storage.setTutorialSeen(true);
    this.hideBubble();
    trackTutorial('skip');
  }

  hideBubble() {
    if (this.bubble && this.bubble.parentNode) this.bubble.parentNode.removeChild(this.bubble);
    this.bubble = null;
  }

  showStep() {
    this.t = 0;
    const step = this.steps[this.index];
    if (!step) { this.skip(); return; }
    this.hideBubble();
    const ui = document.getElementById('game-ui');
    const div = document.createElement('div');
    div.className = 'tutorial-bubble';
    const title = i18n.t(step.key);
    const desc = i18n.t(step.desc);
    div.innerHTML = `
      <div class="tb-card">
        <div class="tb-title">${title}</div>
        <div class="tb-desc">${desc}</div>
        <div class="tb-foot">
          <button class="tb-btn ghost" data-act="skip">${i18n.t('skip')}</button>
          <button class="tb-btn" data-act="next">${this.index < this.steps.length - 1 ? '→' : '✓'}</button>
        </div>
      </div>`;
    // 定位气泡到目标区域
    const zone = this.zoneRect(step.zone);
    div.style.left = `${zone.x + zone.w / 2}px`;
    div.style.top = `${zone.y - 30}px`;
    div.style.transform = 'translate(-50%, -100%)';
    ui.appendChild(div);
    this.bubble = div;
    div.querySelector('[data-act=skip]').addEventListener('click', () => this.skip());
    div.querySelector('[data-act=next]').addEventListener('click', () => {
      if (this.index < this.steps.length - 1) {
        this.index += 1;
        this.showStep();
      } else {
        this.skip();
      }
    });
  }

  zoneRect(zone) {
    const g = this.game;
    const P = GAME_CONFIG.physics;
    switch (zone) {
      case 'paddle': return { x: g.paddle.x - P.paddleMaxW / 2, y: g.paddle.y - 50, w: P.paddleMaxW, h: 100 };
      case 'ball': return { x: g.paddle.x - 80, y: g.paddle.y - 120, w: 160, h: 120 };
      case 'bonus': return { x: W / 2 - 160, y: 300, w: 320, h: 140 };
      case 'level': return { x: W / 2 - 260, y: 180, w: 520, h: 140 };
      default: return { x: W / 2 - 200, y: H / 2 - 100, w: 400, h: 200 };
    }
  }

  /** 更新引导动画状态机 */
  update(dt) {
    if (!this.active) return;
    this.t += dt;
  }

  /** 渲染引导动画（手指/鼠标/高亮光环 + 箭头） */
  draw(g) {
    if (!this.active || this.index < 0) return;
    const step = this.steps[this.index];
    if (!step) return;
    const zone = this.zoneRect(step.zone);
    const cx = zone.x + zone.w / 2;
    const cy = zone.y + zone.h / 2;
    // 高亮呼吸光圈
    const pulse = 0.6 + Math.sin(this.t * 4) * 0.4;
    g.save();
    g.lineWidth = 6;
    g.strokeStyle = `rgba(255,230,140,${0.45 + pulse * 0.4})`;
    g.beginPath();
    g.arc(cx, cy, 60 + pulse * 14, 0, Math.PI * 2);
    g.stroke();
    g.restore();

    // 指向箭头（设计化：圆头粗箭头，向下指向目标）
    g.save();
    g.translate(cx, cy + 130 + Math.sin(this.t * 3) * 10);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.strokeStyle = 'rgba(255,180,60,0.9)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-22, -12);
    g.quadraticCurveTo(-26, 22, 0, 38);
    g.quadraticCurveTo(26, 22, 22, -12);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();

    // 手指 / 鼠标演示动画
    this.drawPointer(g, cx, cy, zone);
  }

  drawPointer(g, cx, cy, zone) {
    const t = this.t % 2.4;
    const progress = Math.min(1, t / 1.6);
    if (this.isMobile) {
      // 手指：从下方滑动到目标
      const sx = cx + Math.sin(t * 2) * 20;
      const sy = cy + 170 - progress * 170;
      const fade = 1 - Math.max(0, (t - 1.6) / 0.8);
      g.save();
      g.globalAlpha = Math.max(0.25, fade);
      const grad = g.createRadialGradient(sx, sy, 4, sx, sy, 26);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, 'rgba(255,190,120,0.5)');
      g.fillStyle = grad;
      // 圆润手指：椭圆 + 指肚
      g.beginPath();
      g.ellipse(sx, sy, 20, 24, -0.3, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(200,120,60,0.6)';
      g.lineWidth = 3;
      g.stroke();
      g.restore();
    } else {
      // 鼠标：光标造型 + 左键按下高亮
      const mx = cx + 90 - progress * 40;
      const my = cy + 60 - progress * 20;
      g.save();
      g.translate(mx, my);
      const press = t > 1.2 && t < 1.6;
      g.fillStyle = '#ffffff';
      g.strokeStyle = 'rgba(80,60,40,0.8)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(-8, -14);
      g.lineTo(8, -14);
      g.lineTo(4, -4);
      g.lineTo(16, 10);
      g.lineTo(6, 10);
      g.lineTo(0, 20);
      g.lineTo(-4, 10);
      g.lineTo(-16, 10);
      g.closePath();
      g.fill();
      g.stroke();
      if (press) {
        g.fillStyle = 'rgba(255,220,120,0.8)';
        g.beginPath();
        g.arc(-2, -6, 5, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
  }
}

function trackTutorial(action) {
  try {
    // eslint-disable-next-line no-console
    console.log('[SDK] tutorial_' + action);
  } catch (e) { /* ignore */ }
}

export default Tutorial;