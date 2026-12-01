function rateClass(program, column, i) {
  const v = value(column, state.t, i);
  const median = APP.scatter.medianY[program][state.t];
  if (v === null || median === null) return null;
  return v > median ? "high" : "low";
}

function mapClass(i) {
  const ow = showOW() ? rateClass("ow", "ow_rate", i) : "low";
  const odsp = showODSP() ? rateClass("odsp", "odsp_rate", i) : "low";
  return ow === null || odsp === null ? null : `${ow},${odsp}`;
}

function mapTrace(ids, geo, classes) {
  const M = APP.geomap;
  const inPair = (i) => i === state.selected || i === state.compare;
  return {
    type: "scattergeo",
    geo,
    mode: "markers+text",
    lat: ids.map((i) => M.lat[i]),
    lon: ids.map((i) => M.lon[i]),
    text: ids.map((i) => (inPair(i) ? `<b>${cmaName(i)}</b>` : APP.cmas[i].abbr)),
    textposition: ids.map((i) => M.labelPosition[i]),
    textfont: { size: 11, color: ids.map((i) => (inPair(i) ? pairColour(i) : STYLE.text)) },
    marker: {
      size: ids.map((i) => (inPair(i) ? 20 : 17)),
      color: ids.map((i) => (classes[i] === null ? STYLE.noData : STYLE.bivariate[classes[i]])),
      opacity: ids.map(opacityFor),
      line: {
        color: ids.map((i) => (inPair(i) ? pairColour(i) : "white")),
        width: ids.map((i) => (inPair(i) ? 3.5 : 1.5)),
      },
    },
    customdata: ids,
    hovertext: ids.map((i) => APP.tooltip[state.t][i]),
    hovertemplate: "%{hovertext}<extra></extra>",
  };
}

function drawGeomap() {
  const figure = copyFigure(APP.geomap.figure);
  const ids = [...Array(N_CMAS).keys()];
  const classes = ids.map(mapClass);
  const mainIds = ids.filter((i) => !APP.geomap.inset[i]);
  const insetIds = ids.filter((i) => APP.geomap.inset[i]);
  const data = [mapTrace(mainIds, "geo", classes), mapTrace(insetIds, "geo2", classes)];
  if (classes.every((c) => c === null)) {
    figure.layout.annotations.push({ ...noDataNote(`No population data for ${APP.periods[state.t]} yet`), y: 0.1 });
  }
  plot("geomap", data, figure.layout);
  drawMapLegend(classes);
}

function drawMapLegend(classes) {
  const count = (key) => classes.filter((c) => c === key).length;
  const median = (program) => {
    const m = APP.scatter.medianY[program][state.t];
    return m === null ? "no data" : m.toFixed(1);
  };
  const cell = (key, disabled) => {
    const n = count(key);
    return (
      `<td class="${disabled ? "off" : ""}"><i style="background:${STYLE.bivariate[key]}"></i>` +
      `${n} CMA${n === 1 ? "" : "s"}</td>`
    );
  };
  const ow = showOW();
  const odsp = showODSP();
  document.getElementById("map-legend").innerHTML =
    `<table class="bivariate">` +
    `<tr><th></th><th class="ow">OW at or below median</th><th class="ow">OW above median</th></tr>` +
    `<tr><th class="odsp">ODSP above median</th>${cell("low,high", !odsp)}${cell("high,high", !(ow && odsp))}</tr>` +
    `<tr><th class="odsp">ODSP at or below median</th>${cell("low,low", false)}${cell("high,low", !ow)}</tr>` +
    `</table>` +
    `<p class="medians">Medians of the 15 CMAs in <b>${APP.periods[state.t]}</b>, in cases per 1,000 residents: ` +
    `<span class="ow">OW ${median("ow")}</span>, <span class="odsp">ODSP ${median("odsp")}</span>.</p>`;
}
