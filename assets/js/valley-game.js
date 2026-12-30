/*
 * The walkable part of the homepage valley. A visitor walks around the scene that
 * valley.js draws, goes into the cottage and the workshop, and makes friends with the cat.
 * The things to open are real buttons, so a tap, a mouse and a keyboard all work.
 */
(() => {
  const scene = window.valleyScene;
  if (!scene) return;

  const { host, canvas, ctx, px, sprite, layer, dither, hash, still, H, WATER } = scene;
  const view = host.querySelector(".valley-view");
  const labels = host.querySelector(".valley-spots");
  const hint = host.querySelector(".valley-hint");
  const walkButton = host.querySelector(".valley-walk");
  const card = host.querySelector(".valley-card");
  const SPEED = 46; /* art pixels a second */
  const FLOOR = 68; /* where the wall meets the floor indoors */
  const KEYS = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    KeyA: [-1, 0],
    KeyD: [1, 0],
    KeyW: [0, -1],
    KeyS: [0, 1],
  };

  const HEAD = ["..hhhh..", ".hhhhhh.", ".hhhsss.", ".hhsses.", "..ssss.."];
  const BODY = [".occcc..", "occcccc.", "occcsCc.", "..cccc.."];
  const LEGS = [
    ["..bbbb..", "..b..b..", "..k..k.."],
    ["..bbbb..", ".bb..bb.", ".k....k."],
    ["..bbbb..", "...bb...", "...kk..."],
  ];
  const CAT_WALK = [
    ["....o.o", "o...ooo", "o..oooo", ".ooooo.", "..oooo.", "..o..o."],
    ["....o.o", "o...ooo", "o..oooo", ".ooooo.", "..oooo.", ".o..o.."],
  ];
  const CAT_SIT = ["...o.o.", "...ooo.", "...oooo", "..ooo..", ".oooo..", "ooooo.."];
  const HEART = [".r.r.", "rrrrr", ".rrr.", "..r.."];

  let place = "valley"; /* or "cottage", "workshop" */
  let me = null;
  let cat = null;
  let goal = null; /* where a tap sent the visitor: { x, y, then } */
  let fade = null; /* { t, swap } while going through a door */
  let hearts = [];
  let clock = 0;
  let lastW = scene.W;
  let near = null;
  let room = null;
  let spots = [];
  let invited = false; /* true once the visitor has taken up the invitation to play */
  const held = new Set();

  /* ---------- places ---------- */

  const roomBox = () => {
    const w = Math.min(196, scene.W - 6);
    return { x: Math.round((scene.W - w) / 2), w };
  };
  const at = (part) => {
    const box = roomBox();
    return Math.round(box.x + box.w * part);
  };

  /* Each spot: where to stand, what a tap can hit, where its label hangs, and what it does. */
  const findSpots = () => {
    if (place === "valley") {
      const h = scene.houseAt();
      const s = scene.shopAt();
      const list = [
        {
          id: "cottage",
          label: "Cottage",
          x: h.x + 15,
          y: h.y + 2,
          hit: [h.x - 4, h.y - 32, 38, 34],
          top: h.y - 34,
          act: () => goThrough("cottage"),
        },
        {
          id: "workshop",
          label: "Workshop",
          x: s.x + 16,
          y: s.y + 2,
          hit: [s.x - 3, s.y - 26, 38, 28],
          top: s.y - 28,
          act: () => goThrough("workshop"),
        },
      ];
      if (!cat.friend) {
        list.push({ id: "cat", label: "Pet the cat", x: cat.x + 9, y: cat.y, hit: [cat.x - 5, cat.y - 9, 13, 12], top: cat.y - 12, act: pet });
      }
      return list;
    }
    const thing = (id, label, part, top, wide) => ({
      id,
      label,
      x: at(part),
      y: FLOOR + 7,
      hit: [at(part) - wide / 2, top, wide, FLOOR + 5 - top],
      top: top - 2,
      act: () => open(id),
    });
    const door = { ...thing("door", "Outside", 0.09, FLOOR - 21, 14), act: () => goThrough("valley") };
    if (place === "cottage") return [door, thing("about", "About me", 0.46, 33, 26), thing("cv", "My CV", 0.84, 40, 38)];
    return [
      door,
      thing("stocksense", "StockSense", 0.33, 36, 34),
      thing("turbosense", "Turbosense", 0.61, 38, 36),
      thing("bms-tracker", "BMS Tracker", 0.88, 38, 28),
    ];
  };

  const hang = () => {
    spots = findSpots();
    labels.replaceChildren(
      ...spots.map((spot) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "valley-spot";
        button.textContent = spot.label;
        button.style.top = `${spot.top * scene.scale}px`;
        button.addEventListener("click", () => {
          view.focus({ preventScroll: true });
          visit(spot);
        });
        spot.button = button;
        return button;
      })
    );
    /* keep labels near the edge of a narrow screen inside it */
    spots.forEach(({ button, hit }) => {
      const half = button.offsetWidth / 2 + 4;
      const middle = (hit[0] + hit[2] / 2) * scene.scale;
      button.style.left = `${Math.max(half, Math.min(host.clientWidth - half, middle))}px`;
    });
    near = null;
  };

  /* a speech bubble over the character, so people can tell it is theirs to move */
  const invite = () => {
    const bubble = document.createElement("button");
    bubble.type = "button";
    bubble.className = "valley-invite";
    bubble.textContent = window.matchMedia("(hover: none)").matches ? "Tap to explore" : "Click to explore";
    bubble.style.left = `${me.x * scene.scale}px`;
    bubble.style.top = `${(me.y - 14) * scene.scale}px`;
    bubble.addEventListener("click", start);
    labels.replaceChildren(bubble);
  };

  const say = (text) => {
    hint.textContent = text;
  };
  const howTo = () => {
    const touch = window.matchMedia("(hover: none)").matches;
    if (place === "valley") say(touch ? "Tap to walk around." : "Arrow keys or a click to walk. Enter opens things.");
    else say(touch ? "Tap something to open it." : "Walk up to something and press Enter, or click it.");
  };

  const visit = (spot) => {
    goal = { x: spot.x, y: spot.y, then: spot.act };
  };

  const goThrough = (next) => {
    const from = place;
    goal = null;
    held.clear();
    const swap = () => {
      place = next;
      if (next === "valley") {
        const door = findSpots().find((spot) => spot.id === from);
        Object.assign(me, { x: door.x, y: door.y + 2, face: 1 });
      } else {
        Object.assign(me, { x: at(0.09), y: FLOOR + 6, face: 1 });
        room = paintRoom(next);
      }
      me.showY = me.y;
      if (cat.friend) Object.assign(cat, { x: catRoom(me.x - 7), y: me.y + 1, showY: me.y + 1 });
      hang();
      howTo();
    };
    if (still.matches) {
      swap();
    } else {
      labels.replaceChildren();
      spots = [];
      fade = { t: 0, swap };
    }
  };

  const pet = () => {
    cat.friend = true;
    me.face = cat.x < me.x ? -1 : 1;
    for (let i = 0; i < 3; i++) hearts.push({ t: -i * 0.3, x: cat.x - 5 + i * 4 });
    hang();
    say("The cat follows you now.");
  };

  const open = (id) => {
    const template = host.querySelector(`template[data-card="${id}"]`);
    if (!template) return;
    held.clear();
    goal = null;
    card.querySelector(".valley-card-body").replaceChildren(template.content.cloneNode(true));
    card.showModal();
    placeCard();
  };

  /* in the middle of the valley, so it doesn't cover the page's own heading */
  const placeCard = () => {
    if (!card.open) return;
    const box = view.getBoundingClientRect();
    const middle = box.top + (box.height - card.offsetHeight) / 2;
    const lowest = window.innerHeight - card.offsetHeight - 8;
    card.style.top = `${Math.max(8, Math.min(lowest, Math.max(box.top + 8, middle)))}px`;
  };

  /* ---------- walking ---------- */

  const overDock = (x) => {
    const dock = scene.dockAt();
    return x >= dock.x + 13 && x <= dock.x + dock.w; /* the near end is taken by the person fishing */
  };

  const move = (dx, dy) => {
    if (dx) me.face = dx < 0 ? -1 : 1;
    let x = me.x + dx;
    let y = me.y + dy;
    if (place !== "valley") {
      const box = roomBox();
      me.x = Math.max(box.x + 8, Math.min(box.x + box.w - 8, x));
      me.y = Math.max(FLOOR + 5, Math.min(H - 14, y));
      return;
    }
    x = Math.max(5, Math.min(scene.W - 5, x));
    const dock = scene.dockAt();
    const top = scene.groundTop(x) + 2;
    if (me.dock && dy <= 0 && x < dock.x + 13) x = dock.x + 13;
    me.dock = (me.dock && dy <= 0 && x <= dock.x + dock.w) || (overDock(x) && dy < 0 && y < top);
    y = me.dock ? dock.y : Math.max(top, Math.min(H - 9, y));
    me.x = x;
    me.y = y;
  };

  /* the nearest place to x where the cat isn't in a wall */
  const catRoom = (x) => {
    const box = place === "valley" ? { x: 0, w: scene.W } : roomBox();
    return Math.max(box.x + 7, Math.min(box.x + box.w - 7, x));
  };

  const follow = (dt) => {
    if (!cat.friend) return;
    const gap = catRoom(me.x - me.face * 13) - cat.x;
    const drop = me.y + (me.dock ? 0 : 1) - cat.y;
    cat.moving = Math.abs(gap) > (cat.moving ? 1.5 : 7);
    if (cat.moving) {
      const pace = Math.min(Math.abs(gap), SPEED * dt * (Math.abs(gap) > 24 ? 1.6 : 1));
      cat.x += Math.sign(gap) * pace;
      cat.face = Math.sign(gap);
    }
    cat.y += Math.sign(drop) * Math.min(Math.abs(drop), SPEED * dt);
    if (place === "valley" && !me.dock) cat.y = Math.max(cat.y, scene.groundTop(cat.x) + 2);
  };

  scene.step = (dt) => {
    clock += dt;
    hearts.forEach((heart) => (heart.t += dt));
    hearts = hearts.filter((heart) => heart.t < 1.4);
    if (fade) {
      const before = fade.t;
      fade.t += dt / 0.35;
      if (before < 1 && fade.t >= 1) fade.swap();
      if (fade.t >= 2) fade = null;
      return;
    }
    if (!scene.playing || card.open) return;

    let dx = 0;
    let dy = 0;
    held.forEach((key) => {
      dx += KEYS[key][0];
      dy += KEYS[key][1];
    });
    dx = Math.sign(dx) * SPEED * dt;
    dy = Math.sign(dy) * SPEED * 0.6 * dt;
    if (dx || dy) goal = null;
    if (goal) {
      const gx = goal.x - me.x;
      const gy = goal.y - me.y;
      dx = Math.sign(gx) * Math.min(Math.abs(gx), SPEED * dt);
      dy = Math.sign(gy) * Math.min(Math.abs(gy), SPEED * 0.6 * dt);
    }
    const fromX = me.x;
    const fromY = me.y;
    if (dx || dy) move(dx, dy);
    me.moving = Math.abs(me.x - fromX) > 0.01 || Math.abs(me.y - fromY) > 0.01;
    me.showY += (me.y - me.showY) * 0.45;
    me.steps = me.moving ? me.steps + dt : 0;
    follow(dt);
    cat.showY += (cat.y - cat.showY) * 0.45;

    /* there, or as close as the ground allows */
    if (goal && !me.moving) {
      const { then } = goal;
      goal = null;
      if (then) then();
    }

    /* standing in front of a door counts, even from lower down the slope */
    const reach = (spot) => Math.hypot(spot.x - me.x, (spot.y - me.y) * 0.35);
    const closest = spots.reduce((best, spot) => (reach(spot) < (best ? reach(best) : 12) ? spot : best), null);
    if (closest !== near) {
      if (near) near.button.classList.remove("is-near");
      if (closest) closest.button.classList.add("is-near");
      near = closest;
    }
  };

  /* ---------- drawing the visitor and the cat ---------- */

  const flip = (rows, face) => (face < 0 ? rows.map((row) => [...row].reverse().join("")) : rows);

  const drawMe = () => {
    const dim = scene.night && place === "valley";
    const colors = dim
      ? { h: "#2a2440", s: "#c49a90", e: "#1e1a30", c: "#5a86c9", C: "#456aa6", o: "#c98f5a", b: "#2f3358", k: "#1b1d38" }
      : { h: "#3b2a26", s: "#d9a177", e: "#2a1d1a", c: "#3f78d1", C: "#2f5dab", o: "#f0a848", b: "#3a3f5c", k: "#4a3228" };
    const legs = me.moving ? LEGS[1 + (Math.floor(me.steps * 8) % 2)] : LEGS[0];
    const bob = me.moving && Math.floor(me.steps * 8) % 2 ? 1 : 0;
    const x = Math.round(me.x) - 4;
    const y = Math.round(me.showY) - 11;
    ctx.globalAlpha = 0.2;
    px(ctx, x + 1, y + 11, 7, 1, "#000000");
    ctx.globalAlpha = 1;
    sprite(ctx, flip(legs, me.face), colors, x, y + 9);
    sprite(ctx, flip([...HEAD, ...BODY], me.face), colors, x, y - bob + 1);
  };

  const drawCat = () => {
    const fur = { o: scene.night && place === "valley" ? "#8d86b5" : "#5b5560" };
    const rows = cat.moving ? CAT_WALK[Math.floor(clock * 9) % 2] : cat.friend ? CAT_SIT : CAT_WALK[0];
    const x = Math.round(cat.x) - 3;
    const y = Math.round(cat.showY) - 5;
    sprite(ctx, flip(rows, cat.face), fur, x, y);
    if (!cat.moving && Math.sin(clock * 0.9) > 0.2) px(ctx, cat.face > 0 ? x - 1 : x + 7, y + (cat.friend ? 3 : 0), 1, 1, fur.o);
    hearts.forEach((heart) => {
      if (heart.t < 0) return;
      ctx.globalAlpha = Math.min(1, (1.4 - heart.t) * 2);
      sprite(ctx, HEART, { r: "#ff6f86" }, Math.round(heart.x), Math.round(y - 6 - heart.t * 9));
      ctx.globalAlpha = 1;
    });
  };

  scene.actors = () => [
    [me.dock ? 0 : me.y, drawMe],
    [cat.friend && !me.dock ? cat.y : 0, drawCat],
  ];

  /* going through a door: the picture breaks up into blocks and comes back */
  scene.drawOver = () => {
    if (!fade) return;
    const cover = fade.t < 1 ? fade.t : 2 - fade.t;
    for (let y = 0; y < H; y += 4) {
      for (let x = 0; x < scene.W; x += 4) {
        if (dither(x / 4, y / 4) + 0.5 < cover) px(ctx, x, y, 4, 4, "#17131f");
      }
    }
  };

  /* ---------- indoors ---------- */

  const paintRoom = (which) => {
    const [c, g] = layer(scene.W, H);
    const box = roomBox();
    const right = box.x + box.w;
    const home = which === "cottage";
    const wall = home ? ["#ead7b0", "#f3e3c3"] : ["#8f6a4c", "#a37a55"];
    const beam = home ? "#8a5c42" : "#5a3d2e";
    const roof = home ? ["#a8493f", "#c96350"] : ["#2f6475", "#438294"];

    /* the front wall is off, like a doll's house, with the valley still behind it */
    const grass = scene.night ? ["#1b3d48", "#245050"] : ["#63b058", "#7cc463"];
    g.drawImage(scene.art.sky, 0, 0);
    g.drawImage(scene.art.hills, 0, 0);
    for (let x = 0; x < scene.W; x++) {
      for (let y = WATER; y < H; y++) px(g, x, y, 1, 1, grass[dither(x, y) + (y - WATER) / 60 > 0.2 ? 0 : 1]);
    }
    for (let i = 0; i < 18; i++) {
      const inset = Math.round(i * 2.6);
      px(g, box.x - 3 + inset, 23 - i, box.w + 6 - inset * 2, 1, i % 4 === 0 ? roof[0] : roof[1]);
    }
    for (let x = box.x; x < right; x++) {
      for (let y = 24; y < FLOOR; y++) {
        const plank = home ? (Math.floor((x - box.x) / 6) + (y > 56 ? 1 : 0)) % 2 : (y - 24) % 7 !== 0 ? 1 : 0;
        px(g, x, y, 1, 1, wall[plank]);
      }
      for (let y = FLOOR; y < H; y++) {
        const row = Math.floor((y - FLOOR) / 6);
        const seam = (y - FLOOR) % 6 === 0 || (x + row * 17) % 34 === 0;
        px(g, x, y, 1, 1, seam ? "#7d583f" : hash(row * 9 + Math.floor((x + row * 17) / 34)) > 0.5 ? "#b5865c" : "#a87b53");
      }
    }
    px(g, box.x, 24, box.w, 2, beam);
    px(g, box.x, FLOOR - 2, box.w, 2, beam);
    px(g, box.x, 24, 2, H - 24, beam);
    px(g, right - 2, 24, 2, H - 24, beam);

    /* the way out */
    const d = at(0.09);
    px(g, d - 7, FLOOR - 21, 14, 21, beam);
    px(g, d - 5, FLOOR - 19, 10, 19, scene.night ? "#2a3566" : "#8dc9ee");
    px(g, d - 5, FLOOR - 7, 10, 7, scene.night ? "#245050" : "#7cc463");
    px(g, d - 7, FLOOR, 14, 3, "#6f8f5a");
    (home ? paintCottage : paintWorkshop)(g, box);
    if (scene.night) {
      g.globalAlpha = 0.24;
      px(g, box.x, 24, box.w, H, "#1a1c55");
      g.globalAlpha = 1;
    }
    return c;
  };

  const paintCottage = (g) => {
    /* window */
    const w = at(0.26);
    px(g, w - 9, 35, 18, 16, "#8a5c42");
    px(g, w - 7, 37, 14, 12, scene.night ? "#212c5e" : "#8dc9ee");
    px(g, w - 7, 45, 14, 4, scene.night ? "#1b3d48" : "#63b058");
    px(g, w - 1, 37, 1, 12, "#8a5c42");
    px(g, w - 11, 34, 4, 18, "#e2725b");
    px(g, w + 7, 34, 4, 18, "#e2725b");

    /* About me: a portrait over a cabinet with a plant and books */
    const a = at(0.46);
    px(g, a - 9, 33, 18, 19, "#7d583f");
    px(g, a - 8, 34, 16, 17, "#e0b45c");
    px(g, a - 6, 36, 12, 13, "#8dc9ee");
    px(g, a - 3, 38, 6, 3, "#3b2a26");
    px(g, a - 2, 40, 5, 4, "#c98f68");
    px(g, a - 4, 45, 9, 4, "#1f7488");
    px(g, a - 13, 56, 26, 14, "#7d583f");
    px(g, a - 12, 57, 11, 12, "#a37a55");
    px(g, a + 1, 57, 11, 12, "#a37a55");
    px(g, a - 3, 62, 1, 2, "#f0c463");
    px(g, a + 2, 62, 1, 2, "#f0c463");
    ["#a8493f", "#3f7f73", "#e0b45c", "#5d6ea8"].forEach((color, i) => px(g, a + 2 + i * 2, 51 + (i % 2), 2, 5 - (i % 2), color));
    px(g, a - 10, 53, 5, 3, "#c96350");
    px(g, a - 11, 50, 3, 3, "#3f8a50");
    px(g, a - 8, 48, 3, 5, "#5fac57");

    /* fireplace; the fire itself moves, so drawRoom adds it */
    const f = at(0.645);
    px(g, f - 11, 48, 22, 3, "#7d583f");
    px(g, f - 7, 26, 14, 22, "#8b8794");
    for (let y = 51; y < 70; y++)
      for (let x = -9; x < 9; x++) px(g, f + x, y, 1, 1, (x + (y % 6 < 3 ? 0 : 3)) % 6 === 0 || y % 3 === 0 ? "#6f6b7a" : "#9a96a3");
    px(g, f - 6, 56, 12, 14, "#2a2028");

    /* My CV: a desk with the page on it, a lamp and a chair */
    const v = at(0.84);
    px(g, v - 17, 57, 34, 2, "#a8744c");
    px(g, v - 17, 59, 34, 2, "#6b4632");
    px(g, v - 16, 61, 2, 11, "#6b4632");
    px(g, v + 14, 61, 2, 11, "#6b4632");
    px(g, v + 4, 61, 10, 7, "#8a5c42");
    px(g, v + 8, 64, 2, 1, "#f0c463");
    px(g, v - 7, 42, 13, 16, "#c9c2b0");
    px(g, v - 8, 41, 13, 16, "#ffffff");
    px(g, v - 6, 43, 6, 1, "#1f7488");
    for (let i = 0; i < 5; i++) px(g, v - 6, 45 + i * 2, i % 2 ? 7 : 9, 1, "#9aa5aa");
    px(g, v + 10, 47, 1, 10, "#5a3d2e");
    px(g, v + 8, 56, 5, 1, "#5a3d2e");
    px(g, v + 7, 43, 7, 4, "#f0c463");

    /* rug */
    const r = at(0.52);
    for (let y = 0; y < 12; y++) {
      const half = Math.round(40 * Math.sqrt(1 - Math.pow((y - 5.5) / 6.4, 2)));
      px(g, r - half, 78 + y, half * 2, 1, y === 2 || y === 9 ? "#f3e3c3" : "#b5544a");
    }
  };

  const paintWorkshop = (g) => {
    /* tools on the wall */
    const p = at(0.195);
    px(g, p - 5, 34, 2, 11, "#c9ced6");
    px(g, p - 6, 32, 4, 3, "#c9ced6");
    px(g, p + 1, 36, 2, 10, "#e0b45c");
    px(g, p - 1, 33, 6, 4, "#8b93a3");

    /* StockSense: shelves of stock, one of them running low */
    const s = at(0.33);
    px(g, s - 16, 36, 32, 35, "#5a3d2e");
    px(g, s - 14, 38, 28, 31, "#3f2c24");
    [48, 58, 69].forEach((y) => px(g, s - 16, y, 32, 2, "#7d583f"));
    const goods = ["#e2725b", "#f0c463", "#5fac57", "#5fb0d6", "#b9a5f2"];
    [0, 1, 2, 3, 4].forEach((i) => px(g, s - 13 + i * 5, 42 - (i % 2), 4, 6 + (i % 2), goods[i]));
    [0, 1, 2, 3].forEach((i) => {
      px(g, s - 13 + i * 6.6, 52, 6, 6, "#c99a62");
      px(g, s - 11 + i * 6.6, 52, 2, 3, "#f3e3c3");
    });
    px(g, s - 13, 63, 6, 6, "#c99a62");
    px(g, s - 11, 63, 2, 3, "#f3e3c3");

    /* Turbosense: a jet engine on a stand; drawRoom spins the fan */
    const t = at(0.61);
    px(g, t - 12, 63, 3, 8, "#4a5062");
    px(g, t + 9, 63, 3, 8, "#4a5062");
    px(g, t - 15, 70, 30, 2, "#363b4a");
    px(g, t - 6, 41, 21, 22, "#aeb6c4");
    px(g, t - 6, 41, 21, 5, "#dfe5ee");
    px(g, t - 6, 57, 21, 6, "#838c9e");
    px(g, t + 4, 41, 1, 22, "#838c9e");
    px(g, t + 15, 45, 4, 14, "#5b6375");
    px(g, t + 7, 48, 6, 3, "#e2725b");

    /* BMS Tracker: a phone on a bench, under a film poster */
    const b = at(0.88);
    px(g, b - 14, 61, 28, 2, "#cfa274");
    px(g, b - 14, 63, 28, 2, "#5a3d2e");
    px(g, b - 13, 65, 2, 7, "#5a3d2e");
    px(g, b + 11, 65, 2, 7, "#5a3d2e");
    px(g, b - 13, 52, 10, 9, "#2c2c46");
    [0, 1, 2].forEach((i) => px(g, b - 12 + i * 3, 50, 2, 2, i % 2 ? "#2c2c46" : "#ffffff"));
    px(g, b - 13, 52, 10, 1, "#ffffff");

    /* light bulb wires */
    px(g, at(0.47), 26, 1, 5, "#2a211c");
    px(g, at(0.75), 26, 1, 5, "#2a211c");
  };

  const animateCottage = (time) => {
    const f = at(0.645);
    for (let i = 0; i < 9; i++) {
      const tall = 4 + Math.round(4 * Math.abs(Math.sin(time * 3 + i * 1.9)) * (1 - Math.abs(i - 4) / 6));
      px(ctx, f - 4 + i, 68 - tall, 1, tall, "#f0803c");
      px(ctx, f - 4 + i, 68 - Math.round(tall / 2), 1, Math.round(tall / 2), "#ffd45e");
    }
    px(ctx, f - 5, 67, 10, 2, "#5a3d2e");
    glow(f, 63, 15, time);
    glow(at(0.84) + 10, 46, 9, time);
  };

  const animateWorkshop = (time) => {
    const s = at(0.33);
    if (Math.sin(time * 3) > -0.2) {
      px(ctx, s + 6, 61, 4, 5, "#ff5a4d");
      px(ctx, s + 6, 67, 4, 2, "#ff5a4d");
    }
    const t = at(0.61) - 6;
    for (let y = -12; y <= 12; y++) {
      for (let x = -12; x <= 12; x++) {
        const far = Math.hypot(x, y);
        if (far > 12.2) continue;
        const blade = Math.sin(Math.atan2(y, x) * 6 + far * 0.25 - time * 4);
        const color = far > 10.6 ? "#dfe5ee" : far < 2.6 ? "#f0c463" : blade > 0 ? "#6d778c" : "#2b3040";
        px(ctx, t + x, 52 + y, 1, 1, color);
      }
    }
    const b = at(0.88);
    const ring = time % 3 < 1.4 ? Math.round(Math.sin(time * 22)) : 0;
    px(ctx, b + 1 + ring, 44, 10, 17, "#1c1d2b");
    px(ctx, b + 2 + ring, 46, 8, 13, "#e2456a");
    px(ctx, b + 4 + ring, 49, 4, 4, "#ffffff");
    px(ctx, b + 3 + ring, 53, 6, 1, "#ffffff");
    px(ctx, b + 5 + ring, 55, 2, 1, "#ffffff");
    if (ring) {
      px(ctx, b - 1, 46, 1, 4, "#ffd45e");
      px(ctx, b + 13, 46, 1, 4, "#ffd45e");
    }
    [0.47, 0.75].forEach((part) => {
      px(ctx, at(part) - 1, 31, 3, 3, "#ffe08a");
      glow(at(part), 32, 13, time);
    });
  };

  const glow = (x, y, size, time) => {
    const alpha = (scene.night ? 0.16 : 0.08) + 0.02 * Math.sin(time * 3);
    [size, size * 0.6].forEach((r) => {
      ctx.fillStyle = `rgba(255,205,120,${alpha.toFixed(3)})`;
      for (let dy = -Math.floor(r); dy <= r; dy++) {
        const half = Math.floor(Math.sqrt(r * r - dy * dy));
        ctx.fillRect(x - half, y + dy, half * 2 + 1, 1);
      }
    });
  };

  scene.drawRoom = (time) => {
    if (place === "valley") return false;
    ctx.drawImage(room, 0, 0);
    (place === "cottage" ? animateCottage : animateWorkshop)(time);
    if (cat.friend && cat.y < me.y) drawCat();
    drawMe();
    if (cat.friend && cat.y >= me.y) drawCat();
    scene.drawOver();
    return true;
  };

  /* ---------- starting, stopping and controls ---------- */

  const start = () => {
    if (scene.playing) return;
    scene.playing = true;
    invited = true;
    host.classList.add("is-playing");
    walkButton.textContent = "Stop";
    view.tabIndex = 0;
    hang();
    howTo();
    scene.play();
    view.focus({ preventScroll: true });
  };

  const stop = () => {
    scene.playing = false;
    goal = null;
    fade = null;
    held.clear();
    me.moving = false;
    cat.moving = false;
    if (place !== "valley") {
      const from = place;
      place = "valley";
      const door = findSpots().find((spot) => spot.id === from);
      Object.assign(me, { x: door.x, y: door.y + 2, showY: door.y + 2 });
      if (cat.friend) Object.assign(cat, { x: me.x - 9, y: me.y + 1, showY: me.y + 1 });
    }
    host.classList.remove("is-playing");
    walkButton.textContent = "Walk around";
    view.tabIndex = -1;
    labels.replaceChildren();
    spots = [];
    near = null;
    say("");
    scene.play();
    scene.draw();
  };

  const settle = () => {
    const dock = scene.dockAt();
    if (!me) {
      const x = Math.round((scene.houseAt().x + 30 + scene.shopAt().x) / 2);
      const y = scene.groundTop(x) + 5;
      me = { x, y, showY: y, face: 1, steps: 0, moving: false, dock: false };
      cat = { friend: false, face: -1, moving: false };
    } else if (scene.W !== lastW) {
      /* the window changed size: keep everyone in the same part of the valley */
      me.x *= scene.W / lastW;
      cat.x *= scene.W / lastW;
      goal = null;
      move(0, 0);
      me.showY = me.y;
      if (cat.friend) cat.showY = cat.y = me.y;
    }
    if (!cat.friend) Object.assign(cat, { x: dock.x + 15, y: dock.y, showY: dock.y });
    lastW = scene.W;
    if (place !== "valley") room = paintRoom(place);
    if (scene.playing && !fade) hang();
    if (!invited) invite();
  };
  scene.onBuild = settle;
  window.addEventListener("resize", placeCard);

  scene.onClick = (x, y) => {
    const inside = ([left, top, w, h]) => x >= left && x < left + w && y >= top && y < top + h;
    if (!scene.playing) {
      /* a click on the scenery still plants a flower; one on something to visit starts the walk */
      const wanted = findSpots().find((spot) => inside(spot.hit));
      if (!wanted && !inside([me.x - 5, me.y - 12, 10, 14])) return false;
      start();
      if (wanted) visit(wanted);
      return true;
    }
    view.focus({ preventScroll: true });
    if (fade && fade.t < 1) return true; /* on the way out of this place */
    const wanted = spots.find((spot) => inside(spot.hit));
    if (wanted) {
      visit(wanted);
      return true;
    }
    if (place === "valley") {
      if (cat.friend && inside([cat.x - 5, cat.y - 8, 11, 10])) {
        hearts.push({ t: 0, x: cat.x - 2 });
        return true;
      }
      if (y > WATER && y < scene.groundTop(x) - 3) scene.splash(x, y);
    }
    const top = scene.groundTop(x) + 2;
    if (place === "valley" && y < top) goal = { x, y: overDock(x) ? scene.dockAt().y : top };
    else goal = { x, y };
    return true;
  };

  scene.onPlant = () => {
    if (!scene.playing || place !== "valley" || me.dock) return false;
    scene.plant(Math.round(me.x + me.face * 7), Math.round(me.y) + 1);
    return true;
  };

  host.addEventListener("keydown", (event) => {
    if (!scene.playing || card.open || event.ctrlKey || event.metaKey || event.altKey) return;
    if (KEYS[event.code]) {
      held.add(event.code);
      event.preventDefault();
    } else if (event.key === "Escape") {
      if (place === "valley") {
        stop();
        walkButton.focus({ preventScroll: true });
      } else if (!fade) {
        goThrough("valley");
      }
    } else if ((event.key === "Enter" || event.key === " ") && event.target === view) {
      event.preventDefault();
      if (near && !fade && !event.repeat) visit(near);
    }
  });
  window.addEventListener("keyup", (event) => held.delete(event.code));
  window.addEventListener("blur", () => held.clear());
  host.addEventListener("focusout", () => held.clear());

  walkButton.addEventListener("click", () => (scene.playing ? stop() : start()));
  walkButton.hidden = false;

  card.addEventListener("click", (event) => {
    if (event.target === card) card.close(); /* the backdrop */
    const link = event.target.closest("a");
    if (link && link.getAttribute("href").startsWith("#")) card.close();
  });
  card.addEventListener("close", () => view.focus({ preventScroll: true }));

  settle();
  scene.draw();
})();
