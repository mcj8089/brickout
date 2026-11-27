/**
 * effects.js — 战斗/交互特效
 * 完整的发生-存续-消散动画：爆炸、碎片、光爆、星星、光环、箭头、飘字。
 */
import { GAME_CONFIG } from 'config/game.config.js';
import { assets } from 'core/assets.js';

const W = GAME_CONFIG.layout.width;

export class Particle {
  constructor(x, y, vx, vy, life, color, size, grav = 0) {
    this.x = x; this.y = y;
    this.vx = vx; this.vy = vy;
    this.life = life; this.maxLife = life;
    this.color = color; this.size = size;
    this.grav = grav;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += this.grav * dt;
    this.life -= dt;
  }

  isDead() { return this.life <= 0; }

  draw(g) {
    const k = Math.max(0, this.life / this.maxLife);
    g.globalAlpha = k;
    g.fillStyle = this.color;
    g.beginPath();
    g.arc(this.x, this.y, this.size * (0.4 + k * 0.6), 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }
}

export class EffectSystem {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.stars = [];
    this.texts = [];
    this.rng = Math.random;
  }

  clear() {
    this.particles = [];
    this.rings = [];
    this.stars = [];
    this.texts = [];
  }

  /* ---------- 砖块碎裂 ---------- */
  spawnBlockBreak(x, y, color) {
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.rng() * 0.6;
      const sp = 90 + this.rng() * 150;
      this.particles.push(new Particle(
        x, y,
        Math.cos(a) * sp, Math.sin(a) * sp - 60,
        0.5 + this.rng() * 0.4, color, 5 + this.rng() * 5, 300
      ));
    }
    // 星芒
    for (let i = 0; i < 3; i++) {
      this.stars.push({ x: x + (this.rng() - 0.5) * 40, y: y + (this.rng() - 0.5) * 30, t: 0, life: 0.45 });
    }
  }

  /* ---------- 爆炸（炸弹/火箭） ---------- */
  spawnExplosion(x, y) {
    // 冲击光圈
    this.rings.push({ x, y, r: 10, vr: 320, life: 0.6, maxLife: 0.6, color: '255,180,80' });
    // 火焰粒子
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 60 + this.rng() * 320;
      const colors = ['#ffd76a', '#ff9f43', '#ff5a5a', '#fff3b0'];
      this.particles.push(new Particle(
        x, y,
        Math.cos(a) * sp, Math.sin(a) * sp,
        0.4 + this.rng() * 0.5,
        colors[i % colors.length],
        4 + this.rng() * 7, 220
      ));
    }
    // 烟
    for (let i = 0; i < 8; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 30 + this.rng() * 80;
      this.particles.push(new Particle(
        x, y,
        Math.cos(a) * sp, Math.sin(a) * sp - 30,
        0.8 + this.rng() * 0.3,
        'rgba(120,120,120,0.55)', 14 + this.rng() * 10, -60
      ));
    }
    // 破碎碎石
    for (let i = 0; i < 8; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 120 + this.rng() * 220;
      this.particles.push(new Particle(
        x, y,
        Math.cos(a) * sp, Math.sin(a) * sp - 80,
        0.7 + this.rng() * 0.5, '#7a6a5a', 5 + this.rng() * 6, 500
      ));
    }
  }

  /* ---------- 道具拾取光晕 ---------- */
  spawnPickup(x, y, color = '#ffd76a') {
    this.rings.push({ x, y, r: 8, vr: 280, life: 0.5, maxLife: 0.5, color: '255,220,120' });
    for (let i = 0; i < 10; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 40 + this.rng() * 160;
      this.particles.push(new Particle(
        x, y,
        Math.cos(a) * sp, Math.sin(a) * sp - 40,
        0.4 + this.rng() * 0.3,
        color, 3 + this.rng() * 4, 240
      ));
    }
  }

  /* ---------- 飘字（得分/提示） ---------- */
  spawnText(x, y, text, color = '#fff', size = 34) {
    this.texts.push({ x, y, text, color, size, life: 1.0, maxLife: 1.0 });
  }

  /* ---------- 实时提示：呼吸光环 ---------- */
  drawBreathingRing(g, x, y, r, time, color = 'rgba(255,220,120,', active = true) {
    if (!active) return;
    const pulse = 0.6 + Math.sin(time * 4) * 0.4;
    g.save();
    g.strokeStyle = color + (0.5 + pulse * 0.4).toFixed(2) + ')';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(x, y, r + pulse * 10, 0, Math.PI * 2);
    g.stroke();
    // 四角光点
    for (let i = 0; i < 4; i++) {
      const a = time * 2.2 + (i / 4) * Math.PI * 2;
      const px = x + Math.cos(a) * (r + 16 + pulse * 8);
      const py = y + Math.sin(a) * (r + 16 + pulse * 8);
      g.fillStyle = color + '0.9)';
      g.beginPath();
      g.arc(px, py, 5 + pulse * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  update(dt) {
    for (const p of this.particles) p.update(dt);
    this.particles = this.particles.filter((p) => !p.isDead());
    for (const r of this.rings) { r.r += r.vr * dt; r.life -= dt; }
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const s of this.stars) { s.t += dt; s.life -= dt; }
    this.stars = this.stars.filter((s) => s.life > 0);
    for (const t of this.texts) { t.y -= 32 * dt; t.life -= dt; }
    this.texts = this.texts.filter((t) => t.life > 0);
  }

  draw(g) {
    for (const p of this.particles) p.draw(g);
    for (const r of this.rings) {
      const k = r.life / r.maxLife;
      g.globalAlpha = k * 0.8;
      g.strokeStyle = `rgb(${r.color})`;
      g.lineWidth = 6 * k + 2;
      g.beginPath();
      g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    for (const s of this.stars) {
      // 四角星
      const k = Math.max(0, s.life / 0.45);
      const a = s.t * 3;
      g.save();
      g.translate(s.x, s.y);
      g.rotate(a);
      g.globalAlpha = k;
      g.fillStyle = '#fff7cf';
      const len = 8 * k + 3;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 === 0 ? len : len * 0.4;
        const ang = (i / 8) * Math.PI * 2;
        g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      g.closePath();
      g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
    for (const t of this.texts) {
      const k = t.life / t.maxLife;
      g.globalAlpha = Math.min(1, k * 1.5);
      g.font = `900 ${t.size}px "Segoe UI", "PingFang SC", sans-serif`;
      g.textAlign = 'center';
      g.strokeStyle = 'rgba(40,20,10,0.55)';
      g.lineWidth = 5;
      g.strokeText(t.text, t.x, t.y);
      g.fillStyle = t.color;
      g.fillText(t.text, t.x, t.y);
    }
    g.globalAlpha = 1;
  }
}

export default EffectSystem;