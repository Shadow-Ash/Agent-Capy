import {
  MAP,
  W,
  H,
  x,
  y,
  CARD,
  EXIT,
  walk,
  SPEED_FACTOR,
} from "./prototype.js";
const T = 80,
  art = {},
  clamp = (v, min, max) => Math.max(min, Math.min(max, v));
let terrain;
export async function loadArt() {
  const files = [
    ...["catwing", "gillcrawler", "shellhorn", "scientist"].flatMap((k) => [
      k + "-walk",
      k + "-idle",
    ]),
    "floor-lab-base",
    "floor-lab-variant",
    "wall-lab-base",
    "wall-lab-variant",
    "scientist-activate",
    "scientist-rage",
    "capy-sabotage",
    "prop-reactor-active",
    "prop-reactor-destroyed",
    "prop-activation-console",
    "prop-activation-console-broken",
    "prop-containment-sealed",
    "prop-containment-broken",
    "fx-machine-break",
    "capy-idle",
    "capy-walk",
    "guard-idle",
    "guard-walk",
    "floor-base",
    "floor-variant",
    "wall-base",
    "wall-variant",
    "prop-computer",
    "prop-crate",
    "prop-experiment-tank",
    "intel-access-card",
    "elevator-open",
    "elevator-closed",
  ];
  await Promise.all(
    files.map(async (n) => {
      const im = new Image();
      im.src = "./art/" + n + ".webp";
      await im.decode();
      art[n] = im;
    }),
  );
}
export { art };
export function prepareTerrain(level) {
  const lab = level === 2;
  terrain = document.createElement("canvas");
  terrain.width = W * T;
  terrain.height = H * T;
  const c = terrain.getContext("2d");
  for (let i = 0; i < W * H; i++) {
    const a = x(i) * T,
      b = y(i) * T,
      open = walk(i),
      v = (i * 73 + Math.floor(i / 9) * 5) % 13;
    c.drawImage(
      art[
        (open ? "floor" : "wall") +
          (lab ? "-lab" : "") +
          (v < 4 ? "-variant" : "-base")
      ],
      a,
      b,
      T,
      T,
    );
    c.fillStyle = open ? "#bce6dc22" : "#06122093";
    c.fillRect(a, b, T, T);
    if (open) {
      c.fillStyle = "#04101655";
      if (!walk(i - W)) c.fillRect(a, b, T, 8);
      if (!walk(i - 1)) c.fillRect(a, b, 6, T);
    } else if (
      x(i) > 0 &&
      x(i) < W - 1 &&
      y(i) > 0 &&
      y(i) < H - 1 &&
      v < 3 &&
      (x(i) + y(i)) % 2 === 0
    ) {
      c.drawImage(
        art[
          lab
            ? [
                "prop-containment-sealed",
                "prop-containment-broken",
                "prop-computer",
              ][v]
            : ["prop-crate", "prop-experiment-tank", "prop-computer"][v]
        ],
        a + (lab && v < 2 ? 21 : 2),
        b + 2,
        lab && v < 2 ? 38 : T - 4,
        T - 4,
      );
    }
  }
}
function actor(c, a, t, player) {
  const moving = a.left > 0,
    cols = player ? (moving ? 6 : 4) : moving ? 4 : 2;
  const frame =
      Math.floor(moving ? a.elapsed * 8 * SPEED_FACTOR : t * 2.5) % cols,
    row = a.face === W ? 0 : a.face === -1 ? 1 : a.face === 1 ? 2 : 3;
  const size = player ? 1.19 : 1.09;
  c.save();
  c.translate(a.x + 0.5, a.y + 0.5);
  c.fillStyle = "#00141999";
  c.beginPath();
  c.ellipse(0, 0.38, 0.33, 0.1, 0, 0, Math.PI * 2);
  c.fill();
  c.drawImage(
    art[(player ? "capy" : a.kind) + (moving ? "-walk" : "-idle")],
    96 * frame,
    96 * row,
    96,
    96,
    -size / 2,
    0.49 - size * 0.94,
    size,
    size,
  );
  if (!player && a.kind !== "scientist" && a.mode !== "patrol") {
    const search = a.mode === "search";
    c.fillStyle = search ? "#ffbe37" : "#ff4549";
    c.beginPath();
    c.arc(0.28, -0.51, 0.24, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fff";
    c.font = ".42px Lilita, sans-serif";
    c.textAlign = "center";
    c.fillText(search ? "?" : "!", 0.28, -0.37);
  }
  c.restore();
}
export function draw(canvas, s) {
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height,
    p = s.player,
    t = s.time;
  const unit = Math.max(w / 10.6, h / 18, w / W, h / H),
    vw = w / unit,
    vh = h / unit;
  const l = clamp(p.x + 0.5 - vw / 2, 0, W - vw),
    top = clamp(p.y + 0.5 - vh / 2, 0, H - vh);
  c.setTransform(unit, 0, 0, unit, -l * unit, -top * unit);
  c.imageSmoothingEnabled = true;
  c.drawImage(terrain, 0, 0, W, H);
  if (s.level === 2) {
    const gx = x(EXIT),
      gy = y(EXIT);
    c.drawImage(art["prop-reactor-active"], gx - 0.4, gy - 1.25, 1.8, 1.8);
    actor(c, { x: gx, y: gy, face: W, kind: "scientist" }, t, false);
  } else
    c.drawImage(
      art[s.intel ? "elevator-open" : "elevator-closed"],
      x(EXIT),
      y(EXIT),
      1,
      1,
    );
  if (!s.intel) {
    c.save();
    c.shadowColor = "#95ff55";
    c.shadowBlur = unit * 0.21;
    c.drawImage(
      art["intel-access-card"],
      x(CARD),
      y(CARD) + 0.055 * Math.sin(t * 4),
      1,
      1,
    );
    c.restore();
  }
  for (const g of s.guards) actor(c, g, t, false);
  c.globalAlpha = s.invulnerable && Math.floor(t * 9) % 2 ? 0.42 : 1;
  actor(c, p, t, true);
  c.globalAlpha = 1;
  const goal = s.intel ? EXIT : CARD,
    gx = x(goal) + 0.5 - l,
    gy = y(goal) + 0.5 - top;
  if (gx < 0.25 || gy < 0.25 || gx > vw - 0.25 || gy > vh - 0.25) {
    const dx = gx - vw / 2,
      dy = gy - vh / 2,
      k = Math.min(
        (vw / 2 - 0.48) / Math.abs(dx),
        (vh / 2 - 0.48) / Math.abs(dy),
      );
    c.save();
    c.translate(vw / 2 + l + dx * k, vh / 2 + top + dy * k);
    c.rotate(Math.atan2(dy, dx));
    c.beginPath();
    c.moveTo(0.31, 0);
    c.lineTo(-0.21, -0.24);
    c.lineTo(-0.11, 0);
    c.lineTo(-0.21, 0.24);
    c.closePath();
    c.strokeStyle = "#14251c";
    c.lineWidth = 0.09;
    c.stroke();
    c.fillStyle = "#c4ff64";
    c.fill();
    c.restore();
  }
  c.resetTransform();
}
