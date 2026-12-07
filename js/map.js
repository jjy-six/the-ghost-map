const $ = (id) => document.getElementById(id);
const types = ["streets", "deaths", "pumps"];
const names = { streets: "道路", deaths: "死亡地点", pumps: "水泵" };
const defaultDetail = "尚未选择地图要素。";
const weight = (items) => items.reduce((sum, item) => sum + item.properties.Count, 0);

async function init() {
  if (!window.L) throw new Error("地图组件未加载。");
  const map = L.map("map", {
    zoomSnap: 0.25, zoomDelta: 0.5, scrollWheelZoom: false,
    touchZoom: false, attributionControl: true
  });
  map.attributionControl.setPrefix(false).addAttribution(
    '<a href="https://cran.r-project.org/web/packages/SnowData/index.html">SnowData 1.0.0</a> · <a href="./data/COPYING">GPL-3</a> · <a href="https://leafletjs.com/">Leaflet</a>');
  const collections = await Promise.all(types.map(async (type) => {
    const response = await fetch(new URL(`../data/${type}.geojson`, import.meta.url));
    if (!response.ok) throw new Error(`${names[type]}数据请求失败（HTTP ${response.status}）。`);
    return response.json();
  }));
  for (const type of types) map.createPane(type).style.zIndex = 410 + types.indexOf(type) * 10;
  const groups = {};
  const targets = [];
  let selected;
  let hovered;
  let lastTouch = -Infinity;
  const fmt = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 6 });
  const fields = {
    deaths: [["记录 ID", "id"], ["该地点记录的死亡人数", "Count"]],
    pumps: [["原始水泵 ID", "id"], ["Easting（米）", "Easting"], ["Northing（米）", "Northing"]]
  };
  const text = (key, props) => key === "deaths"
    ? `死亡地点 ${props.id} · ${props.Count} 例记录死亡`
    : `水泵 · 原始 ID ${props.id}`;

  function style(target, active) {
    const { layer, key } = target;
    if (key === "deaths") layer.setStyle({ color: active ? "#242822" : "#963d36",
      weight: active ? 2.5 : 1, fillOpacity: active ? 0.95 : 0.68 });
    else layer.getElement()?.classList.toggle("selected", active);
  }

  function select(target) {
    if (selected) style(selected, false);
    selected = target;
    const detail = $("details");
    if (!target) {
      detail.textContent = defaultDetail;
      return;
    }
    style(target, true);
    const heading = document.createElement("strong");
    heading.textContent = names[target.key];
    const list = document.createElement("dl");
    for (const [label, key] of fields[target.key]) {
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = fmt.format(target.props[key]) + (key === "Count" ? " 例" : "");
      list.append(dt, dd);
    }
    detail.replaceChildren(heading, list);
  }

  collections.forEach((data, index) => {
    const key = types[index];
    groups[key] = L.geoJSON(data, {
      pane: key,
      interactive: key !== "streets",
      style: key === "streets" ? { color: "#a99573", weight: 2.2, opacity: 0.9 } : undefined,
      pointToLayer(feature, xy) {
        const props = feature.properties;
        const radius = key === "deaths" ? 3.2 * Math.sqrt(props.Count) : 12;
        const layer = key === "deaths"
          ? L.circleMarker(xy, { pane: key, radius, color: "#963d36", weight: 1, fillOpacity: 0.68 })
          : L.marker(xy, { pane: key, keyboard: true, bubblingMouseEvents: true, title: text(key, props),
              icon: L.divIcon({ className: "pump-marker", html: "<span></span>", iconSize: [26, 26] }) });
        const target = { key, layer, props, radius: Math.max(12, radius + 5), included: true };
        targets.push(target);
        layer.bindTooltip(text(key, props), { offset: [8, -4] });
        layer.on("add", () => style(target, selected === target));
        return layer;
      }
    }).addTo(map);
  });

  const bounds = L.featureGroup(Object.values(groups)).getBounds();
  const reset = () => map.fitBounds(bounds, { padding: [21, 21], maxZoom: 17.5, animate: false });
  reset();
  $("reset").addEventListener("click", reset);

  // Direct hits have priority. Otherwise use the closest visible point in CSS pixels.
  function hit(event) {
    const original = event.originalEvent;
    const point = event.containerPoint;
    const pointer = original.target;
    const touch = original.pointerType === "touch" || original.sourceCapabilities?.firesTouchEvents
      || performance.now() - lastTouch < 800;
    let nearest;
    let distance = Infinity;
    for (const target of targets) {
      if (!target.included || !map.hasLayer(target.layer)) continue;
      if (target.layer.getElement()?.contains(pointer)) return target;
      const offset = map.latLngToContainerPoint(target.layer.getLatLng()).distanceTo(point);
      if (offset <= (touch ? Math.max(22, target.radius) : target.radius) && offset < distance) {
        nearest = target;
        distance = offset;
      }
    }
    return nearest;
  }
  map.on("click", (event) => select(hit(event)));
  map.on("mousemove", (event) => {
    const next = hit(event);
    if (next === hovered) return;
    hovered?.layer.closeTooltip();
    hovered = next;
    hovered?.layer.openTooltip();
    $("map").style.cursor = next ? "pointer" : "";
  });
  $("map").addEventListener("pointerleave", () => {
    hovered?.layer.closeTooltip();
    hovered = undefined;
  });
  $("map").addEventListener("touchstart", () => { lastTouch = performance.now(); }, { passive: true });

  const deaths = collections[1].features;
  const total = weight(deaths);
  const sortedWeights = deaths.map((feature) => feature.properties.Count);
  const first = Math.min(...sortedWeights);
  const last = Math.max(...sortedWeights);
  const min = $("min");
  const max = $("max");
  const bins = new Map();
  sortedWeights.forEach((n) => bins.set(n, (bins.get(n) ?? 0) + 1));
  const peak = Math.max(...bins.values());
  const histogram = $("histogram");
  for (let n = first; n <= last; n++) {
    min.add(new Option(n, n));
    max.add(new Option(n, n));
    const btn = document.createElement("button");
    btn.className = "bin";
    btn.dataset.count = n;
    const count = bins.get(n) ?? 0;
    btn.innerHTML = `<span>${n} 例</span><i aria-hidden="true" style="width:${count / peak * 100}%"></i><b>${count} 个</b>`;
    btn.addEventListener("click", () => {
      min.value = max.value = n;
      filter();
      $("map-section").scrollIntoView();
    });
    histogram.append(btn);
  }
  function filter() {
    const low = Number(min.value);
    const high = Number(max.value);
    const hits = deaths.filter(({ properties: { Count } }) => Count >= low && Count <= high);
    for (const target of targets) {
      if (target.key !== "deaths") continue;
      target.included = target.props.Count >= low && target.props.Count <= high;
      if (target.included) groups.deaths.addLayer(target.layer);
      else groups.deaths.removeLayer(target.layer);
    }
    if (selected && !selected.included) select();
    if (hovered && !hovered.included) {
      hovered.layer.closeTooltip();
      hovered = undefined;
    }
    const count = weight(hits);
    $("results").replaceChildren();
    for (const line of [`${hits.length} / ${deaths.length} 个死亡地点`,
      `${count} / ${total} 例记录死亡`]) {
      const metric = document.createElement("strong");
      metric.textContent = line;
      $("results").append(metric);
    }
    if (!hits.length) $("results").append("当前范围没有符合条件的地点。");
    for (const button of histogram.children) {
      button.setAttribute("aria-pressed", String(low === high && low === Number(button.dataset.count)));
    }
  }
  min.addEventListener("change", () => {
    if (Number(min.value) > Number(max.value)) max.value = min.value;
    filter();
  });
  max.addEventListener("change", () => {
    if (Number(max.value) < Number(min.value)) min.value = max.value;
    filter();
  });
  function clear() {
    min.value = first;
    max.value = last;
    filter();
  }
  $("clear").addEventListener("click", clear);
  clear();
  for (const input of document.querySelectorAll("[data-layer]")) {
    const key = input.dataset.layer;
    input.addEventListener("change", () => {
      if (input.checked) groups[key].addTo(map);
      else {
        groups[key].remove();
        if (selected?.key === key) select();
        if (hovered?.key === key) hovered = undefined;
      }
    });
  }
  const touchPan = $("touch-pan");
  if (navigator.maxTouchPoints > 0) {
    touchPan.hidden = false;
    function setTouchPan(active) {
      if (active) {
        map.dragging.enable();
        map.touchZoom.enable();
      } else {
        map.dragging.disable();
        map.touchZoom.disable();
      }
      $("map").classList.toggle("page-pan", !active);
      touchPan.setAttribute("aria-pressed", String(active));
      touchPan.textContent = active ? "关闭触屏拖动" : "开启触屏拖动";
    }
    setTouchPan(!matchMedia("(pointer: coarse)").matches);
    touchPan.addEventListener("click", () => setTouchPan(!map.dragging.enabled()));
  }
  $("total-places").textContent = deaths.length;
  $("total-deaths").textContent = total;
  $("total-pumps").textContent = collections[2].features.length;
  $("total-streets").textContent = collections[0].features.length;
  $("controls").disabled = false;
  $("status").textContent = "SnowData 1.0.0 · 1854 年记录";
}

init().catch((error) => {
  $("status").textContent = `地图加载失败。 ${error.message}`;
  console.error(error);
});
