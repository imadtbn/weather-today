// weather-insights-plus.js — جودة الهواء (AQI) + مؤشر UV + شروق/غروب الشمس
const metaEl = document.getElementById("wt-city-meta");
const host = document.getElementById("weather-insights-plus");
if (metaEl && host) {
  const meta = JSON.parse(metaEl.textContent);
  const { lat, lon } = meta;

  const AQI_LEVELS = [
    [50, "جيدة", "#22a06b"], [100, "متوسطة", "#c9a227"],
    [150, "ضارة لحساسية", "#e08a2e"], [200, "ضارة", "#d9534f"],
    [300, "خطرة جدًا", "#8e44ad"], [Infinity, "خطرة", "#7a1f1f"]
  ];
  const aqiInfo = (v) => AQI_LEVELS.find(([max]) => v <= max).slice(1);

  async function load() {
    host.innerHTML = '<p class="insight-loading">جارٍ تحميل مؤشرات الهواء والأشعة…</p>';
    try {
      const [aq, fc] = await Promise.all([
        fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide&timezone=auto`).then(r => r.json()),
        fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=uv_index&daily=sunrise,sunset,uv_index_max&timezone=auto&forecast_days=1`).then(r => r.json())
      ]);
      const c = aq.current || {};
      const [label, color] = aqiInfo(c.us_aqi ?? 0);
      const d = (fc.daily || {}).time?.[0] ? fc.daily : null;
      const fmt = (t) => new Date(t).toLocaleTimeString("ar-DZ", { hour: "2-digit", minute: "2-digit" });

      host.innerHTML = `
        <article class="insight-card aqi-card">
          <h3>جودة الهواء</h3>
          <p class="aqi-value" style="color:${color}">${c.us_aqi ?? "—"}</p>
          <p class="aqi-label">${label} (US AQI)</p>
          <ul class="aqi-pollutants">
            <li>PM2.5: <b>${c.pm2_5 ?? "—"}</b> µg/m³</li>
            <li>PM10: <b>${c.pm10 ?? "—"}</b> µg/m³</li>
            <li>O₃: <b>${c.ozone ?? "—"}</b> µg/m³</li>
            <li>NO₂: <b>${c.nitrogen_dioxide ?? "—"}</b> µg/m³</li>
          </ul>
        </article>
        <article class="insight-card uv-card">
          <h3>مؤشر الأشعة فوق البنفسجية</h3>
          <p class="uv-value">${fc.current?.uv_index ?? "—"}</p>
          <p>الحد الأقصى اليوم: <b>${d?.uv_index_max?.[0] ?? "—"}</b></p>
          <p class="uv-hint">${(fc.current?.uv_index ?? 0) >= 6 ? "تجنب التعرض المباشر ظهرًا." : (fc.current?.uv_index ?? 0) >= 3 ? "يُنصح باستخدام واقٍ شمسي." : "مخاطر ضئيلة — مناسب للأنشطة الخارجية."}</p>
        </article>
        <article class="insight-card sun-card">
          <h3>الشمس اليوم</h3>
          <p>الشروق: <b>${d ? fmt(d.sunrise[0]) : "—"}</b></p>
          <p>الغروب: <b>${d ? fmt(d.sunset[0]) : "—"}</b></p>
          ${d ? `<p>طول النهار: <b>${(() => { const ms = new Date(d.sunset[0]) - new Date(d.sunrise[0]); const h = Math.floor(ms / 36e5), m = Math.round(ms % 36e5 / 6e4); return `${h} س ${m} د`; })()}</b></p>` : ""}
        </article>`;
    } catch {
      host.innerHTML = '<p class="insight-loading">تعذّر تحميل المؤشرات حاليًا.</p>';
    }
  }
  load();
}
