/**
 * game.js — 游戏主循环与状态机
 * 整合：背景场景、关卡运行时、球/板/道具、炮台/屏障、BOSS、特效、HUD 回调。
 * 状态：menu -> playing -> paused -> levelclear/gameover -> (menu/next)
 */
import { GAME_CONFIG } from 'config/game.config.js';
import { i18n } from 'core/i18n.js';
import { storage } from 'core/storage.js';
import { audio } from 'core/audio.js';
import { track } from 'core/track.js';
import { assets } from 'core/assets.js';
import Scene from 'art/scene.js';
import EffectSystem, { Particle } from 'art/effects.js';
import * as Ent from 'art/entities.js';
import { LevelRuntime } from 'game/level.js';
import { Tutorial } from 'game/tutorial.js';
import {
  collideBallWalls, ballLost, collideBallPaddle, collideBallBarrier,
  collideBallBoss, collideRocketBoss,
} from 'game/physics.js';

const CFG = GAME_CONFIG;
const P = CFG.physics;
const W = CFG.layout.width;
const H = CFG.layout.height;

const STATE = {
  BOOT: 'boot',
  MENU: 'menu',
  PLAYING: 'playing',
  PAUSED: 'paused',
  LEVEL_CLEAR: 'levelclear',
  GAME_OVER: 'gameover',
  WIN: 'win',
};

export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ui = ui;
    this.state = STATE.BOOT;
    this.time = 0;
    this.levelIndex = 0;

    this.scene = new Scene();
    this.effects = new EffectSystem();
    this.tutorial = new Tutorial(this);

    this.score = 0;
    this.totalScore = storage.getTotalScore();
    this.lives = P.lives;
    this.timeLeft = CFG.levels.count;
    this.levelScore = 0;
    this.combo = 1;

    this.paddle = { x: W / 2, y: H - P.paddleYOffset, w: P.paddleBaseW, h: 34, level: 0 };
    this.ball = null;
    this.balls = [];
    this.ballLaunched = false;
    this.barrier = null;
    this.cannonTimer = 0;
    this.bonusTimer = { fireball: 0, speedball: 0 };

    this.input = { pointerX: W / 2, pointerDown: false };
    this.level = null;
    this.pauseKey = false;
    this.cannonShotTimer = 0;

    this._lastTs = 0;
    this._raf = 0;
    this._fps = 60;
    this._fpsCount = 0;
    this._fpsTime = 0;

    // 主循环绑定
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.setupInput();
    this.resize();
  }

  /* =================== 画布适配 =================== */
  resize() {
    const c = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const scale = Math.min(rect.width / W, rect.height / H);
    const cssW = W * scale;
    const cssH = H * scale;
    c.width = Math.round(cssW * dpr);
    c.height = Math.round(cssH * dpr);
    c.style.width = `${cssW}px`;
    c.style.height = `${cssH}px`;
    // 等比画布在视口内居中，四周露出区域由 #bg-layer cover 铺满
    c.style.left = `${(rect.width - cssW) / 2}px`;
    c.style.top = `${(rect.height - cssH) / 2}px`;
    this.view = { w: W, h: H, scale: scale * dpr, dpr };
  }

  /* =================== 背景切换 =================== */
  /** 切换场景背景并同步 DOM 背景层，保证非 16:9 视口下铺满且颜色连续 */
  applyBg(key) {
    this.scene.setBg(key);
    const layer = document.getElementById('bg-layer');
    if (!layer) return;
    const img = assets.get(key);
    if (img) layer.style.backgroundImage = `url("${img.src}")`;
  }

  get ctxLogical() {
    // 逻辑坐标处理在 draw 中通过 save/scale
    return this.ctx;
  }

  /* =================== 输入 =================== */
  setupInput() {
    const c = this.canvas;
    const toLogical = (clientX, clientY) => {
      const rect = c.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    };
    c.addEventListener('pointermove', (e) => {
      const p = toLogical(e.clientX, e.clientY);
      this.input.pointerX = p.x;
      // 触控/鼠标在游戏中始终跟随挡板（含发射后接球），未发射时球同步在挡板上
      if (this.state === STATE.PLAYING) {
        this.paddle.x = clamp(p.x, this.paddle.w / 2, W - this.paddle.w / 2);
      }
    });
    c.addEventListener('pointerdown', (e) => {
      this.input.pointerDown = true;
      const p = toLogical(e.clientX, e.clientY);
      audio.unlock();
      if (this.state === STATE.PLAYING) {
        this.paddle.x = clamp(p.x, this.paddle.w / 2, W - this.paddle.w / 2);
        if (!this.ballLaunched) this.launchBall();
      } else if (this.state === STATE.MENU) {
        this.ui.onMenuTap(p.x, p.y);
      } else if (this.state === STATE.LEVEL_CLEAR || this.state === STATE.GAME_OVER || this.state === STATE.WIN) {
        // 按钮由 UI DOM 处理
      }
    });
    c.addEventListener('pointerup', () => { this.input.pointerDown = false; });
    // 键盘：方向键 / AD 移动，空格发射，P 暂停
    window.addEventListener('keydown', (e) => {
      audio.unlock();
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'enter') {
        e.preventDefault();
        if (this.state === STATE.PLAYING && !this.ballLaunched) this.launchBall();
        else if (this.state === STATE.MENU) this.ui.onMenuAction('start');
      }
      if (k === 'p' || k === 'escape') {
        if (this.state === STATE.PLAYING) this.pause();
        else if (this.state === STATE.PAUSED) this.resume();
      }
      this.input.keyLeft = (k === 'arrowleft' || k === 'a');
      this.input.keyRight = (k === 'arrowright' || k === 'd');
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') this.input.keyLeft = false;
      if (k === 'arrowright' || k === 'd') this.input.keyRight = false;
    });
  }

  /* =================== 流程控制 =================== */

  startMenu() {
    this.state = STATE.MENU;
    this.applyBg('menu-bg');
    this.loadLevel(0, { preview: true });
    this.ui.showMenu(this);
    audio.play('button');
  }

  loadLevel(index, opts = {}) {
    this.levelIndex = index;
    this.level = new LevelRuntime(index);
    this.level.build();
    this.score = 0;
    this.levelScore = 0;
    this.lives = P.lives;
    this.timeLeft = P.timePerLevel;
    this.balls = [];
    this.ballLaunched = false;
    this.barrier = null;
    this.cannonTimer = 0;
    this.cannonShotTimer = 0;
    this.paddle.level = 0;
    this.paddle.w = clamp(P.paddleBaseW + P.paddleStep * this.paddle.level, P.paddleMinW, P.paddleMaxW);
    this.bonusTimer = { fireball: 0, speedball: 0 };
    this.effects.clear();
    this.resetPaddleBall();
    if (!opts.preview) {
      this.state = STATE.PLAYING;
      this.applyBg('bg');
      this.ui.hidePanels();
      this.ui.showHUD();
      track('level_start', { level: index + 1 });
    }
  }

  resetPaddleBall() {
    const w = P.paddleBaseW + P.paddleStep * this.paddle.level;
    this.paddle.w = clamp(w, P.paddleMinW, P.paddleMaxW);
    this.paddle.x = W / 2;
    this.ball = {
      x: this.paddle.x,
      y: this.paddle.y - 34 - P.ballRadius - 2,
      r: P.ballRadius,
      vx: 0, vy: 0,
      speed: P.ballSpeed,
      mode: this.bonusTimer.fireball > 0 ? 'fire' : 'normal',
    };
    this.balls = [this.ball];
    this.ballLaunched = false;
  }

  launchBall() {
    if (!this.ball || this.ballLaunched) return;
    const speed = this.bonusTimer.speedball > 0 ? P.ballSpeedFast : (this.bonusTimer.fireball > 0 ? P.ballSpeedFire : P.ballSpeed);
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 0.5;
    this.ball.vx = Math.cos(ang) * speed;
    this.ball.vy = Math.sin(ang) * speed;
    this.ball.speed = speed;
    this.ballLaunched = true;
    this.input.pointerDown = false;
    audio.play('startgame');
    track('ball_launch', { level: this.levelIndex + 1 });
  }

  pause() {
    if (this.state !== STATE.PLAYING) return;
    this.state = STATE.PAUSED;
    this.ui.showPause(this);
    audio.play('button');
    track('pause');
  }

  resume() {
    if (this.state !== STATE.PAUSED) return;
    this.state = STATE.PLAYING;
    this.ui.hidePause();
    audio.play('button');
  }

  goNextLevel() {
    if (this.levelIndex + 1 >= CFG.levels.count) {
      this.winGame();
      return;
    }
    this.loadLevel(this.levelIndex + 1);
    audio.play('levelclear');
  }

  retryLevel() {
    this.loadLevel(this.levelIndex);
    audio.play('button');
  }

  backToMenu() {
    this.state = STATE.MENU;
    this.applyBg('menu-bg');
    this.ui.showMenu(this);
    track('back_menu');
  }

  onBallLost() {
    this.lives -= 1;
    track('life_lost', { lives: this.lives });
    if (this.lives <= 0) {
      this.gameOver();
      return;
    }
    this.barrier = null;
    this.balls = [];
    this.ballLaunched = false;
    this.resetPaddleBall();
    audio.play('bounce', { vol: 0.4 });
    this.effects.spawnText(W / 2, H / 2 - 80, '♥ -1', '#ff6f91', 44);
  }

  gameOver() {
    this.state = STATE.GAME_OVER;
    this.ui.showGameOver(this);
    audio.play('gameover');
    track('game_over', { level: this.levelIndex + 1, score: this.score });
  }

  levelCleared() {
    if (this.state === STATE.LEVEL_CLEAR || this.state === STATE.WIN) return;
    this.state = STATE.LEVEL_CLEAR;
    this.totalScore += this.score;
    storage.setTotalScore(this.totalScore);
    storage.setLevel(Math.min(this.levelIndex + 2, CFG.levels.count)); // 解锁下一关
    this.ui.showLevelClear(this);
    audio.play('gamewon');
    track('level_clear', { level: this.levelIndex + 1, score: this.score });
  }

  winGame() {
    this.state = STATE.WIN;
    this.totalScore += this.score;
    storage.setTotalScore(this.totalScore);
    storage.setLevel(CFG.levels.count);
    this.ui.showWin(this);
    audio.play('gamewon');
    track('game_win', { score: this.score });
  }

  onBossDefeated() {
    const bx = this.level.boss ? this.level.boss.x : W / 2;
    const by = this.level.boss ? this.level.boss.y : 200;
    this.effects.spawnExplosion(bx, by);
    this.effects.spawnExplosion(bx + 60, by - 30);
    this.effects.spawnExplosion(bx - 60, by - 40);
    this.score += 2000;
    this.effects.spawnText(bx, by, '+2000', '#ffd76a', 52);
    // 清除 BOSS 弹幕
    for (const b of this.balls) {
      if (b.mode === 'enemy') b._dead = true;
    }
    audio.play('explosion');
    // BOSS 死亡后立即检查通关（砖块可能已清空）
    if (this.level.isCleared()) this.levelCleared();
  }

  spawnBossBall(x, y, vx, vy) {
    this.balls.push({
      x, y, r: 14, vx, vy, speed: 320, mode: 'enemy',
    });
  }

  /* =================== 道具 =================== */

  applyBonus(type, x, y) {
    audio.play('bonus');
    this.effects.spawnPickup(x, y);
    switch (type) {
      case 'time':
        this.timeLeft += P.timeBonus;
        this.effects.spawnText(x, y, `+${P.timeBonus}s`, '#7ecdf4', 36);
        break;
      case 'score':
        this.score += P.scoreBonus;
        this.effects.spawnText(x, y, `+${P.scoreBonus}`, '#ffd76a', 38);
        break;
      case 'life':
        this.lives = Math.min(P.livesMax, this.lives + 1);
        this.effects.spawnText(x, y, '+1 ♥', '#ff9ec1', 40);
        break;
      case 'cannons':
        this.cannonTimer = P.cannonDuration;
        this.effects.spawnText(x, y, 'DOUBLE CANNONS!', '#cda8ff', 34);
        break;
      case 'paddle_plus':
        this.paddle.level = Math.min(4, this.paddle.level + 1);
        this.paddle.w = clamp(P.paddleBaseW + P.paddleStep * this.paddle.level, P.paddleMinW, P.paddleMaxW);
        this.effects.spawnText(x, y, 'PADDLE +', '#a6e77a', 36);
        break;
      case 'paddle_minus':
        this.paddle.level = Math.max(0, this.paddle.level - 1);
        this.paddle.w = clamp(P.paddleBaseW + P.paddleStep * this.paddle.level, P.paddleMinW, P.paddleMaxW);
        this.effects.spawnText(x, y, 'PADDLE −', '#f5b39e', 36);
        break;
      case 'barrier':
        this.barrier = { x: W / 2, y: H - P.paddleYOffset + 40, w: P.paddleMaxW * 1.3, h: 26, active: true, t: 0 };
        this.effects.spawnText(x, y, 'SHIELD!', '#a8d8ff', 36);
        break;
      case 'fireball':
        this.bonusTimer.fireball = 30;
        for (const b of this.balls) { if (b.mode !== 'enemy') { b.mode = 'fire'; b.speed = P.ballSpeedFire; } }
        this.effects.spawnText(x, y, 'FIRE BALL!', '#ffb347', 38);
        break;
      case 'cloneball':
        if (this.balls.filter((b) => b.mode !== 'enemy').length < P.maxBalls) {
          const src = this.balls.find((b) => b.mode !== 'enemy') || this.ball;
          const nb = {
            x: src.x, y: src.y, r: src.r,
            vx: -src.vx * 0.9, vy: -Math.abs(src.vy) * 0.9,
            speed: src.speed, mode: src.mode,
          };
          this.balls.push(nb);
          this.effects.spawnText(x, y, '×2!', '#c3f584', 38);
        }
        break;
      case 'speedball':
        this.bonusTimer.speedball = 60;
        for (const b of this.balls) { if (b.mode !== 'enemy') b.speed = P.ballSpeedFast; }
        this.effects.spawnText(x, y, 'SPEED!', '#ff8fb2', 36);
        break;
      default: break;
    }
  }

  /* =================== 主循环 =================== */

  start() {
    this._lastTs = performance.now();
    const loop = (ts) => {
      const dt = Math.min(0.033, (ts - this._lastTs) / 1000);
      this._lastTs = ts;
      this.update(dt);
      this.draw();
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this._raf);
  }

  update(dt) {
    this.time += dt;
    this.scene.update(dt);
    this.effects.update(dt);
    if (this.tutorial.active) this.tutorial.update(dt);
    if (this.state !== STATE.PLAYING) return;

    // 键盘移动
    if (this.input.keyLeft) this.paddle.x -= 780 * dt;
    if (this.input.keyRight) this.paddle.x += 780 * dt;
    this.paddle.x = clamp(this.paddle.x, this.paddle.w / 2, W - this.paddle.w / 2);

    // 未发射球跟随挡板
    if (!this.ballLaunched && this.ball) {
      this.ball.x = this.paddle.x;
      this.ball.y = this.paddle.y - 34 - P.ballRadius - 2;
    }

    // 球物理
    for (const ball of this.balls) {
      if (!ball._dead) {
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        if (ball.mode === 'enemy' && ball.y + ball.r > H) ball._dead = true;
      }
    }
    // 屏障持续
    if (this.barrier) {
      this.barrier.x = this.paddle.x;
      this.barrier.t += dt;
      if (this.barrier.t > P.barrierDuration) this.barrier.active = false;
    }
    // 炮台
    if (this.cannonTimer > 0) {
      this.cannonTimer -= dt;
      this.cannonShotTimer = (this.cannonShotTimer || 0) - dt;
      if (this.cannonShotTimer <= 0) {
        this.cannonShotTimer = P.cannonInterval;
        this.level.fireRocket(this.paddle.x - 260, this.paddle.y - 40, this.paddle.x - 260, -20);
        this.level.fireRocket(this.paddle.x + 260, this.paddle.y - 40, this.paddle.x + 260, -20);
        audio.play('bounce');
      }
    }

    // 倒计时
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.gameOver();
      return;
    }

    // 碰撞处理
    for (const ball of this.balls) {
      if (ball._dead) continue;
      collideBallWalls(ball, W, H);
      // 挡板
      if (collideBallPaddle(ball, this.paddle)) {
        audio.play('bounce');
        ball.speed = this.bonusTimer.speedball > 0 ? (ball.mode === 'fire' ? P.ballSpeedFire : P.ballSpeedFast) : (ball.mode === 'fire' ? P.ballSpeedFire : P.ballSpeed);
      }
      // 屏障
      if (collideBallBarrier(ball, this.barrier)) audio.play('ironhit');

      // BOSS 弹幕：只与墙壁/挡板/屏障交互，被砖块挡下即消失，不碎砖不炸炸弹
      if (ball.mode === 'enemy') {
        const hitBrick = this.level.collideBallGhost(ball);
        if (hitBrick) {
          ball._dead = true;
          this.effects.spawnBlockBreak(hitBrick.x, hitBrick.y, '#ffe08a');
        }
        continue;
      }

      // BOSS 受击（普通球/火球）
      if (this.level.boss && this.level.boss.active && collideBallBoss(ball, this.level.boss)) {
        audio.play('boss_hit');
        this.effects.spawnPickup(ball.x, ball.y, '#ffd76a');
        this.level.damageBoss(1, this);
      }
      // 砖块
      const res = this.level.collideBall(ball);
      if (res.broken.length) {
        const color = this.level.blockColors[res.broken[0].type] || '#fff';
        for (const b of res.broken) {
          this.score += b.score;
          this.effects.spawnBlockBreak(b.x, b.y, color);
          this.effects.spawnText(b.x, b.y, `+${b.score}`, '#ffffff', 24);
        }
        audio.play('break');
      }
      // 炸弹
      const exploded = this.level.hitBombs(ball);
      for (const e of exploded) {
        this.effects.spawnExplosion(e.x, e.y);
        audio.play('explosion');
      }
      // 掉底（普通球）
      if (ball.mode !== 'enemy' && ballLost(ball, H)) {
        ball._dead = true;
        if (this.balls.filter((b) => !b._dead).length === 0) {
          this.onBallLost();
          return;
        }
      }
    }

    // 火箭碰撞（砖块/炸弹/BOSS）
    for (const r of [...this.level.rockets]) {
      if (!r.alive) continue;
      // BOSS 冲击波火箭仅作视觉下落，不参与任何碰撞
      if (r.bossWave) continue;
      if (this.level.boss && this.level.boss.active && collideRocketBoss(r, this.level.boss)) {
        r.alive = false;
        this.effects.spawnExplosion(r.x, r.y);
        this.level.damageBoss(P.rocketDamage, this);
        audio.play('boss_hit');
        continue;
      }
      this.level.rocketHit(r);
    }

    // 道具掉落接住
    const pl = this.paddle;
    const pb = { x: pl.x, y: pl.y, w: pl.w, h: pl.h };
    for (const d of [...this.level.drops]) {
      if (d.alive && Math.abs(d.x - pl.x) < pl.w / 2 + d.r && Math.abs(d.y - pl.y) < pl.h / 2 + d.r) {
        d.alive = false;
        this.applyBonus(d.type, d.x, d.y);
      }
    }
    this.level.drops = this.level.drops.filter((d) => d.alive);
    for (const c of [...this.level.coins]) {
      if (c.alive && Math.abs(c.x - pl.x) < pl.w / 2 + c.r && Math.abs(c.y - pl.y) < pl.h / 2 + c.r) {
        c.alive = false;
        this.score += 5;
        this.effects.spawnPickup(c.x, c.y, '#ffd76a');
        audio.play('bonus');
      }
    }
    this.level.coins = this.level.coins.filter((c) => c.alive);

    // 道具计时到期
    if (this.bonusTimer.fireball > 0) {
      this.bonusTimer.fireball -= dt;
      if (this.bonusTimer.fireball <= 0) {
        for (const b of this.balls) if (b.mode === 'fire') { b.mode = 'normal'; b.speed = P.ballSpeed; }
      }
    }
    if (this.bonusTimer.speedball > 0) {
      this.bonusTimer.speedball -= dt;
      if (this.bonusTimer.speedball <= 0) {
        for (const b of this.balls) if (b.mode !== 'enemy' && b.mode !== 'fire') b.speed = P.ballSpeed;
      }
    }

    // 关卡更新（BOSS 等）
    this.level.update(dt, this);

    // 胜利判定
    if (this.level.isCleared()) {
      this.levelCleared();
    }

    // FPS 统计
    this._fpsCount += 1;
    this._fpsTime += dt;
    if (this._fpsTime >= 1) {
      this._fps = Math.round(this._fpsCount / this._fpsTime);
      this._fpsCount = 0;
      this._fpsTime = 0;
    }

    // HUD 刷新（节流）
    this.ui.updateHUD(this);
  }

  /* =================== 绘制 =================== */

  draw() {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    // 清屏后用逻辑坐标比例映射到实际像素
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.save();
    ctx.scale(cw / W, ch / H);

    this.scene.draw(ctx, { w: W, h: H });

    if (this.state !== STATE.BOOT) {
      // 关卡砖块/炸弹/道具/火箭/BOSS
      if (this.level) this.level.draw(ctx, this.time);
      // 屏障
      if (this.barrier && this.barrier.active) {
        Ent.drawBarrier(ctx, this.barrier.x, this.barrier.y, this.barrier.w, this.barrier.h, this.time);
      }
      // 炮台
      if (this.cannonTimer > 0) {
        this.level.drawCannons(ctx, this.paddle.x, this.paddle.y, this.time);
      }
      // 球
      for (const ball of this.balls) {
        if (ball._dead) continue;
        if (ball.mode === 'enemy') {
          // 玉米粒弹
          ctx.save();
          const grad = ctx.createRadialGradient(ball.x - 4, ball.y - 4, 1, ball.x, ball.y, ball.r);
          grad.addColorStop(0, '#fff3b0');
          grad.addColorStop(1, '#f0a83e');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          Ent.drawBall(ctx, ball.x, ball.y, ball.r, ball.mode, this.time);
        }
      }
      // 挡板
      if (this.state === STATE.MENU) {
        Ent.drawPaddle(ctx, this.paddle.x, this.paddle.y, this.paddle.w, this.paddle.h, { level: this.paddle.level });
      } else {
        Ent.drawPaddle(ctx, this.paddle.x, this.paddle.y, this.paddle.w, this.paddle.h, { level: this.paddle.level });
      }
    }

    this.effects.draw(ctx);
    this.tutorial.draw(ctx);

    ctx.restore();
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export default Game;
export { STATE };