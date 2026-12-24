#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const ROOT = path.resolve(__dirname, "..");
const readJson = file => JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"));
const db = readJson("seo/keyword-database.json");
const cities = readJson("data/cities.json");
const capitals = readJson("data/world-capitals.json");
const errors = [];
const warnings = [];
const fail = message => errors.push(message);
const warn = message => warnings.push(message);

for (const locale of ["ar-DZ", "fr-DZ", "en"]) {
  if (!db.locales.includes(locale)) fail("Missing supported locale: " + locale);
}
for (const profile of ["home", "wilaya", "capital", "directory", "marine", "agriculture", "alerts", "map", "climate"]) {
  const entry = db.profiles[profile];
  if (!entry) { fail("Missing keyword profile: " + profile); continue; }
  for (const locale of ["ar", "fr", "en"]) {
    if (!Array.isArray(entry[locale]) || entry[locale].length < 2) fail("Profile " + profile + " needs at least two " + locale + " terms.");
  }
}
for (const route of db.page_mapping) {
  if (!db.profiles[route.profile]) fail("Route maps to unknown profile: " + route.pattern);
}

function getPage(pathname) {
  const file = path.join(ROOT, pathname, "index.html");
  if (!fs.existsSync(file)) { fail("Generated SEO page missing: " + pathname); return null; }
  const html = fs.readFileSync(file, "utf8");
  const schemaMatch = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!schemaMatch) { fail("Missing JSON-LD: " + pathname); return null; }
  let schema;
  try { schema = JSON.parse(schemaMatch[1]); }
  catch (error) { fail("Invalid JSON-LD " + pathname + ": " + error.message); return null; }
  const page = schema["@graph"]?.find(node => node["@type"] === "WebPage" || node["@type"] === "CollectionPage");
  if (!page || !Array.isArray(page.keywords)) { fail("Missing page-level keyword array: " + pathname); return null; }
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const description = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i)?.[1];
  const canonical = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1];
  if (!title) fail("Missing title: " + pathname);
  if (!description || description.length < 70) warn("Short or missing description: " + pathname);
  if (!canonical) fail("Missing canonical: " + pathname);
  if (!page.keywords.some(term => /الطقس|طقس/.test(term))) fail("Arabic intent missing from schema keywords: " + pathname);
  if (!page.keywords.some(term => /météo/i.test(term))) fail("French intent missing from schema keywords: " + pathname);
  if (!page.keywords.some(term => /weather/i.test(term))) fail("English intent missing from schema keywords: " + pathname);
  return { html, page, title, canonical };
}

const home = getPage("");
if (home) {
  const terms = db.profiles.home;
  for (const locale of ["ar", "fr", "en"]) {
    if (!terms[locale].some(term => home.page.keywords.includes(term))) warn("Home page does not expose a mapped " + locale + " keyword in Schema.org.");
  }
}
const canonicalOwners = new Map();
for (const city of cities) {
  const page = getPage("weather/" + city.slug);
  if (!page) continue;
  const fr = city.name_fr || city.name;
  const en = city.name_en || city.slug;
  const expected = ["météo " + fr, "weather in " + en + " today"];
  for (const term of expected) if (!page.page.keywords.includes(term)) fail("Missing localized wilaya keyword '" + term + "' on " + city.slug);
  if (!/lang=["']fr["'][^>]*>Météo à/i.test(page.html) || !/lang=["']en["'][^>]*>Weather in/i.test(page.html)) {
    fail("Missing visible French and English weather context on wilaya page: " + city.slug);
  }
  if (page.canonical && canonicalOwners.has(page.canonical)) fail("Duplicate canonical: " + page.canonical);
  if (page.canonical) canonicalOwners.set(page.canonical, city.slug);
}
for (const city of capitals) {
  const page = getPage("world-capitals/" + city.slug);
  if (!page) continue;
  const en = city.englishName || city.capital || city.slug;
  const expected = ["météo " + en, en + " weather"];
  for (const term of expected) if (!page.page.keywords.includes(term)) fail("Missing localized capital keyword '" + term + "' on " + city.slug);
  if (!/lang=["']fr["'][^>]*>Météo à/i.test(page.html) || !/lang=["']en["'][^>]*>Weather in/i.test(page.html)) {
    fail("Missing visible French and English weather context on capital page: " + city.slug);
  }
  if (page.canonical && canonicalOwners.has(page.canonical)) fail("Duplicate canonical: " + page.canonical);
  if (page.canonical) canonicalOwners.set(page.canonical, city.slug);
}
// Validate the dated Google Trends research snapshot without treating it as permanent volume data.
const trends = db.trend_research;
if (!trends || trends.region !== "DZ" || !/^\\d{4}-\\d{2}-\\d{2}$/.test(trends.observed_at || "")) {
  fail("Missing or invalid Algeria Google Trends research metadata.");
}
if (!Array.isArray(trends?.sources) || !trends.sources.some(source => /trends\\.google\\.com/.test(source.url || ""))) {
  fail("Google Trends source URL is missing from trend_research.");
}
if (!Array.isArray(trends?.observed_queries) || !trends.observed_queries.length) {
  fail("No observed Google Trends queries were recorded.");
} else {
  for (const item of trends.observed_queries) {
    if (!item.term || !["ar", "fr", "en"].includes(item.language) || !item.signal) {
      fail("Invalid observed Google Trends query record.");
      continue;
    }
    if (item.use_for === "home" || item.use_for === "home_and_wilaya") {
      if (!db.profiles.home[item.language]?.includes(item.term)) {
        fail("Observed Trends query is not mapped to the homepage profile: " + item.term);
      }
    }
  }
}
for (const placeType of ["wilaya", "capital"]) {
  for (const locale of ["fr", "en"]) {
    if (!Array.isArray(db.place_templates?.[placeType]?.[locale])) {
      fail("Missing localized place keyword templates: " + placeType + "/" + locale);
    }
  }
}
if (errors.length) {
  console.error("Multilingual SEO validation failed:");
  for (const error of errors) console.error(" - " + error);
  process.exitCode = 1;
} else {
  console.log("Multilingual SEO validation passed for " + (cities.length + capitals.length + 1) + " generated and home pages.");
}
if (warnings.length) {
  console.warn("SEO review warnings:");
  for (const warning of warnings) console.warn(" - " + warning);
}
