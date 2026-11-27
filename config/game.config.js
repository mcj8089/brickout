/**
 * game.config.js
 * 物理 / 渲染 / 世界主题参数集中配置。修改此处即可调整手感、画面与主题。
 */

export const GAME_CONFIG = {
  // ---- 基础信息 ----
  title: 'BrickOut Farm',
  shortTitle: 'BrickOut',
  version: '1.0.0',

  // ---- 逻辑分辨率（设计坐标系） ----
  layout: {
    width: 1920,
    height: 1080,
  },

  // ---- 世界主题（美术风格语言） ----
  theme: {
    id: 'farm',
    palette: {
      skyTop: '#7ec8f7',
      skyBottom: '#d9f3ff',
      grassTop: '#8fd14f',
      grassBottom: '#57a63c',
      sun: '#ffd76a',
      cloud: 'rgba(255,255,255,0.92)',
    },
  },

  // ---- 物理参数（像素 / 秒，逻辑坐标） ----
  physics: {
    ballSpeed: 620,          // 普通球速度
    ballSpeedFast: 980,      // 快速球（Speed Ball）
    ballSpeedFire: 880,      // 火球（Fire Ball）
    ballRadius: 18,          // 球半径
    damagePerHit: 1,         // 普通球每击伤害
    rocketDamage: 20,        // 炮台火箭伤害（秒杀普通砖）
    maxBalls: 2,             // 最多球数
    lives: 3,                // 初始生命
    livesMax: 3,             // 生命上限
    timePerLevel: 120,       // 每关倒计时（秒）
    timeBonus: 30,           // 加时道具秒数
    scoreBonus: 100,         // 加分道具分值
    scorePerBlock: [0, 10, 15, 15, 25, 25], // 五类砖分值（index 1~5）
    hpPerBlock: [0, 1, 1, 3, 4, 4],          // 五类砖耐久（index 1~5）
    paddleBaseW: 220,        // 挡板基础宽度（0 档）
    paddleStep: 40,          // 每档宽度增量
    paddleMinW: 160,
    paddleMaxW: 380,
    paddleYOffset: 120,      // 挡板距底部偏移
    paddleLerp: 0.5,         // 挡板跟随平滑系数
    cannonDuration: 20,      // 双炮台持续时间（秒）
    cannonInterval: 0.4,     // 炮台发射间隔（秒）
    barrierDuration: 20,     // 屏障持续时间（秒）
    ballSpinRandom: 10,      // 撞砖后的随机偏转角（度）
    bounceClamp: [15, 165],  // 反弹角度修正（防止水平弹跳）
    dropChance: 1.0,         // 砖碎道具掉落概率（原作为 100%）
  },

  // ---- 渲染/性能 ----
  rendering: {
    targetFps: 60,
    mipmap: true,
    // 移动端降配：低于该宽度时关闭部分粒子与远景细节
    mobileLimitWidth: 960,
    particles: 1.0,          // 粒子倍率（0~1）
    backgroundLayers: 3,     // 动态背景层数
  },

  // ---- 关卡 ----
  levels: {
    count: 20,
    brickCols: 15,
    brickWidth: 84,
    brickHeight: 32,
    brickScale: 1.15,        // 渲染放大倍率（相对原作 84x32）
    // 原作网格：列中心 x = 372 + col*84，行中心 y = 208 + row*32
    gridX0: 372,
    gridY0: 208,
    gridStepX: 84,
    gridStepY: 32,
    bossLevels: [20],        // 后期关卡可定义 BOSS 机制（20 关为最终关）
  },

  // ---- 输入 ----
  input: {
    desktopMouse: true,
    desktopKeyboard: true,   // 方向键/AD 移动，空格发射
    touch: true,
  },

  // ---- 存档 ----
  storage: {
    prefix: 'brickout_farm_',
    keys: {
      totalScore: 'totalScore',
      level: 'level',
      sound: 'sound',
      music: 'music',
      tutorialSeen: 'tutorialSeen',
      nickname: 'nickname',
    },
  },

  // ---- 分享 ----
  share: {
    siteUrl: 'https://pipygames.com',
    gamePath: '/brickout-farm',
    defaultText: 'BrickOut Farm',
  },
};