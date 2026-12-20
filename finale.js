import { art } from "./render.js";
const clamp = (v) => Math.max(0, Math.min(1, v));
export function stage(canvas, t) {
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  c.setTransform(w / 360, 0, 0, h / 580, 0, 0);
  for (let j = 0; j < 10; j++)
    for (let i = 0; i < 6; i++)
      c.drawImage(
        art[j < 2 ? "wall-lab-base" : "floor-lab-base"],
        i * 60,
        j * 60,
        60,
        60,
      );
  c.fillStyle = "#10062593";
  c.fillRect(0, 0, 360, 580);
  const broken = t >= 2.2,
    release = t >= 4.7;
  function sprite(
    name,
    x,
    y,
    width,
    height = width,
    cols = 1,
    rows = 1,
    f = 0,
    row = 0,
  ) {
    const im = art[name],
      fw = im.width / cols,
      fh = im.height / rows;
    c.drawImage(
      im,
      fw * f,
      fh * row,
      fw,
      fh,
      x - width / 2,
      y - height,
      width,
      height,
    );
  }
  if (broken) {
    c.fillStyle = "rgba(255,30,45," + (0.12 + 0.08 * Math.sin(t * 6)) + ")";
    c.fillRect(0, 0, 360, 580);
  }
  sprite(t > 6.7 ? "elevator-closed" : "elevator-open", 304, 118, 94);
  sprite("prop-reactor-" + (broken ? "destroyed" : "active"), 165, 236, 198);
  for (const x of [34, 326])
    for (const y of [270, 434])
      sprite(
        "prop-containment-" + (release ? "broken" : "sealed"),
        x,
        y,
        66,
        126,
      );
  sprite("prop-activation-console" + (broken ? "-broken" : ""), 180, 318, 87);
  const step = Math.floor(t * 8) % 4;
  if (t < 2.35)
    sprite(
      "scientist-activate",
      244,
      304,
      107,
      107,
      4,
      1,
      Math.min(3, Math.floor(t * 1.6)),
    );
  else if (t < 5.1)
    sprite(
      "scientist-rage",
      244,
      304,
      107,
      107,
      4,
      1,
      Math.min(3, Math.floor((t - 2.35) * 1.7)),
    );
  else if (t < 6.7) {
    const v = clamp((t - 5.1) / 1.6);
    sprite(
      "scientist-walk",
      244 + 60 * v,
      304 - 198 * v,
      92,
      92,
      4,
      4,
      step,
      3,
    );
  }
  if (t < 1.5)
    sprite(
      "capy-walk",
      55 + t * 38,
      363 - t * 28,
      83,
      83,
      6,
      4,
      Math.floor(t * 10) % 6,
      2,
    );
  else if (t < 2.95)
    sprite(
      "capy-sabotage",
      114 + 24 * Math.sin((t - 1.5) * 2.16),
      322,
      100,
      100,
      4,
      1,
      Math.min(3, Math.floor((t - 1.5) * 3)),
    );
  else
    sprite(
      "capy-idle",
      114 + 66 * clamp((t - 3) / 2),
      322 + 70 * clamp((t - 3) / 2),
      86,
      86,
      4,
      4,
      Math.floor(t * 3) % 4,
      t < 5 ? 2 : 0,
    );
  if (broken && t < 3.1) {
    const f = Math.floor((t - 2.2) * 6.6);
    sprite(
      "fx-machine-break",
      176,
      344,
      189,
      189,
      3,
      2,
      f % 3,
      Math.floor(f / 3),
    );
  }
  if (release)
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3 + 0.3,
        d = 205 - 123 * clamp((t - 4.7 - i * 0.17) / 3);
      sprite(
        ["catwing", "gillcrawler", "shellhorn"][i % 3] + "-walk",
        180 + Math.cos(angle) * d,
        381 + Math.sin(angle) * d,
        68,
        68,
        4,
        4,
        step,
        [1, 3, 3, 2, 0, 0][i],
      );
    }
  return t < 1.8
    ? "One button. A whole world under my control."
    : t < 3.6
      ? "Capy! What have you done?!"
      : t < 5.5
        ? "Release every specimen!"
        : t < 7
          ? "I'll be waiting on the top floor."
          : "Six of them. One of me.";
}
