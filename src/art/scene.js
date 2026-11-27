/**
 * scene.js — 动态农场场景（Canvas 程序化绘制 + 可选贴图叠加）
 * 绘制层次：天空渐变 -> 太阳光晕 -> 飘云 -> 远山 -> 草地 -> 栅栏/木屋/风车 ->
 * 花丛/树木 -> 飘浮粒子。所有元素使用渐变、曲线与软阴影构成完整造型，
 * 禁止以直线/圆形/方块拼接的简笔画风格。
 */
import { GAME_CONFIG } from 'config/game.config.js';
import { assets } from 'core/assets.js';

const W = GAME_CONFIG.layout.width;
const H = GAME_CONFIG.layout.height;

function cloudPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x - 70 * s, y);
  ctx.bezierCurveTo(x - 95 * s, y - 25 * s, x - 55 * s, y - 40 * s, x - 30 * s, y - 38 * s);
  ctx.bezierCurveTo(x - 30 * s, y - 72 * s, x + 25 * s, y - 72 * s, x + 32 * s, y - 36 * s);
  ctx.bezierCurveTo(x + 72 * s, y - 42 * s, x + 100 * s, y - 18 * s, x + 72 * s, y);
  ctx.bezierCurveTo(x + 98 * s, y + 28 * s, x + 55 * s, y + 30 * s, x + 36 * s, y + 14 * s);
  ctx.bezierCurveTo(x + 12 * s, y + 34 * s, x - 38 * s, y + 30 * s, x - 48 * s, y + 12 * s);
  ctx.closePath();
}

function treeShape(ctx, x, y, s, hueA, hueB) {
  // 底部
  ctx.beginPath();
  ctx.moveTo(x - 34 * s, y);
  ctx.lineTo(x + 34 * s, y);
  ctx.quadraticCurveTo(x + 26 * s, y - 60 * s, x + 18 * s, y - 72 * s);
  ctx.lineTo(x + 20 * s, y - 90 * s);
  ctx.quadraticCurveTo(x + 60 * s, y - 112 * s, x + 44 * s, y - 150 * s);
  ctx.quadraticCurveTo(x + 92 * s, y - 176 * s, x + 40 * s, y - 208 * s);
  ctx.quadraticCurveTo(x + 8 * s, y - 300 * s, x - 46 * s, y - 208 * s);
  ctx.quadraticCurveTo(x - 110 * s, y - 182 * s, x - 58 * s, y - 148 * s);
  ctx.quadraticCurveTo(x - 88 * s, y - 122 * s, x - 44 * s, y - 92 * s);
  ctx.quadraticCurveTo(x - 52 * s, y - 66 * s, x - 28 * s, y - 56 * s);
  ctx.closePath();
  const g = ctx.createLinearGradient(x, y - 300 * s, x + 60 * s, y);
  g.addColorStop(0, hueB);
  g.addColorStop(1, hueA);
  ctx.fillStyle = g;
  ctx.fill();
}

function flower(ctx, x, y, s, color) {
  // 花瓣用重叠椭圆形成饱满花头
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const petal = ['#ff8fb2', '#ffc46b', '#c9a0ff', '#ff6f91', '#7ed6ff'];
  const c = petal[Math.floor(Math.abs(x + y) * 7) % petal.length];
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i / 5) * Math.PI * 2);
    const pg = ctx.createRadialGradient(0, -14, 2, 0, -14, 16);
    pg.addColorStop(0, '#fff8');
    pg.addColorStop(1, c);
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(0, -14, 9, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const cg = ctx.createRadialGradient(0, 0, 1, 0, 0, 10);
  cg.addColorStop(0, '#fff3b0');
  cg.addColorStop(1, '#f7a72c');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export class Scene {
  constructor() {
    this.time = 0;
    this.bgKey = 'bg';
    this.clouds = [
      { x: 220, y: 160, s: 1.15, v: 14, o: 0.9 },
      { x: 850, y: 90, s: 0.85, v: 10, o: 0.75 },
      { x: 1350, y: 200, s: 1.0, v: 12, o: 0.85 },
      { x: 1720, y: 120, s: 0.7, v: 8, o: 0.6 },
    ];
    this.motes = [];
    for (let i = 0; i < 36; i++) {
      this.motes.push({
        x: Math.random() * W,
        y: 560 + Math.random() * 420,
        r: 1.2 + Math.random() * 3,
        v: 6 + Math.random() * 12,
        w: Math.random() * Math.PI * 2,
        s: 0.5 + Math.random(),
      });
    }
  }

  update(dt) {
    this.time += dt;
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x > W + 140) c.x = -140;
    }
    for (const m of this.motes) {
      m.y -= m.v * dt;
      m.x += Math.sin(this.time * 0.8 + m.w) * 8 * dt;
      m.w += dt * 0.5;
      if (m.y < 520) {
        m.y = 980 + Math.random() * 60;
        m.x = Math.random() * W;
      }
    }
  }

  /** 切换背景贴图：'bg'（游戏）或 'menu-bg'（菜单） */
  setBg(key) {
    if (assets.get(key)) this.bgKey = key;
  }

  /** 主背景：优先贴图，否则程序化可爱农场 */
  draw(ctx, view) {
    const bg = assets.get(this.bgKey);
    if (bg && assets.ready(this.bgKey)) {
      ctx.clearRect(0, 0, view.w, view.h);
      const cover = Math.max(view.w / W, view.h / H);
      const dw = W * cover;
      const dh = H * cover;
      ctx.drawImage(bg, (view.w - dw) / 2, (view.h - dh) / 2, dw, dh);
      // 仍然叠加动态元素
      this.drawDynamic(ctx, view);
      return;
    }
    ctx.clearRect(0, 0, view.w, view.h);
    this.drawSky(ctx, view);
    this.drawSun(ctx, view);
    this.drawClouds(ctx, view);
    this.drawHills(ctx, view);
    this.drawGround(ctx, view);
    this.drawProps(ctx, view);
    this.drawDynamic(ctx, view);
  }

  drawDynamic(ctx, view) {
    if (view.w < GAME_CONFIG.rendering.mobileLimitWidth) {
      // 移动端简化：仅前景光点
    }
    for (const m of this.motes) {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(m.w);
      const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 3);
      g.addColorStop(0, '#fff9');
      g.addColorStop(1, '#fff0');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawSky(ctx, view) {
    const g = ctx.createLinearGradient(0, 0, 0, view.h);
    g.addColorStop(0, '#7ecdf4');
    g.addColorStop(0.55, '#bfe9ff');
    g.addColorStop(1, '#e9f9ff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  drawSun(ctx, view) {
    const cx = view.w * 0.86;
    const cy = view.h * 0.16;
    const pulse = 1 + Math.sin(this.time * 1.4) * 0.02;
    const outer = ctx.createRadialGradient(cx, cy, 20, cx, cy, 150 * pulse);
    outer.addColorStop(0, 'rgba(255,236,150,0.85)');
    outer.addColorStop(1, 'rgba(255,236,150,0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(cx, cy, 150 * pulse, 0, Math.PI * 2);
    ctx.fill();
    const inner = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
    inner.addColorStop(0, '#fff8d8');
    inner.addColorStop(0.8, '#ffd75e');
    inner.addColorStop(1, '#ffbf3d');
    ctx.fillStyle = inner;
    ctx.beginPath();
    ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    ctx.fill();
    // 微笑
    ctx.strokeStyle = 'rgba(230,150,40,0.55)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy + 10, 24, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  }

  drawClouds(ctx, view) {
    for (const c of this.clouds) {
      ctx.save();
      ctx.globalAlpha = c.o;
      const g = ctx.createLinearGradient(0, c.y - 40 * c.s, 0, c.y + 24 * c.s);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#e6f6ff');
      ctx.fillStyle = g;
      cloudPath(ctx, c.x, c.y, c.s);
      ctx.fill();
      ctx.restore();
    }
  }

  drawHills(ctx, view) {
    // 远景三座柔和丘陵
    const hills = [
      { x: view.w * 0.2, y: view.h * 0.70, r: 330, c: '#aae0a0' },
      { x: view.w * 0.72, y: view.h * 0.72, r: 420, c: '#8fd48f' },
      { x: view.w * 0.5, y: view.h * 0.73, r: 260, c: '#b5e8ab' },
    ];
    for (const hh of hills) {
      const g = ctx.createRadialGradient(hh.x, hh.y, hh.r * 0.4, hh.x, hh.y, hh.r * 1.4);
      g.addColorStop(0, hh.c);
      g.addColorStop(1, 'rgba(140,190,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(hh.x, hh.y, hh.r * 1.4, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }

  drawGround(ctx, view) {
    const gy = view.h * 0.78;
    const g = ctx.createLinearGradient(0, gy, 0, view.h);
    g.addColorStop(0, '#8fd14f');
    g.addColorStop(0.5, '#72b845');
    g.addColorStop(1, '#5a9c38');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, view.h);
    ctx.lineTo(0, gy);
    ctx.quadraticCurveTo(view.w * 0.25, gy - 34, view.w * 0.5, gy);
    ctx.quadraticCurveTo(view.w * 0.75, gy + 30, view.w, gy - 8);
    ctx.lineTo(view.w, view.h);
    ctx.closePath();
    ctx.fill();
    // 草地高光斑
    for (let i = 0; i < 14; i++) {
      const px = (i / 14) * view.w + Math.sin(i * 3.7) * 40;
      const py = gy + 40 + ((i * 53) % 120);
      const rg = ctx.createRadialGradient(px, py, 4, px, py, 60);
      rg.addColorStop(0, 'rgba(200,255,170,0.35)');
      rg.addColorStop(1, 'rgba(200,255,170,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(px, py, 60, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawProps(ctx, view) {
    const gy = view.h * 0.78;
    const s = view.w / W;
    // 小木屋（左侧）
    const hx = view.w * 0.12;
    const hy = gy - 60 * s;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(s, s);
    // 墙体
    const wall = ctx.createLinearGradient(-80, 0, 80, 0);
    wall.addColorStop(0, '#f6c98c');
    wall.addColorStop(1, '#e4a86b');
    ctx.fillStyle = wall;
    ctx.beginPath();
    ctx.moveTo(-80, 10);
    ctx.lineTo(-80, -72);
    ctx.lineTo(80, -72);
    ctx.lineTo(80, 10);
    ctx.closePath();
    ctx.fill();
    // 屋顶
    const roof = ctx.createLinearGradient(-96, -80, 96, -130);
    roof.addColorStop(0, '#ff9db1');
    roof.addColorStop(1, '#e86a8d');
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(-96, -70);
    ctx.quadraticCurveTo(0, -150, 96, -70);
    ctx.closePath();
    ctx.fill();
    // 门
    ctx.fillStyle = '#a8663a';
    ctx.beginPath();
    ctx.moveTo(-18, 10);
    ctx.lineTo(-18, -40);
    ctx.arc(0, -40, 18, Math.PI, Math.PI * 2);
    ctx.lineTo(18, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 风车（右侧）
    const wx = view.w * 0.86;
    const wy = gy - 120 * s;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.scale(s, s);
    const tower = ctx.createLinearGradient(-34, 0, 34, 0);
    tower.addColorStop(0, '#f2e3c4');
    tower.addColorStop(1, '#d9bf96');
    ctx.fillStyle = tower;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(-34, -150);
    ctx.lineTo(34, -150);
    ctx.lineTo(20, 0);
    ctx.closePath();
    ctx.fill();
    // 基座
    ctx.fillStyle = '#b98d5a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // 扇叶
    ctx.save();
    ctx.translate(0, -130);
    const rot = this.time * 1.2;
    ctx.rotate(rot);
    ctx.fillStyle = '#f4c6a0';
    ctx.shadowColor = 'rgba(0,0,0,0.2)';
    ctx.shadowBlur = 8;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i / 4) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(38, -34, 66, 0);
      ctx.quadraticCurveTo(38, 24, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    ctx.shadowBlur = 0;
    ctx.restore();

    // 花丛 & 树木
    const treeSpots = [
      { x: view.w * 0.30, s: 0.75 },
      { x: view.w * 0.62, s: 0.6 },
      { x: view.w * 0.96, s: 0.8 },
    ];
    for (const t of treeSpots) {
      treeShape(ctx, t.x, gy + 16, t.s, '#7ec25a', '#4f9e46');
    }
    const flowerSpots = [
      [0.06, 0.97], [0.16, 0.93], [0.24, 0.99], [0.34, 0.95], [0.44, 0.98],
      [0.54, 0.94], [0.64, 0.99], [0.74, 0.96], [0.84, 0.93], [0.95, 0.98],
    ];
    for (const [fx, fy] of flowerSpots) {
      flower(ctx, fx * view.w, fy * view.h, 1.0 + Math.sin(this.time * 2 + fx * 50) * 0.06, '#fff');
    }
  }
}

export default Scene;