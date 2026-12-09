const $ = (id) => document.getElementById(id);
const base = new URL("../data/water/", import.meta.url);
const fmt = new Intl.NumberFormat("zh-CN", {maximumFractionDigits:1});
const number = (value) => fmt.format(value);
const colored = ["#315d70","#558089","#a99573","#bc714d","#963d36"];
const polygonColors = ["#527487","#758255","#906451","#7e7898","#a99573","#557e79","#a96d72"];

export async function setupWater(map, {refresh, locate, selectRegion, drawing}) {
  const cache = new Map();
  function read(name) {
    if (!cache.has(name)) cache.set(name, fetch(new URL(name, base)).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    }).catch((error) => {
      cache.delete(name);
      throw error;
    }));
    return cache.get(name);
  }
  const data = await read("water.json");
  const sites = new Map(data.assignments.map((r) => [r.pump_id, r]));
  const records = new Map(data.records.map((r) => [r[0],r]));
  const cols = new Map(data.pump_ids.map((id,index) => [id,index]));
  const target = $("water-pump");
  const radius = $("water-radius");
  const buffer = $("water-buffer");
  const partition = $("water-voronoi");
  const distance = $("water-distance");
  const highlight = $("water-highlight");
  const status = $("water-load-status");
  const chart = $("water-chart");
  for (const r of data.assignments) target.add(new Option(r.name,r.pump_id));
  target.value = data.broad_id;
  for (const r of data.radii) radius.add(new Option(r + " 米",r));
  radius.value = data.radii[1];
  for (const [key,z] of [["pumpRegions",401],["pumpBuffers",404]]) map.createPane(key).style.zIndex=z;
  map.getPane("pumpBuffers").style.pointerEvents="none";
  let regionLayer, bufferLayer, bufferToken=0;
  let regionToken=0;

  const activeId = () => Number(target.value);
  const dist = (row,pump) => row[5][cols.get(pump)];
  const totals = (row) => `${row.places} 地点／${row.deaths} 例`;
  const coverage = (row) => `${totals(row)}（${number(row.places_pct)}% 地点／${number(row.deaths_pct)}% 记录死亡）`;
  const meters = (value) => number(value) + " 米";
  const name = (id) => sites.get(id).name;
  function table(id, rows) {
    for (const values of rows) {
      const tr = document.createElement("tr");
      for (const value of values) {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      }
      $(id).append(tr);
    }
  }
  const statRow = (title, row) => [title,...["mean","median","weighted_mean","weighted_median"].map((k)=>number(row[k]))];
  table("water-distance-table",[statRow("最近的水泵",data.stats.nearest),statRow("Broad Street 水泵",data.stats.broad)]);
  table("water-coverage-table", data.radii.map(r => [
    r, ...["union","overlap","outside"].map(key=>totals(data.coverage[r][key]))
  ]));
  table("water-assignment-table",data.assignments.map(r=>[
    r.name,number(r.area_m2),r.places,r.deaths,number(r.places_pct)+"%",number(r.deaths_pct)+"%"
  ]));
  const broad = sites.get(data.broad_id);
  $("water-observation").textContent = `到最近泵的等权中位距离为 ${meters(data.stats.nearest.median)}。Broad Street 是 ${broad.places} 个地点的几何最近泵，对应 ${broad.deaths} 例记录死亡。`;

  for (const row of data.assignments) {
    const button = document.createElement("button");
    button.type="button";
    button.className="water-bar";
    button.dataset.pump=row.pump_id;
    button.setAttribute("aria-label",`${row.name}，${totals(row)}，定位并高亮`);
    button.innerHTML=`<span></span><span class="water-bar-track" aria-hidden="true"><i></i><i></i></span><b></b>`;
    button.firstChild.textContent=row.name;
    const [a,b]=button.querySelectorAll("i");
    a.style.width=row.places_pct+"%";
    b.style.width=row.deaths_pct+"%";
    button.lastChild.textContent=`${row.places}／${row.deaths}`;
    button.addEventListener("click", () => {
      if (drawing()) return;
      target.value=row.pump_id;
      partition.checked=true;
      highlight.checked=true;
      $("water-tools").open=true;
      locate(row.pump_id);
      update();
      renderRegions();
      renderBuffers();
    });
    chart.append(button);
  }
  data.radii.concat(Infinity).forEach((r,i)=>{
    const entry=document.createElement("span");
    const mark=document.createElement("i");
    mark.style.background=colored[i];
    const previous=data.radii[i-1];
    entry.append(mark,i===0 ? `≤${r} 米` : Number.isFinite(r) ? `>${previous}–${r} 米` : `>${previous} 米`);
    $("water-distance-key").append(entry);
  });

  function update() {
    for(const node of chart.children)node.setAttribute("aria-pressed",String(+node.dataset.pump===activeId()));
    $("water-distance-key").hidden=distance.value==="off";
    regionLayer?.setStyle(regionStyle);
    refresh();
  }
  function regionStyle(f) {
    const key=f.properties.pump_id;
    const active=key===activeId();
    return {color:active?"#315d70":"#756b56",weight:active?2.5:1,
            fillColor:polygonColors[cols.get(key)%polygonColors.length],fillOpacity:active ? .26 : .10};
  }
  async function renderRegions() {
    const token=++regionToken;
    if (!partition.checked) {
      regionLayer?.remove();
      return;
    }
    try {
      const features=await read("voronoi.geojson");
      if (token!==regionToken || !partition.checked) return;
      regionLayer ??= L.geoJSON(features,{pane:"pumpRegions",bubblingMouseEvents:false,style:regionStyle,
        onEachFeature(f,layer){
          const row=f.properties;
          layer.bindTooltip(`${row.name} · ${totals(row)}`);
          layer.on("mouseover",()=>layer.setStyle({weight:3}));
          layer.on("mouseout",()=>layer.setStyle(regionStyle(f)));
          layer.on("click",()=>{
            if (drawing()) return;
            target.value=row.pump_id;
            highlight.checked=true;
            update();
            renderBuffers();
            selectRegion(row);
          });
        }});
      regionLayer.setStyle(regionStyle).addTo(map);
      status.textContent="";
    } catch {
      if(token===regionToken)status.textContent="Voronoi 图层读取失败，请关闭后重试。";
    }
  }
  async function renderBuffers() {
    const token=++bufferToken;
    bufferLayer?.remove();
    bufferLayer=undefined;
    const r=radius.value;
    const row=data.coverage[r];
    const scope=buffer.value==="union" ? "union" : String(activeId());
    $("water-buffer-result").textContent=buffer.value==="off" ? "" :
      `${r} 米 · ${scope==="union"?"13 泵联合":name(activeId())}：${coverage(row[scope])}。` +
      (scope==="union" ? `至少两泵重叠 ${totals(row.overlap)}，范围外 ${totals(row.outside)}。`:"");
    if(buffer.value==="off")return;
    try {
      const shapes=await read(`buffers-${r}.geojson`);
      if(token!==bufferToken || buffer.value==="off")return;
      bufferLayer=L.geoJSON(shapes,{pane:"pumpBuffers",interactive:false,
        filter:f=>f.properties.scope===scope,
        style:{color:"#315d70",fillColor:"#558089",weight:1.5,dashArray:"4 3",fillOpacity:.15}}).addTo(map);
      status.textContent="";
    } catch {
      if(token===bufferToken)status.textContent="缓冲图层读取失败，请切换后重试。";
    }
  }
  for(const el of [distance,highlight])el.addEventListener("change",update);
  target.addEventListener("change",()=>{update();renderBuffers();});
  for(const el of [buffer,radius])el.addEventListener("change",renderBuffers);
  partition.addEventListener("change",renderRegions);
  $("water-locate").addEventListener("click",()=>{
    if (!drawing()) locate(activeId());
  });
  $("water-controls").disabled=false;
  status.textContent="";
  return {
    choose(id) {
      if(activeId()===id)return;
      target.value=id;
      update();
      renderBuffers();
    },
    style(id) {
      const row=records.get(id);
      if(!row)return {};
      const value=distance.value==="nearest"?dist(row,row[2]):dist(row,activeId());
      const color=colored[data.radii.findIndex(r=>value<=r)] ?? colored.at(-1);
      const match=highlight.checked && row[2]===activeId();
      return {fillColor:distance.value==="off"?"#963d36":color,
              highlight:match, muted:highlight.checked&&!match};
    },
    detail(id) {
      const row=records.get(id);
      if(!row)return [];
      return [["目标泵直线距离",`${name(activeId())} · ${meters(dist(row,activeId()))}`],
        ["最近水泵",`${name(row[2])} · ${meters(dist(row,row[2]))}`],
        ["次近水泵",`${name(row[3])} · ${meters(dist(row,row[3]))}`],
        ["最近与次近距离差",meters(row[4])]];
    },
  };
}
