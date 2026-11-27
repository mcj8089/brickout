/**
 * level.js — 关卡运行时
 * 从 config/levels.js 构建砖块/炸弹，负责道具掉落、火箭飞行、
 * 爆炸连锁、BOSS 机制与胜负条件。
 */
import { GAME_CONFIG } from 'config/game.config.js';
import { LEVELS } from 'config/levels.js';
import {
  circleBoxIntersect, collideBallBlocks, collideBallBombs, collideRocketBlocks,
  collideRocketBombs, explodeBlocks,
} from 'game/physics.js';
import { drawBlock, drawIronBlock, drawBomb, drawRocket, drawBonus, drawCannon } from 'art/entities.js';
import { drawBoss, drawBossSkill } from 'art/boss.js';

const P = GAME_CONFIG.physics;
const L = GAME_CONFIG.levels;

export const BONUS_TYPES = ['time', 'score', 'life', 'cannons', 'paddle_plus', 'paddle_minus', 'barrier', 'fireball', 'cloneball', 'speedball'];

const BLOCK_HP = { 1: 1, 2: 1, 3: 3, 4: 4, 5: 4 };
const BLOCK_SCORE = { 1: 10, 2: 15, 3: 15, 4: 25, 5: 25 };
const BLOCK_COLOR = {
  1: '#ff9ec1', 2: '#ffd86e', 3: '#7ecdf4', 4: '#a6e77a', 5: '#cda8ff',
};

export class LevelRuntime {
  constructor(index) {
    this.index = index; // 0-based
    this.data = LEVELS[index] || LEVELS[0];
    this.blocks = [];
    this.bombs = [];
    this.drops = [];     // 掉落道具池
    this.rockets = [];   // 炮台火箭
    this.coins = [];     // 金币
    this.boss = null;    // BOSS（后期关卡）
    this.bossTimers = {};
    this.launched = false;
    this.buildTimer = 0; // 入场动画计时
  }

  get blockScale() {
    return GAME_CONFIG.levels.brickScale;
  }

  build() {
    const bw = L.brickWidth;
    const bh = L.brickHeight;
    const s = this.blockScale;
    this.blocks = [];
    this.bombs = [];
    this.drops = [];
    this.rockets = [];
    this.coins = [];
    this.boss = null;

    // BOSS 关：砖块与炸弹整体下移，空出顶部 BOSS 战场，避免遮挡与碰撞干扰
    const isBossLevel = GAME_CONFIG.levels.bossLevels.includes(this.index + 1);
    const bossYOffset = isBossLevel ? L.gridStepY * 5 : 0;

    const { rows, bombs, boss } = this.data;
    for (const [row, cols] of rows) {
      for (const [col, type] of cols) {
        const x = L.gridX0 + col * L.gridStepX;
        const y = L.gridY0 + row * L.gridStepY + bossYOffset;
        this.blocks.push({
          x, y, w: bw, h: bh, col, row,
          type,
          hp: type === 0 ? 999 : (BLOCK_HP[type] || 1),
          maxHp: type === 0 ? 999 : (BLOCK_HP[type] || 1),
          score: BLOCK_SCORE[type] || 10,
          alive: true,
          hitFlash: 0,
        });
      }
    }
    for (const [bx, by] of bombs || []) {
      this.bombs.push({ x: bx, y: by + bossYOffset, r: 34, alive: true });
    }
    // BOSS：仅配置的后期关卡出现（默认 20 关）
    const bossConf = boss || (isBossLevel ? { name: 'Queen Grain', hp: 1600 + (this.index - 17) * 900, scale: 1.0 } : null);
    if (bossConf) {
      this.boss = {
        x: GAME_CONFIG.layout.width / 2,
        y: 200,
        hp: bossConf.hp,
        maxHp: bossConf.hp,
        scale: bossConf.scale || 1.0,
        name: bossConf.name || 'Queen Grain',
        active: true,
        attacked: false,
        animT: 0,
      };
      this.bossTimers = { shoot: 0, dash: 0, minion: 0 };
    }
  }

  get remaining() {
    return this.blocks.filter((b) => b.alive).length;
  }

  get maxBlocks() {
    return this.data.rows.reduce((n, [, cols]) => n + cols.length, 0);
  }

  /** 胜利条件：普通砖清空（BOSS 关还需击倒 BOSS） */
  isCleared() {
    if (this.boss && this.boss.active) return false;
    return this.remaining === 0;
  }

  /** 砖块分组碰撞（火球穿透） */
  collideBall(ball) {
    const { hits, fire } = collideBallBlocks(ball, this.blocks);
    const broken = [];
    let dropped = [];
    for (const h of hits) {
      const b = h.block;
      if (b.type === 0) {
        // 铁砖：火球可碎，普通球只弹开（命中后不再扣血）
        if (fire && ball.mode === 'fire') {
          b.alive = false;
          broken.push(b);
        } else {
          b.hitFlash = 0.15;
        }
        continue;
      }
      b.hp -= fire ? 9999 : 1;
      b.hitFlash = 0.12;
      if (b.hp <= 0) {
        b.alive = false;
        broken.push(b);
      }
    }
    if (broken.length) {
      dropped = this.onBlocksBroken(broken);
    }
    return { broken, dropped, fire: !!fire };
  }

  /** 弹幕/幽灵碰撞检测：返回命中的砖块（不改变砖块状态），用于 BOSS 弹幕被砖挡下 */
  collideBallGhost(ball) {
    for (const b of this.blocks) {
      if (!b.alive) continue;
      if (circleBoxIntersect(ball.x, ball.y, ball.r, b.x, b.y, b.w, b.h)) return b;
    }
    return null;
  }

  /** 球撞炸弹 */
  hitBombs(ball) {
    const hits = collideBallBombs(ball, this.bombs);
    const exploded = [];
    for (const b of hits) {
      if (!b.alive) continue;
      b.alive = false;
      exploded.push(b);
      this.explode(b.x, b.y);
    }
    return exploded;
  }

  rocketHit(rocket) {
    const bb = collideRocketBlocks(rocket, this.blocks);
    if (bb.length) {
      rocket.alive = false;
      const broken = [];
      for (const b of bb) {
        if (b.type === 0) { b.hitFlash = 0.15; continue; }
        b.alive = false;
        broken.push(b);
      }
      if (broken.length) this.onBlocksBroken(broken);
      this.explode(rocket.x, rocket.y, 90);
      return broken;
    }
    const bombsHit = collideRocketBombs(rocket, this.bombs);
    for (const b of bombsHit) {
      if (!b.alive) continue;
      b.alive = false;
      rocket.alive = false;
      this.explode(b.x, b.y);
    }
    return [];
  }

  /** 爆炸：波及范围内普通砖直接碎（铁砖保留） */
  explode(x, y, radius = 120) {
    const targets = explodeBlocks(x, y, radius, this.blocks);
    const broken = targets.filter((b) => b.type !== 0);
    const iron = targets.filter((b) => b.type === 0);
    for (const b of broken) b.alive = false;
    for (const b of iron) b.hitFlash = 0.15;
    this.onBlocksBroken(broken);
    return { broken, x, y };
  }

  /** 砖块碎裂：计分 + 掉落道具 */
  onBlocksBroken(broken) {
    const dropped = [];
    for (const b of broken) {
      // 原版：砖碎 100% 掉落随机 bonus，随后掉落金币
      if (Math.random() < P.dropChance) {
        const type = BONUS_TYPES[Math.floor(Math.random() * BONUS_TYPES.length)];
        dropped.push({ x: b.x, y: b.y, vy: 150, type, r: 26, alive: true });
      }
      if (Math.random() < 0.5) {
        this.coins.push({ x: b.x, y: b.y, vy: 120, r: 16, alive: true, t: 0 });
      }
    }
    this.drops.push(...dropped);
    return dropped;
  }

  /** 发射炮台火箭（BOSS/双炮道具） */
  fireRocket(x, y, targetX, targetY) {
    const dx = targetX - x;
    const dy = targetY - y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = 680;
    this.rockets.push({
      x, y,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      angle: Math.atan2(dy, dx),
      alive: true,
    });
  }

  update(dt, game) {
    this.buildTimer += dt;
    // 砖块受击闪白
    for (const b of this.blocks) {
      if (b.hitFlash > 0) b.hitFlash -= dt;
    }
    // 掉落道具
    for (const d of this.drops) {
      d.y += d.vy * dt;
      d.vy += 300 * dt;
      if (d.y > GAME_CONFIG.layout.height - 30) d.alive = false;
    }
    this.drops = this.drops.filter((d) => d.alive);
    // 金币
    for (const c of this.coins) {
      c.y += c.vy * dt;
      c.t += dt;
      if (c.y > GAME_CONFIG.layout.height - 40) c.alive = false;
    }
    this.coins = this.coins.filter((c) => c.alive);
    // 火箭
    for (const r of this.rockets) {
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      if (r.x < -60 || r.x > GAME_CONFIG.layout.width + 60 || r.y < -60 || r.y > GAME_CONFIG.layout.height + 60) {
        r.alive = false;
      }
    }
    this.rockets = this.rockets.filter((r) => r.alive);
    // BOSS 技能
    if (this.boss && this.boss.active && game && game.ballLaunched) {
      this.updateBoss(dt, game);
    }
  }

  updateBoss(dt, game) {
    const b = this.boss;
    b.animT += dt;
    const t = this.bossTimers;
    t.shoot -= dt;
    t.dash -= dt;
    // 周期性撒玉米粒（追踪球）
    if (t.shoot <= 0) {
      t.shoot = 2.4 - Math.min(1.2, this.index * 0.08);
      const n = 3;
      for (let i = 0; i < n; i++) {
        const ang = Math.PI / 2 + ((i - (n - 1) / 2) / n) * 0.9;
        const speed = 320;
        game.spawnBossBall(b.x + Math.cos(ang) * 0, b.y + 90, Math.cos(ang) * speed, Math.sin(ang) * speed);
      }
      this.rockets.push({
        x: b.x, y: b.y + 90, vx: 0, vy: 420, angle: Math.PI / 2, alive: true, bossWave: true,
      });
    }
    // 追击冲刺（移向砖块区下方，发出冲击波）
    if (t.dash <= 0) {
      t.dash = 5.0;
      b.attacked = true;
      setTimeout(() => { b.attacked = false; }, 600);
    }
    // 受到攻击时轻微后仰
    const flash = b.attacked ? 0.8 : 1;
    b.scale = 1.05 * (0.96 + 0.06 * flash);
  }

  damageBoss(dmg, game) {
    if (!this.boss || !this.boss.active) return false;
    this.boss.hp -= dmg;
    this.boss.attacked = true;
    setTimeout(() => { if (this.boss) this.boss.attacked = false; }, 350);
    if (this.boss.hp <= 0) {
      this.boss.active = false;
      game.onBossDefeated();
      return true;
    }
    return false;
  }

  growthScale() {
    // 关卡入场动画比例
    const k = Math.min(1, this.buildTimer / 0.6);
    return 0.6 + 0.4 * (1 - Math.pow(1 - k, 3));
  }

  /* =================== 绘制 =================== */

  draw(g, time) {
    const s = this.blockScale;
    const grow = this.growthScale();
    for (const b of this.blocks) {
      if (!b.alive) continue;
      const flash = b.hitFlash > 0;
      g.save();
      if (flash) g.globalAlpha = 0.55 + Math.sin(time * 40) * 0.3;
      if (b.type === 0) {
        drawIronBlock(g, b.x, b.y, b.w * s * grow, b.h * s * grow);
      } else {
        drawBlock(g, b.type, b.x, b.y, b.w * s * grow, b.h * s * grow);
      }
      g.restore();
    }
    for (const b of this.bombs) {
      if (b.alive) drawBomb(g, b.x, b.y, b.r, time);
    }
    for (const d of this.drops) {
      drawBonus(g, d.type, d.x, d.y, d.r, time);
    }
    for (const c of this.coins) {
      drawBonus(g, 'score', c.x, c.y, c.r * 0.7, c.t);
    }
    for (const r of this.rockets) {
      drawRocket(g, r.x, r.y, r.angle, r.bossWave ? 1.25 : 1);
    }
    if (this.boss && this.boss.active) {
      drawBoss(g, this.boss, time);
      this.drawBossHpBar(g, time);
    }
  }

  /** 绘制 BOSS 血条（玉米女王：金边+玉米粒节段+低血愤怒脉动） */
  drawBossHpBar(g, time) {
    const boss = this.boss;
    if (!boss) return;
    const barW = 780;
    const barH = 34;
    const bx = GAME_CONFIG.layout.width / 2 - barW / 2;
    const by = 46;
    const p = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
    const low = boss.hp < boss.maxHp * 0.5;
    const pulse = low ? 0.5 + Math.sin(time * 6) * 0.5 : 0;

    // 名称
    g.save();
    g.font = '900 22px "Comic Sans MS", "Segoe UI", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,255,255,0.96)';
    g.shadowColor = 'rgba(80,40,10,0.85)';
    g.shadowBlur = 10;
    g.fillText('QUEEN GRAIN', GAME_CONFIG.layout.width / 2, by - 26);
    g.restore();

    // 底框
    g.save();
    roundRectPath(g, bx, by, barW, barH, barH / 2);
    g.fillStyle = 'rgba(70,50,30,0.74)';
    g.fill();
    g.strokeStyle = low ? `rgba(255,140,80,${0.8 + pulse * 0.2})` : 'rgba(255,214,106,0.92)';
    g.lineWidth = 3;
    g.stroke();
    g.restore();

    // 填充（内缩 5px，低血橙色渐变）
    if (p > 0) {
      const pad = 5;
      const fw = Math.max(4, (barW - pad * 2) * p);
      const grad = g.createLinearGradient(bx + pad, by, bx + pad + fw, by);
      if (low) {
        grad.addColorStop(0, '#ff6a3d');
        grad.addColorStop(1, '#ffd34d');
      } else {
        grad.addColorStop(0, '#7ed957');
        grad.addColorStop(1, '#bfe93a');
      }
      g.save();
      g.fillStyle = grad;
      roundRectPath(g, bx + pad, by + pad, fw, barH - pad * 2, (barH - pad * 2) / 2);
      g.fill();
      g.restore();
      // 顶部高光
      g.save();
      g.globalAlpha = 0.35;
      g.fillStyle = '#ffffff';
      roundRectPath(g, bx + pad + 4, by + pad + 3, fw - 8, (barH - pad * 2) / 2.6, 10);
      g.fill();
      g.restore();
    }

    // 玉米粒节段分隔
    g.save();
    const segs = 12;
    const segW = (barW - 10) / segs;
    for (let i = 1; i < segs; i++) {
      g.strokeStyle = 'rgba(70,45,20,0.22)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(bx + 5 + segW * i, by + 5);
      g.lineTo(bx + 5 + segW * i, by + barH - 5);
      g.stroke();
    }
    g.restore();

    // HP 数字
    g.save();
    g.font = '800 19px "Segoe UI", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = low ? '#ffe3c4' : '#ffffff';
    g.shadowColor = 'rgba(0,0,0,0.55)';
    g.shadowBlur = 6;
    g.fillText(`${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`, GAME_CONFIG.layout.width / 2, by + barH / 2 + 1);
    g.restore();

    // 低血愤怒标志
    if (low) {
      g.save();
      g.font = '900 20px sans-serif';
      g.textAlign = 'right';
      g.textBaseline = 'middle';
      g.fillStyle = `rgba(255,90,50,${0.7 + pulse * 0.3})`;
      g.shadowColor = 'rgba(120,30,10,0.8)';
      g.shadowBlur = 8;
      g.fillText('⚡ ENRAGED', bx - 16, by + barH / 2);
      g.restore();
    }
  }

  drawCannons(g, x, y, time) {
    drawCannon(g, x - 260, y, 0.9, time);
    drawCannon(g, x + 260, y, 0.9, time);
  }

  get blockColors() {
    return BLOCK_COLOR;
  }
}

/** 圆角矩形路径（兼容无 ctx.roundRect 的运行时） */
function roundRectPath(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

export default LevelRuntime;