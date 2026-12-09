const get = (id) => document.getElementById("temporal-" + id);
const series = {
  fatal_attacks: "致死性发病",
  deaths: "死亡记录",
};

function svg(tag, attrs, label) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (label !== undefined) node.textContent = label;
  return node;
}

function options(select, rows) {
  select.replaceChildren(...rows.map(({date}) => new Option(date, date)));
}

function html(tag, label) {
  const node = document.createElement(tag);
  node.textContent = label;
  return node;
}

function eventSource(event) {
  const source = html("a", event.source);
  source.href = event.source_url;
  return source;
}

async function fetchJSON(path) {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function init({daily, summary}, events) {
  const chart = get("chart");
  const start = get("start");
  const end = get("end");
  const inspect = get("inspect");
  options(start, daily);
  options(end, daily);
  end.value = summary.end;
  get("controls").disabled = false;
  inspect.disabled = false;
  get("unknown").textContent = `另有 ${summary.unknown_attack_dates} 例致死性病例的发病日期未知，已计入死亡记录。发病曲线仅统计有日期的病例。`;

  let focus = null;
  let selectedEvent = null;
  const list = get("event-list");
  const detail = get("event-detail");
  const buttons = new Map();
  for (const event of events) {
    const item = html("li", "");
    const button = html("button", `${event.date} · ${event.title}`);
    button.type = "button";
    button.id = "temporal-event-" + event.event_id;
    button.setAttribute("aria-pressed", "false");
    button.onclick = () => {
      selectEvent(event);
      chart.scrollIntoView({block: "nearest"});
    };
    const note = html("p", event.description + " ");
    note.append(eventSource(event));
    item.append(button, note);
    list.append(item);
    buttons.set(event.event_id, button);
  }

  function selectEvent(event) {
    selectedEvent = event.event_id;
    focus = event.date;
    if (event.date < start.value) start.value = event.date;
    if (event.date > end.value) end.value = event.date;
    for (const [id, button] of buttons) button.setAttribute("aria-pressed", String(id === selectedEvent));
    detail.replaceChildren(html("strong", `${event.date} · ${event.title}`),
      html("p", event.description), eventSource(event));
    detail.hidden = false;
    render();
  }

  function followEventLink() {
    const event = events.find(({event_id}) => location.hash === "#temporal-event-" + event_id);
    if (!event) return;
    selectEvent(event);
    chart.scrollIntoView({block: "start"});
    inspect.focus({preventScroll: true});
  }

  window.addEventListener("hashchange", followEventLink);
  for (const link of document.querySelectorAll('#evidence a[href^="#temporal-event-"]')) {
    link.addEventListener("click", (event) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
          link.hash !== location.hash) return;
      event.preventDefault();
      followEventLink();
    });
  }

  function render() {
    const visible = Object.keys(series).filter((key) => get(key).checked);
    const rows = daily.filter(({date}) => date >= start.value && date <= end.value);
    const cumulative = get("mode").value === "cumulative";
    const field = (key) => cumulative ? "cumulative_" + key : key;
    const first = rows[0];
    const last = rows.at(-1);
    const previous = daily[daily.indexOf(first) - 1];
    const rangeCounts = Object.keys(series).map((key) =>
      `${series[key]} ${last["cumulative_" + key] - (previous?.["cumulative_" + key] ?? 0)} 例`);
    get("status").textContent = `${first.date} 至 ${last.date} · ${rows.length} 天 · 区间新增${rangeCounts.join("、")}`
      + (cumulative ? "。曲线自 8 月 19 日累计。" : "。");
    get("axis").textContent = cumulative ? "累计记录数量（例）" : "每日记录数量（例）";
    const peakLabels = visible.flatMap((key) => summary.peaks[key].dates.map((date) =>
      `${series[key]} ${date}（${summary.peaks[key].value} 例）`));
    get("peaks").textContent = peakLabels.length ? "全时段逐日峰值 · " + peakLabels.join("；") : "两条序列均已隐藏。";

    const width = Math.max(240, Math.floor(chart.clientWidth));
    const height = 258;
    const plot = {left: 38, right: width - 16, top: 68, bottom: 224};
    const peak = Math.max(1, ...visible.flatMap((key) => rows.map((row) => row[field(key)])));
    const magnitude = 10 ** Math.floor(Math.log10(peak / 4));
    const step = Math.ceil(peak / (4 * magnitude)) * magnitude;
    const scale = Math.max(4, 4 * step);
    const x = (index) => rows.length === 1 ? (plot.left + plot.right) / 2
      : plot.left + (plot.right - plot.left) * index / (rows.length - 1);
    const y = (value) => plot.bottom - (plot.bottom - plot.top) * value / scale;
    chart.setAttribute("viewBox", `0 0 ${width} ${height}`);
    chart.replaceChildren();
    for (let i = 0; i <= 4; i++) {
      const value = i * scale / 4;
      chart.append(svg("line", {x1: plot.left, x2: plot.right, y1: y(value), y2: y(value), class: "temporal-grid"}));
      chart.append(svg("text", {x: plot.left - 6, y: y(value) + 4, "text-anchor": "end"}, value));
    }
    const ticks = Math.min(rows.length, Math.floor((plot.right - plot.left) / 66) + 1);
    for (let tick = 0; tick < ticks; tick++) {
      const i = ticks === 1 ? 0 : Math.round(tick * (rows.length - 1) / (ticks - 1));
      chart.append(svg("text", {x: x(i), y: height - 12, "text-anchor": ticks === 1 ? "middle"
        : tick === 0 ? "start" : tick === ticks - 1 ? "end" : "middle"}, rows[i].date.slice(5)));
    }
    events.forEach((event, number) => {
      const index = rows.findIndex(({date}) => date === event.date);
      if (index < 0) return;
      const at = x(index);
      const top = 12 + number * 20;
      const label = `${event.date} · ${event.title}`;
      const group = svg("g", {
        class: "temporal-event-marker", role: "button", tabindex: "0",
        "aria-label": label, "aria-pressed": String(selectedEvent === event.event_id),
        "data-event": event.event_id,
      });
      group.append(svg("title", {}, label),
        svg("line", {x1: at, x2: at, y1: top + 9, y2: plot.bottom}),
        svg("rect", {x: at - 11, y: top - 9, width: 22, height: 18, rx: 2}),
        svg("text", {x: at, y: top + 4, "text-anchor": "middle"}, number + 1));
      const activate = () => {
        selectEvent(event);
        chart.querySelector(`[data-event="${event.event_id}"]`).focus();
      };
      group.onclick = activate;
      group.onkeydown = (keyboard) => {
        if (keyboard.key !== "Enter" && keyboard.key !== " ") return;
        keyboard.preventDefault();
        activate();
      };
      chart.append(group);
    });
    if (!events.length) get("event-status").textContent = "历史事件暂时无法加载。";
    else get("event-status").textContent = events.some(({date}) => date < first.date || date > last.date)
      ? "列表保留全部事件。选择范围外的事件会扩展日期范围并定位至该日。"
      : "选择图中编号或列表事件可查看当日记录。";
    for (const key of visible) {
      const points = rows.map((row, i) => `${x(i)},${y(row[field(key)])}`).join(" ");
      chart.append(svg("polyline", {points, class: `temporal-line ${key}`}));
      rows.forEach((row, i) => {
        if (rows.length > 1 && (cumulative || !summary.peaks[key].dates.includes(row.date))) return;
        chart.append(svg("circle", {cx: x(i), cy: y(row[field(key)]), r: 4, class: `temporal-point ${key}`}));
      });
    }

    const marker = svg("line", {y1: plot.top, y2: plot.bottom, class: "temporal-marker"});
    chart.append(marker);
    options(inspect, rows);
    const initial = rows.findIndex(({date}) => date === focus);
    function read(index) {
      const row = rows[index];
      focus = row.date;
      inspect.value = focus;
      for (const key of ["x1", "x2"]) marker.setAttribute(key, x(index));
      const prefix = cumulative ? "累计" : "当日";
      const counts = visible.map((key) => `${series[key]}${prefix} ${row[field(key)]} 例`);
      get("tooltip").textContent = [row.date, ...counts].join(" · ");
    }
    chart.onpointermove = (event) => {
      const offset = (event.clientX - chart.getBoundingClientRect().left) * width / chart.clientWidth;
      const index = Math.round((offset - plot.left) * (rows.length - 1) / (plot.right - plot.left));
      read(Math.max(0, Math.min(index, rows.length - 1)));
    };
    inspect.onchange = () => read(inspect.selectedIndex);
    read(initial < 0 ? 0 : initial);
  }

  get("controls").addEventListener("change", (event) => {
    if (start.value > end.value) {
      if (event.target === start) end.value = start.value;
      else start.value = end.value;
    }
    render();
  });
  get("reset").onclick = () => {
    start.value = summary.start;
    end.value = summary.end;
    render();
  };
  new ResizeObserver(render).observe(chart);
  render();
  followEventLink();
}

fetchJSON("../data/temporal/processed/temporal.json")
  .then(async (data) => {
    const events = await fetchJSON("../data/temporal/historical_events.json").catch(() => []);
    init(data, events);
  })
  .catch(() => { get("status").textContent = "时间数据加载失败，请刷新页面后重试。"; });
