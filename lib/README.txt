本游戏为 2D Canvas 渲染方案（ES Module + Canvas 2D），无需 Three.js。
如需扩展 3D 场景，可将 three.js r160（MIT License）放到本目录并命名为 three.module.js，
然后在 index.html 的 importmap 中补充 "three": "./lib/three.module.js" 即可。

下载地址（官方）：https://unpkg.com/three@0.160.0/build/three.module.js