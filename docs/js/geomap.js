const LOW = 0;
const MID = 1;
const HIGH = 2;
const CLASSES = [LOW, MID, HIGH];

function rateClass(program, column, cma) {
  const amount = measureValue(column, state.quarter, cma);
  if (amount === null) return null;
  const [lowBreak, highBreak] = APP.geomap.breaks[program];
  if (amount <= lowBreak) return LOW;
  if (amount <= highBreak) return MID;
  return HIGH;
}

function rateClasses(cma) {
  return [rateClass("ow", "ow_rate", cma), rateClass("odsp", "odsp_rate", cma)];
}

function mapColour([ow, odsp]) {
  const geomap = APP.geomap;
  if (state.program === "ow") return ow === null ? STYLE.noData : geomap.owRamp[ow];
  if (state.program === "odsp") return odsp === null ? STYLE.noData : geomap.odspRamp[odsp];
  return ow === null || odsp === null ? STYLE.noData : geomap.palette[ow][odsp];
}

function mapAreas(cmaIds, geo, classes) {
  const colours = cmaIds.map((cma) => mapColour(classes[cma]));
  const steps = colours.length === 1 ? [colours[0], colours[0]] : colours;
  const last = steps.length - 1;
  return {
    type: "choropleth",
    geo,
    geojson: APP.geomap.outlines,
    featureidkey: "properties.cma_code",
    locations: cmaIds.map((cma) => APP.cmas[cma].code),
    z: cmaIds.map((_, index) => index),
    zmin: 0,
    zmax: last,
    colorscale: steps.map((colour, index) => [index / last, colour]),
    showscale: false,
    marker: {
      opacity: cmaIds.map(opacityFor),
      line: {
        color: cmaIds.map((cma) => (isInPair(cma) ? pairColour(cma) : STYLE.greyDark)),
        width: cmaIds.map((cma) => (isInPair(cma) ? 3 : 0.8)),
      },
    },
    customdata: cmaIds,
    hovertext: tooltipsFor(cmaIds),
    hovertemplate: HOVER_TEMPLATE,
  };
}

function mapLabels(cmaIds, geo) {
  const geomap = APP.geomap;
  const abbr = (cma) => APP.cmas[cma].abbr;
  return {
    type: "scattergeo",
    geo,
    mode: "text",
    lat: cmaIds.map((cma) => geomap.lat[cma]),
    lon: cmaIds.map((cma) => geomap.lon[cma]),
    text: cmaIds.map((cma) => (isInPair(cma) ? `<b>${abbr(cma)}</b>` : abbr(cma))),
    textposition: cmaIds.map((cma) => geomap.labelPosition[cma]),
    textfont: { size: 11, color: cmaIds.map((cma) => (isInPair(cma) ? pairColour(cma) : STYLE.text)), shadow: "auto" },
    hoverinfo: "skip",
  };
}

const TRANSPARENT = "rgba(0,0,0,0)";
const MAP_LAYERS_OFF = {
  showland: false,
  showocean: false,
  showlakes: false,
  showcoastlines: false,
  showcountries: false,
  showsubunits: false,
  showframe: false,
  bgcolor: TRANSPARENT,
};

function overlayLayout() {
  const layout = copyFigure(APP.geomap.figure.layout);
  Object.assign(layout.geo, MAP_LAYERS_OFF);
  Object.assign(layout.geo2, MAP_LAYERS_OFF);
  return { ...layout, paper_bgcolor: TRANSPARENT, plot_bgcolor: TRANSPARENT, annotations: [] };
}
const MAP_OVERLAY_LAYOUT = overlayLayout();

function drawMapBase() {
  const { layout } = APP.geomap.figure;
  const empty = (geo) => ({ type: "scattergeo", geo, lat: [], lon: [], hoverinfo: "skip" });
  Plotly.newPlot("geomap-base", [empty("geo"), empty("geo2")], layout, { ...PLOTLY_CONFIG, staticPlot: true });
}

function drawGeomap() {
  if (!document.getElementById("geomap-base").data) drawMapBase();
  const layout = copyFigure(MAP_OVERLAY_LAYOUT);
  const classes = ALL_CMAS.map(rateClasses);
  const mainIds = ALL_CMAS.filter((cma) => !APP.geomap.inset[cma]);
  const insetIds = ALL_CMAS.filter((cma) => APP.geomap.inset[cma]);
  const data = [
    mapAreas(mainIds, "geo", classes),
    mapAreas(insetIds, "geo2", classes),
    mapLabels(mainIds, "geo"),
    mapLabels(insetIds, "geo2"),
  ];
  if (classes.every(([ow, odsp]) => ow === null && odsp === null)) {
    layout.annotations.push({ ...noDataNote(`No population data for ${APP.periods[state.quarter]} yet`), y: 0.1 });
  }
  plot("geomap", data, layout);
  drawMapLegend(classes);
}

function classRanges(program) {
  const [lowBreak, highBreak] = APP.geomap.breaks[program];
  return [`≤ ${lowBreak}`, `${lowBreak}–${highBreak}`, `> ${highBreak}`];
}

function legendCell(colour, count) {
  return `<td><i style="background:${colour}"></i>${count}</td>`;
}

function bivariateLegend(classes) {
  const count = (ow, odsp) => classes.filter(([owClass, odspClass]) => owClass === ow && odspClass === odsp).length;
  const header = classRanges("ow").map((range) => `<th class="ow">${range}</th>`);
  const rows = [HIGH, MID, LOW].map((odsp) => {
    const cells = CLASSES.map((ow) => legendCell(APP.geomap.palette[ow][odsp], count(ow, odsp)));
    return `<tr><th class="odsp">${classRanges("odsp")[odsp]}</th>${cells.join("")}</tr>`;
  });
  return (
    `<table class="bivariate">` +
    `<tr><th class="odsp">ODSP ↑</th><th class="ow" colspan="3">OW cases per 1,000 →</th></tr>` +
    `<tr><th></th>${header.join("")}</tr>${rows.join("")}</table>`
  );
}

function singleProgramLegend(classes, program) {
  const isOW = program === "ow";
  const ramp = isOW ? APP.geomap.owRamp : APP.geomap.odspRamp;
  const position = isOW ? 0 : 1;
  const count = (level) => classes.filter((pair) => pair[position] === level).length;
  const header = classRanges(program).map((range) => `<th class="${program}">${range}</th>`);
  const cells = CLASSES.map((level) => legendCell(ramp[level], count(level)));
  return (
    `<table class="bivariate"><tr><th></th>${header.join("")}</tr>` +
    `<tr><th class="${program}">${isOW ? "OW" : "ODSP"} cases per 1,000</th>${cells.join("")}</tr></table>`
  );
}

function drawMapLegend(classes) {
  const table = state.program === "both" ? bivariateLegend(classes) : singleProgramLegend(classes, state.program);
  const note = `<p class="medians">Numbers show how many CMAs have each colour in <b>${APP.periods[state.quarter]}</b>.</p>`;
  document.getElementById("map-legend").innerHTML = table + note;
}
