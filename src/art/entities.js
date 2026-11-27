/**
 * entities.js — 游戏单位/道具的完整造型绘制
 * 优先使用 AI 生成的贴图（assets/images），无贴图时使用高质量程序化造型：
 * 渐变 + 曲线 + 高光 + 投影，禁止几何拼接画风。
 */
import { assets } from 'core/assets.js';

function softRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawShadow(ctx, x, y, r, alpha = 0.18) {
  ctx.save();
  ctx.fillStyle = `rgba(30,60,30,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.15, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function gloss(ctx, x, y, w, h, r, dy = -0.5) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + w * 0.18, y + h * (0.12 + dy), w * 0.64, h * 0.34);
  ctx.clip();
  const g = ctx.createLinearGradient(0, y + h * 0.1, 0, y + h * 0.55);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  softRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();
}

export function drawIcon(frame, key, drawFn) {
  const img = assets.get(key);
  if (img && assets.ready(key)) {
    const w = 100, h = 100;
    frame.save();
    frame.drawImage(img, frame.canvas.width / 2 - 34, frame.canvas.height / 2 - 34, 68, 68);
    frame.restore();
    return;
  }
  drawFn(frame);
}

/* =================== 砖块 =================== */

export function drawBlock(g, type, x, y, w, h, opts = {}) {
  const keys = ['block1', 'block2', 'block3', 'block4', 'block5'];
  const img = assets.get(keys[type - 1]);
  if (img && assets.ready(keys[type - 1])) {
    const s = opts.scale || 1;
    g.save();
    const dw = w * 0.92 * s;
    const dh = h * 0.92 * s;
    g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    g.restore();
    return;
  }
  // 程序化糖果砖
  const colors = [
    ['#ff9ec1', '#ff7aa5'], // 1 粉
    ['#ffd86e', '#ffb940'], // 2 橙黄
    ['#7ecdf4', '#54a7e0'], // 3 天蓝
    ['#a6e77a', '#7ac457'], // 4 草绿
    ['#cda8ff', '#a97cf0'], // 5 紫
  ];
  const [c1, c2] = colors[type - 1] || colors[0];
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rw = w * 0.88;
  const rh = h * 0.84;
  const bx = cx - rw / 2;
  const by = cy - rh / 2;

  g.save();
  // 投影
  g.fillStyle = 'rgba(40,80,40,0.25)';
  softRect(g, bx + 3, by + 4, rw, rh, 14);
  g.fill();
  // 主体
  const grad = g.createLinearGradient(bx, by, bx, by + rh);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  g.fillStyle = grad;
  softRect(g, bx, by, rw, rh, 14);
  g.fill();
  // 高光
  gloss(g, bx, by, rw, rh, 14);
  // 中间奶油条纹
  g.save();
  g.beginPath();
  const stripeH = rh * 0.26;
  softRect(g, bx + 6, cy - stripeH / 2, rw - 12, stripeH, 8);
  g.clip();
  const sg = g.createLinearGradient(0, cy - 12, 0, cy + 12);
  sg.addColorStop(0, 'rgba(255,255,255,0.75)');
  sg.addColorStop(1, 'rgba(255,255,255,0.35)');
  g.fillStyle = sg;
  g.fillRect(bx, cy - 20, rw, 40);
  g.restore();
  // 描边
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.lineWidth = 3;
  softRect(g, bx, by, rw, rh, 14);
  g.stroke();
  g.restore();
}

export function drawIronBlock(g, x, y, w, h, opts = {}) {
  const img = assets.get('iron');
  if (img && assets.ready('iron')) {
    const s = opts.scale || 1;
    g.save();
    const dw = w * 0.92 * s;
    const dh = h * 0.92 * s;
    g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    g.restore();
    return;
  }
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rw = w * 0.9;
  const rh = h * 0.86;
  const bx = cx - rw / 2;
  const by = cy - rh / 2;
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.3)';
  softRect(g, bx + 3, by + 5, rw, rh, 14);
  g.fill();
  const grad = g.createLinearGradient(bx, by, bx, by + rh);
  grad.addColorStop(0, '#c9d4e3');
  grad.addColorStop(0.5, '#9aa9bd');
  grad.addColorStop(1, '#6f7f96');
  g.fillStyle = grad;
  softRect(g, bx, by, rw, rh, 14);
  g.fill();
  gloss(g, bx, by, rw, rh, 14);
  // 铆钉
  for (const [dx, dy] of [[0.18, 0.28], [0.82, 0.28], [0.18, 0.72], [0.82, 0.72]]) {
    const px = bx + rw * dx;
    const py = by + rh * dy;
    const rg = g.createRadialGradient(px - 1, py - 1, 0, px, py, 6);
    rg.addColorStop(0, '#ffffff');
    rg.addColorStop(0.6, '#c3cedd');
    rg.addColorStop(1, '#8a99af');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(px, py, 5.5, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(255,255,255,0.5)';
  g.lineWidth = 2.5;
  softRect(g, bx, by, rw, rh, 14);
  g.stroke();
  g.restore();
}

/* =================== 球 =================== */

export function drawBall(g, x, y, r, mode = 'normal', time = 0) {
  const keys = { normal: 'ball', fire: 'fireball' };
  const img = assets.get(keys[mode]);
  if (img && assets.ready(keys[mode])) {
    g.save();
    const d = r * 2.1;
    g.drawImage(img, x - d / 2, y - d / 2, d, d);
    g.restore();
    return;
  }
  g.save();
  drawShadow(g, x, y + r * 0.8, r, 0.15);
  const colors = {
    normal: ['#8be3ff', '#3fa9f5', '#1e6fd9'],
    fire: ['#fff3b0', '#ffb347', '#ff6a3d'],
  };
  const [c1, c2, c3] = colors[mode] || colors.normal;
  const pulse = 1 + Math.sin(time * 6) * 0.05;
  const grad = g.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.1, x, y, r * pulse);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.55, c2);
  grad.addColorStop(1, c3);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r * pulse, 0, Math.PI * 2);
  g.fill();
  // 高光小圆
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.arc(x - r * 0.35, y - r * 0.4, r * 0.24, 0, Math.PI * 2);
  g.fill();
  // 环绕光晕
  if (mode === 'fire') {
    g.strokeStyle = 'rgba(255,180,80,0.5)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, y, r * 1.5, time * 4, time * 4 + 1.6);
    g.stroke();
  }
  g.restore();
}

/* =================== 挡板 =================== */

export function drawPaddle(g, x, y, w, h, opts = {}) {
  const img = assets.get('paddle');
  if (img && assets.ready('paddle')) {
    g.save();
    const dw = w * 1.02;
    const dh = h * 1.6;
    g.drawImage(img, x - dw / 2, y - dh / 2, dw, dh);
    g.restore();
    return;
  }
  const level = opts.level || 0;
  g.save();
  drawShadow(g, x, y + h * 0.55, w / 2 * 0.9, 0.2);
  const bx = x - w / 2;
  const by = y - h / 2;
  // 木杆中部
  const body = g.createLinearGradient(bx, by, bx + w, by);
  body.addColorStop(0, '#ffc46b');
  body.addColorStop(0.5, '#ffe3a3');
  body.addColorStop(1, '#f5a94d');
  g.fillStyle = body;
  softRect(g, bx, by, w, h * 0.62, h * 0.3);
  g.fill();
  // 两侧装饰圆头
  for (const [dx, c1, c2] of [[0, '#7ecdf4', '#4a9fdc'], [1, '#7ecdf4', '#4a9fdc']]) {
    const px = bx + w * dx;
    const pg = g.createLinearGradient(px - w * 0.06, by - h * 0.1, px + w * 0.06, by + h * 0.6);
    pg.addColorStop(0, c1);
    pg.addColorStop(1, c2);
    g.fillStyle = pg;
    g.beginPath();
    g.ellipse(px, by + h * 0.31, w * 0.09, h * 0.42, 0, 0, Math.PI * 2);
    g.fill();
  }
  // 中缝
  g.fillStyle = 'rgba(190,130,60,0.5)';
  g.fillRect(bx + w * 0.44, by, w * 0.12, h * 0.62);
  gloss(g, bx, by, w, h * 0.62, h * 0.3, 0.8);
  // 挡板档位指示（小星星装饰）
  g.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < level + 1; i++) {
    const sx = x - w * 0.3 + (w * 0.6 / 4) * i;
    const sy = by - h * 0.18;
    g.font = `${Math.round(h * 0.32)}px sans-serif`;
    g.textAlign = 'center';
    g.fillText('★', sx, sy + h * 0.24);
  }
  g.restore();
}

/* =================== 道具 =================== */

const BONUS_STYLE = {
  time: { key: 'bonus-time', label: '+30', c1: '#8be3ff', c2: '#3fa9f5' },
  score: { key: 'bonus-score', label: '+100', c1: '#ffd86e', c2: '#ffb940' },
  life: { key: 'bonus-life', label: '♥', c1: '#ff9ec1', c2: '#ff6f91' },
  cannons: { key: 'bonus-cannons', label: 'C', c1: '#cda8ff', c2: '#a97cf0' },
  paddle_plus: { key: 'bonus-paddle-plus', label: '+', c1: '#a6e77a', c2: '#7ac457' },
  paddle_minus: { key: 'bonus-paddle-minus', label: '−', c1: '#f5b39e', c2: '#e0846b' },
  barrier: { key: 'bonus-barrier', label: 'B', c1: '#a8d8ff', c2: '#6ba8e8' },
  fireball: { key: 'bonus-fireball', label: 'F', c1: '#ffb347', c2: '#ff6a3d' },
  cloneball: { key: 'bonus-cloneball', label: '2', c1: '#c3f584', c2: '#8ac74f' },
  speedball: { key: 'bonus-speedball', label: 'S', c1: '#ff8fb2', c2: '#e85a86' },
};

export function drawBonus(g, type, x, y, r, time = 0) {
  const st = BONUS_STYLE[type];
  if (!st) return;
  const img = assets.get(st.key);
  if (img && assets.ready(st.key)) {
    g.save();
    const bob = Math.sin(time * 4) * 4;
    g.drawImage(img, x - r, y - r + bob, r * 2, r * 2);
    g.restore();
    return;
  }
  g.save();
  const bob = Math.sin(time * 4) * 3;
  drawShadow(g, x, y + r + 4, r, 0.2);
  // 光波
  const halo = g.createRadialGradient(x, y + bob, 2, x, y + bob, r * 1.8);
  halo.addColorStop(0, 'rgba(255,255,255,0.6)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(x, y + bob, r * 1.8, 0, Math.PI * 2);
  g.fill();
  // 胶囊主体
  const grad = g.createLinearGradient(x - r * 0.8, y + bob - r, x + r * 0.8, y + bob + r);
  grad.addColorStop(0, st.c1);
  grad.addColorStop(1, st.c2);
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(x, y + bob, r * 0.9, r, 0, 0, Math.PI * 2);
  g.fill();
  gloss(g, x - r, y + bob - r, r * 2, r * 2, r);
  // 图标文案
  g.fillStyle = '#fff';
  g.font = `900 ${Math.round(r * 0.7)}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(st.label, x, y + bob + 1);
  g.restore();
}

/* =================== 炸弹 =================== */

export function drawBomb(g, x, y, r, time = 0) {
  const img = assets.get('bomb');
  if (img && assets.ready('bomb')) {
    g.save();
    const s = 1 + Math.sin(time * 3) * 0.05;
    g.drawImage(img, x - r * s, y - r * s, r * 2 * s, r * 2 * s);
    g.restore();
    return;
  }
  g.save();
  const s = 1 + Math.sin(time * 3) * 0.05;
  // 警示红光
  const halo = g.createRadialGradient(x, y, 2, x, y, r * 1.6);
  halo.addColorStop(0, `rgba(255,80,60,${0.25 + Math.abs(Math.sin(time * 3)) * 0.2})`);
  halo.addColorStop(1, 'rgba(255,80,60,0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(x, y, r * 1.6, 0, Math.PI * 2);
  g.fill();
  drawShadow(g, x, y + r * 0.8, r, 0.22);
  // 弹体
  const grad = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.15, x, y, r * s);
  grad.addColorStop(0, '#6b7a8d');
  grad.addColorStop(0.6, '#3d4a5c');
  grad.addColorStop(1, '#232c3a');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r * s, 0, Math.PI * 2);
  g.fill();
  // 引信
  g.strokeStyle = '#7a5230';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + r * 0.2, y - r * 0.85);
  g.quadraticCurveTo(x + r * 0.6, y - r * 1.2, x + r * 0.2, y - r * 1.35);
  g.stroke();
  // 火花
  const fx = x + r * 0.2;
  const fy = y - r * 1.35;
  g.fillStyle = `rgba(255,200,80,${0.7 + Math.sin(time * 10) * 0.3})`;
  g.beginPath();
  g.arc(fx, fy, 9, 0, Math.PI * 2);
  g.fill();
  // 高光
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath();
  g.arc(x - r * 0.3, y - r * 0.38, r * 0.2, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/* =================== 火箭 / 炮台 =================== */

export function drawRocket(g, x, y, angle, s = 1) {
  const img = assets.get('rocket');
  if (img && assets.ready('rocket')) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.drawImage(img, -20 * s, -12 * s, 40 * s, 24 * s);
    g.restore();
    return;
  }
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  // 尾部火焰
  const fg = g.createLinearGradient(-26 * s, 0, -8 * s, 0);
  fg.addColorStop(0, 'rgba(255,150,60,0)');
  fg.addColorStop(1, 'rgba(255,220,120,0.9)');
  g.fillStyle = fg;
  g.beginPath();
  g.moveTo(-26 * s, -5 * s);
  g.lineTo(-40 * s, 0);
  g.lineTo(-26 * s, 5 * s);
  g.closePath();
  g.fill();
  // 弹体
  const body = g.createLinearGradient(-20 * s, 0, 10 * s, 0);
  body.addColorStop(0, '#ffd6a0');
  body.addColorStop(0.5, '#fff0d0');
  body.addColorStop(1, '#ffb84d');
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(20 * s, 0);
  g.quadraticCurveTo(16 * s, -6 * s, -20 * s, -7 * s);
  g.lineTo(-20 * s, 7 * s);
  g.quadraticCurveTo(16 * s, 6 * s, 20 * s, 0);
  g.closePath();
  g.fill();
  // 头锥
  g.fillStyle = '#ff5a5a';
  g.beginPath();
  g.moveTo(20 * s, 0);
  g.quadraticCurveTo(30 * s, 0, 34 * s, 0);
  g.quadraticCurveTo(30 * s, -4 * s, 24 * s, -4 * s);
  g.closePath();
  g.fill();
  g.restore();
}

export function drawCannon(g, x, y, s = 1, time = 0) {
  const img = assets.get('cannon');
  if (img && assets.ready('cannon')) {
    g.save();
    const bob = Math.sin(time * 2) * 3;
    g.drawImage(img, x - 44 * s, y - 46 * s + bob, 88 * s, 92 * s);
    g.restore();
    return;
  }
  g.save();
  g.translate(x, y);
  const bob = Math.sin(time * 2) * 3;
  // 炮管
  const barrel = g.createLinearGradient(-18 * s, -40 * s + bob, 24 * s, -8 * s + bob);
  barrel.addColorStop(0, '#8a97a8');
  barrel.addColorStop(1, '#c7d2df');
  g.fillStyle = barrel;
  g.beginPath();
  g.moveTo(-14 * s, -42 * s + bob);
  g.lineTo(18 * s, -46 * s + bob);
  g.lineTo(22 * s, -16 * s + bob);
  g.lineTo(-14 * s, -12 * s + bob);
  g.closePath();
  g.fill();
  // 炮口
  g.fillStyle = '#3d4a5c';
  g.beginPath();
  g.ellipse(18 * s, -30 * s + bob, 8 * s, 16 * s, 0, 0, Math.PI * 2);
  g.fill();
  // 底座
  const base = g.createLinearGradient(-22 * s, -4 * s, 22 * s, 26 * s);
  base.addColorStop(0, '#ffc46b');
  base.addColorStop(1, '#e89a4a');
  g.fillStyle = base;
  g.beginPath();
  g.ellipse(0, 8 * s, 24 * s, 14 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/* =================== 金币 / 爱心 =================== */

export function drawCoin(g, x, y, r, time = 0) {
  const img = assets.get('coin');
  if (img && assets.ready('coin')) {
    g.save();
    g.drawImage(img, x - r, y - r, r * 2, r * 2);
    g.restore();
    return;
  }
  g.save();
  const squash = Math.abs(Math.sin(time * 4));
  const grad = g.createLinearGradient(x - r, y - r * (1.3 - squash * 0.3), x + r, y + r * (1.3 - squash * 0.3));
  grad.addColorStop(0, '#ffe08a');
  grad.addColorStop(0.5, '#ffc93d');
  grad.addColorStop(1, '#e5941a');
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(x, y, r * (1 - squash * 0.15), r * (1.2 - squash * 0.3), 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#b97a10';
  g.lineWidth = 2.5;
  g.stroke();
  g.fillStyle = '#9a5f0a';
  g.font = `900 ${Math.round(r * 1.1)}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('$', x, y + 1);
  g.restore();
}

export function drawHeart(g, x, y, r, time = 0) {
  g.save();
  const pulse = 1 + Math.sin(time * 5) * 0.1;
  const hr = r * pulse;
  const grad = g.createLinearGradient(x - hr, y - hr, x + hr, y + hr);
  grad.addColorStop(0, '#ffb3c9');
  grad.addColorStop(1, '#ff5f7e');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(x, y + hr * 0.9);
  g.bezierCurveTo(x - hr * 1.4, y - hr * 0.5, x - hr * 0.7, y - hr * 1.15, x, y - hr * 0.4);
  g.bezierCurveTo(x + hr * 0.7, y - hr * 1.15, x + hr * 1.4, y - hr * 0.5, x, y + hr * 0.9);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.beginPath();
  g.arc(x - hr * 0.32, y - hr * 0.3, hr * 0.2, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/* =================== 屏障 =================== */

export function drawBarrier(g, x, y, w, h, time = 0) {
  const img = assets.get('barrier');
  if (img && assets.ready('barrier')) {
    g.save();
    g.drawImage(img, x - w / 2, y - h / 2, w, h);
    g.restore();
    return;
  }
  g.save();
  const alpha = 0.55 + Math.sin(time * 6) * 0.15;
  const grad = g.createLinearGradient(x - w / 2, y - h / 2, x + w / 2, y + h / 2);
  grad.addColorStop(0, `rgba(140,220,255,${alpha})`);
  grad.addColorStop(0.5, `rgba(220,245,255,${alpha * 1.2})`);
  grad.addColorStop(1, `rgba(80,160,255,${alpha})`);
  g.fillStyle = grad;
  softRect(g, x - w / 2, y - h / 2, w, h, 18);
  g.fill();
  g.strokeStyle = `rgba(255,255,255,${alpha * 1.4})`;
  g.lineWidth = 4;
  softRect(g, x - w / 2, y - h / 2, w, h, 18);
  g.stroke();
  g.restore();
}

export default {
  drawBlock, drawIronBlock, drawBall, drawPaddle, drawBonus,
  drawBomb, drawRocket, drawCannon, drawCoin, drawHeart, drawBarrier,
};