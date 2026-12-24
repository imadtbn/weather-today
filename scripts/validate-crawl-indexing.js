#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const SITE_URL = "https://imadtbn.github.io/weather-today/";
const SITE = new URL(SITE_URL);
const cities = JSON.parse(fs.readFileSync(path.join(ROOT, "data/cities.json"), "utf8"));
const world = JSON.parse(fs.readFileSync(path.join(ROOT, "data/world-capitals.json"), "utf8"));
const arab = JSON.parse(fs.readFileSync(path.join(ROOT, "data/arab-capitals.json"), "utf8"));
const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
const robots = fs.readFileSync(path.join(ROOT, "robots.txt"), "utf8");
const errors = [];
const fail = message => errors.push(message);

const indexableStaticRoutes = [
  "/", "/wilayas/", "/arab-capitals/", "/world-capitals/", "/map/",
  "/climate-observatory/", "/agriculture-weather/", "/alerts/", "/marine/"
];
const noindexRoutes = ["/world-search/", "/favorites/", "/global-weather/"];
const expectedRoutes = [
  ...indexableStaticRoutes,
  ...cities.map(city => "/weather/" + city.slug + "/"),
  ...world.map(city => "/world-capitals/" + city.slug + "/")
];
const expectedUrls = new Set(expectedRoutes.map(route => SITE_URL + route.slice(1)));
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
const locationSet = new Set(locations);

if (!sitemap.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">') ||
    !sitemap.trimEnd().endsWith("</urlset>")) {
  fail("Sitemap XML root is missing or incomplete.");
}
if (locations.length !== locationSet.size) fail("Sitemap contains duplicate URLs.");
if (locations.length !== expectedUrls.size) {
  fail("Sitemap URL count mismatch: expected " + expectedUrls.size + ", found " + locations.length);
}
for (const url of expectedUrls) if (!locationSet.has(url)) fail("Sitemap is missing indexable route: " + url);
for (const url of locationSet) if (!expectedUrls.has(url)) fail("Sitemap contains an unexpected or non-indexable route: " + url);

const sitemapLine = robots.split(/\r?\n/).find(line => /^\s*Sitemap:/i.test(line));
if (!/^\s*User-agent:\s*\*\s*$/im.test(robots)) fail("robots.txt is missing the global User-agent rule.");
if (!/^\s*Allow:\s*\/\s*$/im.test(robots)) fail("robots.txt must allow crawling of public pages.");
if (!sitemapLine || sitemapLine.replace(/^\s*Sitemap:\s*/i, "").trim() !== new URL("sitemap.xml", SITE_URL).href) {
  fail("robots.txt must reference the canonical sitemap URL.");
}

function htmlPathForRoute(route) {
  return route === "/" ? path.join(ROOT, "index.html") : path.join(ROOT, route, "index.html");
}
function readPage(route) {
  const file = htmlPathForRoute(route);
  if (!fs.existsSync(file)) {
    fail("Sitemap route has no generated HTML file: " + route);
    return null;
  }
  return fs.readFileSync(file, "utf8");
}
function metaRobots(html) {
  return html.match(/<meta\s+name=["']robots["']\s+content=["']([^"']+)["']/i)?.[1] || "";
}
function canonicalUrl(html) {
  return html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1] || "";
}

for (const url of locations) {
  let parsed;
  try { parsed = new URL(url); }
  catch { fail("Sitemap contains an invalid absolute URL: " + url); continue; }
  if (parsed.origin !== SITE.origin || !parsed.pathname.startsWith(SITE.pathname) || parsed.search || parsed.hash) {
    fail("Sitemap URL must stay on the canonical site and must not contain query/hash parameters: " + url);
    continue;
  }
  if (!parsed.pathname.endsWith("/")) fail("Sitemap URL must use the trailing-slash canonical form: " + url);
  const route = "/" + parsed.pathname.slice(SITE.pathname.length);
  const html = readPage(route);
  if (!html) continue;
  const canonical = canonicalUrl(html);
  if (canonical !== url) fail("Sitemap URL does not match page canonical: " + url);
  const robotsValue = metaRobots(html).toLowerCase();
  if (!robotsValue || robotsValue.includes("noindex") || !robotsValue.includes("index") || !robotsValue.includes("follow")) {
    fail("Sitemap contains a page that is not explicitly indexable: " + url);
  }
}

for (const route of noindexRoutes) {
  const html = readPage(route);
  if (!html) continue;
  const robotsValue = metaRobots(html).toLowerCase();
  if (!robotsValue.includes("noindex") || !robotsValue.includes("follow")) {
    fail("Dynamic or personal utility page must use noindex,follow: " + route);
  }
  const canonical = canonicalUrl(html);
  if (canonical !== SITE_URL + route.slice(1)) fail("Noindex utility page has an unexpected canonical: " + route);
  if (locationSet.has(SITE_URL + route.slice(1))) fail("Noindex utility page must not be listed in sitemap: " + route);
}

function checkDirectoryLinks(route, expected, label) {
  const html = readPage(route);
  if (!html) return;
  const fallback = html.match(/<details class="content-section crawlable-directory-fallback">([\s\S]*?)<\/details>/i)?.[1] || "";
  if (!fallback) {
    fail("Missing crawlable directory links in static HTML on " + route);
    return;
  }
  const hrefs = new Set([...fallback.matchAll(/<a\s+href=["']([^"']+)["']/gi)].map(match => match[1]));
  for (const href of expected) if (!hrefs.has(href)) fail(label + " directory is missing crawlable link: " + href);
}
checkDirectoryLinks("/wilayas/", cities.map(city => "../weather/" + encodeURIComponent(city.slug) + "/"), "Wilaya");
checkDirectoryLinks("/arab-capitals/", arab.map(city => "../world-capitals/" + encodeURIComponent(city.slug) + "/"), "Arab-capital");
checkDirectoryLinks("/world-capitals/", world.map(city => "../world-capitals/" + encodeURIComponent(city.slug) + "/"), "World-capital");

const home = readPage("/");
if (home) {
  const hrefs = new Set([...home.matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)].map(match => match[1]));
  for (const route of ["/wilayas/", "/arab-capitals/", "/world-capitals/", "/map/", "/climate-observatory/", "/agriculture-weather/", "/alerts/", "/marine/"]) {
    const relative = "./" + route.slice(1);
    if (!hrefs.has(relative) && !hrefs.has(SITE_URL + route.slice(1))) {
      fail("Homepage is missing a direct internal link to " + route);
    }
  }
}

if (errors.length) {
  console.error("CRAWL / INDEXING VALIDATION FAILED:");
  for (const error of errors) console.error(" - " + error);
  process.exitCode = 1;
} else {
  console.log("CRAWL / INDEXING VALIDATION PASSED: " + locations.length +
    " canonical indexable URLs, " + noindexRoutes.length +
    " excluded utility pages, robots.txt and " +
    (cities.length + arab.length + world.length) + " directory links verified.");
}
