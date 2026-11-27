/**
 * main.js — 启动流程与 SDK 初始化
 * 顺序：SDK 初始化（域名锁/广告/埋点）-> 加载素材（进度条联动）-> 创建游戏 -> 菜单
 */
import { GAME_CONFIG } from 'config/game.config.js';
import { initSDK } from 'core/sdk.js';
import { track } from 'core/track.js';
import { assets } from 'core/assets.js';
import { audio } from 'core/audio.js';
import { i18n } from 'core/i18n.js';
import { share } from 'core/share.js';
import { storage } from 'core/storage.js';
import Game from 'game/game.js';
import UI from 'ui/ui.js';

async function boot() {
  const ui = new UI(null);
  const setProgress = (done, total) => {
    ui.setBootProgress(total ? done / total : 0);
  };
  setProgress(0.08, 1);

  // 1) SDK：域名锁 / 广告 / 埋点
  const sdkResult = await initSDK();
  setProgress(0.35, 1);
  track('boot_start');

  // 2) 加载音频（异步，不阻塞主流程太久）
  audio.ensureCtx();
  audio.load().catch(() => {});
  setProgress(0.5, 1);

  // 3) 加载美术素材（进度条联动）
  const imgProgress = await assets.loadAll((done, total) => {
    setProgress(0.5 + 0.45 * (done / total), 1);
  });
  if (imgProgress) setProgress(0.98, 1);
  setProgress(1, 1);

  // 4) 创建游戏与 UI
  const canvas = document.getElementById('game-canvas');
  const game = new Game(canvas, ui);
  ui.game = game;
  share.setCanvasProvider(() => canvas);

  // 5) 启动主循环并展示菜单
  ui.hideBoot();
  game.start();
  game.startMenu();
  audio.applyPrefs();
  track('boot_done', { w: GAME_CONFIG.layout.width });
}

// 等待 DOM 就绪后启动
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => boot().catch((e) => console.error(e)));
} else {
  boot().catch((e) => console.error(e));
}