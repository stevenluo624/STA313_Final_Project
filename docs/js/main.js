const APP = window.APP;
const STYLE = APP.style;
const CMA_COUNT = APP.cmas.length;
const LAST_QUARTER = APP.periods.length - 1;
const ALL_CMAS = [...Array(CMA_COUNT).keys()];
const HOVER_TEMPLATE = "%{hovertext}<extra></extra>";
const UNHOVER_DELAY_MS = 100;

const DEFAULTS = {
  program: "both",
  measure: "rent",
  quarter: APP.defaultQuarter,
  selected: null,
  compare: null,
  hovered: null,
  brush: null,
};
const state = { ...DEFAULTS };

const PLOTLY_CONFIG = { displayModeBar: false, responsive: true };

function measureValue(column, quarter, cma) {
  return APP.values[column][quarter][cma];
}

function showOW() {
  return state.program !== "odsp";
}
function showODSP() {
  return state.program !== "ow";
}

function opacityFor(cma) {
  if (state.hovered === null || state.hovered === cma) return 1;
  return STYLE.fade;
}

function cmaName(cma) {
  return cma === null ? "" : APP.cmas[cma].name;
}

function pairColour(cma) {
  return cma === state.compare ? STYLE.compare : STYLE.selected;
}

function isInPair(cma) {
  return cma === state.selected || cma === state.compare;
}

function hasPair() {
  return state.selected !== null && state.compare !== null;
}

function chosenCmas() {
  return [state.selected, state.compare].filter((cma) => cma !== null);
}

function tooltipsFor(cmaIds, quarter = state.quarter) {
  return cmaIds.map((cma) => APP.tooltip[quarter][cma]);
}

function copyFigure(figure) {
  return JSON.parse(JSON.stringify(figure));
}

function formatValue(column, amount) {
  if (amount === null || amount === undefined) return "";
  if (column === "rent") return "$" + Math.round(amount).toLocaleString("en-CA");
  if (column === "income") return "$" + Math.round(amount / 1000) + "k";
  if (column === "unemployment" || column === "rent_share") return amount.toFixed(1) + "%";
  return Math.round(amount).toString();
}

const MEASURE_NAMES = {
  rent: "rent",
  rent_share: "rent share",
  income: "income",
  unemployment: "unemployment",
  ow_rate: "OW",
  odsp_rate: "ODSP",
};

function dataSpan(column) {
  const hasData = (quarterValues) => quarterValues.some((amount) => amount !== null);
  const quarters = APP.values[column];
  return [quarters.findIndex(hasData), quarters.findLastIndex(hasData)];
}

function missingText(column, quarter) {
  const [first, last] = dataSpan(column);
  const name = MEASURE_NAMES[column];
  if (quarter > last) return `No ${name} data after ${APP.periods[last]}`;
  if (quarter < first) return `No ${name} data before ${APP.periods[first]}`;
  return `No ${name} data for ${APP.periods[quarter]}`;
}

function noDataNote(text, xref = "paper", yref = "paper") {
  return {
    text,
    xref,
    yref,
    x: 0.5,
    y: 0.5,
    showarrow: false,
    font: { size: 12, color: STYLE.muted },
    bgcolor: "rgba(255,255,255,0.85)",
  };
}

let drawPending = false;
let pendingOptions = {};

function setState(changes, options = {}) {
  Object.assign(state, changes);
  Object.assign(pendingOptions, options);
  if (drawPending) return;
  drawPending = true;
  requestAnimationFrame(() => {
    const drawOptions = pendingOptions;
    drawPending = false;
    pendingOptions = {};
    drawAll(drawOptions);
  });
}

function drawAll(options) {
  drawControls();
  syncMenus();
  drawOverview();
  drawBrushControls();
  drawGeomap();
  drawScatter(options);
  drawTimelines();
  drawCaseloadZoom();
  drawStrip();
}

function cmaFromEvent(event) {
  const id = event?.points?.[0]?.customdata;
  return id === undefined || id === null ? null : Number(id);
}

function clickCma(cma) {
  if (state.selected === null) setState({ selected: cma });
  else if (cma === state.selected) return;
  else if (cma === state.compare) setState({ compare: null });
  else setState({ compare: cma });
}

let unhoverTimer = null;

function linkChart(div) {
  div.on("plotly_hover", (event) => {
    clearTimeout(unhoverTimer);
    const cma = cmaFromEvent(event);
    if (cma !== null && cma !== state.hovered) setState({ hovered: cma });
  });
  div.on("plotly_unhover", () => {
    clearTimeout(unhoverTimer);
    unhoverTimer = setTimeout(() => {
      if (state.hovered !== null) setState({ hovered: null });
    }, UNHOVER_DELAY_MS);
  });
  div.on("plotly_click", (event) => {
    const cma = cmaFromEvent(event);
    if (cma !== null) clickCma(cma);
  });
}

function plot(id, data, layout) {
  const div = document.getElementById(id);
  const firstTime = !div.data;
  Plotly.react(div, data, layout, PLOTLY_CONFIG);
  if (firstTime) linkChart(div);
  return div;
}
