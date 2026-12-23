import { readFile, writeFile } from "node:fs/promises";

const root = new URL("./dist/", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");
const standalone = text => text.replace(/\?v=lamp-8e33354/g,"");
const [html, css, app, scenes, ocean, experiences, three, core] = await Promise.all([
  read("index.html"), read("style.css"), read("main.js"), read("scenes.js"), read("ocean.js"), read("experiences.js"),
  read("assets/three.module.min.js"), read("assets/three.core.min.js")
]);
const logo = await readFile(new URL("assets/elvora-logo.png", root));
const medusa = await readFile(new URL("assets/elvora-medusa.glb", root));
const medusaData = `data:model/gltf-binary;base64,${medusa.toString("base64")}`;
const logoData = `data:image/png;base64,${logo.toString("base64")}`;

const previewImages = await Promise.all([
  ["assets/medusa-mobile.webp", "image/webp"],
  ["assets/medusa-wide.webp", "image/webp"],
  ["assets/cuoio-pelle-demo.jpg", "image/jpeg"],
  ["assets/unethical-roleplay-demo.jpg", "image/jpeg"],
  ["assets/aurea-beauty-atelier-demo.jpg", "image/jpeg"],
  ["assets/elise-demo.jpg", "image/jpeg"],
  ["assets/pokeria-demo.jpg", "image/jpeg"],
  ["assets/scarler-demo.jpg", "image/jpeg"],
  ["assets/morc-demo.jpg", "image/jpeg"],
  ["assets/glassok-demo.jpg", "image/jpeg"],
  ["assets/no-gravity-demo.jpg", "image/jpeg"],
  ["assets/nocturne-demo.svg", "image/svg+xml"],
  ["assets/contact-lamp.mp4", "video/mp4"],
].map(async ([name, mimeType]) => {
  const image = await readFile(new URL(name, root));
  return [`./${name}`, `data:${mimeType};base64,${image.toString("base64")}`];
}));
const quote = value => JSON.stringify(value).replaceAll("<", "\\u003c");
const [support, shared, language] = await Promise.all(["support-client.js", "support-shared.js", "language.js"].map(read));
const appSource = standalone(app).replace('new URL("./assets/elvora-logo.png", import.meta.url).href', quote(logoData));
const oceanSource = standalone(ocean).replace('new URL("./assets/elvora-medusa.glb", import.meta.url).href', quote(medusaData));
const script = `
const sourceUrl = source => URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
const language = sourceUrl(${quote(language)});
const core = sourceUrl(${quote(core)});
const three = sourceUrl(${quote(three)}.replaceAll("./three.core.min.js", core));
const scenes = sourceUrl(${quote(scenes)}.replace("./assets/three.module.min.js", three));
const ocean = sourceUrl(${quote(oceanSource)}.replace("./assets/three.module.min.js", three).replace("./scenes.js", scenes));
const experiences = sourceUrl(${quote(standalone(experiences))}.replace("./assets/three.module.min.js", three).replace("./scenes.js", scenes).replace("./language.js", language));
const shared = sourceUrl(${quote(shared)});
import(sourceUrl(${quote(appSource)}.replace("./scenes.js", scenes).replace("./ocean.js", ocean).replace("./experiences.js", experiences).replace("./language.js", language).replace("./support-shared.js", shared)));
import(sourceUrl(${quote(standalone(support))}.replace("./support-shared.js", shared).replace("./language.js", language)));
`;
const result = previewImages.reduce((source, [path, data]) => source.replaceAll(path, data), standalone(html))
  .replaceAll('./demos/elise/index.html', './dist/demos/elise/index.html')
  .replaceAll('./demos/no-gravity/index.html', './dist/demos/no-gravity/index.html')
  .replaceAll('./demos/nocturne/Nocturne.html', './dist/demos/nocturne/Nocturne.html')
  .replace('<link rel="stylesheet" href="./style.css">', () => `<style>${css}</style>`)
  .replace('href="./assets/elvora-logo.png"', `href="${logoData}"`)
  .replace('<script type="module" src="./main.js"></script>', "")
  .replace('<script type="module" src="./support-client.js"></script>', "")
  .replace("</body>", () => `<script type="module">${script}</script></body>`);
// Preserve the downloadable, self-contained preview separately; Pages serves smaller external assets.
await writeFile(new URL("./preview.html", import.meta.url), result);
const pagesHtml = html.replace(/((?:src|href|srcset)=")\.\//g, "$1./dist/");
await writeFile(new URL("./index.html", import.meta.url), pagesHtml);
