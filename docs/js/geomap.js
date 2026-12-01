// 1b Map: one dot per CMA, coloured with a bivariate palette.
// OW rate -> light to dark blue, ODSP rate -> light to dark orange, mixed into
// one colour (views/geomap.py). Darker always means more cases per 1,000.

// 0 = low, 1 = mid, 2 = high (fixed thirds of all rates since 2003), or null if no data.
function rateClass(program, column, i) {
  const v = value(column, state.t, i);
  if (v === null) return null;
  const [low, high] = APP.geomap.breaks[program];
  return v <= low ? 0 : v <= high ? 1 : 2;
}

// [OW class, ODSP class] of one CMA in the current quarter.
function mapClass(i) {
  return [rateClass("ow", "ow_rate", i), rateClass("odsp", "odsp_rate", i)];
}

// Colour of a dot. With one program chosen, only that program's ramp is used.
function mapColour([ow, odsp]) {
  const M = APP.geomap;
  if (state.program === "ow") return ow === null ? STYLE.noData : M.owRamp[ow];
  if (state.program === "odsp") return odsp === null ? STYLE.noData : M.odspRamp[odsp];
  return ow === null || odsp === null ? STYLE.noData : M.palette[ow][odsp];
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
      color: ids.map((i) => mapColour(classes[i])),
      opacity: ids.map(opacityFor),
      line: {
        // A thin grey edge keeps the palest (low OW, low ODSP) dots visible on the beige land.
        color: ids.map((i) => (inPair(i) ? pairColour(i) : STYLE.greyDark)),
        width: ids.map((i) => (inPair(i) ? 3.5 : 1)),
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
  if (classes.every(([ow, odsp]) => ow === null && odsp === null)) {
    figure.layout.annotations.push({ ...noDataNote(`No population data for ${APP.periods[state.t]} yet`), y: 0.1 });
  }
  plot("geomap", data, figure.layout);
  drawMapLegend(classes);
}

// The legend: a 3 x 3 grid (OW across, ODSP up) with the number of CMAs in
// each colour this quarter; a single row when only one program is shown.
function drawMapLegend(classes) {
  const M = APP.geomap;
  const ranges = (program) => {
    const [low, high] = M.breaks[program];
    return [`≤ ${low}`, `${low}–${high}`, `> ${high}`];
  };
  const count = (match) => classes.filter(match).length;
  const cell = (colour, n) => `<td><i style="background:${colour}"></i>${n}</td>`;

  let table;
  if (state.program === "both") {
    const header = ranges("ow").map((r) => `<th class="ow">${r}</th>`).join("");
    const rows = [2, 1, 0].map((odsp) => {
      const cells = [0, 1, 2].map((ow) => cell(M.palette[ow][odsp], count(([a, b]) => a === ow && b === odsp)));
      return `<tr><th class="odsp">${ranges("odsp")[odsp]}</th>${cells.join("")}</tr>`;
    });
    table =
      `<table class="bivariate">` +
      `<tr><th class="odsp">ODSP ↑</th><th class="ow" colspan="3">OW cases per 1,000 →</th></tr>` +
      `<tr><th></th>${header}</tr>${rows.join("")}</table>`;
  } else {
    const program = state.program;
    const ramp = program === "ow" ? M.owRamp : M.odspRamp;
    const k = program === "ow" ? 0 : 1;
    const cells = [0, 1, 2].map((c) => cell(ramp[c], count((pair) => pair[k] === c)));
    const header = ranges(program).map((r) => `<th class="${program}">${r}</th>`).join("");
    const name = program === "ow" ? "OW" : "ODSP";
    table =
      `<table class="bivariate"><tr><th></th>${header}</tr>` +
      `<tr><th class="${program}">${name} cases per 1,000</th>${cells.join("")}</tr></table>`;
  }
  document.getElementById("map-legend").innerHTML =
    table + `<p class="medians">Numbers show how many CMAs have each colour in <b>${APP.periods[state.t]}</b>.</p>`;
}
