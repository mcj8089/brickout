/**
 * physics.js — 球/砖/挡板/炸弹/火箭的碰撞与运动
 * 采用经典打砖块物理：球与矩形砖的 AABB 碰撞 + 反射；挡板角度控制。
 */

export function boxIntersect(a, b) {
  return (
    a.x - a.w / 2 < b.x + b.w / 2 &&
    a.x + a.w / 2 > b.x - b.w / 2 &&
    a.y - a.h / 2 < b.y + b.h / 2 &&
    a.y + a.h / 2 > b.y - b.h / 2
  );
}

export function circleBoxIntersect(cx, cy, r, bx, by, bw, bh) {
  const nx = Math.max(bx - bw / 2, Math.min(cx, bx + bw / 2));
  const ny = Math.max(by - bh / 2, Math.min(cy, by + bh / 2));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
}

function reflectBall(ball, nx, ny) {
  const dot = ball.vx * nx + ball.vy * ny;
  ball.vx -= 2 * dot * nx;
  ball.vy -= 2 * dot * ny;
  // 防止垂直/水平死锁
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 1e-6) { ball.vx = 0; ball.vy = 1; return; }
  ball.vx = (ball.vx / speed) * ball.speed;
  ball.vy = (ball.vy / speed) * ball.speed;
}

/** 球与阻挡墙（上/左/右）碰撞：返回 'left'|'right'|'top'|null */
export function collideBallWalls(ball, W, H) {
  let wall = null;
  if (ball.x - ball.r < 0) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); wall = 'left'; }
  else if (ball.x + ball.r > W) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); wall = 'right'; }
  if (ball.y - ball.r < 0) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); wall = 'top'; }
  return wall;
}

/** 球是否掉出底部 */
export function ballLost(ball, H) {
  return ball.y - ball.r > H;
}

/** 球与挡板碰撞：按命中位置控制反弹角（-60° ~ 60°） */
export function collideBallPaddle(ball, paddle) {
  if (ball.vy > 0 && circleBoxIntersect(ball.x, ball.y, ball.r, paddle.x, paddle.y, paddle.w, paddle.h)) {
    const rel = (ball.x - paddle.x) / (paddle.w / 2); // -1..1
    const angle = rel * Math.PI / 3;                   // ±60°
    ball.vx = Math.sin(angle) * ball.speed;
    ball.vy = -Math.cos(angle) * ball.speed;
    ball.y = paddle.y - paddle.h / 2 - ball.r;
    return true;
  }
  return false;
}

/**
 * 球与所有砖块碰撞。
 * 返回 { hits: [{block, face}], }；普通球只处理第一个命中砖，火球穿透全部命中砖。
 */
export function collideBallBlocks(ball, blocks) {
  const hits = [];
  const prevX = ball.x - ball.vx * 0.012;
  const prevY = ball.y - ball.vy * 0.012;
  for (const b of blocks) {
    if (!b.alive) continue;
    if (!circleBoxIntersect(ball.x, ball.y, ball.r, b.x, b.y, b.w, b.h)) continue;
    // 判定命中面（用前一帧位置）
    const fromLeft = prevX < b.x - b.w / 2;
    const fromRight = prevX > b.x + b.w / 2;
    const fromTop = prevY < b.y - b.h / 2;
    const fromBottom = prevY > b.y + b.h / 2;
    let face = 'top';
    if (fromLeft) face = 'left';
    else if (fromRight) face = 'right';
    else if (fromTop) face = 'top';
    else if (fromBottom) face = 'bottom';
    hits.push({ block: b, face });
  }
  if (hits.length === 0) return { hits, reflect: false };
  const first = hits[0];
  // 火球：直接穿透伤害所有命中砖
  if (ball.mode === 'fire') {
    // 反向略微反弹，避免火球抖动
    return { hits, reflect: false, fire: true };
  }
  // 普通球：仅碰第一个砖，反射
  let nx = 0, ny = 0;
  switch (first.face) {
    case 'left': nx = -1; ny = 0; break;
    case 'right': nx = 1; ny = 0; break;
    case 'top': nx = 0; ny = -1; break;
    case 'bottom': nx = 0; ny = 1; break;
  }
  reflectBall(ball, nx, ny);
  return { hits: [first], reflect: true };
}

/** 球与炸弹碰撞：返回命中的炸弹数组（普通球撞炸弹即爆） */
export function collideBallBombs(ball, bombs) {
  const hit = [];
  for (const b of bombs) {
    if (!b.alive) continue;
    const dx = ball.x - b.x;
    const dy = ball.y - b.y;
    if (Math.hypot(dx, dy) < ball.r + b.r) hit.push(b);
  }
  return hit;
}

/** 球与屏障碰撞 */
export function collideBallBarrier(ball, barrier) {
  if (!barrier || !barrier.active) return false;
  if (circleBoxIntersect(ball.x, ball.y, ball.r, barrier.x, barrier.y, barrier.w, barrier.h)) {
    if (ball.vy > 0) {
      ball.vy = -Math.abs(ball.vy);
      ball.y = barrier.y - barrier.h / 2 - ball.r;
    } else {
      ball.vy = Math.abs(ball.vy);
      ball.y = barrier.y + barrier.h / 2 + ball.r;
    }
    return true;
  }
  return false;
}

/** 火箭与砖块碰撞：返回命中砖（爆炸碎砖） */
export function collideRocketBlocks(rocket, blocks) {
  const hits = [];
  for (const b of blocks) {
    if (!b.alive) continue;
    if (circleBoxIntersect(rocket.x, rocket.y, 8, b.x, b.y, b.w, b.h)) hits.push(b);
  }
  return hits;
}

/** 火箭与炸弹/出现爆炸 */
export function collideRocketBombs(rocket, bombs) {
  const hits = [];
  for (const b of bombs) {
    if (!b.alive) continue;
    if (Math.hypot(rocket.x - b.x, rocket.y - b.y) < 18 + b.r) hits.push(b);
  }
  return hits;
}

/** 爆炸范围伤害：返回范围内所有砖块 */
export function explodeBlocks(x, y, radius, blocks) {
  const hits = [];
  for (const b of blocks) {
    if (!b.alive) continue;
    if (Math.hypot(b.x - x, b.y - y) < radius + Math.max(b.w, b.h) / 2) hits.push(b);
  }
  return hits;
}

/** 随机偏好方向（用于发射球/火箭） */
export function randomUpVector(angleSpread = 1.0) {
  const a = -Math.PI / 2 + (Math.random() - 0.5) * angleSpread;
  return { x: Math.cos(a), y: Math.sin(a) };
}

/** 球与 BOSS 圆形碰撞：命中时对球做向上的反射，返回是否命中 */
export function collideBallBoss(ball, boss) {
  if (!boss || !boss.active) return false;
  const r = boss.radius || 132 * (boss.scale || 1.05);
  const dx = ball.x - boss.x;
  const dy = ball.y - boss.y;
  const dist = Math.hypot(dx, dy);
  if (dist > ball.r + r) return false;
  // 反射：法线方向（BOSS 中心指向球心），翻转速度
  const nx = dist > 0.001 ? dx / dist : 0;
  const ny = dist > 0.001 ? dy / dist : -1;
  const dot = ball.vx * nx + ball.vy * ny;
  if (dot < 0) {
    ball.vx -= 2 * dot * nx;
    ball.vy -= 2 * dot * ny;
  }
  // 推出碰撞区域
  if (dist > 0.001) {
    ball.x = boss.x + nx * (ball.r + r);
    ball.y = boss.y + ny * (ball.r + r);
  } else {
    ball.y = boss.y - (ball.r + r);
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0.001) {
    ball.vx = (ball.vx / speed) * ball.speed;
    ball.vy = (ball.vy / speed) * ball.speed;
  }
  return true;
}

/** 火箭与 BOSS 圆形碰撞点检测 */
export function collideRocketBoss(rocket, boss) {
  if (!boss || !boss.active) return false;
  const r = boss.radius || 132 * (boss.scale || 1.05);
  return Math.hypot(rocket.x - boss.x, rocket.y - boss.y) < 10 + r;
}

export default {
  boxIntersect, circleBoxIntersect, collideBallWalls, ballLost,
  collideBallPaddle, collideBallBlocks, collideBallBombs, collideBallBarrier,
  collideRocketBlocks, collideRocketBombs, explodeBlocks, randomUpVector,
  collideBallBoss, collideRocketBoss,
};