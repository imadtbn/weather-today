#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const BASE_PATH = "/weather-today/";
const IMAGE_DIR = path.join(ROOT, "images");
const errors = [];
const report = [];
const fail = message => errors.push(message);
const readJson = relative => JSON.parse(fs.readFileSync(path.join(ROOT, relative), "utf8"));
const imageFiles = fs.readdirSync(IMAGE_DIR).filter(name => /\.(avif|gif|jpe?g|png|svg|webp)$/i.test(name));
const exactImages = new Set(imageFiles.map(name => "images/" + name));
const manifest = readJson("precache-manifest.json");
const precache = new Set(manifest.assets);
const optimizedDir = path.join(IMAGE_DIR, "optimized");
const optimizedFiles = fs.existsSync(optimizedDir)
  ? fs.readdirSync(optimizedDir).filter(name => /\.webp$/i.test(name))
  : [];
let optimizedSmallerCount = 0;
for (const name of imageFiles.filter(file => /\.(?:jpe?g|png)$/i.test(file))) {
  const outputName = path.basename(name, path.extname(name)) + ".webp";
  const outputPath = path.join(optimizedDir, outputName);
  if (fs.existsSync(outputPath)) {
    const sourceBytes = fs.statSync(path.join(IMAGE_DIR, name)).size;
    const outputBytes = fs.statSync(outputPath).size;
    if (outputBytes >= sourceBytes) fail("Optimized WebP is not smaller than its source: " + name);
    else optimizedSmallerCount++;
    if (!precache.has("./images/optimized/" + outputName)) {
      fail("Optimized WebP is absent from PWA precache: " + outputName);
    }
  }
}

function localImagePath(value) {
  let decoded;
  try { decoded = decodeURIComponent(String(value || "").trim()); }
  catch { return null; }
  if (!decoded || /^(?:https?:)?\/\//i.test(decoded) || /^(?:data:|blob:)/i.test(decoded)) return null;
  decoded = decoded.split(/[?#]/, 1)[0];
  if (decoded.startsWith(BASE_PATH)) decoded = decoded.slice(BASE_PATH.length);
  else decoded = decoded.replace(/^\.\//, "").replace(/^\//, "");
  return path.posix.normalize(decoded.replace(/\\/g, "/"));
}

function checkImageReference(value, label) {
  if (!value) return false;
  const relative = localImagePath(value);
  if (relative === null) return false;
  if (!exactImages.has(relative)) {
    fail(label + ": image file is missing or filename case differs: " + value);
    return false;
  }
  if (!precache.has("./" + relative)) {
    fail(label + ": image is absent from PWA precache manifest: " + value);
    return false;
  }
  return true;
}

const datasets = [
  ["data/world-capitals.json", readJson("data/world-capitals.json")],
  ["data/arab-capitals.json", readJson("data/arab-capitals.json")],
  ["data/cities.json", readJson("data/cities.json")]
];
const referenced = new Set();
for (const [file, rows] of datasets) {
  if (!Array.isArray(rows)) { fail(file + ": expected a JSON array."); continue; }
  let withImages = 0;
  for (const row of rows) {
    if (!row.countryImages) continue;
    if (checkImageReference(row.countryImages, file + " / " + (row.slug || row.englishName || row.capital || row.name))) {
      withImages++;
      referenced.add(localImagePath(row.countryImages));
    }
  }
  report.push({ file, records: rows.length, validImageReferences: withImages });
}

const world = datasets[0][1];
if (world.length !== 195 || new Set(world.map(city => city.slug)).size !== 195) {
  fail("Expected 195 unique world-capital records.");
}
const worldWithPhotos = world.filter(city => city.countryImages).length;
if (worldWithPhotos !== world.filter(city => city.countryImages && exactImages.has(localImagePath(city.countryImages))).length) {
  fail("One or more world-capital photo paths are not exact filesystem matches.");
}

const paritySource = fs.readFileSync(path.join(ROOT, "assets/js/directory-parity.js"), "utf8");
if (!/photo\.addEventListener\(["']error["'],\s*showIllustration/.test(paritySource) ||
    !/createPlaceIllustration\(scene,\s*title,\s*["']الطقس["']\)/.test(paritySource) ||
    !/media\.dataset\.imageState\s*=\s*["']fallback["']/.test(paritySource)) {
  fail("Directory cards must replace failed photos with the illustration fallback.");
}

for (const city of world) {
  const page = path.join(ROOT, "world-capitals", city.slug, "index.html");
  if (!fs.existsSync(page)) { fail("Missing generated world-capital page: " + city.slug); continue; }
  const html = fs.readFileSync(page, "utf8");
  const hasOgImage = /<meta\s+property=["']og:image["']/i.test(html);
  if (city.countryImages && !hasOgImage) fail("Generated page is missing og:image for " + city.slug);
  if (!city.countryImages && hasOgImage) fail("Generated page advertises an unavailable photo for " + city.slug);
  if (city.countryImages && !html.includes("https://imadtbn.github.io" + city.countryImages)) {
    fail("Generated og:image does not preserve the exact GitHub Pages path for " + city.slug);
  }
}

function walkHtml(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) walkHtml(absolute);
    else if (entry.isFile() && entry.name.endsWith(".html") && !entry.name.endsWith(".template.html")) {
      const html = fs.readFileSync(absolute, "utf8");
      for (const match of html.matchAll(/\bsrc\s*=\s*["']([^"']+)["']/gi)) {
        const src = match[1];
        if (!/\.(?:avif|gif|jpe?g|png|svg|webp)(?:[?#]|$)/i.test(src)) continue;
        let candidate = src;
        if (!/^(?:https?:)?\/\//i.test(candidate) && !candidate.startsWith("data:")) {
          let relative = candidate.split(/[?#]/, 1)[0];
          try { relative = decodeURIComponent(relative); }
          catch { fail(path.relative(ROOT, absolute) + ": malformed image URL: " + src); continue; }
          if (relative.startsWith(BASE_PATH)) relative = relative.slice(BASE_PATH.length);
          else if (relative.startsWith("/")) relative = relative.slice(1);
          else relative = path.posix.join(path.relative(ROOT, path.dirname(absolute)).replace(/\\\\/g, "/"), relative);
          relative = path.posix.normalize(relative.replace(/\\\\/g, "/"));
          if (relative.startsWith("../") || relative === ".." || !fs.existsSync(path.join(ROOT, relative))) {
            fail(path.relative(ROOT, absolute) + ": broken local image src: " + src);
          }
        }
      }
    }
  }
}
walkHtml(ROOT);

if (errors.length) {
  console.error("IMAGE ASSET VALIDATION FAILED");
  for (const error of errors) console.error(" - " + error);
  process.exitCode = 1;
} else {
  console.log("IMAGE ASSET VALIDATION PASSED");
  console.log("Checked " + world.length + " world capitals, " + referenced.size +
    " distinct referenced image files, " + imageFiles.length + " repository images, " +
    "and local image src attributes across generated HTML; " + optimizedSmallerCount + " smaller WebP variants.");
  for (const item of report) console.log(item.file + ": " + item.validImageReferences + "/" + item.records + " valid image references");
  console.log("Capitals without uploaded photos use the generated illustration fallback; no missing image URLs are emitted.");
}
