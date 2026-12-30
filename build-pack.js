import { ZipArchive } from "archiver";
import { createWriteStream } from "node:fs";
import { mkdir, copyFile, rm, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(
  await readFile(path.join(root, "manifest.json"), "utf8"),
);
const version = manifest.header.version.join(".");
const outputDirectory = path.join(root, "dist");
const baseName = `CCBG-${version}`;
const zipPath = path.join(outputDirectory, `${baseName}.zip`);
const mcpackPath = path.join(outputDirectory, `${baseName}.mcpack`);

await mkdir(outputDirectory, { recursive: true });
await Promise.all([
  rm(zipPath, { force: true }),
  rm(mcpackPath, { force: true }),
]);

const output = createWriteStream(zipPath);
const archive = new ZipArchive({ zlib: { level: 9 } });
const finished = new Promise((resolve, reject) => {
  output.once("close", resolve);
  output.once("error", reject);
  archive.once("error", reject);
});

archive.pipe(output);
archive.file(path.join(root, "manifest.json"), { name: "manifest.json" });
archive.file(path.join(root, "pack_icon.png"), { name: "pack_icon.png" });
archive.directory(path.join(root, "scripts"), "scripts");
await archive.finalize();
await finished;
await copyFile(zipPath, mcpackPath);

console.log(`Created ${zipPath}`);
console.log(`Created ${mcpackPath}`);
