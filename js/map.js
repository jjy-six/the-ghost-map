import {contains, setupSpatialSelection} from "./spatial-selection.js";
import {setupKde} from "./kde.js";
import {setupWater} from "./water.js";

const $ = (id) => document.getElementById(id);
const types = ["streets", "deaths", "pumps"];
const names = { streets: "道路", deaths: "死亡地点", pumps: "水泵" };
const defaultDetail = "尚未选择地图要素。";
const weight = (items) => items.reduce((sum, item) => sum + item.properties.Count, 0);
const broadStreetId = 9;
const pumpName = ({id}) => id === broadStreetId ? "Broad Street 水泵" : `水泵 ${id}`;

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
  const broad = collections[2].features.find(({properties}) => properties.id === broadStreetId).properties;
  const pumpPicker = $("pump-picker");
  let selected;
  let hovered;
  let region;
  let water;
  let lastTouch = -Infinity;
  const fmt = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 6 });
  const fields = {
    deaths: [["记录 ID", "id"], ["该地点记录的死亡人数", "Count"]],
    pumps: [["原始水泵 ID", "id"], ["Easting（米）", "Easting"], ["Northing（米）", "Northing"]]
  };
  const text = (key, props) => key === "deaths"
    ? `死亡地点 ${props.id} · ${props.Count} 例记录死亡`
    : `${pumpName(props)} · 原始 ID ${props.id}`;

  function pumpContext(props) {
    if (props.id === broadStreetId) return "1855 年图示于 Broad Street 与 Cambridge Street 交会处附近。";
    const angle = Math.atan2(props.Easting - broad.Easting, props.Northing - broad.Northing);
    const directions = ["北","东北","东","东南","南","西南","西","西北"];
    const direction = directions[(Math.round(angle / (Math.PI / 4)) + 8) % 8];
    return `图上位于 Broad Street 水泵${direction}侧，历史名称待核。`;
  }

  function style(target, active) {
    const { layer, key } = target;
    if (key === "deaths") {
      const color = water?.style(target.props.id) ?? {};
      layer.setStyle({color:active ? "#242822" : color.highlight ? "#315d70" : color.fillColor ?? "#963d36",
        fillColor:color.fillColor ?? "#963d36",weight:active ? 2.5 : color.highlight ? 2 : 1,
        opacity:active || !color.muted ? 1 : .3,
        fillOpacity:active ? .95 : color.muted ? .22 : .68});
    }
    else layer.getElement()?.classList.toggle("selected", active);
  }

  function select(target) {
    if (selected) style(selected, false);
    selected = target;
    if (target?.key === "pumps") water?.choose(target.props.id);
    renderDetails();
  }

  function renderDetails() {
    const target = selected;
    const detail = $("details");
    $("clear-feature").disabled = !target;
    pumpPicker.value = target?.key === "pumps" ? target.props.id : "";
    if (!target) {
      detail.textContent = defaultDetail;
      return;
    }
    style(target, true);
    const heading = document.createElement("strong");
    heading.textContent = target.key === "pumps" ? pumpName(target.props) : names[target.key];
    const list = document.createElement("dl");
    const values = fields[target.key].map(([label,key])=>[label,fmt.format(target.props[key])+(key==="Count"?" 例":"")]);
    if (target.key === "deaths") values.push(...(water?.detail(target.props.id) ?? []));
    for (const [label, value] of values) {
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value;
      const item = document.createElement("div");
      item.append(dt, dd);
      list.append(item);
    }
    detail.replaceChildren(heading, list);
    if (target.key === "pumps") {
      const note = document.createElement("p");
      note.className = "control-note";
      note.textContent = pumpContext(target.props);
      detail.append(note);
    }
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
              icon: L.divIcon({ className: props.id === broadStreetId ? "pump-marker broad" : "pump-marker",
                html: "<span></span>", iconSize: [26, 26] }) });
        const target = { key, layer, props, radius: Math.max(12, radius + 5), included: true };
        targets.push(target);
        layer.bindTooltip(text(key, props), { offset: [8, -4] });
        layer.on("add", () => {
          layer.getElement()?.setAttribute("data-record-id", props.id);
          style(target, selected === target);
        });
        return layer;
      }
    }).addTo(map);
  });

  const bounds = L.featureGroup(Object.values(groups)).getBounds();
  const reset = () => map.fitBounds(bounds, { padding: [21, 21], maxZoom: 17.5, animate: false });
  reset();
  L.control.scale({imperial:false}).addTo(map);
  $("reset").addEventListener("click", reset);
  $("clear-feature").addEventListener("click", () => select());
  const pumpTargets = targets.filter((target) => target.key === "pumps");
  for (const target of pumpTargets) {
    pumpPicker.add(new Option(text("pumps", target.props), target.props.id));
  }
  function locatePump(id) {
    const target = pumpTargets.find(({props}) => props.id === id);
    if (!target || spatial.isDrawing()) return;
    const pumps = document.querySelector('[data-layer="pumps"]');
    if (!pumps.checked) pumps.click();
    map.setView(target.layer.getLatLng(), Math.max(17, map.getZoom()), {animate:false});
    select(target);
    $("map").scrollIntoView({block:"nearest"});
  }
  pumpPicker.addEventListener("change", () => locatePump(Number(pumpPicker.value)));
  for (const link of document.querySelectorAll("[data-open-controls]")) {
    link.addEventListener("click", (event) => {
      const group = $(link.dataset.openControls);
      group.open = true;
      const summary = group.querySelector("summary");
      event.preventDefault();
      summary.scrollIntoView({block:"nearest"});
      summary.focus({preventScroll:true});
    });
  }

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
  const spatial = setupSpatialSelection(map, (next) => {
    region = next;
    filter();
  }, () => {
    hovered?.layer.closeTooltip();
    hovered = undefined;
    $("map").style.cursor = "";
  });
  map.on("click", (event) => {
    if (!spatial.isDrawing()) select(hit(event));
  });
  map.on("mousemove", (event) => {
    if (spatial.isDrawing()) return;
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
  const deathTargets = targets.filter((target) => target.key === "deaths");
  for (const target of deathTargets) target.projected = spatial.project(target.layer.getLatLng());
  $("representation").addEventListener("change", (event) => {
    const uniform = event.target.value === "uniform";
    for (const target of deathTargets) {
      const radius = uniform ? 3.2 : 3.2 * Math.sqrt(target.props.Count);
      target.layer.setRadius(radius);
      target.radius = Math.max(12, radius + 5);
    }
    $("representation-note").textContent = uniform ? "所有地点使用相同的圆点大小。" : "圆面积表示该地点记录的死亡人数。";
  });
  const total = weight(deaths);
  const sortedWeights = deaths.map((feature) => feature.properties.Count);
  const first = Math.min(...sortedWeights);
  const last = Math.max(...sortedWeights);
  const min = $("min");
  const max = $("max");
  const bins = new Map();
  sortedWeights.forEach((n) => bins.set(n, (bins.get(n) ?? 0) + 1));
  const peak = Math.ceil(Math.max(...bins.values()) / 10) * 10;
  const histogram = $("histogram");
  let inspected;
  function inspect(button) {
    inspected = button;
    $("chart-bin-detail").textContent = button.title;
  }
  histogram.style.setProperty("--bins", last - first + 1);
  for (const tick of [peak, peak / 2, 0]) {
    const label = document.createElement("span");
    label.textContent = tick;
    $("chart-scale").append(label);
  }
  for (let n = first; n <= last; n++) {
    min.add(new Option(n, n));
    max.add(new Option(n, n));
    const btn = document.createElement("button");
    btn.className = "bin";
    btn.dataset.count = n;
    btn.type = "button";
    btn.innerHTML = `<span class="bin-track" aria-hidden="true"><span class="unmatched"></span><i></i></span><span>${n}</span>`;
    btn.addEventListener("pointerenter", () => inspect(btn));
    btn.addEventListener("focus", () => inspect(btn));
    btn.addEventListener("click", () => {
      inspect(btn);
      min.value = max.value = n;
      filter();
      $("map-section").scrollIntoView();
    });
    histogram.append(btn);
  }
  function filter() {
    const low = Number(min.value);
    const high = Number(max.value);
    const hits = new Map();
    let places = 0;
    let count = 0;
    for (const target of deathTargets) {
      const value = target.props.Count;
      target.included = value >= low && value <= high && contains(region, target.projected);
      if (target.included) groups.deaths.addLayer(target.layer);
      else groups.deaths.removeLayer(target.layer);
      if (target.included) {
        hits.set(value, (hits.get(value) ?? 0) + 1);
        places++;
        count += value;
      }
    }
    if (selected && !selected.included) select();
    if (hovered && !hovered.included) {
      hovered.layer.closeTooltip();
      hovered = undefined;
    }
    $("results").replaceChildren();
    for (const line of [`${places} / ${deaths.length} 个死亡地点`,
      `${count} / ${total} 例记录死亡`]) {
      const metric = document.createElement("strong");
      metric.textContent = line;
      $("results").append(metric);
    }
    const condition = low === high ? `${low} 例` : `${low} 至 ${high} 例`;
    const explanation = document.createElement("div");
    explanation.textContent = `每个地点记录 ${condition}；${region ? (region.type === "rectangle" ? "矩形范围内" : "多边形范围内") : "不限空间范围"}。`;
    $("results").append(explanation);
    if (!places) $("results").append("当前范围没有符合条件的地点。");
    $("chart-summary").textContent = `当前符合条件 ${places} 个地点，全部数据 ${deaths.length} 个地点。`;
    for (const button of histogram.children) {
      const n = Number(button.dataset.count);
      const active = hits.get(n) ?? 0;
      const all = bins.get(n) ?? 0;
      const label = `${n} 例：符合 ${active} / ${all} 个地点`;
      button.style.setProperty("--match", `${active / peak * 100}%`);
      button.style.setProperty("--rest", `${(all - active) / peak * 100}%`);
      button.dataset.match = active;
      button.dataset.total = all;
      button.title = label;
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(low === high && low === n));
    }
    if (inspected) inspect(inspected);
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
  setupKde(map).catch((error) => {
    $("kde-status").textContent = `密度分析不可用。 ${error.message}`;
  });
  setupWater(map, {
    locate:locatePump,
    drawing:spatial.isDrawing,
    refresh() {
      for (const target of deathTargets) style(target, selected === target);
      if (selected?.key === "deaths") renderDetails();
    },
    selectRegion(info) {
      select();
      $("clear-feature").disabled = false;
      $("details").textContent = `${info.name} · Voronoi 几何分区。面积 ${fmt.format(Math.round(info.area_m2))} m²。全量归属 ${info.places} 个地点、${info.deaths} 例记录死亡。`;
    }
  }).then((controller) => {
    water = controller;
    if (selected?.key === "pumps") water.choose(selected.props.id);
    if (selected) renderDetails();
  }).catch((error) => {
    $("water-load-status").textContent = `供水分析不可用。 ${error.message}`;
  });
}

init().catch((error) => {
  $("status").textContent = `地图加载失败。 ${error.message}`;
  console.error(error);
});
