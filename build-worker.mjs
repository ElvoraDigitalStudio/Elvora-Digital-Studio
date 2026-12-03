import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { gzipSync } from "node:zlib";

const root = new URL("./dist/", import.meta.url);
const server = new URL("server/", root);
const types = {
  ".css": "text/css; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp"
};
const files = [
  ...(await readdir(root, { withFileTypes: true })).filter(file => file.isFile()).map(file => file.name),
  ...(await readdir(new URL("assets/", root))).map(file => `assets/${file}`)
].filter(file => Object.hasOwn(types, extname(file))).sort();
const assets = Object.fromEntries(await Promise.all(files.map(async file => {
  let content = await readFile(new URL(file, root));
  if (file === "index.html") {
    const html = content.toString("utf8");
    const hosted = html.replace('<html lang="it">', '<html lang="it" data-contact-api>');
    if (hosted === html) throw new Error("Unable to mark the form as supported on the Worker");
    content = Buffer.from(hosted);
  }
  return [`/${file}`, [types[extname(file)], gzipSync(content, { level: 9 }).toString("base64")]];
})));
const adminPage = await readFile(new URL("./worker/gestione.html", import.meta.url), "utf8");
await mkdir(server, { recursive: true });
await Promise.all([
  copyFile(new URL("./worker/index.mjs", import.meta.url), new URL("index.js", server)),
  copyFile(new URL("./worker/support.mjs", import.meta.url), new URL("support.mjs", server)),
  copyFile(new URL("./worker/assistant.mjs", import.meta.url), new URL("assistant.mjs", server)),
  writeFile(new URL("site-content.mjs", server),
    `export const assets = ${JSON.stringify(assets)};\nexport const adminPage = ${JSON.stringify(adminPage)};\n`)
]);
