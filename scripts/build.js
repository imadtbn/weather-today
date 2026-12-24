const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');

const SITE_URL = 'https://imadtbn.github.io/weather-today/';
function optimizedImagePath(image, depth = 0) {
  const value = String(image || "").trim().replace(/^\.\//, "");
  if (!/^images\/[^/]+\.(?:jpe?g|png)$/i.test(value)) return "";
  const filename = path.basename(value, path.extname(value));
  const prefix = depth === 0 ? "./" : "../".repeat(depth);
  return prefix + "images/optimized/" + filename + ".webp";
}

const SEO_KEYWORD_DB = JSON.parse(fs.readFileSync(path.join(rootDir, 'seo', 'keyword-database.json'), 'utf8'));
const BASE_SEO_KEYWORDS = [
  'الطقس اليوم', 'حالة الطقس الآن', 'توقعات الطقس', 'درجات الحرارة',
  'احتمال الأمطار', 'سرعة الرياح', 'النشرة الجوية',
  'météo aujourd’hui', 'prévisions météo', 'température',
  'weather today', 'current weather', 'weather forecast', 'hourly weather',
  '7-day weather forecast'
];

function renderSeoKeywordTemplates(templates, values = {}) {
  return (templates || []).map(template => template.replace(/\{([^}]+)\}/g, (_, key) => String(values[key] || '').trim()))
    .map(term => term.trim()).filter(term => term && !/\{[^}]+\}/.test(term));
}

function applySeoKeywordProfile(html, relativePath) {
  const normalized = relativePath.split(path.sep).join('/');
  const parts = normalized.split('/');
  let profile = null;
  let values = {};
  if (normalized === 'index.html') profile = 'home';
  else if (parts.length === 2 && parts[1] === 'index.html') {
    const folder = parts[0];
    if (['wilayas', 'arab-capitals', 'world-capitals'].includes(folder)) profile = 'directory';
    else if (folder === 'marine') profile = 'marine';
    else if (folder === 'agriculture-weather') profile = 'agriculture';
    else if (folder === 'alerts') profile = 'alerts';
    else if (folder === 'map') profile = 'map';
    else if (folder === 'climate-observatory') profile = 'climate';
  } else if (parts.length === 3 && parts[2] === 'index.html' && parts[0] === 'weather') {
    profile = 'wilaya';
    const city = cities.find(item => item.slug === parts[1]);
    if (city) values = { name_ar: city.name, name_fr: city.name_fr || city.name, name_en: city.name_en || city.slug };
  } else if (parts.length === 3 && parts[2] === 'index.html' && parts[0] === 'world-capitals') {
    profile = 'capital';
    const city = worldCapitals.find(item => item.slug === parts[1]);
    if (city) {
      const name = city.capital || city.name || city.englishName;
      values = { name_ar: name, name_fr: city.englishName || name, name_en: city.englishName || name };
    }
  }
  const routePath = normalized === 'index.html' ? '/' : '/' + normalized.replace(/index\\.html$/, '');
  const mappedRoute = SEO_KEYWORD_DB.page_mapping.find(entry => {
    const expression = '^' + entry.pattern.replace(/[.*+?^$\\{\\}()|[\\]\\\\]/g, '\\\\  if (!profile || !SEO_KEYWORD_DB.profiles[profile]) return html;
  const additions = (profile === 'wilaya' || profile === 'capital')').replace('\\\\{slug\\\\}', '[^/]+') + '
    ? [
        ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.profiles[profile].ar, values),
        ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.place_templates[profile].fr, values),
        ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.place_templates[profile].en, values)
      ]
    : Object.values(SEO_KEYWORD_DB.profiles[profile]).flat();
  const scriptPattern = /(<script[^>]*type=["']application\/ld\+json["'][^>]*>)([\s\S]*?)(<\/script>)/i;
  const match = html.match(scriptPattern);
  if (!match) return html;
  try {
    const schema = JSON.parse(match[2]);
    const page = schema['@graph']?.find(node => node['@type'] === 'WebPage' || node['@type'] === 'CollectionPage');
    if (!page) return html;
    page.keywords = [...new Set([...(Array.isArray(page.keywords) ? page.keywords : []), ...additions])];
    return html.replace(scriptPattern, (_, open, body, close) => open + JSON.stringify(schema).replace(/</g, '\\u003c') + close);
  } catch (error) {
    throw new Error('Could not apply SEO keyword profile to ' + normalized + ': ' + error.message);
  }
}
function buildSeoJsonLd({ name, url, description, keywords = [], entity = null, breadcrumbs = [], pageType = 'WebPage' }) {
  const pageId = url + '#webpage';
  const graph = [
    {
      '@type': 'Organization',
      '@id': SITE_URL + '#organization',
      name: 'Weather Today | الطقس اليوم',
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: SITE_URL + 'favicon.svg' }
    },
    {
      '@type': 'WebSite',
      '@id': SITE_URL + '#website',
      name: 'Weather Today | الطقس اليوم',
      alternateName: ['الطقس اليوم', 'Weather Today', 'Météo aujourd’hui'],
      url: SITE_URL,
      inLanguage: ['ar-DZ', 'fr', 'en'],
      publisher: { '@id': SITE_URL + '#organization' },
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: SITE_URL + 'world-search/?q={search_term_string}' },
        'query-input': 'required name=search_term_string'
      }
    },
    {
      '@type': pageType,
      '@id': pageId,
      name,
      description,
      url,
      inLanguage: 'ar-DZ',
      isPartOf: { '@id': SITE_URL + '#website' },
      publisher: { '@id': SITE_URL + '#organization' },
      keywords: [...new Set([...BASE_SEO_KEYWORDS, ...keywords])],
      ...(entity ? { about: { '@id': url + '#place' }, mainEntity: { '@id': url + '#place' } } : {})
    }
  ];
  if (entity) graph.push({ '@type': 'Place', '@id': url + '#place', ...entity });
  if (breadcrumbs.length) graph.push({
    '@type': 'BreadcrumbList',
    '@id': url + '#breadcrumb',
    itemListElement: breadcrumbs.map((item, index) => ({
      '@type': 'ListItem', position: index + 1, name: item.name, item: item.url
    }))
  });
  return '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c') + '</script>';
}

const citiesPath = path.join(rootDir, 'data', 'cities.json');
const capitalsPath = path.join(rootDir, 'data', 'arab-capitals.json');
const worldCapitalsPath = path.join(rootDir, 'data', 'world-capitals.json');

const cities = JSON.parse(fs.readFileSync(citiesPath, 'utf8'));
const capitals = JSON.parse(fs.readFileSync(capitalsPath, 'utf8'));
const worldCapitalRows = JSON.parse(fs.readFileSync(worldCapitalsPath, 'utf8'));
const arabCapitalGeography = {
  algiers: ['africa', 'DZ'], manama: ['asia', 'BH'], moroni: ['africa', 'KM'],
  djibouti: ['africa', 'DJ'], cairo: ['africa', 'EG'], baghdad: ['asia', 'IQ'],
  amman: ['asia', 'JO'], 'kuwait-city': ['asia', 'KW'], beirut: ['asia', 'LB'],
  tripoli: ['africa', 'LY'], nouakchott: ['africa', 'MR'], rabat: ['africa', 'MA'],
  muscat: ['asia', 'OM'], ramallah: ['asia', 'PS'], doha: ['asia', 'QA'],
  riyadh: ['asia', 'SA'], mogadishu: ['africa', 'SO'], khartoum: ['africa', 'SD'],
  damascus: ['asia', 'SY'], tunis: ['africa', 'TN'], 'abu-dhabi': ['asia', 'AE'],
  sanaa: ['asia', 'YE']
};


const continentNames = { africa: 'إفريقيا', europe: 'أوروبا', america: 'الأمريكتان', asia: 'آسيا', oceania: 'أوقيانوسيا' };
const worldCapitals = worldCapitalRows.map(city => {
  const geography = arabCapitalGeography[city.slug];
  if (!geography) return { ...city, continentName: city.continentName || continentNames[city.continent] || 'العالم' };
  const [continent, countryCode] = geography;
  return { ...city, continent, continentName: continentNames[continent], countryCode: countryCode || city.countryCode };
});

// Build one searchable directory from every supported local dataset.
// The 195 world-capital records already include the 22 Arab capitals.
const arabCapitalBySlug = new Map(capitals.map((city) => [city.slug, city]));
const searchIndex = [
  ...cities.map((city) => ({
    id: "wilaya:" + city.slug,
    type: "wilaya",
    name: city.name,
    latin: city.name_en || city.slug,
    aliases: [city.name_fr, city.name_en, String(city.code || ""), String(city.phone_code || "")].filter(Boolean),
    country: "الجزائر",
    region: city.region || "",
    lat: city.latitude,
    lon: city.longitude,
    url: SITE_URL + "weather/" + city.slug + "/"
  })),
  ...worldCapitals.map((city) => {
    const arabRecord = arabCapitalBySlug.get(city.slug);
    return {
      id: "capital:" + city.slug,
      type: arabRecord ? "arab-capital" : "capital",
      name: city.capital || city.name || city.englishName,
      latin: city.englishName || city.slug,
      aliases: [arabRecord?.capital, city.countryCode, city.countryPhone, arabRecord?.countryPhone].filter(Boolean),
      country: city.country || arabRecord?.country || "",
      continent: city.continentName || "",
      lat: city.latitude,
      lon: city.longitude,
      url: SITE_URL + "world-capitals/" + city.slug + "/"
    };
  })
];
if (new Set(searchIndex.map((entry) => entry.id)).size !== searchIndex.length) {
  throw new Error("Global search index contains duplicate IDs.");
}
fs.writeFileSync(path.join(rootDir, "data", "search-index.json"), JSON.stringify(searchIndex), "utf8");
console.log("Generated data/search-index.json with " + searchIndex.length + " unique location entries.");

if (new Set(worldCapitals.map(city => city.slug)).size !== worldCapitals.length) {
  throw new Error('World capital slugs must be unique.');
}
if (worldCapitals.length !== 195) throw new Error('Expected 195 unique world capitals; found ' + worldCapitals.length);

console.log(`Loaded ${cities.length} Algerian wilayas, ${capitals.length} Arab capitals, and ${worldCapitals.length} world capitals.`);

function getHeader(depth = 0, activeKey = '') {
  const rel = depth === 0 ? './' : '../'.repeat(depth);
  return `
  <header class="site-header">
    <a class="brand" href="${rel}" aria-label="Weather Today | الطقس اليوم">
      <img src="${rel}favicon.svg" width="42" height="42" alt="Weather Today">
      <span><strong data-i18n="brand_title">Weather Today</strong><small data-i18n="brand_sub">الطقس اليوم</small></span>
    </a>
    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="primary-navigation" aria-label="فتح القائمة">
      <i class="fa-solid fa-bars" aria-hidden="true"></i>
    </button>

    <form id="global-search" class="global-search" role="search" action="${rel}world-search/" method="get">
  <input type="search" name="q" placeholder="ابحث عن مدينة أو دولة…" aria-label="البحث العالمي عن مدينة"
         autocomplete="off" spellcheck="false" enterkeyhint="search" maxlength="100">
  <button type="submit" aria-label="بحث"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i></button>
</form>

    <nav class="primary-navigation" id="primary-navigation" aria-label="التنقل الرئيسي">
      <a href="${rel}" ${activeKey === 'home' ? 'aria-current="page"' : ''}><i class="fa-solid fa-house" aria-hidden="true"></i><span data-i18n="nav_home">الرئيسية</span></a>
      <a href="${rel}wilayas/" ${activeKey === 'wilayas' ? 'aria-current="page"' : ''}><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i><span data-i18n="nav_wilayas">الولايات</span></a>
      <a href="${rel}arab-capitals/" ${activeKey === 'capitals' ? 'aria-current="page"' : ''}><i class="fa-solid fa-earth-africa" aria-hidden="true"></i><span data-i18n="nav_capitals">العواصم العربية</span></a>
      <a href="${rel}world-capitals/" ${activeKey === 'world-capitals' ? 'aria-current="page"' : ''}><i class="fa-solid fa-globe" aria-hidden="true"></i><span>عواصم العالم</span></a>
      <a href="${rel}world-search/" ${activeKey === 'search' ? 'aria-current="page"' : ''}><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span data-i18n="nav_world_search">بحث عالمي</span></a>
      <a href="${rel}map/" ${activeKey === 'map' ? 'aria-current="page"' : ''}><i class="fa-solid fa-map" aria-hidden="true"></i><span data-i18n="nav_map">خريطة الطقس</span></a>
      <a href="${rel}climate-observatory/" ${activeKey === 'climate' ? 'aria-current="page"' : ''}><i class="fa-solid fa-chart-line" aria-hidden="true"></i><span data-i18n="nav_climate">المرصد المناخي</span></a>
      <a href="${rel}agriculture-weather/" ${activeKey === 'agri' ? 'aria-current="page"' : ''}><i class="fa-solid fa-seedling" aria-hidden="true"></i><span data-i18n="nav_agri">الطقس الزراعي</span></a>
      <a href="${rel}marine/" ${activeKey === 'marine' ? 'aria-current="page"' : ''}><i class="fa-solid fa-water" aria-hidden="true"></i><span data-i18n="nav_marine">الطقس البحري</span></a>
      <a href="${rel}alerts/" ${activeKey === 'alerts' ? 'aria-current="page"' : ''}><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span data-i18n="nav_alerts">الإنذارات</span></a>
      <a href="${rel}favorites/" ${activeKey === 'favorites' ? 'aria-current="page"' : ''}><i class="fa-solid fa-star" aria-hidden="true"></i><span data-i18n="nav_favorites">المفضلة</span></a>
    </nav>
    <div class="header-actions">
      <!-- Language Switcher -->
      <select id="lang-select" class="lang-picker" aria-label="اختيار اللغة / Language">
        <option value="ar">العربية</option>
        <option value="fr">Français</option>
        <option value="en">English</option>
      </select>
      <button class="icon-button" type="button" data-action="theme" aria-label="تبديل الوضع الليلي" title="تبديل المظهر">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z" fill="currentColor"/></svg>
      </button>
      <button class="action-button" type="button" data-action="share"><i class="fa-solid fa-share-nodes" aria-hidden="true"></i><span data-i18n="share">مشاركة</span></button>
      <button class="action-button install-btn" type="button" data-action="install" style="display:none;"><i class="fa-solid fa-download" aria-hidden="true"></i><span data-i18n="install">تثبيت</span></button>
    </div>
  </header>`;
}

function getFooter(depth = 0) {
  const rel = depth === 0 ? './' : '../'.repeat(depth);
  return `
  <footer class="site-footer">
    <div class="footer-wrap">
      <div class="footer-about">
        <a class="footer-brand" href="${rel}" aria-label="Weather Today | الطقس اليوم">
          <img src="${rel}favicon.svg" width="38" height="38" alt="">
          <span><strong>Weather Today</strong><small>الطقس اليوم</small></span>
        </a>
        <p>منصتك لمتابعة الطقس والتوقعات الجوية في الجزائر والوطن العربي والعالم.</p>
      </div>
      <nav class="footer-links" aria-label="روابط الموقع">
        <a href="${rel}"><i class="fa-solid fa-house" aria-hidden="true"></i> الرئيسية</a>
        <a href="${rel}wilayas/"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i> الولايات</a>
        <a href="${rel}world-capitals/"><i class="fa-solid fa-globe" aria-hidden="true"></i><span>عواصم العالم</span></a>
        <a href="${rel}world-search/"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i> البحث العالمي</a>
        <a href="${rel}map/"><i class="fa-solid fa-map" aria-hidden="true"></i> خريطة الطقس</a>
        <a href="${rel}alerts/"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> الإنذارات</a>
        <a href="${rel}favorites/"><i class="fa-solid fa-star" aria-hidden="true"></i> المفضلة</a>
      </nav>
      <div class="footer-bottom">
        <span>بيانات الطقس: Open-Meteo · خرائط الأساس: OpenStreetMap</span>
        <span>© <span data-current-year></span> Weather Today | الطقس اليوم · جميع الحقوق محفوظة</span>
      </div>
    </div>
  </footer>
  <div class="toast" role="status" aria-live="polite" hidden></div>`;
}

// 1. Generate 69 Wilayas Static Pages
console.log('Generating 69 Wilaya standalone HTML pages...');

cities.forEach((city) => {
  const wilayaDir = path.join(rootDir, 'weather', city.slug);
  fs.mkdirSync(wilayaDir, { recursive: true });

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="حالة الطقس المباشرة والتوقعات الساعية والأسبوعية لولاية ${city.name} (${city.name_fr} - ${city.name_en})، درجات الحرارة والرطوبة والرياح وحالة البحر.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ar_DZ">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="طقس ولاية ${city.name} (${city.code}) | Weather Today">
  <meta property="og:description" content="حالة الطقس الآن والتوقعات الساعية والأسبوعية لولاية ${city.name}، مع درجات الحرارة والأمطار والرياح.">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/weather/${city.slug}/">
  <meta property="og:image" content="https://imadtbn.github.io/weather-today/images/bejaia.jpg">
  <meta property="og:image:alt" content="ساحل بجاية والبحر الأبيض المتوسط">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="طقس ولاية ${city.name} | Weather Today">
  <meta name="twitter:description" content="حالة الطقس والتوقعات الجوية لولاية ${city.name}.">
  <meta name="theme-color" content="#0c5b8c">
  <title>طقس ولاية ${city.name} (${city.code}) | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../../manifest.json">
  <link rel="stylesheet" href="../../assets/css/site.css">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/weather/${city.slug}/">
  ${buildSeoJsonLd({
    name: 'طقس ولاية ' + city.name + ' | Weather in ' + (city.name_en || city.name),
    url: 'https://imadtbn.github.io/weather-today/weather/' + city.slug + '/',
    description: 'حالة الطقس الحالية والتوقعات الساعية والأسبوعية في ولاية ' + city.name + '، الجزائر. ' + (city.name_fr || city.name) + ' · ' + (city.name_en || city.name) + '.',
    keywords: ['طقس ' + city.name, 'الطقس في ' + city.name, 'météo ' + (city.name_fr || city.name), 'weather in ' + (city.name_en || city.name), 'ولاية ' + city.code, 'طقس ولاية ' + city.name,
      ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.place_templates.wilaya.fr, { name_fr: city.name_fr || city.name }),
      ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.place_templates.wilaya.en, { name_en: city.name_en || city.slug })],
    entity: {
      name: city.name,
      alternateName: [city.name_fr, city.name_en].filter(Boolean),
      containedInPlace: { '@type': 'AdministrativeArea', name: 'ولاية ' + city.name + ', الجزائر' },
      geo: { '@type': 'GeoCoordinates', latitude: city.latitude, longitude: city.longitude }
    },
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'ولايات الجزائر', url: SITE_URL + 'wilayas/' },
      { name: 'طقس ' + city.name, url: 'https://imadtbn.github.io/weather-today/weather/' + city.slug + '/' }
    ]
  })}
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(2, 'wilayas')}
  <main id="main" class="city-page" data-lat="${city.latitude}" data-lon="${city.longitude}" data-city="${city.name}" data-slug="${city.slug}" data-coastal="${city.coastal ? 'true' : 'false'}">
    <section class="hero city-hero">
      <div class="hero-copy">
        <span class="eyebrow"><span class="status-dot"></span> ولاية ${city.code} · ${city.region}</span>
        <h1>طقس <em>${city.name}</em></h1>
        <p>الاسم الفرنسي: ${city.name_fr || ''} · الاسم الإنجليزي: ${city.name_en || ''}</p>
        <div class="hero-actions">
          <a class="button button-secondary" href="../../wilayas/"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i><span>دليل الولايات</span></a>
          <button class="button button-primary" id="favorite-toggle" type="button" aria-pressed="false"><i class="fa-solid fa-star" aria-hidden="true"></i><span data-i18n="add_favorite">أضف للمفضلة</span></button>
        </div>
      </div>
      <aside class="hero-note">
        <span class="note-kicker">الموقع الجغرافي والرموز</span>
        <strong>ولاية ${city.code}</strong>
        <p>خط العرض: ${city.latitude}° · خط الطول: ${city.longitude}°</p>
        <div class="note-divider"></div>
        <span class="note-foot">المنطقة: ${city.region} · مفتاح الهاتف: ${city.phone_code || '—'}</span>
      </aside>
    </section>

    <section class="content-section weather-section">
      <div class="section-heading">
        <div><span class="eyebrow">01 — النشرة اللحظية</span><h2 data-i18n="current_weather">حالة الطقس الآن</h2></div>
        <p id="weather-updated">المصدر: Open-Meteo · توقيت محلي</p>
      </div>
      <div id="weather-status" class="weather-status" role="status" aria-live="polite">جارٍ جلب بيانات الطقس المحدثة…</div>
      <div id="weather-current" class="weather-current" hidden></div>
      <div class="weather-actions">
        <button id="weather-refresh" class="button button-secondary" type="button"><i class="fa-solid fa-rotate" aria-hidden="true"></i><span data-i18n="refresh">تحديث القراءة</span></button>
        <span id="weather-source" class="weather-source">المصدر: Open-Meteo Global API</span>
      </div>
    </section>

    <section class="content-section">
      <div class="section-heading">
        <div><span class="eyebrow">02 — التوقعات الساعية</span><h2 data-i18n="hourly_forecast">الطقس خلال الساعات القادمة</h2></div>
        <p>توقعات ساعية دقيقة على مدار 24 ساعة.</p>
      </div>
      <div id="weather-hourly" class="weather-hourly" aria-live="polite"></div>
    </section>

    <section class="content-section">
      <div class="section-heading">
        <div><span class="eyebrow">03 — التوقعات الأسبوعية</span><h2 data-i18n="daily_forecast">توقعات 7 أيام قادمة</h2></div>
        <p>درجات الحرارة القصوى والدنيا واحتمالات التساقط وحركة الرياح.</p>
      </div>
      <div id="weather-daily" class="weather-daily"></div>
    </section>

    ${city.coastal ? `
    <section class="content-section" id="marine-section">
      <div class="section-heading">
        <div><span class="eyebrow">04 — النشرة البحرية</span><h2 data-i18n="marine_title">حالة البحر والساحل</h2></div>
        <p>ارتفاع الموج، الفترة، واتجاه الأمواج الساحلية من Open-Meteo Marine.</p>
      </div>
      <div id="weather-marine" class="weather-marine"></div>
    </section>` : ''}

    <section class="content-section">
      <div class="section-heading">
        <div><span class="eyebrow">05 — التوصيات الذكية</span><h2>إرشادات الطقس والمناخ</h2></div>
        <p>نصائح حيوية مبنية على قراءات الطقس الآن.</p>
      </div>
      <div id="weather-insights" class="weather-insights"></div>
      
          <div id="weather-insights-plus" class="weather-insights"></div>
<script type="application/json" id="wt-city-meta">${JSON.stringify({ slug: city.slug, lat: city.latitude, lon: city.longitude, type: 'wilaya' })}</script>
<script type="module" src="../../assets/js/weather-insights-plus.js"></script>

    </section>
  </main>
  ${getFooter(2)}
  <script type="module" src="../../assets/js/site.js"></script>
  <script type="module" src="../../assets/js/pages.js"></script>
</body>
</html>`;

  fs.writeFileSync(path.join(wilayaDir, 'index.html'), html, 'utf8');
});


console.log(`Generated 69 static wilaya pages successfully.`);

// Generate one independent, indexable weather page for every unique world capital.
// Arab capitals are already part of worldCapitals and therefore are never duplicated.
worldCapitals.forEach((city) => {
  const dirPath = path.join(rootDir, 'world-capitals', city.slug);
  fs.mkdirSync(dirPath, { recursive: true });
  const country = city.country || '';
  const name = city.capital || city.name || city.englishName;
  const englishName = city.englishName || name;
  const image = city.countryImages || '';
  const canonical = 'https://imadtbn.github.io/weather-today/world-capitals/' + city.slug + '/';
  const description = 'حالة الطقس المباشرة والتوقعات الساعية واليومية في ' + name + '، عاصمة ' + country + '. درجات الحرارة والأمطار والرياح من Open-Meteo.';
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="${description}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <meta name="theme-color" content="#0c5b8c">
  <title>طقس ${name}، ${country} | Weather Today | الطقس اليوم</title>
  <link rel="canonical" href="${canonical}">
  <link rel="icon" href="../../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../../manifest.json">
  <link rel="stylesheet" href="../../assets/css/site.css">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:locale" content="ar">
  <meta property="og:title" content="طقس ${name}، ${country} | Weather Today">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${canonical}">
  ${image ? '<meta property="og:image" content="https://imadtbn.github.io' + image + '">' : ''}
  <meta name="twitter:card" content="summary_large_image">
  ${buildSeoJsonLd({
    name: 'طقس ' + name + '، ' + country + ' | Weather in ' + englishName,
    url: canonical,
    description: description + ' Weather in ' + englishName + ', ' + country + '.',
    keywords: ['طقس ' + name, 'الطقس في ' + name, 'weather in ' + englishName, 'météo ' + englishName, 'weather forecast ' + englishName, 'prévisions météo ' + englishName, 'طقس ' + country,
      ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.place_templates.capital.fr, { name_fr: englishName }),
      ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.place_templates.capital.en, { name_en: englishName })],
    entity: {
      name,
      alternateName: [englishName].filter(Boolean),
      containedInPlace: { '@type': 'Country', name: country },
      geo: { '@type': 'GeoCoordinates', latitude: city.latitude, longitude: city.longitude }
    },
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'عواصم العالم', url: SITE_URL + 'world-capitals/' },
      { name: 'طقس ' + name, url: canonical }
    ]
  })}
  <style>
    .capital-hero{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(220px,.65fr);gap:1.5rem;align-items:center}
    .capital-hero__photo{display:block;width:100%;height:100%;min-height:220px;max-height:320px;object-fit:cover;border-radius:1.25rem}
    @media(max-width:720px){.capital-hero{grid-template-columns:1fr}.capital-hero__photo{min-height:180px;max-height:220px}}
  </style>
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(2, 'world-capitals')}
  <main id="main" class="city-page capital-weather-page" data-city-type="capital" data-country="${country}" data-lat="${city.latitude}" data-lon="${city.longitude}" data-city="${name}" data-slug="${city.slug}" data-coastal="false">
    <section class="hero city-hero capital-hero">
      <div class="hero-copy">
        <span class="eyebrow"><span class="status-dot"></span> ${city.continentName || 'عواصم العالم'} · ${country}</span>
        <h1>طقس <em>${name}</em></h1>
        <p>تابع الطقس الحالي والتوقعات الجوية في ${name}، عاصمة ${country}، مع بيانات حية حسب الإحداثيات المحلية.</p>
        <div class="hero-actions">
          <a class="button button-secondary" href="../../world-capitals/">دليل عواصم العالم</a>
          <button class="button button-primary" id="favorite-toggle" type="button" aria-pressed="false"><i class="fa-solid fa-star" aria-hidden="true"></i><span>أضف للمفضلة</span></button>
        </div>
      </div>
      ${image ? '<picture><source type="image/webp" srcset="' + optimizedImagePath(image, 2) + '"><img class="capital-hero__photo" src="' + image + '" alt="صورة مدينة ' + name + '" loading="eager" fetchpriority="high" decoding="async"></picture>' : '<aside class="hero-note"><strong>' + name + '</strong><p>' + country + '</p></aside>'}
    </section>
    <section class="content-section weather-section">
      <div class="section-heading"><div><span class="eyebrow">01 — النشرة اللحظية</span><h2>حالة الطقس الآن في ${name}</h2></div><p id="weather-updated">المصدر: Open-Meteo · توقيت محلي</p></div>
      <div id="weather-status" class="weather-status" role="status" aria-live="polite">جارٍ جلب بيانات الطقس المحدثة…</div>
      <div id="weather-current" class="weather-current" hidden></div>
      <div class="weather-actions"><button id="weather-refresh" class="button button-secondary" type="button"><i class="fa-solid fa-rotate" aria-hidden="true"></i><span>تحديث القراءة</span></button><span id="weather-source" class="weather-source">المصدر: Open-Meteo Global API</span></div>
    </section>
    <section class="content-section"><div class="section-heading"><div><span class="eyebrow">02 — التوقعات الساعية</span><h2>الطقس خلال الساعات القادمة</h2></div><p>توقعات ساعية على مدار اليوم.</p></div><div id="weather-hourly" class="weather-hourly" aria-live="polite"></div></section>
    <section class="content-section"><div class="section-heading"><div><span class="eyebrow">03 — التوقعات الأسبوعية</span><h2>توقعات الأيام السبعة القادمة</h2></div><p>درجات الحرارة والتساقط وحركة الرياح.</p></div><div id="weather-daily" class="weather-daily"></div></section>
    <section class="content-section"><div class="section-heading"><div><span class="eyebrow">04 — التوصيات الذكية</span><h2>إرشادات الطقس في ${name}</h2></div><p>نصائح مبنية على قراءات الطقس الحالية.</p></div><div id="weather-insights" class="weather-insights"></div>
    
    <div id="weather-insights-plus" class="weather-insights"></div>
<script type="application/json" id="wt-city-meta">${JSON.stringify({ slug: city.slug, lat: city.latitude, lon: city.longitude, type: 'wilaya' })}</script>
<script type="module" src="../../assets/js/weather-insights-plus.js"></script>

    </section>
  </main>
  ${getFooter(2)}
  <script type="module" src="../../assets/js/site.js"></script>
  <script type="module" src="../../assets/js/pages.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
});
console.log('Generated ' + worldCapitals.length + ' independent world-capital weather pages.');


// 2. Generate directory pages
const directoryConfig = [
  {
    folder: 'wilayas',
    kind: 'wilayas',
    title: 'دليل ولايات الجزائر الـ 69 | Weather Today | الطقس اليوم',
    heading: 'ولايات الجزائر الـ 69',
    intro: 'استكشف حالة الطقس والتوقعات في كافة ولايات الجزائر الـ 69 بالبحث بالاسم العربي أو الفرنسي أو الإنجليزي أو رمز الولاية ومفتاح الهاتف.',
    subheading: 'فهرس ولايات الجزائر'
  },
  {
    folder: 'arab-capitals',
    kind: 'arab-capitals',
    title: 'طقس العواصم العربية | Weather Today | الطقس اليوم',
    heading: 'طقس العواصم العربية الـ 22',
    intro: 'رصد جوي دقيق لجميع عواصم الدول العربية مع درجات الحرارة اللحظية وتوقعات الأيام القادمة.',
    subheading: 'قائمة العواصم العربية'
  },
  {
    folder: 'world-capitals',
    kind: 'world-capitals',
    title: 'عواصم العالم حسب القارات | Weather Today | الطقس اليوم',
    heading: 'طقس عواصم العالم',
    intro: 'اكتشف حالة الطقس في عواصم القارات الخمس، مع صفحات مستقلة وبحث متعدد اللغات وبيانات جوية مرتبطة بالإحداثيات الجغرافية لكل عاصمة.',
    subheading: 'استكشف عواصم القارات الخمس'
  },
  {
    folder: 'world-search',
    kind: 'world-search',
    title: 'البحث العالمي عن الطقس | Weather Today | الطقس اليوم',
    heading: 'البحث العالمي عن مدن العالم',
    intro: 'ابحث عن أي مدينة أو ولاية في الجزائر والوطن العربي وجميع أنحاء العالم للحصول على تقرير طقس دقيق.',
    subheading: 'محرك البحث الجغرافي العالمي'
  },
  {
    folder: 'favorites',
    kind: 'favorites',
    title: 'المدن والولايات المفضلة | Weather Today | الطقس اليوم',
    heading: 'قائمتي المفضلة',
    intro: 'الوصول السريع إلى ولاياتك ومدنك المحفوظة لمتابعة مستمرة لطقسها اليومي.',
    subheading: 'ولاياتك المحفوظة'
  },
  {
    folder: 'alerts',
    kind: 'alerts',
    title: 'الإنذارات والتنبيهات الجوية | Weather Today | الطقس اليوم',
    heading: 'مركز الإنذارات والتنبيهات الجوية',
    intro: 'روابط وتحديثات النشرات الجوية الخاصة (BMS) ومستويات اليقظة الرسمية من الديوان الوطني للأرصاد الجوية ومراكز الرصد.',
    subheading: 'النشرات والإنذارات الرسمية'
  }
];

directoryConfig.forEach((cfg) => {
  const dirPath = path.join(rootDir, cfg.folder);
  fs.mkdirSync(dirPath, { recursive: true });

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="${cfg.intro}">
  <meta name="theme-color" content="#0c5b8c">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/${cfg.folder}/">
  ${buildSeoJsonLd({
    name: cfg.title,
    url: SITE_URL + cfg.folder + '/',
    description: cfg.intro,
    pageType: 'CollectionPage',
    keywords: cfg.kind === 'wilayas'
      ? ['طقس الولايات الجزائرية', 'weather Algeria cities', 'météo wilayas Algérie', 'طقس 69 ولاية']
      : cfg.kind === 'arab-capitals'
        ? ['طقس العواصم العربية', 'weather Arab capitals', 'météo capitales arabes']
        : cfg.kind === 'world-capitals'
          ? ['طقس عواصم العالم', 'world capitals weather', 'météo capitales du monde']
          : cfg.kind === 'favorites'
        ? ['المدن والولايات المفضلة', 'saved weather locations', 'villes météo favorites']
        : cfg.kind === 'alerts'
          ? ['الإنذارات الجوية', 'النشرات الجوية الخاصة', 'alertes météo', 'weather alerts', 'bulletin météorologique spécial']
          : ['بحث عن الطقس', 'global weather search', 'recherche météo mondiale'],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: cfg.heading, url: SITE_URL + cfg.folder + '/' }
    ]
  })}
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="${cfg.title}">
  <meta property="og:description" content="${cfg.intro}">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/${cfg.folder}/">
  <title>${cfg.title}</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/directory-parity.css">
</head>
<body data-page="${cfg.kind}">
  <a class="skip-link" href="#main-content">تجاوز إلى المحتوى</a>
  ${getHeader(1, cfg.kind)}
  <main id="main-content">
    <section class="hero">
      <div class="hero-copy">
        <span class="eyebrow"><span class="status-dot"></span> الطقس اليوم · دليل شامل</span>
        <h1>${cfg.heading}</h1>
        <p>${cfg.intro}</p>
      </div>
      <aside class="hero-note">
        <span class="note-kicker">نظام البحث المتقدم</span>
        <strong>متعدد اللغات</strong>
        <p>دعم البحث بالعربية، الفرنسية، الإنجليزية، والأرقام ورموز الهاتف.</p>
      </aside>
    </section>
    <section class="content-section">
      <div class="section-heading">
        <div><span class="eyebrow">01 — المحتوى</span><h2>${cfg.subheading}</h2></div>
        <p id="page-count" aria-live="polite"></p>
      </div>
      ${cfg.kind === 'world-search' ? `
      <form id="world-search-form" class="world-search-form" data-universal-search role="search" action="../world-search/" method="get">
        <label for="world-search-input">ابحث عن مدينة أو بلدة</label>
        <div class="world-search-input-row">
          <input id="world-search-input" type="search" name="q" placeholder="مثال: الجزائر، وهران، Paris، London…" autocomplete="off" inputmode="search" enterkeyhint="search" spellcheck="false" dir="auto" maxlength="80" aria-describedby="world-search-help">
          <button class="button button-primary" type="submit"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span>بحث</span></button>
        </div>
        <p id="world-search-help" class="world-search-help">اكتب الاسم بالعربية أو باللاتينية. يدعم البحث المدن والبلدات والدول والعواصم.</p>
      </form>` : `
      <div id="page-content" class="feature-grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))"></div>
      <div id="page-status" class="migration-notice" role="status" aria-live="polite" hidden></div>`}
    </section>
    <script type="application/json" id="city-data">${JSON.stringify(cities)}</script>
    <script type="application/json" id="capital-data">${JSON.stringify(capitals)}</script>
    ${cfg.kind === 'world-capitals' ? `<script type="application/json" id="world-capitals-data">${JSON.stringify(worldCapitals)}</script>` : ''}
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
  ${cfg.kind === 'world-search' ? '' : '<script type="module" src="../assets/js/directory-pages.js"></script>'}
  ${cfg.kind === 'world-search' ? '' : '<script type="module" src="../assets/js/directory-parity.js"></script>'}
</body>
</html>`;

  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
});

// 3. Generate Climate Observatory Page
{
  const dirPath = path.join(rootDir, 'climate-observatory');
  fs.mkdirSync(dirPath, { recursive: true });
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="المرصد المناخي الجزائري: السلاسل المناخية اليومية حسب الولاية اعتماداً على بيانات NASA POWER.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/climate-observatory/">
  ${buildSeoJsonLd({
    name: 'المرصد المناخي الجزائري | Weather Today',
    url: SITE_URL + 'climate-observatory/',
    description: 'استكشف السلاسل المناخية اليومية حسب الولاية، وقارن درجات الحرارة والأمطار اعتماداً على بيانات NASA POWER.',
    keywords: ["المرصد المناخي","المناخ في الجزائر","بيانات المناخ التاريخية","درجات الحرارة التاريخية","NASA POWER","observatoire climatique","données climatiques","climate data","historical weather","climate monitoring"],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'المرصد المناخي الجزائري | Weather Today', url: SITE_URL + 'climate-observatory/' }
    ]
  })}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ar_DZ">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="المرصد المناخي الجزائري | Weather Today">
  <meta property="og:description" content="استكشف السلاسل المناخية اليومية حسب الولاية، وقارن درجات الحرارة والأمطار اعتماداً على بيانات NASA POWER.">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/climate-observatory/">
  <meta property="og:image" content="https://imadtbn.github.io/weather-today/favicon.svg">
  <meta property="og:image:alt" content="Weather Today | الطقس اليوم">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="المرصد المناخي الجزائري | Weather Today">
  <meta name="twitter:description" content="السلاسل المناخية اليومية ومؤشرات الحرارة والأمطار حسب الولاية.">
  <title>المرصد المناخي الجزائري | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/climate.css">
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(1, 'climate')}
  <main id="main">
    <section class="climate-hero">
      <span class="eyebrow"><span class="status-dot"></span> الطقس اليوم · سجل المناخ</span>
      <h1 data-i18n="climate_title">المرصد المناخي الإقليمي</h1>
      <p>استكشف السلاسل المناخية اليومية حسب الولاية، وقارن درجات الحرارة والأمطار اعتماداً على بيانات NASA POWER الموثقة.</p>
    </section>
    <section class="content-section climate-content">
      <div class="climate-toolbar">
        <label>الولاية<select id="climate-city" aria-label="اختر الولاية"></select></label>
        <label>الفترة<select id="climate-period"><option value="90">آخر 90 يوماً</option><option value="365">آخر 365 يوماً</option></select></label>
        <button class="button button-secondary" id="climate-refresh" type="button" data-i18n="refresh">تحديث البيانات</button>
      </div>
      <p id="climate-status" class="climate-status" role="status" aria-live="polite">جارٍ تحميل السجل المناخي…</p>
      <div id="climate-results" hidden>
        <div class="section-heading">
          <div><span class="eyebrow">01 — ملخص الفترة</span><h2 id="climate-heading">المؤشرات المناخية</h2></div>
          <p id="climate-count"></p>
        </div>
        <div class="climate-stat-grid">
          <article><small>متوسط الحرارة</small><strong id="climate-average">—</strong></article>
          <article><small>مجموع الأمطار</small><strong id="climate-rain">—</strong></article>
          <article><small>أيام الصقيع (≤ 0°)</small><strong id="climate-frost">—</strong></article>
          <article><small>أيام الحرارة (≥ 35°)</small><strong id="climate-hot">—</strong></article>
        </div>
        <div class="section-heading chart-heading"><div><span class="eyebrow">02 — تطور الحرارة</span><h2>الحرارة العظمى والصغرى</h2></div></div>
        <div class="climate-chart" id="temperature-chart" role="img" aria-label="منحنى درجات الحرارة العظمى والصغرى"></div>
        <div class="section-heading chart-heading"><div><span class="eyebrow">03 — التساقطات</span><h2>الأمطار اليومية</h2></div></div>
        <div class="climate-chart climate-chart--rain" id="rain-chart" role="img" aria-label="منحنى الأمطار اليومية"></div>
      </div>
      <p class="climate-attribution">المصدر: NASA POWER بيانات يومية مشتقة من نماذج وأقمار صناعية متقدمة.</p>
    </section>
    <script type="application/json" id="city-data">${JSON.stringify(cities)}</script>
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
  <script type="module" src="../assets/js/climate.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
}

// 4. Generate Agriculture Weather Page
{
  const dirPath = path.join(rootDir, 'agriculture-weather');
  fs.mkdirSync(dirPath, { recursive: true });
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="مؤشرات الطقس الزراعي حسب الولاية: الأمطار المتراكمة، الوحدات الحرارية GDD، أيام الصقيع والحرارة.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/agriculture-weather/">
  ${buildSeoJsonLd({
    name: 'الطقس الزراعي والمؤشرات الزراعية | Weather Today',
    url: SITE_URL + 'agriculture-weather/',
    description: 'تابع الأمطار المتراكمة والوحدات الحرارية GDD وأيام الصقيع والحرارة حسب الولاية لدعم القرارات الزراعية.',
    keywords: ["الطقس الزراعي","الأرصاد الزراعية","الأمطار المتراكمة","الوحدات الحرارية GDD","مؤشرات الجفاف","météo agricole","agrométéorologie","agricultural weather","growing degree days","GDD forecast"],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'الطقس الزراعي والمؤشرات الزراعية | Weather Today', url: SITE_URL + 'agriculture-weather/' }
    ]
  })}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ar_DZ">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="الطقس الزراعي والمؤشرات الزراعية | Weather Today">
  <meta property="og:description" content="تابع الأمطار المتراكمة والوحدات الحرارية GDD وأيام الصقيع والحرارة حسب الولاية لدعم القرارات الزراعية.">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/agriculture-weather/">
  <meta property="og:image" content="https://imadtbn.github.io/weather-today/favicon.svg">
  <meta property="og:image:alt" content="Weather Today | الطقس اليوم">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="الطقس الزراعي | Weather Today">
  <meta name="twitter:description" content="مؤشرات الأمطار والحرارة والصقيع والوحدات الحرارية حسب الولاية.">
  <title>الطقس الزراعي | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/climate.css">
  <link rel="stylesheet" href="../assets/css/agriculture-weather.css">
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(1, 'agri')}
  <main id="main">
    <section class="climate-hero">
      <span class="eyebrow"><span class="status-dot"></span> الطقس اليوم · المناخ والزراعة</span>
      <h1>مؤشرات الطقس الزراعي</h1>
      <p>تابع الحرارة المتراكمة والأمطار وأيام الصقيع والحرارة حسب الولاية لمساعدة المزارعين والمهندسين الزراعيين.</p>
    </section>
    <section class="content-section climate-content agriculture-content">
      <div class="climate-toolbar">
        <label>موقع المتابعة<select id="agri-city" aria-label="اختر الولاية"></select></label>
        <label>الفترة<select id="agri-period"><option value="30">آخر 30 يوماً</option><option value="90">آخر 90 يوماً</option></select></label>
        <label>درجة الأساس لـ GDD<select id="agri-base"><option value="5">5°م</option><option value="10" selected>10°م</option><option value="15">15°م</option></select></label>
        <button class="button button-secondary" id="agri-refresh" type="button" data-i18n="refresh">تحديث البيانات</button>
      </div>
      <p id="agri-status" class="climate-status" role="status" aria-live="polite">جارٍ حساب المؤشرات الزراعية…</p>
      <div id="agri-results" hidden>
        <div class="section-heading"><div><span class="eyebrow">01 — لوحة المتابعة</span><h2 id="agri-heading">المؤشرات الجوية</h2></div><p id="agri-period-label"></p></div>
        <div class="climate-stat-grid agriculture-stat-grid">
          <article><small>الوحدات الحرارية المتراكمة GDD</small><strong id="agri-gdd">—</strong></article>
          <article><small>الأمطار المتراكمة</small><strong id="agri-rain">—</strong></article>
          <article><small>أيام الصقيع (الصغرى ≤ 0°)</small><strong id="agri-frost">—</strong></article>
          <article><small>أيام الحرارة (العظمى ≥ 35°)</small><strong id="agri-heat">—</strong></article>
          <article><small>أيام أمطار ≥ 5 مم</small><strong id="agri-rainy">—</strong></article>
        </div>
      </div>
      <p class="climate-attribution">المصدر: NASA POWER بيانات مناخية شبكية موثوقة.</p>
    </section>
    <script type="application/json" id="city-data">${JSON.stringify(cities)}</script>
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
  <script type="module" src="../assets/js/agriculture-weather.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
}

// 5. Generate Map / Navigation Center Page
{
  const dirPath = path.join(rootDir, 'map');
  fs.mkdirSync(dirPath, { recursive: true });
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="خريطة الطقس التفاعلية للولايات الجزائرية والعواصم العربية والعالمية، مع طبقات الأمطار ودرجات الحرارة والرياح ومواقع المدن.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/map/">
  ${buildSeoJsonLd({
    name: 'خريطة الطقس التفاعلية | Weather Today',
    url: SITE_URL + 'map/',
    description: 'خريطة الطقس التفاعلية للولايات الجزائرية والعواصم العربية والعالمية مع طبقات الأمطار والحرارة والرياح.',
    keywords: ['خريطة الطقس', 'خريطة الأمطار', 'خريطة درجات الحرارة', 'خريطة الرياح', 'carte météo', 'carte des précipitations', 'weather map', 'rain radar map', 'temperature map', 'wind map'],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'خريطة الطقس', url: SITE_URL + 'map/' }
    ]
  })}
  <title>خريطة الطقس ومركز الملاحة | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/map.css">
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(1, 'map')}
  <main id="main">
    <section class="map-hero">
      <span class="eyebrow"><span class="status-dot"></span> الطقس اليوم · مركز الملاحة والخرائط</span>
      <h1 data-i18n="nav_map">خريطة الطقس ومركز الملاحة</h1>
      <p>استعرض خريطة الولايات الـ 69 والعواصم العربية مع إمكانية التنقل السريع وعرض النشرة الجوية لأي موقع.</p>
    </section>
    <div class="map-frame-wrap">
      <div id="map" class="map-canvas" role="region" aria-label="خريطة الطقس"></div>
      <div class="map-controls">
        <button id="map-locate" class="button button-primary" type="button">موقعي الحالي</button>
        <button id="map-reset" class="button button-secondary" type="button">الجزائر كاملة</button>
      </div>
    </div>
    <div class="map-footer">
      <span id="map-count">69 ولاية جزائرية · 22 عاصمة عربية</span>
      <span>خرائط الأساس: OpenStreetMap · الطقس: Open-Meteo</span>
    </div>
    <script type="application/json" id="city-data">${JSON.stringify(cities)}</script>
    <script type="application/json" id="capital-data">${JSON.stringify(capitals)}</script>
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
  <script type="module" src="../assets/js/map.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
}

// 6. Generate Marine Weather Page
{
  const dirPath = path.join(rootDir, 'marine');
  fs.mkdirSync(dirPath, { recursive: true });
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="النشرة البحرية وحالة السواحل الجزائرية والبحر الأبيض المتوسط: ارتفاع الأمواج، الرياح البحرية، ودرجات حرارة المياه.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/marine/">
  ${buildSeoJsonLd({
    name: 'الطقس البحري وحالة السواحل الجزائرية | Weather Today',
    url: SITE_URL + 'marine/',
    description: 'تابع حالة البحر الأبيض المتوسط والسواحل الجزائرية وارتفاع الأمواج واتجاهها والرياح البحرية.',
    keywords: ["الطقس البحري","حالة البحر","حالة السواحل الجزائرية","ارتفاع الأمواج","الرياح البحرية","météo marine","état de la mer","marine weather","sea conditions","wave height forecast"],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'الطقس البحري وحالة السواحل الجزائرية | Weather Today', url: SITE_URL + 'marine/' }
    ]
  })}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ar_DZ">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="الطقس البحري وحالة السواحل الجزائرية | Weather Today">
  <meta property="og:description" content="تابع حالة البحر الأبيض المتوسط والسواحل الجزائرية، وارتفاع الأمواج واتجاهها والرياح البحرية.">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/marine/">
  <meta property="og:image" content="https://imadtbn.github.io/weather-today/favicon.svg">
  <meta property="og:image:alt" content="Weather Today | الطقس اليوم">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="الطقس البحري وحالة السواحل | Weather Today">
  <meta name="twitter:description" content="النشرة البحرية وبيانات الأمواج والرياح على السواحل الجزائرية.">
  <title>الطقس البحري والسواحل | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/home-parity.css">
  <link rel="stylesheet" href="../assets/css/directory-parity.css">
</head>
<body class="marine-page">
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(1, 'marine')}
  <main id="main">
    <section class="hero marine-hero">
      <div class="hero-copy">
        <span class="eyebrow"><span class="status-dot"></span> السواحل والملاحة البحرية</span>
        <h1 data-i18n="marine_title">النشرة البحرية وحالة الأمواج</h1>
        <p>متابعة خاصة للمدن الساحلية الجزائرية الـ 11 والشريط الساحلي على البحر الأبيض المتوسط: ارتفاع الأمواج، اتجاهها، وفتراتها.</p>
      </div>
    </section>
    <section class="content-section directory-page-content">
      <div class="section-heading">
        <div><span class="eyebrow">المدن الساحلية</span><h2>اختر مدينة ساحلية</h2></div>
        <p>11 ولاية ساحلية جزائرية مجهزة بقراءات بحرية متخصصة</p>
      </div>
      <p class="marine-directory-count">${cities.filter(c => c.coastal).length} ولاية ساحلية جزائرية</p>
      <div class="directory-grid--visual-parity" id="marine-city-grid">
        ${cities.filter(c => c.coastal).map(c => `
          <a class="directory-card directory-card--unified" href="../weather/${c.slug}/" aria-label="عرض النشرة البحرية والطقس في ${c.name}">
            <span class="directory-card__media">
              <picture><source type="image/webp" srcset="${optimizedImagePath(c.countryImages, 1)}"><img class="directory-card__photo" src="${c.countryImages || ''}" alt="صورة ساحل ${c.name} في الجزائر" loading="lazy" decoding="async"></picture>
            </span>
            <span class="directory-card__body">
              <span class="directory-card__meta">ولاية ${c.code} · ${c.region}</span>
              <strong class="directory-card__title">ساحل ${c.name}</strong>
              <span class="directory-card__phone marine-phone-code" dir="rtl">دليل الهاتف: ${c.phone_code || 'غير متاح'}</span>
              <span class="directory-card__action">عرض النشرة البحرية</span>
            </span>
          </a>
        `).join('')}
      </div>
    </section>
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
}

// 7. Generate Global Weather View Page
{
  const dirPath = path.join(rootDir, 'global-weather');
  fs.mkdirSync(dirPath, { recursive: true });
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="قراءة الطقس العالمي والتوقعات لأي موقع حول العالم عبر Open-Meteo API.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/global-weather/">
  ${buildSeoJsonLd({
    name: 'الطقس العالمي | Weather Today | الطقس اليوم',
    url: SITE_URL + 'global-weather/',
    description: 'احصل على حالة الطقس الحالية والتوقعات الجوية لأي موقع حول العالم اعتماداً على الإحداثيات الجغرافية وبيانات Open-Meteo.',
    keywords: ["الطقس العالمي","طقس حول العالم","حالة الطقس حسب الموقع","توقعات الطقس العالمية","météo mondiale","prévisions mondiales","global weather","weather by location","worldwide forecast"],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'الطقس العالمي | Weather Today | الطقس اليوم', url: SITE_URL + 'global-weather/' }
    ]
  })}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ar_DZ">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="الطقس العالمي | Weather Today | الطقس اليوم">
  <meta property="og:description" content="احصل على حالة الطقس الحالية والتوقعات الجوية لأي موقع حول العالم اعتماداً على الإحداثيات الجغرافية وبيانات Open-Meteo.">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/global-weather/">
  <meta property="og:image" content="https://imadtbn.github.io/weather-today/favicon.svg">
  <meta property="og:image:alt" content="Weather Today | الطقس اليوم">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="الطقس العالمي | Weather Today">
  <meta name="twitter:description" content="توقعات الطقس العالمية حسب الموقع الجغرافي.">
  <title>الطقس العالمي | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/home-parity.css">
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(1, 'search')}
  <main id="main">
    <section class="hero">
      <div class="hero-copy">
        <span class="eyebrow"><span class="status-dot"></span> قراءة جوية عالمية</span>
        <h1 id="global-title">الطقس في الموقع المختار</h1>
        <p id="global-coordinates">قراءة دقيقة حسب الإحداثيات الجغرافية عبر Open-Meteo.</p>
      </div>
    </section>
    <section class="content-section">
      <div class="weather-actions"><button id="global-favorite-toggle" class="button button-primary" type="button" aria-pressed="false" disabled>☆ أضف إلى المفضلة</button></div>
      <div id="global-status" class="weather-status" role="status" aria-live="polite">جارٍ جلب القراءة العالمية…</div>
      <div id="global-current" class="weather-current" hidden></div>
      <div id="global-days" class="daily-list" style="margin-top:2rem;"></div>
      <div style="margin-top:2rem;">
        <a class="button button-secondary" href="../world-search/">العودة للبحث العالمي</a>
      </div>
    </section>
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
  <script type="module" src="../assets/js/global-weather.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
}

// 8. Generate Homepage index.html
{
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="Weather Today | الطقس اليوم: حالة الطقس الآن والتوقعات اليومية والساعية والأسبوعية للمدن حول العالم، مع تغطية 69 ولاية جزائرية و22 عاصمة عربية و195 عاصمة عالمية. Météo et weather forecast للمدن حول العالم.">
  <meta name="theme-color" content="#0c5b8c">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/">
  ${buildSeoJsonLd({
    name: 'Weather Today | الطقس اليوم - حالة الطقس وتوقعات الطقس العالمية',
    url: SITE_URL,
    description: 'حالة الطقس الحالية والتوقعات الساعية واليومية لمدة 7 أيام في الجزائر والعواصم العربية والعالمية.',
    keywords: ['طقس الولايات الجزائرية', 'طقس العواصم العربية', 'طقس عواصم العالم', 'météo Algérie', 'prévisions météo par ville', 'weather in Algeria', 'world capitals weather'],
    breadcrumbs: [{ name: 'الرئيسية', url: SITE_URL }]
  })}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="Weather Today | الطقس اليوم - توقعات الطقس العالمية">
  <meta property="og:description" content="حالة الطقس الآن والتوقعات اليومية والساعية والأسبوعية للمدن حول العالم.">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/">
  <title>Weather Today | الطقس اليوم - توقعات الطقس العالمية</title>
  <link rel="icon" href="./favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="./manifest.json">
  <link rel="stylesheet" href="./assets/css/site.css">
  <link rel="stylesheet" href="./assets/css/home-parity.css">
  <link rel="stylesheet" href="./assets/css/directory-parity.css">
</head>
<body data-page="home">
  <a class="skip-link" href="#main-content">تجاوز إلى المحتوى</a>
  ${getHeader(0, 'home')}
  <main id="main-content">
    <section class="hero hero--home">
      <div class="hero-copy">
        <span class="eyebrow"><span class="status-dot"></span> Weather Today | الطقس اليوم</span>
        <h1>الطقس حولك،<br><em>أينما كنت.</em></h1>
        <p>تابع حالة الطقس الحالية والتوقعات الساعية والأسبوعية لمدينتك حول العالم، مع تحديد موقعك عبر GPS وتغطية 69 ولاية جزائرية و22 عاصمة عربية و195 عاصمة عالمية. Météo et weather forecast للمدن حول العالم.</p>
        <div class="hero-actions">
          <a class="button button-primary" href="./wilayas/" data-i18n="explore_wilayas">استكشف الولايات الـ 69 <span aria-hidden="true">←</span></a>
          <a class="button button-secondary" href="./world-search/" <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span data-i18n="nav_world_search">بحث عالمي</span></a>
          <button class="button button-secondary" type="button" data-action="install" data-i18n="install">تثبيت التطبيق</button>
        </div>
      </div>
      <aside class="hero-note" id="city-picker">
        <span class="note-kicker">البحث والوصول السريع</span>
        <label for="hero-global-city-search" style="display:block;margin-bottom:0.5rem;font-weight:bold;">ابحث عن أي مدينة أو ولاية:</label>
        <input id="hero-global-city-search" type="search" placeholder="مثال: وهران، الجزائر، القاهرة، Paris..." autocomplete="off" class="directory-search-input">
        <div id="city-search-results" class="city-search-panel" hidden></div>
        <div class="note-divider"></div>
        <button id="location-quick" class="button button-secondary" type="button" style="width:100%;"><i class="fa-solid fa-location-crosshairs" aria-hidden="true"></i><span>استخدم موقعي الحالي</span></button>
        <div id="location-prompt" class="location-prompt" hidden><span class="location-prompt__icon" aria-hidden="true">⌖</span><div><strong>طقس منطقتك بدقة</strong><p>اسمح باستخدام موقعك لعرض حالة الطقس وفق إحداثياتك الحالية.</p></div></div>
        <p id="location-feedback" class="location-feedback" role="status" aria-live="polite"></p>
        <p id="location-error" class="location-error" hidden></p>
      </aside>
    </section>

    <!-- Active Weather Card on Homepage -->
    <section class="content-section" id="active-weather-section">
      <div class="section-heading">
        <div><span class="eyebrow">القراءة الحالية</span><h2 id="active-city-title">الجزائر العاصمة</h2><span id="current-city-label" class="sr-only">النشرة الحالية: الجزائر العاصمة</span></div>
        <div class="active-card-actions">
          <button id="weather-refresh" class="button button-secondary" type="button" data-i18n="refresh">↻ تحديث</button>
          <button id="favorite-toggle" class="button button-primary" type="button" aria-pressed="false" data-i18n="add_favorite">☆ أضف للمفضلة</button>
        </div>
      </div>
      <div id="weather-status" class="weather-status" role="status" aria-live="polite">جارٍ جلب قراءة الطقس…</div>
      <div class="now-grid" id="now-grid" hidden>
        <article class="current-card" id="current-card"></article>
        <aside class="decision-panel">
          <span class="eyebrow">إرشادات اليوم</span>
          <h3 id="weather-advice"></h3>
          <div class="decision-points" id="weather-summary"></div>
        </aside>
      </div>

      <!-- Outlook Section -->
      <div class="dashboard-shell forecast-section" id="outlook" hidden style="margin-top:2rem;">
        <div class="section-intro"><span>02 — الساعات القادمة</span><h2 data-i18n="hourly_forecast">الساعات القادمة</h2></div>
        <div class="hourly-rail observation-rail" id="hourly-list"></div>
        <div class="section-intro" style="margin-top:2rem;"><span>03 — نظرة أسبوعية</span><h2 data-i18n="daily_forecast">سبعة أيام قادمة</h2></div>
        <div class="daily-list" id="daily-list"></div>
      </div>

      <section class="dashboard-shell insights-shell" id="insights" hidden style="margin-top:2rem;">
        <div class="section-intro"><span>04 — قراءة أوسع</span><h2>نصائح ومؤشرات الطقس</h2></div>
        <div class="insight-grid" id="insight-grid"></div>
      </section>

      <!-- Marine Section -->
      <div class="dashboard-shell marine-section" id="marine" style="margin-top:2rem;">
        <div class="marine-copy"><span class="eyebrow">حالة البحر</span><h2 id="marine-title">النشرة البحرية</h2><p id="marine-copy"></p></div>
        <div class="marine-metrics" id="marine-metrics"></div>
      </div>
    </section>

    <!-- Algerian 69 Wilayas Grid Section -->
    <section class="content-section" id="wilayas-section">
      <div class="section-heading">
        <div><span class="eyebrow">دليل الولايات</span><h2 data-i18n="algeria_wilayas">ولايات الجزائر الـ 69</h2></div>
        <p id="result-count">69 ولاية</p>
      </div>
      <div class="city-index-toolbar city-index-toolbar--home">
        <label for="wilaya-search">ابحث بالاسم العربي، الفرنسي، الإنجليزي، أو رمز الولاية:</label>
        <input id="wilaya-search" class="wilaya-search" type="search" placeholder="مثال: وهران، Oran، 31، 041" autocomplete="off">
      </div>
      <div class="directory-grid directory-grid--visual-parity home-city-preview" id="wilaya-grid"></div>
      <div class="home-section-actions">
        <a class="button button-primary home-more-button" href="./wilayas/">عرض المزيد من الولايات</a>
      </div>
    </section>

    <!-- Arab Capitals Section -->
    <section class="content-section">
      <div class="section-heading">
        <div><span class="eyebrow">الوطن العربي</span><h2 data-i18n="nav_capitals">العواصم العربية</h2></div>
        <p>22 عاصمة عربية بتغطية مباشرة</p>
      </div>
      <div class="directory-grid directory-grid--visual-parity home-city-preview home-capitals-preview" id="arab-capitals-grid"></div>
      <div class="home-section-actions">
        <a class="button button-primary home-more-button" href="./arab-capitals/">عرض المزيد من العواصم العربية</a>
      </div>
    </section>

    <!-- World Capitals by Continent -->
    <section class="content-section world-capitals-preview" aria-labelledby="world-capitals-heading">
      <div class="section-heading">
        <div><span class="eyebrow">استكشف العالم</span><h2 id="world-capitals-heading">عواصم العالم</h2></div>
        <p>${worldCapitals.length} عاصمة من القارات الخمس</p>
      </div>
      <div class="feature-grid world-capitals-continent-grid home-world-preview">
        ${[
          ['africa','إفريقيا','🌍'],['europe','أوروبا','🏛️'],['america','الأمريكتان','🌎'],['asia','آسيا','🌏'],['oceania','أوقيانوسيا','🌊']
        ].map(([key,label,icon]) => `<a class="feature-card" href="./world-capitals/?continent=${key}"><span class="feature-index">${icon}</span><h3>عواصم ${label}</h3><p>${worldCapitals.filter(city => city.continent === key).length} عاصمة · بيانات طقس مباشرة</p><span>استكشف القارة ←</span></a>`).join('')}
      </div>
      <div class="home-section-actions"><a class="button button-primary home-more-button" href="./world-capitals/">عرض المزيد من عواصم العالم</a></div>
    </section>
  </main>

  <script type="application/json" id="city-data">${JSON.stringify(cities)}</script>
  <script type="application/json" id="capital-data">${JSON.stringify(capitals)}</script>
  <script type="application/json" id="world-capitals-data">${JSON.stringify(worldCapitals)}</script>

  <!-- Share Dialog Modal -->
  <dialog id="share-dialog" class="share-dialog" aria-labelledby="share-title" aria-describedby="share-description">
    <div class="share-dialog__content">
      <h3 id="share-title">مشاركة حالة الطقس</h3>
      <p id="share-description">تتضمن البطاقة الحرارة والحالة ووقت القراءة، مع رابط مباشر للمدينة.</p>
      <div id="share-preview" class="share-preview"></div>
      <div class="share-actions">
        <button id="share-copy" class="button button-secondary" type="button">نسخ الرابط</button>
        <button id="share-native" class="button button-primary" type="button">مشاركة مباشرة</button>
        <button id="share-image" class="button button-secondary" type="button">تحميل صورة</button>
        <button id="share-close" class="button button-secondary" type="button">إغلاق</button>
      </div>
      <p id="share-status" class="share-status"></p>
    </div>
  </dialog>

  ${getFooter(0)}
  <script type="module" src="./assets/js/site.js"></script>
  <script type="module" src="./assets/js/home-parity.js"></script>
  <script type="module" src="./assets/js/home-visual-parity.js"></script>
  <script type="module" src="./assets/js/home-directory-preview.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(rootDir, 'index.html'), html, 'utf8');
}


// Generate the interactive map page from the same source used by the homepage.
{
  const mapHtml = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="خريطة الطقس التفاعلية للولايات الجزائرية والعواصم العربية والعالمية مع طبقات الأمطار ودرجات الحرارة والرياح.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/map/">
  ${buildSeoJsonLd({
    name: 'خريطة الطقس التفاعلية | Weather Today',
    url: SITE_URL + 'map/',
    description: 'خريطة الطقس التفاعلية للولايات الجزائرية والعواصم العربية والعالمية مع طبقات الأمطار والحرارة والرياح.',
    keywords: ['خريطة الطقس', 'خريطة الأمطار', 'خريطة درجات الحرارة', 'خريطة الرياح', 'carte météo', 'carte des précipitations', 'weather map', 'rain radar map', 'temperature map', 'wind map'],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'خريطة الطقس', url: SITE_URL + 'map/' }
    ]
  })}
  <meta name="theme-color" content="#0c5b8c">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/map/">
  <title>خريطة الطقس التفاعلية | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/map.css">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(1, 'map')}
  <main id="main" class="map-page">
    <section class="map-hero map-page-hero">
      <span class="eyebrow"><span class="status-dot"></span> الطقس اليوم · مركز الخرائط</span>
      <h1>خريطة الطقس التفاعلية</h1>
      <p>استكشف مواقع الولايات الجزائرية والعواصم العربية، وافتح قراءة الطقس لكل موقع مباشرة من الخريطة.</p>
    </section>
    <section class="map-panel" aria-label="خريطة الطقس">
      <div class="map-toolbar">
        <div class="map-toolbar-title"><strong>الخريطة الجوية</strong><small id="map-status" role="status" aria-live="polite">جارٍ تهيئة الخريطة…</small></div>
        <div class="map-layers" aria-label="طبقات الطقس">
          <button type="button" data-layer="base" aria-pressed="false">الخريطة الأساسية</button>
          <button type="button" data-layer="precip" aria-pressed="false">الأمطار</button>
          <button type="button" data-layer="tmp2m" aria-pressed="false">الحرارة</button>
          <button type="button" data-layer="wind" aria-pressed="false">الرياح</button>
          <button type="button" data-layer="pressure" aria-pressed="false">الضغط</button>
        </div>
      </div>
      <div id="atlas-map" class="atlas-map" role="region" aria-label="خريطة تفاعلية للولايات والعواصم"></div>
      <div class="map-footer"><strong id="map-count">69 ولاية · 22 عاصمة عربية</strong><span>OpenStreetMap · Open-Meteo</span></div>
    </section>
    <aside class="map-disclaimer"><strong>ملاحظة:</strong> العلامات تعرض مواقع المدن والولايات، أما طبقات الطقس فتُحمّل من مزود الخرائط عند توفرها. لا تُعد هذه الخريطة بديلاً عن الإنذارات الرسمية.</aside>
    <script type="application/json" id="city-data">${JSON.stringify(cities)}</script>
    <script type="application/json" id="capital-data">${JSON.stringify(capitals)}</script>
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
  <script type="module" src="../assets/js/map.js"></script>
</body>
</html>`;
  fs.mkdirSync(path.join(rootDir, 'map'), { recursive: true });
  fs.writeFileSync(path.join(rootDir, 'map', 'index.html'), mapHtml, 'utf8');
}

console.log('Build completed successfully!');

// Generate a canonical sitemap and an unrestricted robots.txt for GitHub Pages.
{
  const siteBase = 'https://imadtbn.github.io/weather-today';
  const staticRoutes = [
    '/',
    '/wilayas/',
    '/arab-capitals/',
    '/world-capitals/',
    '/world-search/',
    '/map/',
    '/climate-observatory/',
    '/agriculture-weather/',
    '/alerts/',
    '/favorites/',
    '/marine/',
    '/global-weather/'
  ];

  // Individual Algerian wilaya pages are statically generated at /weather/{slug}/.
  // Every world capital has an independent crawlable weather page under /world-capitals/{slug}/.
  if (cities.length !== 69) {
    throw new Error('Sitemap expects 69 Algerian wilayas; found ' + cities.length);
  }
  if (capitals.length !== 22) {
    throw new Error('Sitemap expects 22 Arab capitals; found ' + capitals.length);
  }

  const routes = [...new Set([
    ...staticRoutes,
    ...cities.map(city => '/weather/' + city.slug + '/'),
    ...worldCapitals.map(city => '/world-capitals/' + city.slug + '/')
  ])];
  const today = new Date().toISOString().slice(0, 10);
  const escapeXml = value => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

  const entries = routes.map(route =>
    '  <url>\n    <loc>' + escapeXml(siteBase + route) + '</loc>\n' +
    '    <lastmod>' + today + '</lastmod>\n  </url>'
  ).join('\n');

  const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries + '\n</urlset>\n';

  fs.writeFileSync(path.join(rootDir, 'sitemap.xml'), sitemap, 'utf8');
  fs.writeFileSync(
    path.join(rootDir, 'robots.txt'),
    '# Allow all compliant search-engine crawlers to access the public site.\n' +
    'User-agent: *\n' +
    'Allow: /\n\n' +
    'Sitemap: ' + siteBase + '/sitemap.xml\n',
    'utf8'
  );
  console.log('Generated sitemap with ' + routes.length + ' canonical URLs: ' + cities.length +
    ' wilaya pages and ' + worldCapitals.length + ' independent world-capital pages.');
}


/* Weather Today AdSense integration: applied to every generated HTML page. */
{
  const htmlFiles = [];
  function collectHtml(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) collectHtml(fullPath);
      else if (entry.isFile() && entry.name.endsWith('.html') &&
               !entry.name.endsWith('.template.html') &&
               !entry.name.startsWith('google')) htmlFiles.push(fullPath);
    }
  }

  collectHtml(rootDir);
  let updated = 0;
  for (const filePath of htmlFiles) {
    let html = fs.readFileSync(filePath, 'utf8');
    const depth = path.relative(rootDir, path.dirname(filePath))
      .split(path.sep).filter(Boolean).length;
    const rel = depth ? '../'.repeat(depth) : './';
    const cssHref = rel + 'assets/css/adsense.css';
    const refreshCssHref = rel + 'assets/css/refresh.css';
    const jsSrc = rel + 'assets/js/adsense.js';
    let changed = false;
    const profiledHtml = applySeoKeywordProfile(html, path.relative(rootDir, filePath));
    if (profiledHtml !== html) {
      html = profiledHtml;
      changed = true;
    }

    // Google Search Console ownership verification and Google Tag Manager.
    const headAtForTracking = html.toLowerCase().indexOf('</head>');
    if (headAtForTracking >= 0) {
      let trackingMarkup = '';
      if (!html.includes('google-site-verification')) {
        trackingMarkup += '  <meta name="google-site-verification" content="f5Xi4oFx0v5dN6iPZd9qCw-7vnc3vIbAeYF9jr4vwVM">\n';
      }
      if (!html.includes('GTM-NR5JGQ36')) {
        trackingMarkup += '  <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-NR5JGQ36"></script>\n' +
          '  <script>\n' +
          '    window.dataLayer = window.dataLayer || [];\n' +
          '    function gtag(){dataLayer.push(arguments); }\n' +
          "    gtag('js', new Date());\n" +
          '  </script>\n';
      }
      if (trackingMarkup) {
        html = html.slice(0, headAtForTracking) + trackingMarkup + html.slice(headAtForTracking);
        changed = true;
      }
    }

    const headAt = html.toLowerCase().indexOf('</head>');
    if (!html.includes('adsense.css') && headAt >= 0) {
      html = html.slice(0, headAt) +
        '  <link rel="stylesheet" href="' + cssHref + '">' + '\n' +
        html.slice(headAt);
      changed = true;
    }

    // Apply the shared visual system after page-specific styles on every route.
    const refreshHeadAt = html.toLowerCase().indexOf('</head>');
    if (!html.includes('assets/css/refresh.css') && refreshHeadAt >= 0) {
      html = html.slice(0, refreshHeadAt) +
        '  <link rel="stylesheet" href="' + refreshCssHref + '">' + '\n' +
        html.slice(refreshHeadAt);
      changed = true;
    }

    // Warm up third-party origins without making their scripts blocking.
    if (!html.includes('rel="preconnect" href="https://www.googletagmanager.com"')) {
      const preconnect = '  <link rel="preconnect" href="https://www.googletagmanager.com">\n' +
        '  <link rel="preconnect" href="https://pagead2.googlesyndication.com">\n';
      const headStart = html.toLowerCase().indexOf('<head>');
      if (headStart >= 0) {
        const insertAt = headStart + '<head>'.length;
        html = html.slice(0, insertAt) + '\n' + preconnect + html.slice(insertAt);
        changed = true;
      }
    }

    // Add a consistent SEO baseline when a route template omitted share metadata.
    const seoHeadEnd = html.toLowerCase().indexOf('</head>');
    if (seoHeadEnd >= 0) {
      let seoMarkup = '';
      if (!html.includes('name="keywords"')) {
        seoMarkup += '  <meta name="keywords" content="الطقس اليوم, توقعات الطقس, حالة الطقس الآن, درجات الحرارة, الطقس في الجزائر, weather forecast, météo">\n';
      }
      const isPhotoOptionalCapital = filePath.includes(path.join('world-capitals', path.sep)) && !html.includes('class="capital-hero__photo"');
      if (!html.includes('property="og:image"') && !isPhotoOptionalCapital) {
        seoMarkup += '  <meta property="og:image" content="' + SITE_URL + 'assets/icon.svg">\n' +
          '  <meta property="og:image:alt" content="Weather Today — الطقس اليوم">\n';
      }
      if (!html.includes('name="twitter:title"')) {
        const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
        const descriptionMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
        seoMarkup += '  <meta name="twitter:title" content="' + (titleMatch ? titleMatch[1].replace(/"/g, '&quot;') : 'Weather Today | الطقس اليوم') + '">\n' +
          '  <meta name="twitter:description" content="' + (descriptionMatch ? descriptionMatch[1].replace(/"/g, '&quot;') : 'توقعات الطقس الحالية والساعية والأسبوعية للمدن حول العالم.') + '">\n';
      }
      if (seoMarkup) {
        html = html.slice(0, seoHeadEnd) + seoMarkup + html.slice(seoHeadEnd);
        changed = true;
      }
    }

    if (!html.includes('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js')) {
      const at = html.toLowerCase().indexOf('</head>');
      if (at >= 0) {
        html = html.slice(0, at) +
          '  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5656416032906373" crossorigin="anonymous"></script>' + '\n' +
          html.slice(at);
        changed = true;
      }
    }

    if (filePath === path.join(rootDir, 'index.html') && !html.includes('id="seo-faq"')) {
      const faqMarkup = '\n' +
        '  <section id="seo-faq" class="content-section seo-faq" aria-labelledby="seo-faq-title">\n' +
        '    <div class="section-heading"><div><span class="eyebrow">06 — أسئلة شائعة</span><h2 id="seo-faq-title">أسئلة عن الطقس والتوقعات</h2></div><p>إجابات مختصرة تساعدك على قراءة النشرة الجوية واختيار مدينتك بسرعة.</p></div>\n' +
        '    <div class="faq-grid">\n' +
        '      <details><summary>كيف أتابع حالة الطقس في مدينتي؟</summary><p>استخدم البحث العالمي في أعلى الصفحة واكتب اسم المدينة أو البلدة بالعربية أو بالفرنسية أو بالإنجليزية، ثم اختر النتيجة المناسبة.</p></details>\n' +
        '      <details><summary>هل يعرض الموقع توقعات الساعات والأيام القادمة؟</summary><p>نعم، تعرض صفحات المدن القراءة الحالية والتوقعات الساعية وتوقعات سبعة أيام مع الحرارة والرياح واحتمال هطول الأمطار.</p></details>\n' +
        '      <details><summary>ما مصدر بيانات الطقس؟</summary><p>يعتمد الموقع على Open-Meteo للبيانات الجوية، بينما تبقى التحذيرات الرسمية مرجعًا أساسيًا في الحالات الجوية الخطرة.</p></details>\n' +
        '      <details><summary>هل يغطي الموقع ولايات الجزائر وعواصم العالم؟</summary><p>يوفر Weather Today صفحات مستقلة لولايات الجزائر الـ69، والعواصم العربية، و195 عاصمة حول العالم.</p></details>\n' +
        '    </div>\n' +
        '  </section>\n' +
        '  <script type="application/ld+json">{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":"كيف أتابع حالة الطقس في مدينتي؟","acceptedAnswer":{"@type":"Answer","text":"استخدم البحث العالمي في أعلى الصفحة واختر المدينة أو البلدة المناسبة."}},{"@type":"Question","name":"هل يعرض الموقع توقعات الساعات والأيام القادمة؟","acceptedAnswer":{"@type":"Answer","text":"نعم، تعرض صفحات المدن القراءة الحالية وتوقعات سبعة أيام."}},{"@type":"Question","name":"ما مصدر بيانات الطقس؟","acceptedAnswer":{"@type":"Answer","text":"يعتمد الموقع على Open-Meteo، مع الرجوع إلى التحذيرات الرسمية عند الحالات الخطرة."}}]}</script>\n';
      const mainClose = html.toLowerCase().lastIndexOf('</main>');
      if (mainClose >= 0) {
        html = html.slice(0, mainClose) + faqMarkup + html.slice(mainClose);
        changed = true;
      }
    }

    if (!html.includes('data-ad-slot="7867079394"')) {
      const openTagPattern = new RegExp('<(section|div)\\b[^>]*>', 'gi');
      let match;
      while ((match = openTagPattern.exec(html))) {
        const classMatch = match[0].match(/class=["']([^"']+)["']/i);
        if (!classMatch) continue;
        const tokens = classMatch[1].split(/\s+/);
        if (!tokens.some(token => token === 'hero' || token.endsWith('-hero') ||
                                  token.startsWith('hero-'))) continue;

        const tag = match[1].toLowerCase();
        const tagPattern = new RegExp('</?' + tag + '\\b[^>]*>', 'gi');
        tagPattern.lastIndex = match.index;
        let nesting = 0;
        let tagMatch;
        let closeEnd = -1;
        while ((tagMatch = tagPattern.exec(html))) {
          if (tagMatch[0].startsWith('</')) nesting--;
          else if (!tagMatch[0].endsWith('/>')) nesting++;
          if (nesting === 0) {
            closeEnd = tagPattern.lastIndex;
            break;
          }
        }

        if (closeEnd >= 0) {
          const ad = '\n    <!-- إعلانات ضمن المقال 01 -->\n' +
            '    <div class="ad-container ad-container--fluid" data-ad-placement="after-hero">\n' +
            '      <ins class="adsbygoogle" style="display:block" data-ad-format="fluid"\n' +
            '           data-ad-layout-key="-fr+57+4a-dc+8g"\n' +
            '           data-ad-client="ca-pub-5656416032906373" data-ad-slot="7867079394"></ins>\n' +
            '    </div>\n';
          html = html.slice(0, closeEnd) + ad + html.slice(closeEnd);
          changed = true;
        }
        break;
      }
    }

    if (!html.includes('data-ad-slot="3143411927"')) {
      const footerAt = html.toLowerCase().indexOf('<footer');
      if (footerAt >= 0) {
        const ad = '\n  <!-- إعلانات صورية 01 -->\n' +
          '  <div class="ad-container ad-container--responsive" data-ad-placement="before-footer">\n' +
          '    <ins class="adsbygoogle" style="display:block"\n' +
          '         data-ad-client="ca-pub-5656416032906373" data-ad-slot="3143411927"\n' +
          '         data-ad-format="auto" data-full-width-responsive="true"></ins>\n' +
          '  </div>\n';
        html = html.slice(0, footerAt) + ad + html.slice(footerAt);
        changed = true;
      }
    }

    if (!html.includes('assets/js/adsense.js')) {
      const bodyAt = html.toLowerCase().lastIndexOf('</body>');
      if (bodyAt >= 0) {
        html = html.slice(0, bodyAt) +
          '  <script defer src="' + jsSrc + '"></script>' + '\n' +
          html.slice(bodyAt);
        changed = true;
      }
    }


        // === ترقية Weather Today: بحث عالمي + Twitter Cards + lazy-load ===
    if (!html.includes('assets/js/universal-search.js')) {
      const usSrc = jsSrc.replace('adsense.js', 'universal-search.js');
      const bodyAt2 = html.toLowerCase().lastIndexOf('</body>');
      if (bodyAt2 >= 0) {
        html = html.slice(0, bodyAt2) +
          '  <script type="module" src="' + usSrc + '"></script>\n' +
          html.slice(bodyAt2);
        changed = true;
      }
    }

    if (!html.includes('name="twitter:card"')) {
      const headEnd = html.toLowerCase().indexOf('</head>');
      if (headEnd >= 0) {
        html = html.slice(0, headEnd) +
          '  <meta name="twitter:card" content="summary_large_image">\n' +
          html.slice(headEnd);
        changed = true;
      }
    }

    const faviconLink = html.match(/<link\b[^>]*rel=["']icon["'][^>]*href=["']([^"']*favicon\.svg)["'][^>]*>/i);
    if (faviconLink && !/rel=["']apple-touch-icon["']/i.test(html)) {
      const prefix = faviconLink[1].replace(/favicon\.svg$/i, "");
      html = html.replace(faviconLink[0], faviconLink[0] + '\n  <link rel="apple-touch-icon" href="' + prefix + 'assets/icons/apple-touch-icon.png">');
      changed = true;
    }

    const lazyBefore = html;
    html = html.replace(/<img\b(?![^>]*\bloading=)(?![^>]*favicon\.svg)/gi, '<img loading="lazy"');
    if (html !== lazyBefore) changed = true;

    
    const normalizedHtml = html.replace(/[ \t]+$/gm, '');
    if (normalizedHtml !== html) {
      html = normalizedHtml;
      changed = true;
    }

    if (changed) {
      fs.writeFileSync(filePath, html, 'utf8');
      updated++;
    }
  }
  console.log('Applied AdSense placements to ' + updated +
    ' HTML pages (where matching hero/footer landmarks exist).');
}
;
    return new RegExp(expression).test(routePath);
  });
  if (mappedRoute) profile = mappedRoute.profile;
  if (!profile || !SEO_KEYWORD_DB.profiles[profile]) return html;
  const additions = (profile === 'wilaya' || profile === 'capital')
    ? [
        ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.profiles[profile].ar, values),
        ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.place_templates[profile].fr, values),
        ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.place_templates[profile].en, values)
      ]
    : Object.values(SEO_KEYWORD_DB.profiles[profile]).flat();
  const scriptPattern = /(<script[^>]*type=["']application\/ld\+json["'][^>]*>)([\s\S]*?)(<\/script>)/i;
  const match = html.match(scriptPattern);
  if (!match) return html;
  try {
    const schema = JSON.parse(match[2]);
    const page = schema['@graph']?.find(node => node['@type'] === 'WebPage' || node['@type'] === 'CollectionPage');
    if (!page) return html;
    page.keywords = [...new Set([...(Array.isArray(page.keywords) ? page.keywords : []), ...additions])];
    return html.replace(scriptPattern, (_, open, body, close) => open + JSON.stringify(schema).replace(/</g, '\\u003c') + close);
  } catch (error) {
    throw new Error('Could not apply SEO keyword profile to ' + normalized + ': ' + error.message);
  }
}
function buildSeoJsonLd({ name, url, description, keywords = [], entity = null, breadcrumbs = [], pageType = 'WebPage' }) {
  const pageId = url + '#webpage';
  const graph = [
    {
      '@type': 'Organization',
      '@id': SITE_URL + '#organization',
      name: 'Weather Today | الطقس اليوم',
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: SITE_URL + 'favicon.svg' }
    },
    {
      '@type': 'WebSite',
      '@id': SITE_URL + '#website',
      name: 'Weather Today | الطقس اليوم',
      alternateName: ['الطقس اليوم', 'Weather Today', 'Météo aujourd’hui'],
      url: SITE_URL,
      inLanguage: ['ar-DZ', 'fr', 'en'],
      publisher: { '@id': SITE_URL + '#organization' },
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: SITE_URL + 'world-search/?q={search_term_string}' },
        'query-input': 'required name=search_term_string'
      }
    },
    {
      '@type': pageType,
      '@id': pageId,
      name,
      description,
      url,
      inLanguage: 'ar-DZ',
      isPartOf: { '@id': SITE_URL + '#website' },
      publisher: { '@id': SITE_URL + '#organization' },
      keywords: [...new Set([...BASE_SEO_KEYWORDS, ...keywords])],
      ...(entity ? { about: { '@id': url + '#place' }, mainEntity: { '@id': url + '#place' } } : {})
    }
  ];
  if (entity) graph.push({ '@type': 'Place', '@id': url + '#place', ...entity });
  if (breadcrumbs.length) graph.push({
    '@type': 'BreadcrumbList',
    '@id': url + '#breadcrumb',
    itemListElement: breadcrumbs.map((item, index) => ({
      '@type': 'ListItem', position: index + 1, name: item.name, item: item.url
    }))
  });
  return '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c') + '</script>';
}

const citiesPath = path.join(rootDir, 'data', 'cities.json');
const capitalsPath = path.join(rootDir, 'data', 'arab-capitals.json');
const worldCapitalsPath = path.join(rootDir, 'data', 'world-capitals.json');

const cities = JSON.parse(fs.readFileSync(citiesPath, 'utf8'));
const capitals = JSON.parse(fs.readFileSync(capitalsPath, 'utf8'));
const worldCapitalRows = JSON.parse(fs.readFileSync(worldCapitalsPath, 'utf8'));
const arabCapitalGeography = {
  algiers: ['africa', 'DZ'], manama: ['asia', 'BH'], moroni: ['africa', 'KM'],
  djibouti: ['africa', 'DJ'], cairo: ['africa', 'EG'], baghdad: ['asia', 'IQ'],
  amman: ['asia', 'JO'], 'kuwait-city': ['asia', 'KW'], beirut: ['asia', 'LB'],
  tripoli: ['africa', 'LY'], nouakchott: ['africa', 'MR'], rabat: ['africa', 'MA'],
  muscat: ['asia', 'OM'], ramallah: ['asia', 'PS'], doha: ['asia', 'QA'],
  riyadh: ['asia', 'SA'], mogadishu: ['africa', 'SO'], khartoum: ['africa', 'SD'],
  damascus: ['asia', 'SY'], tunis: ['africa', 'TN'], 'abu-dhabi': ['asia', 'AE'],
  sanaa: ['asia', 'YE']
};


const continentNames = { africa: 'إفريقيا', europe: 'أوروبا', america: 'الأمريكتان', asia: 'آسيا', oceania: 'أوقيانوسيا' };
const worldCapitals = worldCapitalRows.map(city => {
  const geography = arabCapitalGeography[city.slug];
  if (!geography) return { ...city, continentName: city.continentName || continentNames[city.continent] || 'العالم' };
  const [continent, countryCode] = geography;
  return { ...city, continent, continentName: continentNames[continent], countryCode: countryCode || city.countryCode };
});

// Build one searchable directory from every supported local dataset.
// The 195 world-capital records already include the 22 Arab capitals.
const arabCapitalBySlug = new Map(capitals.map((city) => [city.slug, city]));
const searchIndex = [
  ...cities.map((city) => ({
    id: "wilaya:" + city.slug,
    type: "wilaya",
    name: city.name,
    latin: city.name_en || city.slug,
    aliases: [city.name_fr, city.name_en, String(city.code || ""), String(city.phone_code || "")].filter(Boolean),
    country: "الجزائر",
    region: city.region || "",
    lat: city.latitude,
    lon: city.longitude,
    url: SITE_URL + "weather/" + city.slug + "/"
  })),
  ...worldCapitals.map((city) => {
    const arabRecord = arabCapitalBySlug.get(city.slug);
    return {
      id: "capital:" + city.slug,
      type: arabRecord ? "arab-capital" : "capital",
      name: city.capital || city.name || city.englishName,
      latin: city.englishName || city.slug,
      aliases: [arabRecord?.capital, city.countryCode, city.countryPhone, arabRecord?.countryPhone].filter(Boolean),
      country: city.country || arabRecord?.country || "",
      continent: city.continentName || "",
      lat: city.latitude,
      lon: city.longitude,
      url: SITE_URL + "world-capitals/" + city.slug + "/"
    };
  })
];
if (new Set(searchIndex.map((entry) => entry.id)).size !== searchIndex.length) {
  throw new Error("Global search index contains duplicate IDs.");
}
fs.writeFileSync(path.join(rootDir, "data", "search-index.json"), JSON.stringify(searchIndex), "utf8");
console.log("Generated data/search-index.json with " + searchIndex.length + " unique location entries.");

if (new Set(worldCapitals.map(city => city.slug)).size !== worldCapitals.length) {
  throw new Error('World capital slugs must be unique.');
}
if (worldCapitals.length !== 195) throw new Error('Expected 195 unique world capitals; found ' + worldCapitals.length);

console.log(`Loaded ${cities.length} Algerian wilayas, ${capitals.length} Arab capitals, and ${worldCapitals.length} world capitals.`);

function getHeader(depth = 0, activeKey = '') {
  const rel = depth === 0 ? './' : '../'.repeat(depth);
  return `
  <header class="site-header">
    <a class="brand" href="${rel}" aria-label="Weather Today | الطقس اليوم">
      <img src="${rel}favicon.svg" width="42" height="42" alt="Weather Today">
      <span><strong data-i18n="brand_title">Weather Today</strong><small data-i18n="brand_sub">الطقس اليوم</small></span>
    </a>
    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="primary-navigation" aria-label="فتح القائمة">
      <i class="fa-solid fa-bars" aria-hidden="true"></i>
    </button>

    <form id="global-search" class="global-search" role="search" action="${rel}world-search/" method="get">
  <input type="search" name="q" placeholder="ابحث عن مدينة أو دولة…" aria-label="البحث العالمي عن مدينة"
         autocomplete="off" spellcheck="false" enterkeyhint="search" maxlength="100">
  <button type="submit" aria-label="بحث"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i></button>
</form>

    <nav class="primary-navigation" id="primary-navigation" aria-label="التنقل الرئيسي">
      <a href="${rel}" ${activeKey === 'home' ? 'aria-current="page"' : ''}><i class="fa-solid fa-house" aria-hidden="true"></i><span data-i18n="nav_home">الرئيسية</span></a>
      <a href="${rel}wilayas/" ${activeKey === 'wilayas' ? 'aria-current="page"' : ''}><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i><span data-i18n="nav_wilayas">الولايات</span></a>
      <a href="${rel}arab-capitals/" ${activeKey === 'capitals' ? 'aria-current="page"' : ''}><i class="fa-solid fa-earth-africa" aria-hidden="true"></i><span data-i18n="nav_capitals">العواصم العربية</span></a>
      <a href="${rel}world-capitals/" ${activeKey === 'world-capitals' ? 'aria-current="page"' : ''}><i class="fa-solid fa-globe" aria-hidden="true"></i><span>عواصم العالم</span></a>
      <a href="${rel}world-search/" ${activeKey === 'search' ? 'aria-current="page"' : ''}><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span data-i18n="nav_world_search">بحث عالمي</span></a>
      <a href="${rel}map/" ${activeKey === 'map' ? 'aria-current="page"' : ''}><i class="fa-solid fa-map" aria-hidden="true"></i><span data-i18n="nav_map">خريطة الطقس</span></a>
      <a href="${rel}climate-observatory/" ${activeKey === 'climate' ? 'aria-current="page"' : ''}><i class="fa-solid fa-chart-line" aria-hidden="true"></i><span data-i18n="nav_climate">المرصد المناخي</span></a>
      <a href="${rel}agriculture-weather/" ${activeKey === 'agri' ? 'aria-current="page"' : ''}><i class="fa-solid fa-seedling" aria-hidden="true"></i><span data-i18n="nav_agri">الطقس الزراعي</span></a>
      <a href="${rel}marine/" ${activeKey === 'marine' ? 'aria-current="page"' : ''}><i class="fa-solid fa-water" aria-hidden="true"></i><span data-i18n="nav_marine">الطقس البحري</span></a>
      <a href="${rel}alerts/" ${activeKey === 'alerts' ? 'aria-current="page"' : ''}><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span data-i18n="nav_alerts">الإنذارات</span></a>
      <a href="${rel}favorites/" ${activeKey === 'favorites' ? 'aria-current="page"' : ''}><i class="fa-solid fa-star" aria-hidden="true"></i><span data-i18n="nav_favorites">المفضلة</span></a>
    </nav>
    <div class="header-actions">
      <!-- Language Switcher -->
      <select id="lang-select" class="lang-picker" aria-label="اختيار اللغة / Language">
        <option value="ar">العربية</option>
        <option value="fr">Français</option>
        <option value="en">English</option>
      </select>
      <button class="icon-button" type="button" data-action="theme" aria-label="تبديل الوضع الليلي" title="تبديل المظهر">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z" fill="currentColor"/></svg>
      </button>
      <button class="action-button" type="button" data-action="share"><i class="fa-solid fa-share-nodes" aria-hidden="true"></i><span data-i18n="share">مشاركة</span></button>
      <button class="action-button install-btn" type="button" data-action="install" style="display:none;"><i class="fa-solid fa-download" aria-hidden="true"></i><span data-i18n="install">تثبيت</span></button>
    </div>
  </header>`;
}

function getFooter(depth = 0) {
  const rel = depth === 0 ? './' : '../'.repeat(depth);
  return `
  <footer class="site-footer">
    <div class="footer-wrap">
      <div class="footer-about">
        <a class="footer-brand" href="${rel}" aria-label="Weather Today | الطقس اليوم">
          <img src="${rel}favicon.svg" width="38" height="38" alt="">
          <span><strong>Weather Today</strong><small>الطقس اليوم</small></span>
        </a>
        <p>منصتك لمتابعة الطقس والتوقعات الجوية في الجزائر والوطن العربي والعالم.</p>
      </div>
      <nav class="footer-links" aria-label="روابط الموقع">
        <a href="${rel}"><i class="fa-solid fa-house" aria-hidden="true"></i> الرئيسية</a>
        <a href="${rel}wilayas/"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i> الولايات</a>
        <a href="${rel}world-capitals/"><i class="fa-solid fa-globe" aria-hidden="true"></i><span>عواصم العالم</span></a>
        <a href="${rel}world-search/"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i> البحث العالمي</a>
        <a href="${rel}map/"><i class="fa-solid fa-map" aria-hidden="true"></i> خريطة الطقس</a>
        <a href="${rel}alerts/"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> الإنذارات</a>
        <a href="${rel}favorites/"><i class="fa-solid fa-star" aria-hidden="true"></i> المفضلة</a>
      </nav>
      <div class="footer-bottom">
        <span>بيانات الطقس: Open-Meteo · خرائط الأساس: OpenStreetMap</span>
        <span>© <span data-current-year></span> Weather Today | الطقس اليوم · جميع الحقوق محفوظة</span>
      </div>
    </div>
  </footer>
  <div class="toast" role="status" aria-live="polite" hidden></div>`;
}

// 1. Generate 69 Wilayas Static Pages
console.log('Generating 69 Wilaya standalone HTML pages...');

cities.forEach((city) => {
  const wilayaDir = path.join(rootDir, 'weather', city.slug);
  fs.mkdirSync(wilayaDir, { recursive: true });

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="حالة الطقس المباشرة والتوقعات الساعية والأسبوعية لولاية ${city.name} (${city.name_fr} - ${city.name_en})، درجات الحرارة والرطوبة والرياح وحالة البحر.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ar_DZ">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="طقس ولاية ${city.name} (${city.code}) | Weather Today">
  <meta property="og:description" content="حالة الطقس الآن والتوقعات الساعية والأسبوعية لولاية ${city.name}، مع درجات الحرارة والأمطار والرياح.">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/weather/${city.slug}/">
  <meta property="og:image" content="https://imadtbn.github.io/weather-today/images/bejaia.jpg">
  <meta property="og:image:alt" content="ساحل بجاية والبحر الأبيض المتوسط">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="طقس ولاية ${city.name} | Weather Today">
  <meta name="twitter:description" content="حالة الطقس والتوقعات الجوية لولاية ${city.name}.">
  <meta name="theme-color" content="#0c5b8c">
  <title>طقس ولاية ${city.name} (${city.code}) | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../../manifest.json">
  <link rel="stylesheet" href="../../assets/css/site.css">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/weather/${city.slug}/">
  ${buildSeoJsonLd({
    name: 'طقس ولاية ' + city.name + ' | Weather in ' + (city.name_en || city.name),
    url: 'https://imadtbn.github.io/weather-today/weather/' + city.slug + '/',
    description: 'حالة الطقس الحالية والتوقعات الساعية والأسبوعية في ولاية ' + city.name + '، الجزائر. ' + (city.name_fr || city.name) + ' · ' + (city.name_en || city.name) + '.',
    keywords: ['طقس ' + city.name, 'الطقس في ' + city.name, 'météo ' + (city.name_fr || city.name), 'weather in ' + (city.name_en || city.name), 'ولاية ' + city.code, 'طقس ولاية ' + city.name,
      ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.place_templates.wilaya.fr, { name_fr: city.name_fr || city.name }),
      ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.place_templates.wilaya.en, { name_en: city.name_en || city.slug })],
    entity: {
      name: city.name,
      alternateName: [city.name_fr, city.name_en].filter(Boolean),
      containedInPlace: { '@type': 'AdministrativeArea', name: 'ولاية ' + city.name + ', الجزائر' },
      geo: { '@type': 'GeoCoordinates', latitude: city.latitude, longitude: city.longitude }
    },
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'ولايات الجزائر', url: SITE_URL + 'wilayas/' },
      { name: 'طقس ' + city.name, url: 'https://imadtbn.github.io/weather-today/weather/' + city.slug + '/' }
    ]
  })}
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(2, 'wilayas')}
  <main id="main" class="city-page" data-lat="${city.latitude}" data-lon="${city.longitude}" data-city="${city.name}" data-slug="${city.slug}" data-coastal="${city.coastal ? 'true' : 'false'}">
    <section class="hero city-hero">
      <div class="hero-copy">
        <span class="eyebrow"><span class="status-dot"></span> ولاية ${city.code} · ${city.region}</span>
        <h1>طقس <em>${city.name}</em></h1>
        <p>الاسم الفرنسي: ${city.name_fr || ''} · الاسم الإنجليزي: ${city.name_en || ''}</p>
        <div class="hero-actions">
          <a class="button button-secondary" href="../../wilayas/"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i><span>دليل الولايات</span></a>
          <button class="button button-primary" id="favorite-toggle" type="button" aria-pressed="false"><i class="fa-solid fa-star" aria-hidden="true"></i><span data-i18n="add_favorite">أضف للمفضلة</span></button>
        </div>
      </div>
      <aside class="hero-note">
        <span class="note-kicker">الموقع الجغرافي والرموز</span>
        <strong>ولاية ${city.code}</strong>
        <p>خط العرض: ${city.latitude}° · خط الطول: ${city.longitude}°</p>
        <div class="note-divider"></div>
        <span class="note-foot">المنطقة: ${city.region} · مفتاح الهاتف: ${city.phone_code || '—'}</span>
      </aside>
    </section>

    <section class="content-section weather-section">
      <div class="section-heading">
        <div><span class="eyebrow">01 — النشرة اللحظية</span><h2 data-i18n="current_weather">حالة الطقس الآن</h2></div>
        <p id="weather-updated">المصدر: Open-Meteo · توقيت محلي</p>
      </div>
      <div id="weather-status" class="weather-status" role="status" aria-live="polite">جارٍ جلب بيانات الطقس المحدثة…</div>
      <div id="weather-current" class="weather-current" hidden></div>
      <div class="weather-actions">
        <button id="weather-refresh" class="button button-secondary" type="button"><i class="fa-solid fa-rotate" aria-hidden="true"></i><span data-i18n="refresh">تحديث القراءة</span></button>
        <span id="weather-source" class="weather-source">المصدر: Open-Meteo Global API</span>
      </div>
    </section>

    <section class="content-section">
      <div class="section-heading">
        <div><span class="eyebrow">02 — التوقعات الساعية</span><h2 data-i18n="hourly_forecast">الطقس خلال الساعات القادمة</h2></div>
        <p>توقعات ساعية دقيقة على مدار 24 ساعة.</p>
      </div>
      <div id="weather-hourly" class="weather-hourly" aria-live="polite"></div>
    </section>

    <section class="content-section">
      <div class="section-heading">
        <div><span class="eyebrow">03 — التوقعات الأسبوعية</span><h2 data-i18n="daily_forecast">توقعات 7 أيام قادمة</h2></div>
        <p>درجات الحرارة القصوى والدنيا واحتمالات التساقط وحركة الرياح.</p>
      </div>
      <div id="weather-daily" class="weather-daily"></div>
    </section>

    ${city.coastal ? `
    <section class="content-section" id="marine-section">
      <div class="section-heading">
        <div><span class="eyebrow">04 — النشرة البحرية</span><h2 data-i18n="marine_title">حالة البحر والساحل</h2></div>
        <p>ارتفاع الموج، الفترة، واتجاه الأمواج الساحلية من Open-Meteo Marine.</p>
      </div>
      <div id="weather-marine" class="weather-marine"></div>
    </section>` : ''}

    <section class="content-section">
      <div class="section-heading">
        <div><span class="eyebrow">05 — التوصيات الذكية</span><h2>إرشادات الطقس والمناخ</h2></div>
        <p>نصائح حيوية مبنية على قراءات الطقس الآن.</p>
      </div>
      <div id="weather-insights" class="weather-insights"></div>
      
          <div id="weather-insights-plus" class="weather-insights"></div>
<script type="application/json" id="wt-city-meta">${JSON.stringify({ slug: city.slug, lat: city.latitude, lon: city.longitude, type: 'wilaya' })}</script>
<script type="module" src="../../assets/js/weather-insights-plus.js"></script>

    </section>
  </main>
  ${getFooter(2)}
  <script type="module" src="../../assets/js/site.js"></script>
  <script type="module" src="../../assets/js/pages.js"></script>
</body>
</html>`;

  fs.writeFileSync(path.join(wilayaDir, 'index.html'), html, 'utf8');
});


console.log(`Generated 69 static wilaya pages successfully.`);

// Generate one independent, indexable weather page for every unique world capital.
// Arab capitals are already part of worldCapitals and therefore are never duplicated.
worldCapitals.forEach((city) => {
  const dirPath = path.join(rootDir, 'world-capitals', city.slug);
  fs.mkdirSync(dirPath, { recursive: true });
  const country = city.country || '';
  const name = city.capital || city.name || city.englishName;
  const englishName = city.englishName || name;
  const image = city.countryImages || '';
  const canonical = 'https://imadtbn.github.io/weather-today/world-capitals/' + city.slug + '/';
  const description = 'حالة الطقس المباشرة والتوقعات الساعية واليومية في ' + name + '، عاصمة ' + country + '. درجات الحرارة والأمطار والرياح من Open-Meteo.';
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="${description}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <meta name="theme-color" content="#0c5b8c">
  <title>طقس ${name}، ${country} | Weather Today | الطقس اليوم</title>
  <link rel="canonical" href="${canonical}">
  <link rel="icon" href="../../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../../manifest.json">
  <link rel="stylesheet" href="../../assets/css/site.css">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:locale" content="ar">
  <meta property="og:title" content="طقس ${name}، ${country} | Weather Today">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${canonical}">
  ${image ? '<meta property="og:image" content="https://imadtbn.github.io' + image + '">' : ''}
  <meta name="twitter:card" content="summary_large_image">
  ${buildSeoJsonLd({
    name: 'طقس ' + name + '، ' + country + ' | Weather in ' + englishName,
    url: canonical,
    description: description + ' Weather in ' + englishName + ', ' + country + '.',
    keywords: ['طقس ' + name, 'الطقس في ' + name, 'weather in ' + englishName, 'météo ' + englishName, 'weather forecast ' + englishName, 'prévisions météo ' + englishName, 'طقس ' + country,
      ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.place_templates.capital.fr, { name_fr: englishName }),
      ...renderSeoKeywordTemplates(SEO_KEYWORD_DB.place_templates.capital.en, { name_en: englishName })],
    entity: {
      name,
      alternateName: [englishName].filter(Boolean),
      containedInPlace: { '@type': 'Country', name: country },
      geo: { '@type': 'GeoCoordinates', latitude: city.latitude, longitude: city.longitude }
    },
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'عواصم العالم', url: SITE_URL + 'world-capitals/' },
      { name: 'طقس ' + name, url: canonical }
    ]
  })}
  <style>
    .capital-hero{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(220px,.65fr);gap:1.5rem;align-items:center}
    .capital-hero__photo{display:block;width:100%;height:100%;min-height:220px;max-height:320px;object-fit:cover;border-radius:1.25rem}
    @media(max-width:720px){.capital-hero{grid-template-columns:1fr}.capital-hero__photo{min-height:180px;max-height:220px}}
  </style>
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(2, 'world-capitals')}
  <main id="main" class="city-page capital-weather-page" data-city-type="capital" data-country="${country}" data-lat="${city.latitude}" data-lon="${city.longitude}" data-city="${name}" data-slug="${city.slug}" data-coastal="false">
    <section class="hero city-hero capital-hero">
      <div class="hero-copy">
        <span class="eyebrow"><span class="status-dot"></span> ${city.continentName || 'عواصم العالم'} · ${country}</span>
        <h1>طقس <em>${name}</em></h1>
        <p>تابع الطقس الحالي والتوقعات الجوية في ${name}، عاصمة ${country}، مع بيانات حية حسب الإحداثيات المحلية.</p>
        <div class="hero-actions">
          <a class="button button-secondary" href="../../world-capitals/">دليل عواصم العالم</a>
          <button class="button button-primary" id="favorite-toggle" type="button" aria-pressed="false"><i class="fa-solid fa-star" aria-hidden="true"></i><span>أضف للمفضلة</span></button>
        </div>
      </div>
      ${image ? '<picture><source type="image/webp" srcset="' + optimizedImagePath(image, 2) + '"><img class="capital-hero__photo" src="' + image + '" alt="صورة مدينة ' + name + '" loading="eager" fetchpriority="high" decoding="async"></picture>' : '<aside class="hero-note"><strong>' + name + '</strong><p>' + country + '</p></aside>'}
    </section>
    <section class="content-section weather-section">
      <div class="section-heading"><div><span class="eyebrow">01 — النشرة اللحظية</span><h2>حالة الطقس الآن في ${name}</h2></div><p id="weather-updated">المصدر: Open-Meteo · توقيت محلي</p></div>
      <div id="weather-status" class="weather-status" role="status" aria-live="polite">جارٍ جلب بيانات الطقس المحدثة…</div>
      <div id="weather-current" class="weather-current" hidden></div>
      <div class="weather-actions"><button id="weather-refresh" class="button button-secondary" type="button"><i class="fa-solid fa-rotate" aria-hidden="true"></i><span>تحديث القراءة</span></button><span id="weather-source" class="weather-source">المصدر: Open-Meteo Global API</span></div>
    </section>
    <section class="content-section"><div class="section-heading"><div><span class="eyebrow">02 — التوقعات الساعية</span><h2>الطقس خلال الساعات القادمة</h2></div><p>توقعات ساعية على مدار اليوم.</p></div><div id="weather-hourly" class="weather-hourly" aria-live="polite"></div></section>
    <section class="content-section"><div class="section-heading"><div><span class="eyebrow">03 — التوقعات الأسبوعية</span><h2>توقعات الأيام السبعة القادمة</h2></div><p>درجات الحرارة والتساقط وحركة الرياح.</p></div><div id="weather-daily" class="weather-daily"></div></section>
    <section class="content-section"><div class="section-heading"><div><span class="eyebrow">04 — التوصيات الذكية</span><h2>إرشادات الطقس في ${name}</h2></div><p>نصائح مبنية على قراءات الطقس الحالية.</p></div><div id="weather-insights" class="weather-insights"></div>
    
    <div id="weather-insights-plus" class="weather-insights"></div>
<script type="application/json" id="wt-city-meta">${JSON.stringify({ slug: city.slug, lat: city.latitude, lon: city.longitude, type: 'wilaya' })}</script>
<script type="module" src="../../assets/js/weather-insights-plus.js"></script>

    </section>
  </main>
  ${getFooter(2)}
  <script type="module" src="../../assets/js/site.js"></script>
  <script type="module" src="../../assets/js/pages.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
});
console.log('Generated ' + worldCapitals.length + ' independent world-capital weather pages.');


// 2. Generate directory pages
const directoryConfig = [
  {
    folder: 'wilayas',
    kind: 'wilayas',
    title: 'دليل ولايات الجزائر الـ 69 | Weather Today | الطقس اليوم',
    heading: 'ولايات الجزائر الـ 69',
    intro: 'استكشف حالة الطقس والتوقعات في كافة ولايات الجزائر الـ 69 بالبحث بالاسم العربي أو الفرنسي أو الإنجليزي أو رمز الولاية ومفتاح الهاتف.',
    subheading: 'فهرس ولايات الجزائر'
  },
  {
    folder: 'arab-capitals',
    kind: 'arab-capitals',
    title: 'طقس العواصم العربية | Weather Today | الطقس اليوم',
    heading: 'طقس العواصم العربية الـ 22',
    intro: 'رصد جوي دقيق لجميع عواصم الدول العربية مع درجات الحرارة اللحظية وتوقعات الأيام القادمة.',
    subheading: 'قائمة العواصم العربية'
  },
  {
    folder: 'world-capitals',
    kind: 'world-capitals',
    title: 'عواصم العالم حسب القارات | Weather Today | الطقس اليوم',
    heading: 'طقس عواصم العالم',
    intro: 'اكتشف حالة الطقس في عواصم القارات الخمس، مع صفحات مستقلة وبحث متعدد اللغات وبيانات جوية مرتبطة بالإحداثيات الجغرافية لكل عاصمة.',
    subheading: 'استكشف عواصم القارات الخمس'
  },
  {
    folder: 'world-search',
    kind: 'world-search',
    title: 'البحث العالمي عن الطقس | Weather Today | الطقس اليوم',
    heading: 'البحث العالمي عن مدن العالم',
    intro: 'ابحث عن أي مدينة أو ولاية في الجزائر والوطن العربي وجميع أنحاء العالم للحصول على تقرير طقس دقيق.',
    subheading: 'محرك البحث الجغرافي العالمي'
  },
  {
    folder: 'favorites',
    kind: 'favorites',
    title: 'المدن والولايات المفضلة | Weather Today | الطقس اليوم',
    heading: 'قائمتي المفضلة',
    intro: 'الوصول السريع إلى ولاياتك ومدنك المحفوظة لمتابعة مستمرة لطقسها اليومي.',
    subheading: 'ولاياتك المحفوظة'
  },
  {
    folder: 'alerts',
    kind: 'alerts',
    title: 'الإنذارات والتنبيهات الجوية | Weather Today | الطقس اليوم',
    heading: 'مركز الإنذارات والتنبيهات الجوية',
    intro: 'روابط وتحديثات النشرات الجوية الخاصة (BMS) ومستويات اليقظة الرسمية من الديوان الوطني للأرصاد الجوية ومراكز الرصد.',
    subheading: 'النشرات والإنذارات الرسمية'
  }
];

directoryConfig.forEach((cfg) => {
  const dirPath = path.join(rootDir, cfg.folder);
  fs.mkdirSync(dirPath, { recursive: true });

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="${cfg.intro}">
  <meta name="theme-color" content="#0c5b8c">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/${cfg.folder}/">
  ${buildSeoJsonLd({
    name: cfg.title,
    url: SITE_URL + cfg.folder + '/',
    description: cfg.intro,
    pageType: 'CollectionPage',
    keywords: cfg.kind === 'wilayas'
      ? ['طقس الولايات الجزائرية', 'weather Algeria cities', 'météo wilayas Algérie', 'طقس 69 ولاية']
      : cfg.kind === 'arab-capitals'
        ? ['طقس العواصم العربية', 'weather Arab capitals', 'météo capitales arabes']
        : cfg.kind === 'world-capitals'
          ? ['طقس عواصم العالم', 'world capitals weather', 'météo capitales du monde']
          : cfg.kind === 'favorites'
        ? ['المدن والولايات المفضلة', 'saved weather locations', 'villes météo favorites']
        : cfg.kind === 'alerts'
          ? ['الإنذارات الجوية', 'النشرات الجوية الخاصة', 'alertes météo', 'weather alerts', 'bulletin météorologique spécial']
          : ['بحث عن الطقس', 'global weather search', 'recherche météo mondiale'],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: cfg.heading, url: SITE_URL + cfg.folder + '/' }
    ]
  })}
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="${cfg.title}">
  <meta property="og:description" content="${cfg.intro}">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/${cfg.folder}/">
  <title>${cfg.title}</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/directory-parity.css">
</head>
<body data-page="${cfg.kind}">
  <a class="skip-link" href="#main-content">تجاوز إلى المحتوى</a>
  ${getHeader(1, cfg.kind)}
  <main id="main-content">
    <section class="hero">
      <div class="hero-copy">
        <span class="eyebrow"><span class="status-dot"></span> الطقس اليوم · دليل شامل</span>
        <h1>${cfg.heading}</h1>
        <p>${cfg.intro}</p>
      </div>
      <aside class="hero-note">
        <span class="note-kicker">نظام البحث المتقدم</span>
        <strong>متعدد اللغات</strong>
        <p>دعم البحث بالعربية، الفرنسية، الإنجليزية، والأرقام ورموز الهاتف.</p>
      </aside>
    </section>
    <section class="content-section">
      <div class="section-heading">
        <div><span class="eyebrow">01 — المحتوى</span><h2>${cfg.subheading}</h2></div>
        <p id="page-count" aria-live="polite"></p>
      </div>
      ${cfg.kind === 'world-search' ? `
      <form id="world-search-form" class="world-search-form" data-universal-search role="search" action="../world-search/" method="get">
        <label for="world-search-input">ابحث عن مدينة أو بلدة</label>
        <div class="world-search-input-row">
          <input id="world-search-input" type="search" name="q" placeholder="مثال: الجزائر، وهران، Paris، London…" autocomplete="off" inputmode="search" enterkeyhint="search" spellcheck="false" dir="auto" maxlength="80" aria-describedby="world-search-help">
          <button class="button button-primary" type="submit"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span>بحث</span></button>
        </div>
        <p id="world-search-help" class="world-search-help">اكتب الاسم بالعربية أو باللاتينية. يدعم البحث المدن والبلدات والدول والعواصم.</p>
      </form>` : `
      <div id="page-content" class="feature-grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))"></div>
      <div id="page-status" class="migration-notice" role="status" aria-live="polite" hidden></div>`}
    </section>
    <script type="application/json" id="city-data">${JSON.stringify(cities)}</script>
    <script type="application/json" id="capital-data">${JSON.stringify(capitals)}</script>
    ${cfg.kind === 'world-capitals' ? `<script type="application/json" id="world-capitals-data">${JSON.stringify(worldCapitals)}</script>` : ''}
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
  ${cfg.kind === 'world-search' ? '' : '<script type="module" src="../assets/js/directory-pages.js"></script>'}
  ${cfg.kind === 'world-search' ? '' : '<script type="module" src="../assets/js/directory-parity.js"></script>'}
</body>
</html>`;

  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
});

// 3. Generate Climate Observatory Page
{
  const dirPath = path.join(rootDir, 'climate-observatory');
  fs.mkdirSync(dirPath, { recursive: true });
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="المرصد المناخي الجزائري: السلاسل المناخية اليومية حسب الولاية اعتماداً على بيانات NASA POWER.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/climate-observatory/">
  ${buildSeoJsonLd({
    name: 'المرصد المناخي الجزائري | Weather Today',
    url: SITE_URL + 'climate-observatory/',
    description: 'استكشف السلاسل المناخية اليومية حسب الولاية، وقارن درجات الحرارة والأمطار اعتماداً على بيانات NASA POWER.',
    keywords: ["المرصد المناخي","المناخ في الجزائر","بيانات المناخ التاريخية","درجات الحرارة التاريخية","NASA POWER","observatoire climatique","données climatiques","climate data","historical weather","climate monitoring"],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'المرصد المناخي الجزائري | Weather Today', url: SITE_URL + 'climate-observatory/' }
    ]
  })}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ar_DZ">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="المرصد المناخي الجزائري | Weather Today">
  <meta property="og:description" content="استكشف السلاسل المناخية اليومية حسب الولاية، وقارن درجات الحرارة والأمطار اعتماداً على بيانات NASA POWER.">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/climate-observatory/">
  <meta property="og:image" content="https://imadtbn.github.io/weather-today/favicon.svg">
  <meta property="og:image:alt" content="Weather Today | الطقس اليوم">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="المرصد المناخي الجزائري | Weather Today">
  <meta name="twitter:description" content="السلاسل المناخية اليومية ومؤشرات الحرارة والأمطار حسب الولاية.">
  <title>المرصد المناخي الجزائري | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/climate.css">
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(1, 'climate')}
  <main id="main">
    <section class="climate-hero">
      <span class="eyebrow"><span class="status-dot"></span> الطقس اليوم · سجل المناخ</span>
      <h1 data-i18n="climate_title">المرصد المناخي الإقليمي</h1>
      <p>استكشف السلاسل المناخية اليومية حسب الولاية، وقارن درجات الحرارة والأمطار اعتماداً على بيانات NASA POWER الموثقة.</p>
    </section>
    <section class="content-section climate-content">
      <div class="climate-toolbar">
        <label>الولاية<select id="climate-city" aria-label="اختر الولاية"></select></label>
        <label>الفترة<select id="climate-period"><option value="90">آخر 90 يوماً</option><option value="365">آخر 365 يوماً</option></select></label>
        <button class="button button-secondary" id="climate-refresh" type="button" data-i18n="refresh">تحديث البيانات</button>
      </div>
      <p id="climate-status" class="climate-status" role="status" aria-live="polite">جارٍ تحميل السجل المناخي…</p>
      <div id="climate-results" hidden>
        <div class="section-heading">
          <div><span class="eyebrow">01 — ملخص الفترة</span><h2 id="climate-heading">المؤشرات المناخية</h2></div>
          <p id="climate-count"></p>
        </div>
        <div class="climate-stat-grid">
          <article><small>متوسط الحرارة</small><strong id="climate-average">—</strong></article>
          <article><small>مجموع الأمطار</small><strong id="climate-rain">—</strong></article>
          <article><small>أيام الصقيع (≤ 0°)</small><strong id="climate-frost">—</strong></article>
          <article><small>أيام الحرارة (≥ 35°)</small><strong id="climate-hot">—</strong></article>
        </div>
        <div class="section-heading chart-heading"><div><span class="eyebrow">02 — تطور الحرارة</span><h2>الحرارة العظمى والصغرى</h2></div></div>
        <div class="climate-chart" id="temperature-chart" role="img" aria-label="منحنى درجات الحرارة العظمى والصغرى"></div>
        <div class="section-heading chart-heading"><div><span class="eyebrow">03 — التساقطات</span><h2>الأمطار اليومية</h2></div></div>
        <div class="climate-chart climate-chart--rain" id="rain-chart" role="img" aria-label="منحنى الأمطار اليومية"></div>
      </div>
      <p class="climate-attribution">المصدر: NASA POWER بيانات يومية مشتقة من نماذج وأقمار صناعية متقدمة.</p>
    </section>
    <script type="application/json" id="city-data">${JSON.stringify(cities)}</script>
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
  <script type="module" src="../assets/js/climate.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
}

// 4. Generate Agriculture Weather Page
{
  const dirPath = path.join(rootDir, 'agriculture-weather');
  fs.mkdirSync(dirPath, { recursive: true });
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="مؤشرات الطقس الزراعي حسب الولاية: الأمطار المتراكمة، الوحدات الحرارية GDD، أيام الصقيع والحرارة.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/agriculture-weather/">
  ${buildSeoJsonLd({
    name: 'الطقس الزراعي والمؤشرات الزراعية | Weather Today',
    url: SITE_URL + 'agriculture-weather/',
    description: 'تابع الأمطار المتراكمة والوحدات الحرارية GDD وأيام الصقيع والحرارة حسب الولاية لدعم القرارات الزراعية.',
    keywords: ["الطقس الزراعي","الأرصاد الزراعية","الأمطار المتراكمة","الوحدات الحرارية GDD","مؤشرات الجفاف","météo agricole","agrométéorologie","agricultural weather","growing degree days","GDD forecast"],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'الطقس الزراعي والمؤشرات الزراعية | Weather Today', url: SITE_URL + 'agriculture-weather/' }
    ]
  })}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ar_DZ">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="الطقس الزراعي والمؤشرات الزراعية | Weather Today">
  <meta property="og:description" content="تابع الأمطار المتراكمة والوحدات الحرارية GDD وأيام الصقيع والحرارة حسب الولاية لدعم القرارات الزراعية.">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/agriculture-weather/">
  <meta property="og:image" content="https://imadtbn.github.io/weather-today/favicon.svg">
  <meta property="og:image:alt" content="Weather Today | الطقس اليوم">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="الطقس الزراعي | Weather Today">
  <meta name="twitter:description" content="مؤشرات الأمطار والحرارة والصقيع والوحدات الحرارية حسب الولاية.">
  <title>الطقس الزراعي | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/climate.css">
  <link rel="stylesheet" href="../assets/css/agriculture-weather.css">
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(1, 'agri')}
  <main id="main">
    <section class="climate-hero">
      <span class="eyebrow"><span class="status-dot"></span> الطقس اليوم · المناخ والزراعة</span>
      <h1>مؤشرات الطقس الزراعي</h1>
      <p>تابع الحرارة المتراكمة والأمطار وأيام الصقيع والحرارة حسب الولاية لمساعدة المزارعين والمهندسين الزراعيين.</p>
    </section>
    <section class="content-section climate-content agriculture-content">
      <div class="climate-toolbar">
        <label>موقع المتابعة<select id="agri-city" aria-label="اختر الولاية"></select></label>
        <label>الفترة<select id="agri-period"><option value="30">آخر 30 يوماً</option><option value="90">آخر 90 يوماً</option></select></label>
        <label>درجة الأساس لـ GDD<select id="agri-base"><option value="5">5°م</option><option value="10" selected>10°م</option><option value="15">15°م</option></select></label>
        <button class="button button-secondary" id="agri-refresh" type="button" data-i18n="refresh">تحديث البيانات</button>
      </div>
      <p id="agri-status" class="climate-status" role="status" aria-live="polite">جارٍ حساب المؤشرات الزراعية…</p>
      <div id="agri-results" hidden>
        <div class="section-heading"><div><span class="eyebrow">01 — لوحة المتابعة</span><h2 id="agri-heading">المؤشرات الجوية</h2></div><p id="agri-period-label"></p></div>
        <div class="climate-stat-grid agriculture-stat-grid">
          <article><small>الوحدات الحرارية المتراكمة GDD</small><strong id="agri-gdd">—</strong></article>
          <article><small>الأمطار المتراكمة</small><strong id="agri-rain">—</strong></article>
          <article><small>أيام الصقيع (الصغرى ≤ 0°)</small><strong id="agri-frost">—</strong></article>
          <article><small>أيام الحرارة (العظمى ≥ 35°)</small><strong id="agri-heat">—</strong></article>
          <article><small>أيام أمطار ≥ 5 مم</small><strong id="agri-rainy">—</strong></article>
        </div>
      </div>
      <p class="climate-attribution">المصدر: NASA POWER بيانات مناخية شبكية موثوقة.</p>
    </section>
    <script type="application/json" id="city-data">${JSON.stringify(cities)}</script>
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
  <script type="module" src="../assets/js/agriculture-weather.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
}

// 5. Generate Map / Navigation Center Page
{
  const dirPath = path.join(rootDir, 'map');
  fs.mkdirSync(dirPath, { recursive: true });
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="خريطة الطقس التفاعلية للولايات الجزائرية والعواصم العربية والعالمية، مع طبقات الأمطار ودرجات الحرارة والرياح ومواقع المدن.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/map/">
  ${buildSeoJsonLd({
    name: 'خريطة الطقس التفاعلية | Weather Today',
    url: SITE_URL + 'map/',
    description: 'خريطة الطقس التفاعلية للولايات الجزائرية والعواصم العربية والعالمية مع طبقات الأمطار والحرارة والرياح.',
    keywords: ['خريطة الطقس', 'خريطة الأمطار', 'خريطة درجات الحرارة', 'خريطة الرياح', 'carte météo', 'carte des précipitations', 'weather map', 'rain radar map', 'temperature map', 'wind map'],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'خريطة الطقس', url: SITE_URL + 'map/' }
    ]
  })}
  <title>خريطة الطقس ومركز الملاحة | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/map.css">
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(1, 'map')}
  <main id="main">
    <section class="map-hero">
      <span class="eyebrow"><span class="status-dot"></span> الطقس اليوم · مركز الملاحة والخرائط</span>
      <h1 data-i18n="nav_map">خريطة الطقس ومركز الملاحة</h1>
      <p>استعرض خريطة الولايات الـ 69 والعواصم العربية مع إمكانية التنقل السريع وعرض النشرة الجوية لأي موقع.</p>
    </section>
    <div class="map-frame-wrap">
      <div id="map" class="map-canvas" role="region" aria-label="خريطة الطقس"></div>
      <div class="map-controls">
        <button id="map-locate" class="button button-primary" type="button">موقعي الحالي</button>
        <button id="map-reset" class="button button-secondary" type="button">الجزائر كاملة</button>
      </div>
    </div>
    <div class="map-footer">
      <span id="map-count">69 ولاية جزائرية · 22 عاصمة عربية</span>
      <span>خرائط الأساس: OpenStreetMap · الطقس: Open-Meteo</span>
    </div>
    <script type="application/json" id="city-data">${JSON.stringify(cities)}</script>
    <script type="application/json" id="capital-data">${JSON.stringify(capitals)}</script>
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
  <script type="module" src="../assets/js/map.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
}

// 6. Generate Marine Weather Page
{
  const dirPath = path.join(rootDir, 'marine');
  fs.mkdirSync(dirPath, { recursive: true });
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="النشرة البحرية وحالة السواحل الجزائرية والبحر الأبيض المتوسط: ارتفاع الأمواج، الرياح البحرية، ودرجات حرارة المياه.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/marine/">
  ${buildSeoJsonLd({
    name: 'الطقس البحري وحالة السواحل الجزائرية | Weather Today',
    url: SITE_URL + 'marine/',
    description: 'تابع حالة البحر الأبيض المتوسط والسواحل الجزائرية وارتفاع الأمواج واتجاهها والرياح البحرية.',
    keywords: ["الطقس البحري","حالة البحر","حالة السواحل الجزائرية","ارتفاع الأمواج","الرياح البحرية","météo marine","état de la mer","marine weather","sea conditions","wave height forecast"],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'الطقس البحري وحالة السواحل الجزائرية | Weather Today', url: SITE_URL + 'marine/' }
    ]
  })}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ar_DZ">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="الطقس البحري وحالة السواحل الجزائرية | Weather Today">
  <meta property="og:description" content="تابع حالة البحر الأبيض المتوسط والسواحل الجزائرية، وارتفاع الأمواج واتجاهها والرياح البحرية.">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/marine/">
  <meta property="og:image" content="https://imadtbn.github.io/weather-today/favicon.svg">
  <meta property="og:image:alt" content="Weather Today | الطقس اليوم">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="الطقس البحري وحالة السواحل | Weather Today">
  <meta name="twitter:description" content="النشرة البحرية وبيانات الأمواج والرياح على السواحل الجزائرية.">
  <title>الطقس البحري والسواحل | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/home-parity.css">
  <link rel="stylesheet" href="../assets/css/directory-parity.css">
</head>
<body class="marine-page">
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(1, 'marine')}
  <main id="main">
    <section class="hero marine-hero">
      <div class="hero-copy">
        <span class="eyebrow"><span class="status-dot"></span> السواحل والملاحة البحرية</span>
        <h1 data-i18n="marine_title">النشرة البحرية وحالة الأمواج</h1>
        <p>متابعة خاصة للمدن الساحلية الجزائرية الـ 11 والشريط الساحلي على البحر الأبيض المتوسط: ارتفاع الأمواج، اتجاهها، وفتراتها.</p>
      </div>
    </section>
    <section class="content-section directory-page-content">
      <div class="section-heading">
        <div><span class="eyebrow">المدن الساحلية</span><h2>اختر مدينة ساحلية</h2></div>
        <p>11 ولاية ساحلية جزائرية مجهزة بقراءات بحرية متخصصة</p>
      </div>
      <p class="marine-directory-count">${cities.filter(c => c.coastal).length} ولاية ساحلية جزائرية</p>
      <div class="directory-grid--visual-parity" id="marine-city-grid">
        ${cities.filter(c => c.coastal).map(c => `
          <a class="directory-card directory-card--unified" href="../weather/${c.slug}/" aria-label="عرض النشرة البحرية والطقس في ${c.name}">
            <span class="directory-card__media">
              <picture><source type="image/webp" srcset="${optimizedImagePath(c.countryImages, 1)}"><img class="directory-card__photo" src="${c.countryImages || ''}" alt="صورة ساحل ${c.name} في الجزائر" loading="lazy" decoding="async"></picture>
            </span>
            <span class="directory-card__body">
              <span class="directory-card__meta">ولاية ${c.code} · ${c.region}</span>
              <strong class="directory-card__title">ساحل ${c.name}</strong>
              <span class="directory-card__phone marine-phone-code" dir="rtl">دليل الهاتف: ${c.phone_code || 'غير متاح'}</span>
              <span class="directory-card__action">عرض النشرة البحرية</span>
            </span>
          </a>
        `).join('')}
      </div>
    </section>
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
}

// 7. Generate Global Weather View Page
{
  const dirPath = path.join(rootDir, 'global-weather');
  fs.mkdirSync(dirPath, { recursive: true });
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="قراءة الطقس العالمي والتوقعات لأي موقع حول العالم عبر Open-Meteo API.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/global-weather/">
  ${buildSeoJsonLd({
    name: 'الطقس العالمي | Weather Today | الطقس اليوم',
    url: SITE_URL + 'global-weather/',
    description: 'احصل على حالة الطقس الحالية والتوقعات الجوية لأي موقع حول العالم اعتماداً على الإحداثيات الجغرافية وبيانات Open-Meteo.',
    keywords: ["الطقس العالمي","طقس حول العالم","حالة الطقس حسب الموقع","توقعات الطقس العالمية","météo mondiale","prévisions mondiales","global weather","weather by location","worldwide forecast"],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'الطقس العالمي | Weather Today | الطقس اليوم', url: SITE_URL + 'global-weather/' }
    ]
  })}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ar_DZ">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="الطقس العالمي | Weather Today | الطقس اليوم">
  <meta property="og:description" content="احصل على حالة الطقس الحالية والتوقعات الجوية لأي موقع حول العالم اعتماداً على الإحداثيات الجغرافية وبيانات Open-Meteo.">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/global-weather/">
  <meta property="og:image" content="https://imadtbn.github.io/weather-today/favicon.svg">
  <meta property="og:image:alt" content="Weather Today | الطقس اليوم">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="الطقس العالمي | Weather Today">
  <meta name="twitter:description" content="توقعات الطقس العالمية حسب الموقع الجغرافي.">
  <title>الطقس العالمي | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/home-parity.css">
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(1, 'search')}
  <main id="main">
    <section class="hero">
      <div class="hero-copy">
        <span class="eyebrow"><span class="status-dot"></span> قراءة جوية عالمية</span>
        <h1 id="global-title">الطقس في الموقع المختار</h1>
        <p id="global-coordinates">قراءة دقيقة حسب الإحداثيات الجغرافية عبر Open-Meteo.</p>
      </div>
    </section>
    <section class="content-section">
      <div class="weather-actions"><button id="global-favorite-toggle" class="button button-primary" type="button" aria-pressed="false" disabled>☆ أضف إلى المفضلة</button></div>
      <div id="global-status" class="weather-status" role="status" aria-live="polite">جارٍ جلب القراءة العالمية…</div>
      <div id="global-current" class="weather-current" hidden></div>
      <div id="global-days" class="daily-list" style="margin-top:2rem;"></div>
      <div style="margin-top:2rem;">
        <a class="button button-secondary" href="../world-search/">العودة للبحث العالمي</a>
      </div>
    </section>
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
  <script type="module" src="../assets/js/global-weather.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(dirPath, 'index.html'), html, 'utf8');
}

// 8. Generate Homepage index.html
{
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="Weather Today | الطقس اليوم: حالة الطقس الآن والتوقعات اليومية والساعية والأسبوعية للمدن حول العالم، مع تغطية 69 ولاية جزائرية و22 عاصمة عربية و195 عاصمة عالمية. Météo et weather forecast للمدن حول العالم.">
  <meta name="theme-color" content="#0c5b8c">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/">
  ${buildSeoJsonLd({
    name: 'Weather Today | الطقس اليوم - حالة الطقس وتوقعات الطقس العالمية',
    url: SITE_URL,
    description: 'حالة الطقس الحالية والتوقعات الساعية واليومية لمدة 7 أيام في الجزائر والعواصم العربية والعالمية.',
    keywords: ['طقس الولايات الجزائرية', 'طقس العواصم العربية', 'طقس عواصم العالم', 'météo Algérie', 'prévisions météo par ville', 'weather in Algeria', 'world capitals weather'],
    breadcrumbs: [{ name: 'الرئيسية', url: SITE_URL }]
  })}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Weather Today | الطقس اليوم">
  <meta property="og:title" content="Weather Today | الطقس اليوم - توقعات الطقس العالمية">
  <meta property="og:description" content="حالة الطقس الآن والتوقعات اليومية والساعية والأسبوعية للمدن حول العالم.">
  <meta property="og:url" content="https://imadtbn.github.io/weather-today/">
  <title>Weather Today | الطقس اليوم - توقعات الطقس العالمية</title>
  <link rel="icon" href="./favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="./manifest.json">
  <link rel="stylesheet" href="./assets/css/site.css">
  <link rel="stylesheet" href="./assets/css/home-parity.css">
  <link rel="stylesheet" href="./assets/css/directory-parity.css">
</head>
<body data-page="home">
  <a class="skip-link" href="#main-content">تجاوز إلى المحتوى</a>
  ${getHeader(0, 'home')}
  <main id="main-content">
    <section class="hero hero--home">
      <div class="hero-copy">
        <span class="eyebrow"><span class="status-dot"></span> Weather Today | الطقس اليوم</span>
        <h1>الطقس حولك،<br><em>أينما كنت.</em></h1>
        <p>تابع حالة الطقس الحالية والتوقعات الساعية والأسبوعية لمدينتك حول العالم، مع تحديد موقعك عبر GPS وتغطية 69 ولاية جزائرية و22 عاصمة عربية و195 عاصمة عالمية. Météo et weather forecast للمدن حول العالم.</p>
        <div class="hero-actions">
          <a class="button button-primary" href="./wilayas/" data-i18n="explore_wilayas">استكشف الولايات الـ 69 <span aria-hidden="true">←</span></a>
          <a class="button button-secondary" href="./world-search/" <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span data-i18n="nav_world_search">بحث عالمي</span></a>
          <button class="button button-secondary" type="button" data-action="install" data-i18n="install">تثبيت التطبيق</button>
        </div>
      </div>
      <aside class="hero-note" id="city-picker">
        <span class="note-kicker">البحث والوصول السريع</span>
        <label for="hero-global-city-search" style="display:block;margin-bottom:0.5rem;font-weight:bold;">ابحث عن أي مدينة أو ولاية:</label>
        <input id="hero-global-city-search" type="search" placeholder="مثال: وهران، الجزائر، القاهرة، Paris..." autocomplete="off" class="directory-search-input">
        <div id="city-search-results" class="city-search-panel" hidden></div>
        <div class="note-divider"></div>
        <button id="location-quick" class="button button-secondary" type="button" style="width:100%;"><i class="fa-solid fa-location-crosshairs" aria-hidden="true"></i><span>استخدم موقعي الحالي</span></button>
        <div id="location-prompt" class="location-prompt" hidden><span class="location-prompt__icon" aria-hidden="true">⌖</span><div><strong>طقس منطقتك بدقة</strong><p>اسمح باستخدام موقعك لعرض حالة الطقس وفق إحداثياتك الحالية.</p></div></div>
        <p id="location-feedback" class="location-feedback" role="status" aria-live="polite"></p>
        <p id="location-error" class="location-error" hidden></p>
      </aside>
    </section>

    <!-- Active Weather Card on Homepage -->
    <section class="content-section" id="active-weather-section">
      <div class="section-heading">
        <div><span class="eyebrow">القراءة الحالية</span><h2 id="active-city-title">الجزائر العاصمة</h2><span id="current-city-label" class="sr-only">النشرة الحالية: الجزائر العاصمة</span></div>
        <div class="active-card-actions">
          <button id="weather-refresh" class="button button-secondary" type="button" data-i18n="refresh">↻ تحديث</button>
          <button id="favorite-toggle" class="button button-primary" type="button" aria-pressed="false" data-i18n="add_favorite">☆ أضف للمفضلة</button>
        </div>
      </div>
      <div id="weather-status" class="weather-status" role="status" aria-live="polite">جارٍ جلب قراءة الطقس…</div>
      <div class="now-grid" id="now-grid" hidden>
        <article class="current-card" id="current-card"></article>
        <aside class="decision-panel">
          <span class="eyebrow">إرشادات اليوم</span>
          <h3 id="weather-advice"></h3>
          <div class="decision-points" id="weather-summary"></div>
        </aside>
      </div>

      <!-- Outlook Section -->
      <div class="dashboard-shell forecast-section" id="outlook" hidden style="margin-top:2rem;">
        <div class="section-intro"><span>02 — الساعات القادمة</span><h2 data-i18n="hourly_forecast">الساعات القادمة</h2></div>
        <div class="hourly-rail observation-rail" id="hourly-list"></div>
        <div class="section-intro" style="margin-top:2rem;"><span>03 — نظرة أسبوعية</span><h2 data-i18n="daily_forecast">سبعة أيام قادمة</h2></div>
        <div class="daily-list" id="daily-list"></div>
      </div>

      <section class="dashboard-shell insights-shell" id="insights" hidden style="margin-top:2rem;">
        <div class="section-intro"><span>04 — قراءة أوسع</span><h2>نصائح ومؤشرات الطقس</h2></div>
        <div class="insight-grid" id="insight-grid"></div>
      </section>

      <!-- Marine Section -->
      <div class="dashboard-shell marine-section" id="marine" style="margin-top:2rem;">
        <div class="marine-copy"><span class="eyebrow">حالة البحر</span><h2 id="marine-title">النشرة البحرية</h2><p id="marine-copy"></p></div>
        <div class="marine-metrics" id="marine-metrics"></div>
      </div>
    </section>

    <!-- Algerian 69 Wilayas Grid Section -->
    <section class="content-section" id="wilayas-section">
      <div class="section-heading">
        <div><span class="eyebrow">دليل الولايات</span><h2 data-i18n="algeria_wilayas">ولايات الجزائر الـ 69</h2></div>
        <p id="result-count">69 ولاية</p>
      </div>
      <div class="city-index-toolbar city-index-toolbar--home">
        <label for="wilaya-search">ابحث بالاسم العربي، الفرنسي، الإنجليزي، أو رمز الولاية:</label>
        <input id="wilaya-search" class="wilaya-search" type="search" placeholder="مثال: وهران، Oran، 31، 041" autocomplete="off">
      </div>
      <div class="directory-grid directory-grid--visual-parity home-city-preview" id="wilaya-grid"></div>
      <div class="home-section-actions">
        <a class="button button-primary home-more-button" href="./wilayas/">عرض المزيد من الولايات</a>
      </div>
    </section>

    <!-- Arab Capitals Section -->
    <section class="content-section">
      <div class="section-heading">
        <div><span class="eyebrow">الوطن العربي</span><h2 data-i18n="nav_capitals">العواصم العربية</h2></div>
        <p>22 عاصمة عربية بتغطية مباشرة</p>
      </div>
      <div class="directory-grid directory-grid--visual-parity home-city-preview home-capitals-preview" id="arab-capitals-grid"></div>
      <div class="home-section-actions">
        <a class="button button-primary home-more-button" href="./arab-capitals/">عرض المزيد من العواصم العربية</a>
      </div>
    </section>

    <!-- World Capitals by Continent -->
    <section class="content-section world-capitals-preview" aria-labelledby="world-capitals-heading">
      <div class="section-heading">
        <div><span class="eyebrow">استكشف العالم</span><h2 id="world-capitals-heading">عواصم العالم</h2></div>
        <p>${worldCapitals.length} عاصمة من القارات الخمس</p>
      </div>
      <div class="feature-grid world-capitals-continent-grid home-world-preview">
        ${[
          ['africa','إفريقيا','🌍'],['europe','أوروبا','🏛️'],['america','الأمريكتان','🌎'],['asia','آسيا','🌏'],['oceania','أوقيانوسيا','🌊']
        ].map(([key,label,icon]) => `<a class="feature-card" href="./world-capitals/?continent=${key}"><span class="feature-index">${icon}</span><h3>عواصم ${label}</h3><p>${worldCapitals.filter(city => city.continent === key).length} عاصمة · بيانات طقس مباشرة</p><span>استكشف القارة ←</span></a>`).join('')}
      </div>
      <div class="home-section-actions"><a class="button button-primary home-more-button" href="./world-capitals/">عرض المزيد من عواصم العالم</a></div>
    </section>
  </main>

  <script type="application/json" id="city-data">${JSON.stringify(cities)}</script>
  <script type="application/json" id="capital-data">${JSON.stringify(capitals)}</script>
  <script type="application/json" id="world-capitals-data">${JSON.stringify(worldCapitals)}</script>

  <!-- Share Dialog Modal -->
  <dialog id="share-dialog" class="share-dialog" aria-labelledby="share-title" aria-describedby="share-description">
    <div class="share-dialog__content">
      <h3 id="share-title">مشاركة حالة الطقس</h3>
      <p id="share-description">تتضمن البطاقة الحرارة والحالة ووقت القراءة، مع رابط مباشر للمدينة.</p>
      <div id="share-preview" class="share-preview"></div>
      <div class="share-actions">
        <button id="share-copy" class="button button-secondary" type="button">نسخ الرابط</button>
        <button id="share-native" class="button button-primary" type="button">مشاركة مباشرة</button>
        <button id="share-image" class="button button-secondary" type="button">تحميل صورة</button>
        <button id="share-close" class="button button-secondary" type="button">إغلاق</button>
      </div>
      <p id="share-status" class="share-status"></p>
    </div>
  </dialog>

  ${getFooter(0)}
  <script type="module" src="./assets/js/site.js"></script>
  <script type="module" src="./assets/js/home-parity.js"></script>
  <script type="module" src="./assets/js/home-visual-parity.js"></script>
  <script type="module" src="./assets/js/home-directory-preview.js"></script>
</body>
</html>`;
  fs.writeFileSync(path.join(rootDir, 'index.html'), html, 'utf8');
}


// Generate the interactive map page from the same source used by the homepage.
{
  const mapHtml = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="خريطة الطقس التفاعلية للولايات الجزائرية والعواصم العربية والعالمية مع طبقات الأمطار ودرجات الحرارة والرياح.">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/map/">
  ${buildSeoJsonLd({
    name: 'خريطة الطقس التفاعلية | Weather Today',
    url: SITE_URL + 'map/',
    description: 'خريطة الطقس التفاعلية للولايات الجزائرية والعواصم العربية والعالمية مع طبقات الأمطار والحرارة والرياح.',
    keywords: ['خريطة الطقس', 'خريطة الأمطار', 'خريطة درجات الحرارة', 'خريطة الرياح', 'carte météo', 'carte des précipitations', 'weather map', 'rain radar map', 'temperature map', 'wind map'],
    breadcrumbs: [
      { name: 'الرئيسية', url: SITE_URL },
      { name: 'خريطة الطقس', url: SITE_URL + 'map/' }
    ]
  })}
  <meta name="theme-color" content="#0c5b8c">
  <link rel="canonical" href="https://imadtbn.github.io/weather-today/map/">
  <title>خريطة الطقس التفاعلية | Weather Today | الطقس اليوم</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="../manifest.json">
  <link rel="stylesheet" href="../assets/css/site.css">
  <link rel="stylesheet" href="../assets/css/map.css">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
</head>
<body>
  <a class="skip-link" href="#main">تجاوز إلى المحتوى</a>
  ${getHeader(1, 'map')}
  <main id="main" class="map-page">
    <section class="map-hero map-page-hero">
      <span class="eyebrow"><span class="status-dot"></span> الطقس اليوم · مركز الخرائط</span>
      <h1>خريطة الطقس التفاعلية</h1>
      <p>استكشف مواقع الولايات الجزائرية والعواصم العربية، وافتح قراءة الطقس لكل موقع مباشرة من الخريطة.</p>
    </section>
    <section class="map-panel" aria-label="خريطة الطقس">
      <div class="map-toolbar">
        <div class="map-toolbar-title"><strong>الخريطة الجوية</strong><small id="map-status" role="status" aria-live="polite">جارٍ تهيئة الخريطة…</small></div>
        <div class="map-layers" aria-label="طبقات الطقس">
          <button type="button" data-layer="base" aria-pressed="false">الخريطة الأساسية</button>
          <button type="button" data-layer="precip" aria-pressed="false">الأمطار</button>
          <button type="button" data-layer="tmp2m" aria-pressed="false">الحرارة</button>
          <button type="button" data-layer="wind" aria-pressed="false">الرياح</button>
          <button type="button" data-layer="pressure" aria-pressed="false">الضغط</button>
        </div>
      </div>
      <div id="atlas-map" class="atlas-map" role="region" aria-label="خريطة تفاعلية للولايات والعواصم"></div>
      <div class="map-footer"><strong id="map-count">69 ولاية · 22 عاصمة عربية</strong><span>OpenStreetMap · Open-Meteo</span></div>
    </section>
    <aside class="map-disclaimer"><strong>ملاحظة:</strong> العلامات تعرض مواقع المدن والولايات، أما طبقات الطقس فتُحمّل من مزود الخرائط عند توفرها. لا تُعد هذه الخريطة بديلاً عن الإنذارات الرسمية.</aside>
    <script type="application/json" id="city-data">${JSON.stringify(cities)}</script>
    <script type="application/json" id="capital-data">${JSON.stringify(capitals)}</script>
  </main>
  ${getFooter(1)}
  <script type="module" src="../assets/js/site.js"></script>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
  <script type="module" src="../assets/js/map.js"></script>
</body>
</html>`;
  fs.mkdirSync(path.join(rootDir, 'map'), { recursive: true });
  fs.writeFileSync(path.join(rootDir, 'map', 'index.html'), mapHtml, 'utf8');
}

console.log('Build completed successfully!');

// Generate a canonical sitemap and an unrestricted robots.txt for GitHub Pages.
{
  const siteBase = 'https://imadtbn.github.io/weather-today';
  const staticRoutes = [
    '/',
    '/wilayas/',
    '/arab-capitals/',
    '/world-capitals/',
    '/world-search/',
    '/map/',
    '/climate-observatory/',
    '/agriculture-weather/',
    '/alerts/',
    '/favorites/',
    '/marine/',
    '/global-weather/'
  ];

  // Individual Algerian wilaya pages are statically generated at /weather/{slug}/.
  // Every world capital has an independent crawlable weather page under /world-capitals/{slug}/.
  if (cities.length !== 69) {
    throw new Error('Sitemap expects 69 Algerian wilayas; found ' + cities.length);
  }
  if (capitals.length !== 22) {
    throw new Error('Sitemap expects 22 Arab capitals; found ' + capitals.length);
  }

  const routes = [...new Set([
    ...staticRoutes,
    ...cities.map(city => '/weather/' + city.slug + '/'),
    ...worldCapitals.map(city => '/world-capitals/' + city.slug + '/')
  ])];
  const today = new Date().toISOString().slice(0, 10);
  const escapeXml = value => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

  const entries = routes.map(route =>
    '  <url>\n    <loc>' + escapeXml(siteBase + route) + '</loc>\n' +
    '    <lastmod>' + today + '</lastmod>\n  </url>'
  ).join('\n');

  const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries + '\n</urlset>\n';

  fs.writeFileSync(path.join(rootDir, 'sitemap.xml'), sitemap, 'utf8');
  fs.writeFileSync(
    path.join(rootDir, 'robots.txt'),
    '# Allow all compliant search-engine crawlers to access the public site.\n' +
    'User-agent: *\n' +
    'Allow: /\n\n' +
    'Sitemap: ' + siteBase + '/sitemap.xml\n',
    'utf8'
  );
  console.log('Generated sitemap with ' + routes.length + ' canonical URLs: ' + cities.length +
    ' wilaya pages and ' + worldCapitals.length + ' independent world-capital pages.');
}


/* Weather Today AdSense integration: applied to every generated HTML page. */
{
  const htmlFiles = [];
  function collectHtml(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) collectHtml(fullPath);
      else if (entry.isFile() && entry.name.endsWith('.html') &&
               !entry.name.endsWith('.template.html') &&
               !entry.name.startsWith('google')) htmlFiles.push(fullPath);
    }
  }

  collectHtml(rootDir);
  let updated = 0;
  for (const filePath of htmlFiles) {
    let html = fs.readFileSync(filePath, 'utf8');
    const depth = path.relative(rootDir, path.dirname(filePath))
      .split(path.sep).filter(Boolean).length;
    const rel = depth ? '../'.repeat(depth) : './';
    const cssHref = rel + 'assets/css/adsense.css';
    const refreshCssHref = rel + 'assets/css/refresh.css';
    const jsSrc = rel + 'assets/js/adsense.js';
    let changed = false;
    const profiledHtml = applySeoKeywordProfile(html, path.relative(rootDir, filePath));
    if (profiledHtml !== html) {
      html = profiledHtml;
      changed = true;
    }

    // Google Search Console ownership verification and Google Tag Manager.
    const headAtForTracking = html.toLowerCase().indexOf('</head>');
    if (headAtForTracking >= 0) {
      let trackingMarkup = '';
      if (!html.includes('google-site-verification')) {
        trackingMarkup += '  <meta name="google-site-verification" content="f5Xi4oFx0v5dN6iPZd9qCw-7vnc3vIbAeYF9jr4vwVM">\n';
      }
      if (!html.includes('GTM-NR5JGQ36')) {
        trackingMarkup += '  <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-NR5JGQ36"></script>\n' +
          '  <script>\n' +
          '    window.dataLayer = window.dataLayer || [];\n' +
          '    function gtag(){dataLayer.push(arguments); }\n' +
          "    gtag('js', new Date());\n" +
          '  </script>\n';
      }
      if (trackingMarkup) {
        html = html.slice(0, headAtForTracking) + trackingMarkup + html.slice(headAtForTracking);
        changed = true;
      }
    }

    const headAt = html.toLowerCase().indexOf('</head>');
    if (!html.includes('adsense.css') && headAt >= 0) {
      html = html.slice(0, headAt) +
        '  <link rel="stylesheet" href="' + cssHref + '">' + '\n' +
        html.slice(headAt);
      changed = true;
    }

    // Apply the shared visual system after page-specific styles on every route.
    const refreshHeadAt = html.toLowerCase().indexOf('</head>');
    if (!html.includes('assets/css/refresh.css') && refreshHeadAt >= 0) {
      html = html.slice(0, refreshHeadAt) +
        '  <link rel="stylesheet" href="' + refreshCssHref + '">' + '\n' +
        html.slice(refreshHeadAt);
      changed = true;
    }

    // Warm up third-party origins without making their scripts blocking.
    if (!html.includes('rel="preconnect" href="https://www.googletagmanager.com"')) {
      const preconnect = '  <link rel="preconnect" href="https://www.googletagmanager.com">\n' +
        '  <link rel="preconnect" href="https://pagead2.googlesyndication.com">\n';
      const headStart = html.toLowerCase().indexOf('<head>');
      if (headStart >= 0) {
        const insertAt = headStart + '<head>'.length;
        html = html.slice(0, insertAt) + '\n' + preconnect + html.slice(insertAt);
        changed = true;
      }
    }

    // Add a consistent SEO baseline when a route template omitted share metadata.
    const seoHeadEnd = html.toLowerCase().indexOf('</head>');
    if (seoHeadEnd >= 0) {
      let seoMarkup = '';
      if (!html.includes('name="keywords"')) {
        seoMarkup += '  <meta name="keywords" content="الطقس اليوم, توقعات الطقس, حالة الطقس الآن, درجات الحرارة, الطقس في الجزائر, weather forecast, météo">\n';
      }
      const isPhotoOptionalCapital = filePath.includes(path.join('world-capitals', path.sep)) && !html.includes('class="capital-hero__photo"');
      if (!html.includes('property="og:image"') && !isPhotoOptionalCapital) {
        seoMarkup += '  <meta property="og:image" content="' + SITE_URL + 'assets/icon.svg">\n' +
          '  <meta property="og:image:alt" content="Weather Today — الطقس اليوم">\n';
      }
      if (!html.includes('name="twitter:title"')) {
        const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
        const descriptionMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
        seoMarkup += '  <meta name="twitter:title" content="' + (titleMatch ? titleMatch[1].replace(/"/g, '&quot;') : 'Weather Today | الطقس اليوم') + '">\n' +
          '  <meta name="twitter:description" content="' + (descriptionMatch ? descriptionMatch[1].replace(/"/g, '&quot;') : 'توقعات الطقس الحالية والساعية والأسبوعية للمدن حول العالم.') + '">\n';
      }
      if (seoMarkup) {
        html = html.slice(0, seoHeadEnd) + seoMarkup + html.slice(seoHeadEnd);
        changed = true;
      }
    }

    if (!html.includes('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js')) {
      const at = html.toLowerCase().indexOf('</head>');
      if (at >= 0) {
        html = html.slice(0, at) +
          '  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5656416032906373" crossorigin="anonymous"></script>' + '\n' +
          html.slice(at);
        changed = true;
      }
    }

    if (filePath === path.join(rootDir, 'index.html') && !html.includes('id="seo-faq"')) {
      const faqMarkup = '\n' +
        '  <section id="seo-faq" class="content-section seo-faq" aria-labelledby="seo-faq-title">\n' +
        '    <div class="section-heading"><div><span class="eyebrow">06 — أسئلة شائعة</span><h2 id="seo-faq-title">أسئلة عن الطقس والتوقعات</h2></div><p>إجابات مختصرة تساعدك على قراءة النشرة الجوية واختيار مدينتك بسرعة.</p></div>\n' +
        '    <div class="faq-grid">\n' +
        '      <details><summary>كيف أتابع حالة الطقس في مدينتي؟</summary><p>استخدم البحث العالمي في أعلى الصفحة واكتب اسم المدينة أو البلدة بالعربية أو بالفرنسية أو بالإنجليزية، ثم اختر النتيجة المناسبة.</p></details>\n' +
        '      <details><summary>هل يعرض الموقع توقعات الساعات والأيام القادمة؟</summary><p>نعم، تعرض صفحات المدن القراءة الحالية والتوقعات الساعية وتوقعات سبعة أيام مع الحرارة والرياح واحتمال هطول الأمطار.</p></details>\n' +
        '      <details><summary>ما مصدر بيانات الطقس؟</summary><p>يعتمد الموقع على Open-Meteo للبيانات الجوية، بينما تبقى التحذيرات الرسمية مرجعًا أساسيًا في الحالات الجوية الخطرة.</p></details>\n' +
        '      <details><summary>هل يغطي الموقع ولايات الجزائر وعواصم العالم؟</summary><p>يوفر Weather Today صفحات مستقلة لولايات الجزائر الـ69، والعواصم العربية، و195 عاصمة حول العالم.</p></details>\n' +
        '    </div>\n' +
        '  </section>\n' +
        '  <script type="application/ld+json">{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":"كيف أتابع حالة الطقس في مدينتي؟","acceptedAnswer":{"@type":"Answer","text":"استخدم البحث العالمي في أعلى الصفحة واختر المدينة أو البلدة المناسبة."}},{"@type":"Question","name":"هل يعرض الموقع توقعات الساعات والأيام القادمة؟","acceptedAnswer":{"@type":"Answer","text":"نعم، تعرض صفحات المدن القراءة الحالية وتوقعات سبعة أيام."}},{"@type":"Question","name":"ما مصدر بيانات الطقس؟","acceptedAnswer":{"@type":"Answer","text":"يعتمد الموقع على Open-Meteo، مع الرجوع إلى التحذيرات الرسمية عند الحالات الخطرة."}}]}</script>\n';
      const mainClose = html.toLowerCase().lastIndexOf('</main>');
      if (mainClose >= 0) {
        html = html.slice(0, mainClose) + faqMarkup + html.slice(mainClose);
        changed = true;
      }
    }

    if (!html.includes('data-ad-slot="7867079394"')) {
      const openTagPattern = new RegExp('<(section|div)\\b[^>]*>', 'gi');
      let match;
      while ((match = openTagPattern.exec(html))) {
        const classMatch = match[0].match(/class=["']([^"']+)["']/i);
        if (!classMatch) continue;
        const tokens = classMatch[1].split(/\s+/);
        if (!tokens.some(token => token === 'hero' || token.endsWith('-hero') ||
                                  token.startsWith('hero-'))) continue;

        const tag = match[1].toLowerCase();
        const tagPattern = new RegExp('</?' + tag + '\\b[^>]*>', 'gi');
        tagPattern.lastIndex = match.index;
        let nesting = 0;
        let tagMatch;
        let closeEnd = -1;
        while ((tagMatch = tagPattern.exec(html))) {
          if (tagMatch[0].startsWith('</')) nesting--;
          else if (!tagMatch[0].endsWith('/>')) nesting++;
          if (nesting === 0) {
            closeEnd = tagPattern.lastIndex;
            break;
          }
        }

        if (closeEnd >= 0) {
          const ad = '\n    <!-- إعلانات ضمن المقال 01 -->\n' +
            '    <div class="ad-container ad-container--fluid" data-ad-placement="after-hero">\n' +
            '      <ins class="adsbygoogle" style="display:block" data-ad-format="fluid"\n' +
            '           data-ad-layout-key="-fr+57+4a-dc+8g"\n' +
            '           data-ad-client="ca-pub-5656416032906373" data-ad-slot="7867079394"></ins>\n' +
            '    </div>\n';
          html = html.slice(0, closeEnd) + ad + html.slice(closeEnd);
          changed = true;
        }
        break;
      }
    }

    if (!html.includes('data-ad-slot="3143411927"')) {
      const footerAt = html.toLowerCase().indexOf('<footer');
      if (footerAt >= 0) {
        const ad = '\n  <!-- إعلانات صورية 01 -->\n' +
          '  <div class="ad-container ad-container--responsive" data-ad-placement="before-footer">\n' +
          '    <ins class="adsbygoogle" style="display:block"\n' +
          '         data-ad-client="ca-pub-5656416032906373" data-ad-slot="3143411927"\n' +
          '         data-ad-format="auto" data-full-width-responsive="true"></ins>\n' +
          '  </div>\n';
        html = html.slice(0, footerAt) + ad + html.slice(footerAt);
        changed = true;
      }
    }

    if (!html.includes('assets/js/adsense.js')) {
      const bodyAt = html.toLowerCase().lastIndexOf('</body>');
      if (bodyAt >= 0) {
        html = html.slice(0, bodyAt) +
          '  <script defer src="' + jsSrc + '"></script>' + '\n' +
          html.slice(bodyAt);
        changed = true;
      }
    }


        // === ترقية Weather Today: بحث عالمي + Twitter Cards + lazy-load ===
    if (!html.includes('assets/js/universal-search.js')) {
      const usSrc = jsSrc.replace('adsense.js', 'universal-search.js');
      const bodyAt2 = html.toLowerCase().lastIndexOf('</body>');
      if (bodyAt2 >= 0) {
        html = html.slice(0, bodyAt2) +
          '  <script type="module" src="' + usSrc + '"></script>\n' +
          html.slice(bodyAt2);
        changed = true;
      }
    }

    if (!html.includes('name="twitter:card"')) {
      const headEnd = html.toLowerCase().indexOf('</head>');
      if (headEnd >= 0) {
        html = html.slice(0, headEnd) +
          '  <meta name="twitter:card" content="summary_large_image">\n' +
          html.slice(headEnd);
        changed = true;
      }
    }

    const faviconLink = html.match(/<link\b[^>]*rel=["']icon["'][^>]*href=["']([^"']*favicon\.svg)["'][^>]*>/i);
    if (faviconLink && !/rel=["']apple-touch-icon["']/i.test(html)) {
      const prefix = faviconLink[1].replace(/favicon\.svg$/i, "");
      html = html.replace(faviconLink[0], faviconLink[0] + '\n  <link rel="apple-touch-icon" href="' + prefix + 'assets/icons/apple-touch-icon.png">');
      changed = true;
    }

    const lazyBefore = html;
    html = html.replace(/<img\b(?![^>]*\bloading=)(?![^>]*favicon\.svg)/gi, '<img loading="lazy"');
    if (html !== lazyBefore) changed = true;

    
    const normalizedHtml = html.replace(/[ \t]+$/gm, '');
    if (normalizedHtml !== html) {
      html = normalizedHtml;
      changed = true;
    }

    if (changed) {
      fs.writeFileSync(filePath, html, 'utf8');
      updated++;
    }
  }
  console.log('Applied AdSense placements to ' + updated +
    ' HTML pages (where matching hero/footer landmarks exist).');
}
