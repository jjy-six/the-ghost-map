const $ = (id) => document.getElementById(id);
const base = new URL("../data/kde/", import.meta.url);
const names = { locations: "地点等权", deaths: "死亡人数加权" };
const units = { locations: "地点／km²", deaths: "例记录死亡／km²" };
const number = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 1 });

export async function setupKde(map) {
  const response = await fetch(new URL("parameters.json", base));
  if (!response.ok) throw new Error(`参数请求失败（${response.status}）`);
  const data = await response.json();
  const controls = $("kde-controls");
  const visible = $("kde-visible");
  const mode = $("kde-weight");
  const bandwidth = $("kde-bandwidth");
  const opacity = $("kde-opacity");
  const pane = map.createPane("kde");
  pane.style.zIndex = 403;
  pane.style.pointerEvents = "none";
  let overlay;
  let activeKey;
  for (const h of data.bandwidths_m) bandwidth.add(new Option(`${h} 米`, h));
  bandwidth.value = data.default_m;

  for (const row of Object.values(data.results)) {
    const tr = document.createElement("tr");
    for (const value of [names[row.mode], row.bandwidth_m, Math.round(row.peak),
      row.components, row.high_area_m2, row.peak_shift_vs_40_m]) {
      const cell = document.createElement("td");
      cell.textContent = typeof value === "number" ? number.format(value) : value;
      tr.append(cell);
    }
    $("kde-results").append(tr);
  }

  function setOpacity() {
    $("kde-opacity-value").textContent = opacity.value + "%";
    overlay?.setOpacity(Number(opacity.value) / 100);
  }

  function show() {
    const h = bandwidth.value;
    const field = mode.value;
    const key = `${field}_${h}`;
    const row = data.results[key];
    const compare = data.comparisons[h];
    $("kde-ramp").style.background = `linear-gradient(90deg, transparent, ${field === "deaths" ? "#7b1e29" : "#963d36"})`;
    $("kde-legend").textContent = `0–${number.format(data.display_ceiling[field])} ${units[field]}；本图峰值 ${number.format(row.peak)}。`;
    $("kde-compare").textContent = `${h} 米下，两种权重的峰值相距 ${number.format(compare.peak_separation_m)} 米；半峰高值区交并比为 ${number.format(compare.high_overlap * 100)}%。`;
    for (const name of Object.keys(names)) {
      const result = data.results[`${name}_${h}`];
      const img = $(`kde-preview-${name}`);
      img.src = new URL(result.image, base).href;
      img.alt = `${names[name]}，${h} 米带宽的 KDE 强度图，北向上。`;
      $(`kde-caption-${name}`).textContent = `${names[name]} · ${h} 米 · 峰值 ${number.format(result.peak)} ${units[name]}`;
    }
    if (overlay && (!visible.checked || activeKey !== key)) {
      overlay.remove();
      overlay = undefined;
    }
    if (visible.checked && !overlay) {
      activeKey = key;
      const next = L.imageOverlay(new URL(row.image, base).href, data.web_bounds_latlon,
        {pane: "kde", interactive: false, opacity: Number(opacity.value) / 100, alt: `${names[field]} KDE`});
      overlay = next;
      $("kde-status").textContent = "正在加载地图叠加层。";
      overlay.on("load", () => {
        if (overlay === next) $("kde-status").textContent = `地图已叠加${names[field]}（${h} 米）。`;
      }).on("error", () => {
        if (overlay !== next) return;
        next.remove();
        overlay = undefined;
        $("kde-status").textContent = "密度图层加载失败，请切换后重试。";
      }).addTo(map);
    } else if (!visible.checked) {
      $("kde-status").textContent = "地图密度叠加层已隐藏。";
    }
    setOpacity();
  }
  visible.addEventListener("change", show);
  mode.addEventListener("change", show);
  bandwidth.addEventListener("change", show);
  opacity.addEventListener("input", setOpacity);
  show();
  controls.disabled = false;
}
