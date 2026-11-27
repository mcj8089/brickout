/**
 * boss.js — BOSS 造型与技能绘制（后期关卡）
 * 最终关：农场大魔王「稻谷皇后 Queen Grain」—— 围着围巾的玉米女王造型。
 * 完整造型 + 专属技能特效（玉米粒弹幕、甜甜圈护盾）。
 */
import { GAME_CONFIG } from 'config/game.config.js';

const W = GAME_CONFIG.layout.width;

/** 画 Q 版玉米女王 BOSS：分层造型，不依赖贴图 */
export function drawBoss(g, boss, time) {
  const x = boss.x;
  const y = boss.y;
  const s = boss.scale || 1.1;
  const wob = Math.sin(time * 2) * 4 * s;
  g.save();
  g.translate(x, y + wob);

  // 光环
  const halo = g.createRadialGradient(0, -30 * s, 10, 0, -30 * s, 160 * s);
  halo.addColorStop(0, 'rgba(255,220,120,0.35)');
  halo.addColorStop(1, 'rgba(255,220,120,0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(0, -30 * s, 160 * s, 0, Math.PI * 2);
  g.fill();

  // 阴影
  g.fillStyle = 'rgba(30,80,30,0.25)';
  g.beginPath();
  g.ellipse(0, 96 * s, 88 * s, 20 * s, 0, 0, Math.PI * 2);
  g.fill();

  // 玉米穗（外圈颗粒）
  const kernel = g.createRadialGradient(-20 * s, -60 * s, 6, 0, -50 * s, 150 * s);
  kernel.addColorStop(0, '#ffe08a');
  kernel.addColorStop(0.6, '#ffc93d');
  kernel.addColorStop(1, '#e5941a');
  // 外环玉米粒：椭圆颗粒环绕
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const px = Math.cos(a) * 118 * s;
    const py = Math.sin(a) * 118 * s;
    g.fillStyle = kernel;
    g.beginPath();
    g.ellipse(px, py, 26 * s, 34 * s, a, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(200,130,20,0.5)';
    g.lineWidth = 3;
    g.stroke();
  }

  // 身体核心
  const body = g.createLinearGradient(-90 * s, -90 * s, 90 * s, 90 * s);
  body.addColorStop(0, '#ffe9a8');
  body.addColorStop(0.5, '#ffd76a');
  body.addColorStop(1, '#f0a83e');
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(0, 0, 96 * s, 108 * s, 0, 0, Math.PI * 2);
  g.fill();
  // 中缝
  g.strokeStyle = 'rgba(220,160,40,0.55)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(0, -108 * s);
  g.quadraticCurveTo(14 * s, 0, 0, 108 * s);
  g.stroke();
  g.beginPath();
  g.moveTo(-30 * s, -96 * s);
  g.quadraticCurveTo(-10 * s, 0, -30 * s, 96 * s);
  g.stroke();
  g.beginPath();
  g.moveTo(30 * s, -96 * s);
  g.quadraticCurveTo(10 * s, 0, 30 * s, 96 * s);
  g.stroke();

  // 围巾
  g.fillStyle = '#ff5f7e';
  g.beginPath();
  g.moveTo(-72 * s, 34 * s);
  g.quadraticCurveTo(-30 * s, 60 * s, 20 * s, 48 * s);
  g.quadraticCurveTo(60 * s, 40 * s, 78 * s, 52 * s);
  g.lineTo(70 * s, 20 * s);
  g.quadraticCurveTo(30 * s, 8 * s, -50 * s, 12 * s);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffe3a3';
  g.beginPath();
  g.ellipse(-26 * s, 64 * s, 16 * s, 10 * s, 0.4, 0, Math.PI * 2);
  g.fill();

  // 脸
  g.fillStyle = '#ffe9c8';
  g.beginPath();
  g.ellipse(0, -36 * s, 52 * s, 46 * s, 0, 0, Math.PI * 2);
  g.fill();

  // 腮红
  g.fillStyle = 'rgba(255,140,150,0.45)';
  g.beginPath();
  g.ellipse(-32 * s, -18 * s, 11 * s, 8 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(32 * s, -18 * s, 11 * s, 8 * s, 0, 0, Math.PI * 2);
  g.fill();

  // 眼睛（注意眨动）
  const blink = Math.sin(time * 1.6) > 0.95 ? 0.1 : 1;
  for (const ex of [-20, 20]) {
    g.fillStyle = '#4a3a2a';
    g.beginPath();
    g.ellipse(ex * s, -38 * s, 9 * s, 11 * s * blink, 0, 0, Math.PI * 2);
    g.fill();
    if (blink > 0.5) {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc((ex + 3) * s, -41 * s, 3.4 * s, 0, Math.PI * 2);
      g.fill();
    }
  }

  // 皇冠（玉米叶皇冠）
  g.fillStyle = '#7ac457';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI + (i / 4) * Math.PI;
    const px = Math.cos(a) * 34 * s;
    const py = -78 * s + Math.sin(a) * 16 * s;
    g.save();
    g.translate(px, py);
    g.rotate(a * 0.5 - 0.4);
    g.beginPath();
    g.moveTo(-12 * s, 6 * s);
    g.quadraticCurveTo(-4 * s, -26 * s, 6 * s, -8 * s);
    g.quadraticCurveTo(10 * s, 0 * s, 12 * s, 12 * s);
    g.closePath();
    g.fill();
    g.restore();
  }

  // 嘴（微笑）
  g.strokeStyle = '#a8663a';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(0, -26 * s, 12 * s, 0.15 * Math.PI, 0.85 * Math.PI);
  g.stroke();

  // 受伤反馈
  if (boss.hp < boss.maxHp * 0.5) {
    const angry = Math.abs(Math.sin(time * 8));
    g.strokeStyle = `rgba(255,60,60,${0.4 + angry * 0.5})`;
    g.lineWidth = 6;
    g.beginPath();
    g.arc(0, 0, 122 * s, time * 3, time * 3 + 1.4);
    g.stroke();
  }

  g.restore();
}

export function drawBossSkill(g, skill, time) {
  if (!skill) return;
  // 玉米粒弹幕预警圈
  g.save();
  g.strokeStyle = `rgba(255,120,80,${0.5 + Math.sin(time * 10) * 0.3})`;
  g.lineWidth = 4;
  g.setLineDash([10, 8]);
  g.beginPath();
  g.arc(skill.x, skill.y, skill.r, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  g.restore();
}

export default { drawBoss, drawBossSkill };