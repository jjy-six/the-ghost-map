const epsilon = 1e-6;
const cross = ([a, b], [c, d], [x, y]) => (c - a) * (y - b) - (d - b) * (x - a);
const distance = ([x, y], [a, b]) => Math.hypot(x - a, y - b);

function onSegment(a, b, p) {
  return Math.abs(cross(a, b, p)) <= epsilon * distance(a, b)
    && [0, 1].every((i) => p[i] >= Math.min(a[i], b[i]) - epsilon
      && p[i] <= Math.max(a[i], b[i]) + epsilon);
}

export function contains(region, point) {
  if (!region) return true;
  const { type, vertices } = region;
  if (type === "rectangle") {
    return [0, 1].every((i) => point[i] >= Math.min(vertices[0][i], vertices[1][i]) - epsilon
      && point[i] <= Math.max(vertices[0][i], vertices[1][i]) + epsilon);
  }
  let inside = false;
  const [x, y] = point;
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    if (onSegment(a, b, point)) return true;
    if ((a[1] > y) !== (b[1] > y) && x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])) {
      inside = !inside;
    }
  }
  return inside;
}

function validPolygon(points) {
  const n = points.length;
  if (n < 3) return false;
  let area = 0;
  const [x, y] = points[0];
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % n];
    const next = points[(i + 2) % n];
    area += (a[0] - x) * (b[1] - y) - (b[0] - x) * (a[1] - y);
    if (distance(a, b) <= epsilon || onSegment(a, b, next) || onSegment(b, next, a)) return false;
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = points[j], d = points[(j + 1) % n];
      if (onSegment(a, b, c) || onSegment(a, b, d) || onSegment(c, d, a) || onSegment(c, d, b)
          || (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0)) return false;
    }
  }
  return Math.abs(area) > .01;
}

export function setupSpatialSelection(map, onChange, onStart) {
  const container = map.getContainer();
  const buttons = [...document.querySelectorAll("[data-draw]")];
  const finish = document.getElementById("finish-selection");
  const cancel = document.getElementById("cancel-selection");
  const clear = document.getElementById("clear-selection");
  const status = document.getElementById("spatial-status");
  const pane = map.createPane("selection");
  pane.style.zIndex = 405;
  pane.style.pointerEvents = "none";
  const style = {pane: "selection", interactive: false, color: "#315d70", weight: 2, fillOpacity: .1};
  const project = (latlng) => {
    const {x, y} = map.options.crs.project(latlng);
    return [x, y];
  };
  let mode, region, draft, outline, drag, vertex = [], savedHandlers;
  let swallowClick = false;

  function draw(points, temporary) {
    const options = temporary ? {...style, dashArray: "5 4", className: "spatial-draft"}
      : {...style, className: "spatial-outline"};
    return (mode === "rectangle" ? L.rectangle(points, options)
      : points.length < 3 ? L.polyline(points, options) : L.polygon(points, options)).addTo(map);
  }
  function preview(points) {
    draft?.remove();
    draft = draw(points, true);
  }
  function display(message) {
    status.textContent = message;
    finish.disabled = mode !== "polygon" || vertex.length < 3;
    cancel.disabled = !mode;
    clear.disabled = !region;
    document.getElementById("touch-pan").disabled = Boolean(mode);
    document.getElementById("pump-picker").disabled = Boolean(mode);
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.draw === mode));
    container.classList.toggle("drawing-selection", Boolean(mode));
  }
  function stop() {
    if (drag && container.hasPointerCapture(drag.id)) container.releasePointerCapture(drag.id);
    drag = undefined;
    draft?.remove();
    draft = undefined;
    vertex = [];
    mode = undefined;
    for (const [handler, enabled] of savedHandlers ?? []) {
      if (enabled) handler.enable();
    }
    savedHandlers = undefined;
    display(region ? (region.type === "rectangle" ? "矩形范围已应用。" : "多边形范围已应用。") : "未限制空间范围。");
  }
  function commit(points) {
    const projected = points.map(project);
    if (mode === "rectangle" && [0, 1].some((i) => Math.abs(projected[0][i] - projected[1][i]) < .01)) {
      draft?.remove();
      draft = undefined;
      display("范围太小，请重新拖动。");
      return;
    }
    if (mode === "polygon" && !validPolygon(projected)) {
      display("请使用至少三个不同顶点绘制无自交、非零面积的多边形。可取消后重画。");
      return;
    }
    outline?.remove();
    outline = draw(points, false);
    region = {type: mode, vertices: projected};
    stop();
    onChange(region);
  }
  function append(event) {
    const last = vertex.at(-1);
    if (last && map.latLngToContainerPoint(last).distanceTo(event.containerPoint) < 4) return;
    vertex.push(event.latlng);
    preview(vertex);
    display(`已添加 ${vertex.length} 个顶点。双击或点「完成」结束。`);
  }
  for (const button of buttons) button.addEventListener("click", () => {
    const next = button.dataset.draw;
    const same = mode === next;
    stop();
    if (same) return;
    mode = next;
    savedHandlers = [map.dragging, map.doubleClickZoom, map.touchZoom].map((h) => [h, h.enabled()]);
    savedHandlers.forEach(([handler]) => handler.disable());
    onStart();
    display(mode === "rectangle" ? "在地图上按住并拖动，到达对角后松开。" : "逐点添加顶点，双击或点「完成」结束。");
    container.scrollIntoView({block: "nearest"});
  });
  finish.addEventListener("click", () => commit(vertex));
  cancel.addEventListener("click", stop);
  clear.addEventListener("click", () => {
    outline?.remove();
    outline = undefined;
    region = undefined;
    stop();
    onChange(region);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && mode) stop();
  });
  const fromPointer = (event) => map.containerPointToLatLng(map.mouseEventToContainerPoint(event));
  container.addEventListener("pointerdown", (event) => {
    swallowClick = false;
    if (mode !== "rectangle" || !event.isPrimary || event.button !== 0 || event.target.closest(".leaflet-control")) return;
    event.preventDefault();
    event.stopPropagation();
    drag = {id: event.pointerId, start: fromPointer(event)};
    container.setPointerCapture(event.pointerId);
    preview([drag.start, drag.start]);
  }, true);
  container.addEventListener("pointermove", (event) => {
    if (drag?.id === event.pointerId) preview([drag.start, fromPointer(event)]);
  });
  container.addEventListener("pointerup", (event) => {
    if (drag?.id !== event.pointerId) return;
    const start = drag.start;
    drag = undefined;
    swallowClick = true;
    commit([start, fromPointer(event)]);
  });
  container.addEventListener("pointercancel", (event) => {
    if (drag?.id === event.pointerId) stop();
  });
  container.addEventListener("click", (event) => {
    if (!swallowClick) return;
    swallowClick = false;
    event.stopPropagation();
  }, true);
  map.on("click", (event) => {
    if (mode === "polygon") append(event);
  });
  map.on("mousemove", (event) => {
    if (mode === "polygon" && vertex.length) preview([...vertex, event.latlng]);
  });
  map.on("dblclick", (event) => {
    if (mode !== "polygon") return;
    L.DomEvent.stop(event.originalEvent);
    commit(vertex);
  });
  display("未限制空间范围。");
  return {project, isDrawing: () => Boolean(mode)};
}
