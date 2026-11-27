/**
 * assets.js — 图片素材加载器
 * 从 assets/images/ 加载美术素材；缺失时返回 null，
 * 由 art/* 模块提供「高质量程序化兜底造型」保证画面完整。
 */
import { GAME_CONFIG } from 'config/game.config.js';

const IMAGES = [
  // 主视觉 / UI
  ['bg', 'bg-farm.png'],
  ['menu-bg', 'menu-bg.png'],
  ['logo', 'logo.png'],
  ['og', 'og-cover.png'],
  ['share-bg', 'share-card-bg.png'],
  ['panel', 'panel.png'],
  ['button', 'button.png'],
  // 游戏元素
  ['block1', 'block_1.png'],
  ['block2', 'block_2.png'],
  ['block3', 'block_3.png'],
  ['block4', 'block_4.png'],
  ['block5', 'block_5.png'],
  ['iron', 'ironblock.png'],
  ['ball', 'ball.png'],
  ['fireball', 'ball-fire.png'],
  ['paddle', 'paddle.png'],
  ['bomb', 'bomb.png'],
  ['rocket', 'rocket.png'],
  ['cannon', 'cannon.png'],
  ['barrier', 'barrier.png'],
  ['coin', 'coin.png'],
  // 道具
  ['bonus-time', 'bonus_time.png'],
  ['bonus-score', 'bonus_score.png'],
  ['bonus-life', 'bonus_life.png'],
  ['bonus-cannons', 'bonus_cannons.png'],
  ['bonus-paddle-plus', 'bonus_paddle_plus.png'],
  ['bonus-paddle-minus', 'bonus_paddle_minus.png'],
  ['bonus-barrier', 'bonus_barrier.png'],
  ['bonus-fireball', 'bonus_fireball.png'],
  ['bonus-cloneball', 'bonus_cloneball.png'],
  ['bonus-speedball', 'bonus_speedball.png'],
  // 爆炸/碎片
  ['explosion', 'explosion.png'],
  ['particle', 'particle.png'],
  ['heart', 'heart.png'],
  // BOSS 角色
  ['boss', 'boss.png'],
];

class Assets {
  constructor() {
    this.images = {};
    this.total = IMAGES.length;
    this.loaded = 0;
  }

  get(name) {
    return this.images[name] || null;
  }

  ready(name) {
    return !!this.images[name] && this.images[name].complete && this.images[name].naturalWidth > 0;
  }

  /** 并行加载全部图片；返回 [images, progressFn] */
  loadAll(onProgress) {
    return new Promise((resolve) => {
      if (!IMAGES.length) {
        onProgress && onProgress(1, 1);
        resolve(this.images);
        return;
      }
      let done = 0;
      IMAGES.forEach(([key, file]) => {
        const img = new Image();
        img.onload = () => {
          this.images[key] = img;
          done += 1;
          this.loaded = done;
          onProgress && onProgress(done, this.total);
          if (done === this.total) resolve(this.images);
        };
        img.onerror = () => {
          done += 1;
          onProgress && onProgress(done, this.total);
          if (done === this.total) resolve(this.images);
        };
        img.src = `assets/images/${file}`;
      });
    });
  }

  /** 预获取单张（供分享卡片等非关键路径） */
  async loadOne(key, file) {
    if (this.images[key] && this.ready(key)) return this.images[key];
    const img = new Image();
    await new Promise((res) => {
      img.onload = () => res();
      img.onerror = () => res();
      img.src = `assets/images/${file}`;
    });
    this.images[key] = img;
    return img;
  }
}

export const assets = new Assets();
export default assets;