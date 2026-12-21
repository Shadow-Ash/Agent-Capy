import sharp from "sharp";
import {
  mkdir,
  copyFile,
  writeFile,
  readFile,
  readdir,
  rm,
} from "node:fs/promises";
import { createHash } from "node:crypto";
const d = "dist/",
  a = d + "art/";
await rm(d, { recursive: true, force: true });
await mkdir(a, { recursive: true });
const core = [
  "index.html",
  "app.js",
  "finale.js",
  "metrics.js",
  "style.css",
  "prototype.js",
  "render.js",
  "platform.js",
  "manifest.webmanifest",
];
for (const name of core) await copyFile(name, d + name);
await copyFile("stats.html", d + "stats.html");
const jobs = [];
for (const dir of ["story", "branding", "environmentAndMaze", "agentCapy"]) {
  for (const file of await readdir("assets/" + dir)) {
    const name = file.slice(0, -4);
    if (
      !/^(story-|game-logo|home-background|capy-victory|capy-defeat|prop-|floor-variant|wall-variant)/.test(
        name,
      )
    )
      continue;
    jobs.push([
      "assets/" + dir + "/" + file,
      name,
      /^(story-|home)/.test(name)
        ? 850
        : name === "game-logo"
          ? 820
          : /variant|prop/.test(name)
            ? /reactor|console|containment/.test(name)
              ? 320
              : 112
            : 512,
    ]);
  }
}
for (const dir of ["enemies", "agentCapy", "effects", "environmentAndMaze"]) {
  for (const file of await readdir("assets/" + dir)) {
    if (
      !/^(catwing-|shellhorn-|gillcrawler-|scientist-(?!reference)|capy-sabotage|fx-|floor-lab|wall-lab)/.test(
        file,
      )
    )
      continue;
    const src = "assets/" + dir + "/" + file;
    const { width } = await sharp(src).metadata();
    jobs.push([
      src,
      file.slice(0, -4),
      dir === "environmentAndMaze"
        ? 112
        : (width / 256) * (/activate|rage|sabotage|fx-/.test(file) ? 192 : 96),
    ]);
  }
}
for (const file of await readdir("runtime-assets"))
  if (file.endsWith(".png"))
    jobs.push(["runtime-assets/" + file, file.slice(0, -4), null]);
for (const [src, name, w] of jobs) {
  let img = sharp(src);
  if (w) img.resize({ width: w, withoutEnlargement: true });
  await img.webp({ quality: 86, alphaQuality: 95 }).toFile(a + name + ".webp");
}
for (const size of [192, 512])
  await sharp("assets/branding/app-icon.png")
    .resize(size, size)
    .png({ palette: true })
    .toFile(d + "icon-" + size + ".png");
for (const name of [
  "music-gameplay",
  "music-forbidden-lab",
  "sfx-machine-break",
  "sfx-mutant-release",
  "sfx-lab-alarm",
  "music-menu",
  "sfx-victory",
  "sfx-defeat",
])
  await copyFile("assets/audio/" + name + ".mp3", a + name + ".mp3");
for (const [font, weight] of [
  ["lilita-one", 400],
  ["fredoka", 600],
]) {
  const base = "node_modules/@fontsource/" + font + "/";
  await copyFile(
    base + "files/" + font + "-latin-" + weight + "-normal.woff2",
    a + font + ".woff2",
  );
  await copyFile(base + "LICENSE", a + font + "-LICENSE.txt");
}
const assets = (await readdir(a))
  .filter((x) => !x.endsWith(".txt"))
  .map((x) => "art/" + x);
const urls = [...core, ...assets, "icon-192.png", "icon-512.png"];
const hash = createHash("sha256");
let bytes = 0;
for (const file of urls) {
  const data = await readFile(d + file);
  hash.update(data);
  bytes += data.length;
}
await writeFile(
  d + "sw.js",
  'const CACHE="agent-capy-' +
    hash.digest("hex").slice(0, 12) +
    '",FILES=' +
    JSON.stringify(urls) +
    ";\n" +
    (await readFile("sw.js", "utf8")),
);
console.log("Build bytes", bytes);
