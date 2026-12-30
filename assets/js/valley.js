/*
 * The homepage valley: a small pixel-art scene drawn on a low-resolution canvas.
 * Day in the light theme, night in the dark theme. Everything is drawn in code,
 * so there are no image files to load. valley-game.js adds the visitor who can walk
 * around in it, through the `scene` object below.
 */
(() => {
  const host = document.querySelector(".valley");
  if (!host) return;

  const canvas = host.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const H = 104;
  const WATER = 62;
  const STORE = "valley-flowers";
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  const THEMES = {
    light: {
      sky: ["#4d9fdc", "#6bb4e6", "#8dc9ee", "#b0dcf2", "#d2ecf3", "#ecf4e6", "#fbf0d2"],
      cloud: ["#9fc4e2", "#c6deef", "#e8f3f9", "#ffffff"],
      far: ["#9dc3dc", "#b4d3e3"],
      near: ["#6fa3b5", "#86b6bf"],
      forest: ["#3f7f73", "#55967c"],
      water: "#5fb0d6",
      waterMix: 0.42,
      glint: "#e9fbff",
      ground: ["#4f9a53", "#63b058", "#7cc463", "#9bd672"],
      leaf: ["#2c6b4c", "#3f8a50", "#5fac57", "#92cc68"],
      trunk: ["#5a3d2e", "#7a5540"],
      wall: "#f3e3c3",
      wallShade: "#d8c19a",
      roof: ["#a8493f", "#c96350"],
      window: "#7fb7d0",
      wood: ["#7d583f", "#a37a55"],
      shop: ["#8a6246", "#b98a5e", "#cfa274"],
      shopRoof: ["#2f6475", "#438294"],
      shopInside: "#4a3428",
      smoke: "255,255,255",
    },
    dark: {
      sky: ["#10163a", "#17204b", "#212c5e", "#313c74", "#484b88", "#655c9a", "#8a70a6"],
      cloud: ["#252f60", "#36417a", "#4d5893", "#7b83b8"],
      far: ["#39437a", "#465089"],
      near: ["#262f60", "#303a6e"],
      forest: ["#172348", "#1e2d55"],
      water: "#1b2756",
      waterMix: 0.5,
      glint: "#aeb9ec",
      ground: ["#15303f", "#1b3d48", "#245050", "#33665a"],
      leaf: ["#10263a", "#173647", "#214b52", "#356a62"],
      trunk: ["#1d1f33", "#2c2c46"],
      wall: "#6b6a8f",
      wallShade: "#53537a",
      roof: ["#3b2c50", "#533c63"],
      window: "#ffd27a",
      wood: ["#2b2a44", "#3f3b57"],
      shop: ["#34304f", "#4a4468", "#5a5379"],
      shopRoof: ["#1f3350", "#2c4767"],
      shopInside: "#e0a95c",
      smoke: "150,158,205",
    },
  };

  const FLOWERS = [
    ["#ffffff", "#ffd45e"],
    ["#ff9db5", "#fff0c2"],
    ["#ffc857", "#c9763a"],
    ["#b9a5f2", "#fff0c2"],
    ["#ff7f6e", "#ffe08a"],
  ];

  let W = 0;
  let scale = 3;
  let theme = "light";
  let art = {};
  let clouds = [];
  let ripples = [];
  let fish = null;
  let timer = null;
  let visible = true;
  let tick = 0;
  let ridge = [];
  let flowers = [];
  const scene = { playing: false };
  try {
    flowers = JSON.parse(localStorage.getItem(STORE)) || [];
  } catch (e) {
    flowers = [];
  }

  /* ---------- helpers ---------- */

  const hash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const rng = (seed) => () => hash((seed += 1.37));
  const smooth = (x, seed) => {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return hash(i + seed) * (1 - u) + hash(i + 1 + seed) * u;
  };
  const dither = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;
  const layer = (w, h) => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, w);
    c.height = h;
    return [c, c.getContext("2d")];
  };
  const px = (c, x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const sprite = (c, rows, colors, x, y) =>
    rows.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (colors[ch]) px(c, x + i, y + j, 1, 1, colors[ch]);
      })
    );

  /* A pile of round puffs, lit from the upper left. Used for clouds and trees. */
  const puffs = (c, circles, tones, base) => {
    circles.forEach(([cx, cy, r]) => {
      for (let y = Math.floor(cy - r); y <= cy + r; y++) {
        if (y > base) break;
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const dx = (x - cx) / r;
          const dy = (y - cy) / r;
          if (dx * dx + dy * dy > 1) continue;
          const lit = 0.5 - dx * 0.28 - dy * 0.5 + dither(x, y) * 0.16;
          const tone = Math.max(0, Math.min(tones.length - 1, Math.floor(lit * tones.length)));
          px(c, x, y, 1, 1, tones[tone]);
        }
      }
    });
  };

  const makeCloud = (w, h, seed, tones) => {
    const r = rng(seed);
    const [c, g] = layer(w + 8, h + 6);
    const list = [];
    const count = Math.round(w / 3.2);
    for (let i = 0; i < count; i++) {
      const u = r() * 2 - 1;
      const bell = 1 - u * u;
      const size = 2.5 + h * 0.25 * (0.35 + 0.65 * r()) * (0.45 + bell * 0.55);
      list.push([4 + ((u + 1) / 2) * w * 0.86 + w * 0.07, h - 1 - r() * bell * (h - size * 1.3), Math.min(size, h / 2)]);
    }
    /* hold up the high puffs so none of them floats away from the cloud */
    [...list].forEach(([x, y, s]) => {
      for (let yy = y + s; yy < h; yy += s) list.push([x + (r() - 0.5) * 3, yy, Math.min(s * 1.15, h / 2)]);
    });
    list.sort((a, b) => a[1] - b[1]);
    puffs(g, list, tones, h);
    return c;
  };

  /* ---------- the land ---------- */

  const surveyRidge = () => {
    const raw = (x) => {
      const u = x / W;
      const left = 17 * Math.exp(-Math.pow((u - 0.1) / 0.17, 2));
      const right = 15 * Math.exp(-Math.pow((u - 0.94) / 0.15, 2));
      return 84 - left - right + smooth(x / 14, 5) * 2.4;
    };
    /* level a little yard for the cottage and one for the workshop */
    const yards = [
      [houseX() + 15, 68],
      [shopX() + 16, Math.round(raw(shopX() + 16))],
    ];
    ridge = Array.from({ length: W }, (_, x) =>
      Math.round(
        yards.reduce((y, [middle, level]) => {
          const flat = Math.max(0, Math.min(1, (30 - Math.abs(x - middle)) / 12));
          return y * (1 - flat) + level * flat;
        }, raw(x))
      )
    );
  };
  const groundTop = (x) => ridge[Math.max(0, Math.min(W - 1, Math.round(x)))];

  const buildSky = (t) => {
    const [c, g] = layer(W, H);
    const span = WATER + 2;
    for (let y = 0; y < span; y++) {
      for (let x = 0; x < W; x++) {
        const v = (y / span) * (t.sky.length - 1) + dither(x, y) * 0.9;
        px(g, x, y, 1, 1, t.sky[Math.max(0, Math.min(t.sky.length - 1, Math.round(v)))]);
      }
    }
    if (theme === "dark") {
      const mx = Math.round(W * 0.7);
      for (let y = -8; y <= 8; y++) {
        for (let x = -8; x <= 8; x++) {
          const d = Math.hypot(x, y);
          if (d <= 7.4) px(g, mx + x, 17 + y, 1, 1, Math.hypot(x + 2, y + 2) < 6.2 ? "#fff8df" : "#eadfc4");
        }
      }
      px(g, mx - 3, 14, 2, 2, "#eadfc4");
      px(g, mx + 1, 18, 3, 2, "#eadfc4");
      px(g, mx - 2, 20, 1, 1, "#eadfc4");
    }
    return c;
  };

  const buildHills = (t) => {
    const [c, g] = layer(W, H);
    const range = (base, height, step, seed, tones) => {
      for (let x = 0; x < W; x++) {
        const at = (n) => smooth(n / step, seed) * 0.72 + smooth(n / (step / 3), seed + 40) * 0.28;
        const top = Math.round(base - at(x) * height);
        const slope = at(x + 2) - at(x - 2);
        for (let y = top; y < WATER; y++) {
          const lit = slope > 0 && y - top < 9 - dither(x, y) * 8;
          px(g, x, y, 1, 1, lit ? tones[1] : tones[0]);
        }
      }
    };
    range(60, 30, 46, 11, t.far);
    range(63, 20, 34, 23, t.near);
    for (let x = -2; x < W + 2; x++) {
      const tall = 3 + Math.round(smooth(x / 9, 71) * 5 + hash(x) * 1.6);
      px(g, x, WATER - tall, 1, tall, t.forest[0]);
      if (hash(x + 90) > 0.55) px(g, x, WATER - tall, 1, 2, t.forest[1]);
    }
    return c;
  };

  const buildLand = (t) => {
    const [c, g] = layer(W, H);
    const g4 = t.ground;
    for (let x = 0; x < W; x++) {
      const top = groundTop(x);
      for (let y = top; y < H; y++) {
        const n = smooth(x / 11 + y / 7, 33) + dither(x, y) * 0.45;
        const depth = (y - top) / 26;
        px(g, x, y, 1, 1, g4[Math.max(0, Math.min(3, Math.round(2.6 - depth * 1.7 + (n - 0.5) * 1.5)))]);
      }
      px(g, x, top, 1, 1, g4[3]);
    }

    /* dock */
    const d = dockAt();
    px(g, d.x, d.y, d.w, 1, t.wood[1]);
    px(g, d.x, d.y + 1, d.w, 1, t.wood[0]);
    for (let i = 1; i < d.w; i += 9) px(g, d.x + i, d.y + 2, 1, 5, t.wood[0]);

    /* cottage */
    const h = houseAt();
    px(g, h.x, h.y - 15, 30, 16, t.wall);
    px(g, h.x + 21, h.y - 15, 9, 16, t.wallShade);
    px(g, h.x + 23, h.y - 32, 4, 10, t.wood[0]);
    for (let i = 0; i < 12; i++) {
      px(g, h.x - 4 + i, h.y - 16 - i, 38 - i * 2, 1, i % 3 === 0 ? t.roof[0] : t.roof[1]);
    }
    [h.x + 3, h.x + 22].forEach((wx) => {
      px(g, wx, h.y - 11, 6, 6, t.wood[0]);
      px(g, wx + 1, h.y - 10, 4, 4, t.window);
      px(g, wx + 1, h.y - 8, 4, 1, t.wood[1]);
    });
    px(g, h.x + 11, h.y - 12, 8, 13, t.wood[0]);
    px(g, h.x + 12, h.y - 11, 6, 12, t.wood[1]);
    px(g, h.x + 16, h.y - 5, 1, 1, t.window);

    /* fence, as far as there is room for it */
    const s = shopAt();
    for (let fx = h.x + 37; fx + 5 < Math.min(s.x - 8, h.x + 62); fx += 5) {
      const fy = groundTop(fx);
      px(g, fx, fy - 4, 1, 5, t.wood[1]);
      px(g, fx, fy - 3, 5, 1, t.wood[0]);
    }

    /* workshop */
    for (let i = 0; i < 32; i++) px(g, s.x + i, s.y - 16, 1, 17, t.shop[i % 4 === 0 ? 0 : i > 21 ? 1 : 2]);
    for (let i = 0; i < 9; i++) {
      const inset = i < 5 ? i : 5 + (i - 5) * 3;
      px(g, s.x - 3 + inset, s.y - 17 - i, 38 - inset * 2, 1, i % 3 === 0 ? t.shopRoof[0] : t.shopRoof[1]);
    }
    px(g, s.x + 9, s.y - 12, 14, 13, t.shop[0]);
    px(g, s.x + 10, s.y - 11, 12, 12, t.shopInside);
    px(g, s.x + 6, s.y - 11, 4, 12, t.shop[1]);
    px(g, s.x + 22, s.y - 11, 4, 12, t.shop[1]);
    px(g, s.x + 6, s.y - 6, 4, 1, t.shop[0]);
    px(g, s.x + 22, s.y - 6, 4, 1, t.shop[0]);
    /* a cog over the door */
    px(g, s.x + 14, s.y - 22, 4, 6, "#f0c463");
    px(g, s.x + 13, s.y - 21, 6, 4, "#f0c463");
    px(g, s.x + 15, s.y - 20, 2, 2, t.shopRoof[0]);
    /* a crate outside */
    px(g, s.x + 27, s.y - 5, 7, 6, t.shop[0]);
    px(g, s.x + 28, s.y - 4, 5, 4, t.shop[2]);

    /* big tree and two bushes */
    const tr = treeAt();
    for (let y = 0; y < 26; y++) {
      const half = 2 + (y > 21 ? y - 21 : 0);
      px(g, tr.x - half, tr.y - 25 + y, half * 2, 1, t.trunk[0]);
      px(g, tr.x - half, tr.y - 25 + y, Math.max(1, half - 1), 1, t.trunk[1]);
    }
    const r = rng(8);
    const crown = [];
    for (let i = 0; i < 34; i++) {
      const a = r() * Math.PI * 2;
      const q = Math.sqrt(r());
      crown.push([tr.x + Math.cos(a) * q * 19, tr.y - 38 + Math.sin(a) * q * 12, 5 + r() * 4]);
    }
    crown.sort((a, b) => b[1] - a[1]);
    crown.reverse();
    puffs(g, crown, t.leaf, H);
    [
      [h.x - 9, 4],
      [tr.x - 24, 4.5],
      [tr.x - 17, 3.4],
    ].forEach(([bx, br]) => {
      const by = groundTop(bx);
      puffs(
        g,
        [
          [bx - 3, by - 1, br - 1],
          [bx + 3, by - 1, br - 0.6],
          [bx, by - 2, br],
        ],
        t.leaf,
        by + 1
      );
    });
    return c;
  };

  const houseX = () => Math.max(5, Math.round(W * 0.1) - 13);
  const shopX = () => Math.round(W * (W < 260 ? 0.3 : 0.32));
  const houseAt = () => ({ x: houseX(), y: groundTop(houseX() + 15) });
  const shopAt = () => ({ x: shopX(), y: groundTop(shopX() + 16) });
  const treeAt = () => {
    const x = Math.round(W * 0.91);
    return { x, y: groundTop(x) + 2 };
  };
  const dockAt = () => {
    const x = Math.round(W * 0.56);
    return { x, y: 77, w: Math.round(Math.min(40, W * 0.16)) + 8 };
  };

  /* ---------- drawing ---------- */

  const PERSON = [
    "...yyyy...",
    "..yyyyyy..",
    ".YYYYYYYY.",
    "...sssh...",
    "...sssh...",
    "..ccccc...",
    ".cccccCc..",
    "sccccCCc..",
    "..cccccC..",
    ".bbbbbb...",
    ".b.b......",
    ".b.b......",
    ".k.k......",
  ];

  const drawWater = (t, time) => {
    const tall = H - WATER;
    ctx.save();
    ctx.translate(0, WATER * 2);
    ctx.scale(1, -1);
    ctx.drawImage(canvas, 0, WATER - Math.min(WATER, tall), W, Math.min(WATER, tall), 0, WATER - Math.min(WATER, tall), W, Math.min(WATER, tall));
    ctx.restore();
    ctx.globalAlpha = t.waterMix;
    px(ctx, 0, WATER, W, tall, t.water);
    ctx.globalAlpha = 1;
    px(ctx, 0, WATER, W, 1, t.forest[0]);

    for (let y = WATER + 2; y < 86; y += 2) {
      const near = (y - WATER) / 24;
      for (let i = 0; i < W / 26; i++) {
        const seed = y * 31 + i * 17;
        const blink = Math.sin(time * 0.7 + hash(seed) * 6.28);
        if (blink < 0.1) continue;
        const x = (hash(seed + 3) * W + time * (0.6 + near)) % W;
        ctx.globalAlpha = 0.2 + blink * 0.4;
        px(ctx, x, y, 2 + Math.round(near * 5 * blink), 1, t.glint);
      }
    }
    if (theme === "dark") {
      const mx = Math.round(W * 0.7);
      for (let y = WATER + 1; y < 84; y++) {
        const w = 3 + Math.round((y - WATER) * 0.25 + Math.sin(time * 1.4 + y * 1.7) * 2);
        ctx.globalAlpha = 0.55 - (y - WATER) * 0.014;
        if ((y + Math.round(time)) % 3) px(ctx, mx - w / 2 + Math.sin(time + y) * 1.2, y, Math.max(1, w), 1, "#ffeec4");
      }
    }
    ctx.globalAlpha = 1;
  };

  const drawFlower = (f, time) => {
    const x = Math.round(f.x * W);
    const age = f.born ? Math.min(1, (time - f.born) / 1.2) : 1;
    const y = Math.max(groundTop(x) + 2, f.y);
    const tall = Math.round((3 + (f.k % 2)) * age);
    const lean = still.matches ? 0 : Math.round(Math.sin(time * 1.1 + x * 0.2) * 0.6);
    const [petal, heart] = FLOWERS[f.k % FLOWERS.length];
    ctx.globalAlpha = theme === "dark" ? 0.82 : 1;
    px(ctx, x, y - tall, 1, tall, THEMES[theme].leaf[1]);
    if (age > 0.6) {
      px(ctx, x - 1 + lean, y - tall - 1, 3, 1, petal);
      px(ctx, x + lean, y - tall - 2, 1, 3, petal);
      px(ctx, x + lean, y - tall - 1, 1, 1, heart);
    }
    ctx.globalAlpha = 1;
  };

  const draw = () => {
    const t = THEMES[theme];
    const time = tick / 12;
    ctx.clearRect(0, 0, W, H);
    if (scene.drawRoom && scene.drawRoom(time)) {
      cutEdge(time);
      return;
    }
    ctx.drawImage(art.sky, 0, 0);

    if (theme === "dark") {
      for (let i = 0; i < W / 5; i++) {
        const y = Math.floor(hash(i + 500) * 42);
        ctx.globalAlpha = (0.35 + 0.65 * Math.abs(Math.sin(time * 0.5 + i))) * (1 - y / 56);
        px(ctx, Math.floor(hash(i + 200) * W), y, 1, 1, i % 7 ? "#dfe4ff" : "#ffe9c2");
      }
      const shot = time % 17;
      if (shot < 0.9 && !still.matches) {
        const sx = W * (0.25 + 0.4 * hash(Math.floor(time / 17))) + shot * 46;
        for (let i = 0; i < 9; i++) {
          ctx.globalAlpha = (1 - i / 9) * (1 - shot);
          px(ctx, sx - i * 1.6, 8 + shot * 16 - i * 0.55, 1, 1, "#ffffff");
        }
      }
      ctx.globalAlpha = 1;
    }

    clouds.forEach((c) => {
      const wide = W + c.img.width;
      const x = ((((c.x * wide + time * c.speed) % wide) + wide) % wide) - c.img.width;
      ctx.globalAlpha = c.alpha;
      ctx.drawImage(c.img, Math.round(x), c.y);
    });
    ctx.globalAlpha = 1;
    ctx.drawImage(art.hills, 0, 0);

    if (theme === "light" && !still.matches) {
      const bx = ((time * 5) % (W + 160)) - 20;
      [0, 7, 13].forEach((o, i) => {
        const y = 24 + i * 3 + Math.sin(time * 0.8 + i) * 2;
        const up = Math.sin(time * 5 + i * 2) > 0 ? -1 : 0;
        px(ctx, bx - o, y, 1, 1, "#3f6f8c");
        px(ctx, bx - o - 1, y + up, 1, 1, "#3f6f8c");
        px(ctx, bx - o + 1, y + up, 1, 1, "#3f6f8c");
      });
    }

    drawWater(t, time);
    ripples = ripples.filter((r) => time - r.t < 2.4 && time >= r.t);
    ripples.forEach((r) => {
      const age = time - r.t;
      const w = 2 + age * 8;
      ctx.globalAlpha = 0.8 * (1 - age / 2.4);
      px(ctx, r.x - w, r.y, Math.max(1, w * 0.7), 1, t.glint);
      px(ctx, r.x + w * 0.3, r.y, Math.max(1, w * 0.7), 1, t.glint);
      px(ctx, r.x - w * 0.5, r.y - 1 - age, w, 1, t.glint);
      px(ctx, r.x - w * 0.5, r.y + 1 + age, w, 1, t.glint);
    });
    ctx.globalAlpha = 1;
    if (fish) {
      const age = time - fish.t;
      if (age > 0.9 || age < 0) {
        fish = null;
      } else {
        const fy = fish.y - Math.sin((age / 0.9) * Math.PI) * 11;
        px(ctx, fish.x + age * 9, fy, 4, 2, theme === "dark" ? "#a9b6e8" : "#f08a5d");
        px(ctx, fish.x + age * 9 - 1, fy + (age < 0.45 ? 1 : -1), 1, 2, theme === "dark" ? "#8492cc" : "#d96f45");
      }
    }

    ctx.drawImage(art.land, 0, 0);

    /* smoke */
    const h = houseAt();
    for (let i = 0; i < 6; i++) {
      const p = (time * 0.16 + i / 6) % 1;
      ctx.fillStyle = `rgba(${t.smoke},${(0.75 * (1 - p)).toFixed(2)})`;
      const s = 1 + Math.round(p * 3);
      ctx.fillRect(Math.round(h.x + 24 + p * 9 + Math.sin(p * 7 + i) * 1.5), Math.round(h.y - 34 - p * 20), s, s);
    }

    /* someone fishing; valley-game.js draws their cat */
    const d = dockAt();
    const night = theme === "dark";
    const bob = Math.round(Math.sin(time * 1.3) * 0.7);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 13; i++) px(ctx, d.x - i, d.y - 3 - i * 0.75, 1, 1, night ? "#8a80a0" : "#7d583f");
    ctx.globalAlpha = 0.6;
    px(ctx, d.x - 13, d.y - 12, 1, 13 + bob, "#ffffff");
    ctx.globalAlpha = 1;
    px(ctx, d.x - 13, d.y + 1 + bob, 1, 2, "#ff6b57");
    const person = night
      ? { y: "#a8935f", Y: "#8b774f", s: "#b58b86", h: "#2a2440", c: "#5d6ea8", C: "#4b5a90", b: "#2f3560", k: "#1e2142" }
      : { y: "#f0cf7a", Y: "#d9ad55", s: "#c98f68", h: "#3b2a26", c: "#e2725b", C: "#c65b48", b: "#3f5d86", k: "#5a3d2e" };
    sprite(ctx, PERSON, person, d.x - 1, d.y - 10);

    if (night) {
      /* lantern and window light */
      const lx = d.x + d.w - 8;
      px(ctx, lx, d.y - 7, 1, 7, t.wood[1]);
      px(ctx, lx - 1, d.y - 9, 3, 3, "#ffd27a");
      const flick = 0.12 + 0.03 * Math.sin(time * 3);
      [
        [lx, d.y - 8, 9],
        [h.x + 6, h.y - 8, 8],
        [h.x + 25, h.y - 8, 8],
        [shopAt().x + 16, shopAt().y - 5, 11],
      ].forEach(([gx, gy, r]) => {
        [r, r * 0.6].forEach((q) => {
          ctx.fillStyle = `rgba(255,200,110,${flick.toFixed(3)})`;
          for (let y = -Math.floor(q); y <= q; y++) {
            const half = Math.floor(Math.sqrt(q * q - y * y));
            ctx.fillRect(Math.round(gx - half), Math.round(gy + y), half * 2 + 1, 1);
          }
        });
      });
    }

    /* grass along the ridge */
    for (let x = 0; x < W; x += 1) {
      const k = hash(x + 700);
      if (k < 0.45) continue;
      const top = groundTop(x);
      const tall = 1 + Math.round(k * 2.6);
      const lean = Math.round(Math.sin(time * 1.2 - x * 0.09) * 0.8 * (tall > 2 ? 1 : 0));
      px(ctx, x, top - tall + 1, 1, tall, t.ground[k > 0.75 ? 3 : 2]);
      if (lean) px(ctx, x + lean, top - tall, 1, 1, t.ground[3]);
    }
    for (let i = 0; i < W / 9; i++) {
      const x = Math.floor(hash(i + 900) * W);
      const y = groundTop(x) + 4 + Math.floor(hash(i + 950) * 12);
      const sway = Math.round(Math.sin(time * 1.2 - x * 0.09) * 0.7);
      px(ctx, x, y - 2, 1, 3, t.ground[3]);
      px(ctx, x + 2, y - 1, 1, 2, t.ground[3]);
      px(ctx, x + sway, y - 3, 1, 1, t.ground[3]);
    }
    /* flowers, the visitor and the cat, farthest first */
    const standing = flowers.map((f) => [f.y, () => drawFlower(f, time)]);
    for (let i = 0; i < W / 16; i++) {
      const x = hash(i + 40);
      const f = { x, y: groundTop(x * W) + 5 + Math.floor(hash(i + 60) * 9), k: Math.floor(hash(i + 80) * 5) };
      standing.push([f.y, () => drawFlower(f, time)]);
    }
    if (scene.actors) standing.push(...scene.actors(time));
    standing.sort((a, b) => a[0] - b[0]).forEach(([, show]) => show());

    /* drifting leaves by day, fireflies by night */
    if (!night) {
      const tr = treeAt();
      for (let i = 0; i < 9; i++) {
        const p = (time * 0.045 + i / 9) % 1;
        const x = tr.x - p * W * 0.55 + Math.sin(p * 18 + i * 2) * 5;
        const y = tr.y - 40 + p * 46 + Math.sin(p * 11 + i) * 6;
        ctx.globalAlpha = Math.min(1, (1 - p) * 3);
        px(ctx, x, y, Math.sin(time * 2 + i) > 0 ? 2 : 1, 1, t.leaf[i % 2 ? 3 : 2]);
      }
    } else {
      for (let i = 0; i < W / 14; i++) {
        const glow = Math.sin(time * 0.9 + i * 2.4);
        if (glow < 0) continue;
        const x = hash(i + 310) * W + Math.sin(time * 0.35 + i) * 9;
        const y = 66 + hash(i + 330) * 28 + Math.sin(time * 0.5 + i * 1.7) * 4;
        ctx.globalAlpha = glow * 0.28;
        px(ctx, x - 1, y, 3, 1, "#e9ff9a");
        px(ctx, x, y - 1, 1, 3, "#e9ff9a");
        ctx.globalAlpha = glow;
        px(ctx, x, y, 1, 1, "#f7ffc9");
      }
    }
    ctx.globalAlpha = 1;
    if (scene.drawOver) scene.drawOver(time);
    cutEdge(time);
  };

  /* the page itself is the nearest grass: cut blades out of the bottom edge */
  const cutEdge = (time) => {
    for (let x = 0; x < W; x++) {
      const k = hash(x + 1300);
      const tall = 1 + Math.round(k * k * 6 + smooth(x / 12, 77) * 2);
      const lean = tall > 4 ? Math.round(Math.sin(time * 1.2 - x * 0.09) * 0.9) : 0;
      ctx.clearRect(x, H - tall + 2, 1, tall);
      ctx.clearRect(x + lean, H - tall, 1, 2);
    }
  };

  /* ---------- setup and loop ---------- */

  const build = () => {
    theme = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const t = THEMES[theme];
    const wide = host.clientWidth;
    scale = wide < 700 ? 2 : wide > 1900 ? 4 : 3;
    W = Math.ceil(wide / scale);
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = `${W * scale}px`;
    canvas.style.height = `${H * scale}px`;
    surveyRidge();
    art = { sky: buildSky(t), hills: buildHills(t), land: buildLand(t) };
    const big = Math.min(150, Math.max(84, W * 0.32));
    const dim = theme === "dark" ? 0.8 : 1;
    clouds = [
      { img: makeCloud(big * 0.6, 15, 61, t.cloud), x: 0.12, y: 30, speed: 0.35, alpha: 0.75 * dim },
      { img: makeCloud(big, 40, 12, t.cloud), x: 0.56, y: 10, speed: 0.55, alpha: dim },
      { img: makeCloud(big * 0.5, 14, 93, t.cloud), x: 0.93, y: 8, speed: 0.9, alpha: 0.9 * dim },
      { img: makeCloud(big * 0.42, 11, 37, t.cloud), x: 0.3, y: 6, speed: 0.8, alpha: 0.9 * dim },
    ];
    if (scene.onBuild) scene.onBuild();
    draw();
  };

  const play = () => {
    clearInterval(timer);
    timer = null;
    if (!visible || document.hidden || (still.matches && !scene.playing)) return;
    /* the scenery ambles along at 12 frames a second; walking needs more */
    const fps = scene.playing ? 30 : 12;
    timer = setInterval(() => {
      if (!still.matches) tick += 12 / fps;
      if (scene.step) scene.step(1 / fps);
      draw();
    }, 1000 / fps);
  };

  const plant = (x, y) => {
    const now = still.matches ? 0 : tick / 12 || 0.01;
    flowers.push({ x: x / W, y: Math.min(y, H - 8), k: Math.floor(Math.random() * FLOWERS.length), born: now });
    flowers = flowers.slice(-80);
    try {
      localStorage.setItem(STORE, JSON.stringify(flowers.map(({ x: fx, y: fy, k }) => ({ x: +fx.toFixed(4), y: fy, k }))));
    } catch (e) {
      /* private browsing: the flowers just last for this visit */
    }
    draw();
  };

  const splash = (x, y) => {
    ripples.push({ x, y, t: tick / 12 });
    if (!still.matches) fish = { x, y, t: tick / 12 };
  };

  canvas.addEventListener("click", (event) => {
    const box = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - box.left) / scale);
    const y = Math.floor((event.clientY - box.top) / scale);
    if (scene.onClick && scene.onClick(x, y)) return;
    if (y >= groundTop(x)) {
      plant(x, y);
    } else if (y > WATER) {
      splash(x, y);
    }
  });

  const button = host.querySelector(".valley-plant");
  button.hidden = false;
  button.addEventListener("click", () => {
    if (scene.onPlant && scene.onPlant()) return;
    const x = Math.floor((0.2 + Math.random() * 0.62) * W);
    plant(x, groundTop(x) + 4 + Math.floor(Math.random() * 10));
  });

  new MutationObserver(build).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    play();
  }).observe(host);
  document.addEventListener("visibilitychange", play);
  still.addEventListener("change", play);
  let lastWidth = host.clientWidth;
  window.addEventListener("resize", () => {
    if (host.clientWidth === lastWidth) return;
    lastWidth = host.clientWidth;
    build();
  });
  Object.assign(scene, { host, canvas, ctx, H, WATER, px, sprite, layer, dither, hash, still });
  Object.assign(scene, { groundTop, houseAt, shopAt, dockAt, plant, splash, play, draw });
  Object.defineProperties(scene, {
    W: { get: () => W },
    scale: { get: () => scale },
    art: { get: () => art },
    night: { get: () => theme === "dark" },
  });
  window.valleyScene = scene;
  build();
  play();

  /* ---------- the cat asleep on the photo ---------- */

  const photo = document.querySelector(".profile figure");
  if (!photo) return;
  const nap = document.createElement("canvas");
  nap.className = "nap-cat";
  nap.width = 30;
  nap.height = 26;
  nap.setAttribute("aria-hidden", "true");
  photo.appendChild(nap);
  const cat = nap.getContext("2d");
  const BODY = [
    "............ooooo.......",
    "o...o.....ooooooooo.....",
    "oo.oo...ooooDooDoooooo..",
    "oooooo.oooooDooDoooooo..",
    "ooooooooooooDooDooooooo.",
    "oeeoeeoooooooooooooooooo",
    "oooooooooooooooooooooooo",
    "owwpwwoooooooooooooooooo",
    ".wwwwwwwoooooooooooooooo",
    "..wwwooowwwwoooooooooooo",
  ];
  const HEART = [".r.r.", "rrrrr", "rrrrr", ".rrr.", "..r.."];
  const fur = { o: "#e9a15b", D: "#c97c3d", w: "#fff3e0", p: "#e58a8a", e: "#5a3a2a", r: "#ee6f7f" };
  let beat = 0;
  let awake = 0;
  const drawCat = () => {
    const breathe = Math.sin(beat / 5) > 0 ? 1 : 0;
    cat.clearRect(0, 0, 30, 26);
    const tail = Math.round(Math.sin(beat / 7) * 1.4);
    for (let i = 0; i < 7; i++) px(cat, 23 + (i > 3 ? tail : 0), 17 + i, 2, 1, i > 4 ? fur.D : fur.o);
    BODY.forEach((row, j) => {
      const y = 8 + j + (j < 5 ? 1 - breathe : 0);
      [...row].forEach((ch, i) => {
        const head = i < 7;
        if (fur[ch]) px(cat, 1 + i, head ? 8 + j : y, 1, 1, fur[ch]);
      });
    });
    if (awake > 0) {
      px(cat, 2, 12, 1, 1, fur.e);
      px(cat, 5, 12, 1, 1, fur.e);
      sprite(cat, HEART, fur, 3, Math.round(awake / 5));
    }
  };
  const wake = () => {
    awake = 14;
    drawCat();
  };
  nap.addEventListener("pointerenter", wake);
  nap.addEventListener("click", wake);
  drawCat();
  setInterval(() => {
    if (document.hidden || (still.matches && !awake)) return;
    if (!still.matches) beat += 1;
    awake = Math.max(0, awake - 1);
    drawCat();
  }, 130);
})();
