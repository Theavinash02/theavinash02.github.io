/*
 * The visitor from the homepage valley, facing us and sitting on the footer line with his
 * legs over the edge. A page picks what he does in its front matter: `footer_guy: reading`
 * or `footer_guy: typing`. Colors match valley-game.js.
 */
(() => {
  const canvas = document.querySelector(".footer-guy");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const typing = canvas.dataset.doing === "typing";
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const LINE = 17; /* the row that covers the footer line */
  const LOOP = 64; /* frames, at eight a second */

  const COLORS = {
    h: "#3b2a26",
    H: "#53392f",
    s: "#d9a177",
    S: "#c08860",
    e: "#2a1d1a",
    m: "#9c5f47",
    c: "#3f78d1",
    C: "#2f5dab",
    o: "#f0a848",
    b: "#3a3f5c",
    B: "#4d5478",
    k: "#4a3228",
    K: "#6b4a39",
    r: "#b5473c",
    R: "#8f342c",
    y: "#f0c463",
    w: "#fff3d6",
    g: "#aeb6c4",
    G: "#7c8597",
    l: "#dfe5ee",
  };
  const GUY = [
    "....hhhhhhhh....",
    "...hhHHhhhhhh...",
    "...hhhhhhhhhh...",
    "...hhshhshhsh...",
    "...hssssssssh...",
    "...ssssssssss...",
    "...sSssssssSs...",
    "....sssmmsss....",
    "......sSSs......",
    "....occcccco....",
    "...cccccccccc...",
  ];
  const BOOK = ["..cCwwwwwwwwCc..", "..CrrrrRRrrrrC..", "..srryyRRrrrrs..", "..srrrrRRrrrrs..", "..bRRRRRRRRRRb.."];
  const LAPTOP = ["..cCllllllllCc..", "..CggggggggggC..", "..CggggllggggC..", "..bggggllggggb..", "..bGGGGGGGGGGb.."];
  const LAP = [".bBBBBb..bBBBBb.", ".bbbbbb..bbbbbb."];
  const SHOE = ["KkkkK", "kkkkk"];

  const px = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const sprite = (rows, x, y) =>
    rows.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (COLORS[ch]) px(x + i, y + j, 1, 1, COLORS[ch]);
      })
    );

  /* seen from the front, a leg swinging towards us looks shorter */
  const leg = (left, swing) => {
    const long = 3 + Math.round(1 + swing);
    px(left ? 2 : 10, LINE + 1, 4, long - 1, COLORS.b);
    px(left ? 2 : 10, LINE + long, 4, 1, COLORS.S);
    sprite(SHOE, left ? 1 : 10, LINE + long + 1);
  };

  let frame = 0;
  const draw = () => {
    const t = frame % LOOP;
    const blink = t === 14 || t === 38;
    const swing = Math.sin((frame / 16) * Math.PI * 2 - 1);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    leg(true, -swing);
    leg(false, swing);
    sprite(GUY, 0, 0);
    sprite(typing ? LAPTOP : BOOK, 0, 11);
    sprite(LAP, 0, 16);

    /* his eyes go along the line, then back for the next one */
    const look = t >= 6 && t < 10 ? 1 : t >= 24 && t < 32 ? 1 : 0;
    px(5 + look, 5, 1, 1, blink ? COLORS.S : COLORS.e);
    px(9 + look, 5, 1, 1, blink ? COLORS.S : COLORS.e);

    if (typing) {
      /* hands bob behind the lid, with a short pause to think */
      const busy = t < 44 || t >= 54;
      const left = busy && frame % 2 === 0 ? 1 : 0;
      const right = busy && frame % 2 === 1 ? 1 : 0;
      px(2, 13 - left, 1, 2, COLORS.s);
      px(13, 13 - right, 1, 2, COLORS.s);
      ctx.globalAlpha = document.documentElement.dataset.theme === "dark" ? 0.2 : 0.1;
      px(4, 8, 8, 3, busy && frame % 8 < 4 ? "#8fd3ff" : "#c4e8ff");
      ctx.globalAlpha = 1;
    } else if (t >= 48 && t < 56) {
      /* turning a page */
      const step = Math.floor((t - 48) / 2);
      px([10, 8, 6, 4][step], [10, 9, 9, 10][step], 2, [1, 2, 2, 1][step], COLORS.w);
    }
  };

  draw();
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  setInterval(() => {
    if (document.hidden || still.matches) return;
    frame += 1;
    draw();
  }, 125);
})();
