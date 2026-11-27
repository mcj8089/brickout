/**
 * ui.js — DOM 界面：菜单、HUD、暂停、结算、分享入口、引导气泡
 * 所有界面在 1920x1080 逻辑坐标系内排版，由 Canvas 绘制装饰背景。
 */
import { GAME_CONFIG } from 'config/game.config.js';
import { i18n } from 'core/i18n.js';
import { audio } from 'core/audio.js';
import { storage } from 'core/storage.js';
import { share } from 'core/share.js';
import { track } from 'core/track.js';

const CFG = GAME_CONFIG;
const W = CFG.layout.width;
const H = CFG.layout.height;

export class UI {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('game-ui');
    this.boot = document.getElementById('boot-screen');
    this.hudEl = null;
    this.panels = {};
    this.buildShell();
    this.bindGlobal();
  }

  /** 初始构建 UI 骨架（隐藏） */
  buildShell() {
    // 菜单层
    this.root.insertAdjacentHTML('beforeend', `
      <div class="panel-layer hidden" data-panel="menu">
        <div class="panel-scrim"></div>
        <div class="panel-card menu-card">
          <div class="menu-logo-wrap">
            <img class="menu-logo-img" src="assets/images/logo.png" alt="logo" onerror="this.style.display='none'" />
            <div class="menu-logo-fallback">BrickOut <em>Farm</em></div>
            <div class="menu-tagline"></div>
          </div>
          <div class="menu-actions">
            <button class="btn-main play" data-act="play"></button>
            <button class="btn-sub share" data-act="share"></button>
            <button class="btn-sub tutorial" data-act="tutorial"></button>
            <button class="btn-sub sound" data-act="sound"></button>
          </div>
          <div class="menu-score"></div>
          <div class="menu-best"></div>
        </div>
      </div>
      <div class="panel-layer hidden" data-panel="pause">
        <div class="panel-scrim light"></div>
        <div class="panel-card small-card">
          <div class="small-title"></div>
          <div class="menu-actions grid2">
            <button class="btn-main resume" data-act="resume"></button>
            <button class="btn-sub restart" data-act="restart"></button>
            <button class="btn-sub menu" data-act="menu"></button>
            <button class="btn-sub tutorial" data-act="tutorial"></button>
          </div>
        </div>
      </div>
      <div class="panel-layer hidden" data-panel="levelclear">
        <div class="panel-scrim light"></div>
        <div class="panel-card small-card">
          <div class="small-title"></div>
          <div class="result-score"></div>
          <div class="menu-actions grid2">
            <button class="btn-main next" data-act="next"></button>
            <button class="btn-sub restart" data-act="restart"></button>
            <button class="btn-sub share" data-act="share"></button>
          </div>
        </div>
      </div>
      <div class="panel-layer hidden" data-panel="gameover">
        <div class="panel-scrim"></div>
        <div class="panel-card small-card">
          <div class="small-title"></div>
          <div class="result-score"></div>
          <div class="menu-actions grid2">
            <button class="btn-main retry" data-act="retry"></button>
            <button class="btn-sub menu" data-act="menu"></button>
            <button class="btn-sub share" data-act="share"></button>
          </div>
        </div>
      </div>
      <div class="panel-layer hidden" data-panel="win">
        <div class="panel-scrim"></div>
        <div class="panel-card small-card">
          <div class="small-title"></div>
          <div class="result-score"></div>
          <div class="menu-actions grid2">
            <button class="btn-main replay" data-act="replay"></button>
            <button class="btn-sub menu" data-act="menu"></button>
            <button class="btn-sub share" data-act="share"></button>
          </div>
        </div>
      </div>
    `);
    // HUD
    this.root.insertAdjacentHTML('beforeend', `
      <div class="hud hidden" data-hud>
        <div class="hud-left">
          <div class="hud-level"></div>
          <div class="hud-time"></div>
        </div>
        <div class="hud-center hud-score"></div>
        <div class="hud-right">
          <div class="hud-lives"></div>
          <div class="hud-blocks"></div>
          <button class="hud-btn pause-btn" data-act="pause">II</button>
          <button class="hud-btn share-btn" data-act="share">↗</button>
        </div>
      </div>
    `);
    // 引导气泡样式容器（样式在 styles.css）
    this.root.insertAdjacentHTML('beforeend', `<div class="tutorial-layer" data-tutorial-layer></div>`);
    // 分享入口
    this.shareBtnHook = (e) => {
      e.stopPropagation();
      this.openShare();
    };
  }

  bindGlobal() {
    // 面板内按钮事件委托
    this.root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      audio.unlock();
      audio.play('button');
      this.handleAction(act);
    });
    // 分享面板钩子（data-act 已覆盖 HUD 分享按钮；此处仅兼容旧版结构）
    this.root.addEventListener('click', (e) => {
      if (e.target.closest('.hud-btn.share-btn')) this.openShare();
    });
    // 键盘 ESC 已由 game 处理
  }

  handleAction(act) {
    const g = this.game;
    switch (act) {
      // loadLevel 非 preview 分支内部已 hidePanels + showHUD，此处不再重复隐藏
      case 'play': g.loadLevel(Math.max(0, storage.getLevel() - 1)); audio.startBgm(); break;
      case 'start': g.loadLevel(0); audio.startBgm(); break;
      case 'resume': g.resume(); break;
      case 'restart': g.retryLevel(); break;
      case 'menu': g.backToMenu(); break;
      case 'next': g.goNextLevel(); break;
      case 'retry': g.retryLevel(); break;
      case 'replay': g.backToMenu(); break;
      case 'pause': g.pause(); break;
      case 'share': this.openShare(); break;
      case 'tutorial': this.replayTutorial(); break;
      case 'sound': this.toggleSound(); break;
      case 'music': this.toggleMusic(); break;
      case 'fullscreen': this.toggleFullscreen(); break;
      default: break;
    }
  }

  handleActionSafe(act) {
    try { this.handleAction(act); } catch (err) { /* ignore */ }
  }

  setPanel(name, visible) {
    const layer = this.root.querySelector(`[data-panel="${name}"]`);
    if (layer) layer.classList.toggle('hidden', !visible);
  }

  hidePanels() {
    this.root.querySelectorAll('.panel-layer').forEach((el) => el.classList.add('hidden'));
    this.hideHUDTexts();
  }

  hideHUDTexts() {
    const hud = this.root.querySelector('[data-hud]');
    if (hud) hud.classList.add('hidden');
  }

  showHUD() {
    const hud = this.root.querySelector('[data-hud]');
    if (hud) hud.classList.remove('hidden');
  }

  updateHUD(game) {
    const hud = this.root.querySelector('[data-hud]');
    if (!hud || hud.classList.contains('hidden')) return;
    hud.querySelector('.hud-level').textContent = `${i18n.t('level')} ${game.levelIndex + 1}/${CFG.levels.count}`;
    const total = Math.max(0, Math.ceil(game.timeLeft));
    const mm = Math.floor(total / 60);
    const ss = total % 60;
    hud.querySelector('.hud-time').textContent = `⏱ ${mm}:${String(ss).padStart(2, '0')}`;
    hud.querySelector('.hud-score').textContent = `${game.score}`;
    hud.querySelector('.hud-lives').textContent = '♥'.repeat(Math.max(0, game.lives));
    const rem = game.level ? game.level.remaining : 0;
    hud.querySelector('.hud-blocks').textContent = `${rem} ◆`;
  }

  showMenu(game) {
    this.hidePanels();
    this.setPanel('menu', true);
    // 文案
    const card = this.root.querySelector('[data-panel="menu"] .menu-card');
    card.querySelector('.menu-tagline').textContent = i18n.t('tagline');
    card.querySelector('.btn-main.play').textContent = i18n.t('play');
    card.querySelector('.btn-sub.share').textContent = i18n.t('shareTitle');
    card.querySelector('.btn-sub.tutorial').textContent = i18n.t('replayTutorial');
    card.querySelector('.btn-sub.sound').textContent = i18n.t('sound') + (storage.getSoundEnabled() ? ' ✓' : ' ✗');
    card.querySelector('.menu-score').textContent = `${i18n.t('totalScore')} ${storage.getTotalScore()}`;
    const best = storage.getLevel();
    card.querySelector('.menu-best').textContent = `${i18n.t('level')} ${Math.min(best, CFG.levels.count)}/${CFG.levels.count}`;
    // 音乐按钮不存在，默认自动 BGM 在首关开始
    // 预览关卡（第一关静态场景，保证背景一致）；菜单页不显示 HUD
    if (game) game.loadLevel(0, { preview: true });
  }

  showPause(game) {
    this.setPanel('pause', true);
    const card = this.root.querySelector('[data-panel="pause"] .small-card');
    card.querySelector('.small-title').textContent = i18n.t('paused');
    card.querySelector('.btn-main.resume').textContent = i18n.t('resume');
    card.querySelector('.btn-sub.restart').textContent = i18n.t('restart');
    card.querySelector('.btn-sub.menu').textContent = i18n.t('menu');
    card.querySelector('.btn-sub.tutorial').textContent = i18n.t('replayTutorial');
  }

  hidePause() {
    this.setPanel('pause', false);
  }

  showLevelClear(game) {
    this.setPanel('levelclear', true);
    const card = this.root.querySelector('[data-panel="levelclear"] .small-card');
    card.querySelector('.small-title').textContent = i18n.t('levelCleared');
    card.querySelector('.result-score').textContent = `${game.score}`;
    card.querySelector('.btn-main.next').textContent = i18n.t('nextLevel');
    card.querySelector('.btn-sub.restart').textContent = i18n.t('restart');
    card.querySelector('.btn-sub.share').textContent = i18n.t('shareTitle');
  }

  showGameOver(game) {
    this.setPanel('gameover', true);
    const card = this.root.querySelector('[data-panel="gameover"] .small-card');
    card.querySelector('.small-title').textContent = i18n.t('gameOver');
    card.querySelector('.result-score').textContent = `${i18n.t('score')} ${game.score}`;
    card.querySelector('.btn-main.retry').textContent = i18n.t('retry');
    card.querySelector('.btn-sub.menu').textContent = i18n.t('menu');
    card.querySelector('.btn-sub.share').textContent = i18n.t('shareTitle');
  }

  showWin(game) {
    this.setPanel('win', true);
    const card = this.root.querySelector('[data-panel="win"] .small-card');
    card.querySelector('.small-title').textContent = i18n.t('gameCompleted');
    card.querySelector('.result-score').textContent = `${i18n.t('score')} ${game.score}`;
    card.querySelector('.btn-main.replay').textContent = i18n.t('replay');
    card.querySelector('.btn-sub.menu').textContent = i18n.t('menu');
    card.querySelector('.btn-sub.share').textContent = i18n.t('shareTitle');
  }

  replayTutorial() {
    if (this.game.tutorial) {
      this.game.tutorial.replay();
    }
    // 若在菜单/暂停，重新打开对应关开始
    this.setPanel('pause', false);
    this.setPanel('menu', false);
  }

  onMenuTap(x, y) {
    // Canvas 点击菜单按钮由 DOM 按钮处理，此处保留扩展
  }

  onMenuAction(act) {
    this.handleAction(act);
  }

  openShare() {
    // 注入 canvas 提供者
    share.setCanvasProvider(() => this.game.canvas);
    share.show().then(() => {
      this.setPanel('pause', false);
    });
  }

  toggleSound() {
    const s = !storage.getSoundEnabled();
    storage.setSoundEnabled(s);
    audio.enabled = s;
    audio.applyPrefs();
    const btn = this.root.querySelector('.btn-sub.sound');
    if (btn) btn.textContent = i18n.t('sound') + (s ? ' ✓' : ' ✗');
    track('toggle_sound', { on: s });
  }

  toggleMusic() {
    const m = !storage.getMusicEnabled();
    storage.setMusicEnabled(m);
    audio.musicEnabled = m;
    audio.applyPrefs();
    if (m) audio.startBgm(); else audio.stopBgm();
    track('toggle_music', { on: m });
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      track('fullscreen', { on: true });
    } else {
      document.exitFullscreen().catch(() => {});
      track('fullscreen', { on: false });
    }
  }

  /** 加载进度（boot 页） */
  setBootProgress(pct, text) {
    const fill = document.getElementById('boot-bar-fill');
    const pctEl = document.getElementById('boot-percent');
    const health = document.getElementById('boot-health');
    if (fill) fill.style.width = `${pct * 100}%`;
    if (pctEl) pctEl.textContent = `${Math.round(pct * 100)}%`;
    if (health) health.textContent = i18n.t('healthyGame');
  }

  hideBoot() {
    if (this.boot) {
      this.boot.classList.add('hidden');
      setTimeout(() => { if (this.boot) this.boot.style.display = 'none'; }, 400);
    }
  }
}

export default UI;