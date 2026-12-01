const APP = window.APP;
const STYLE = APP.style;
const N_CMAS = APP.cmas.length;
const LAST_T = APP.periods.length - 1;

const DEFAULTS = {
  program: "both",
  measure: "rent",
  t: APP.defaultT,
  selected: null, // no CMA is selected when the page opens
  compare: null,
  hovered: null,
  brush: null,
};
const state = { ...DEFAULTS };

const PLOTLY_CONFIG = { displayModeBar: false, responsive: true, topojsonURL: "js/topojson/" };

function value(column, t, i) {
  return APP.values[column][t][i];
}

function showOW() {
  return state.program !== "odsp";
}
function showODSP() {
  return state.program !== "ow";
}

function opacityFor(i) {
  if (state.hovered === null || state.hovered === i) return 1;
  return STYLE.fade;
}

function cmaName(i) {
  return i === null ? "" : APP.cmas[i].name;
}

function pairColour(i) {
  return i === state.compare ? STYLE.compare : STYLE.selected;
}

function copyFigure(figure) {
  return JSON.parse(JSON.stringify(figure));
}

function formatValue(column, v) {
  if (v === null || v === undefined) return "";
  if (column === "rent") return "$" + Math.round(v).toLocaleString("en-CA");
  if (column === "income") return "$" + Math.round(v / 1000) + "k";
  if (column === "unemployment" || column === "rent_share") return v.toFixed(1) + "%";
  return Math.round(v).toString();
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
  if (!drawPending) {
    drawPending = true;
    requestAnimationFrame(() => {
      drawPending = false;
      const opts = pendingOptions;
      pendingOptions = {};
      drawAll(opts);
    });
  }
}

function drawAll(options) {
  drawControls();
  drawGeomap();
  drawScatter(options);
  drawTimelines();
  drawCaseloadZoom();
  drawStrip();
}

function cmaFromEvent(event) {
  const point = event && event.points && event.points[0];
  if (!point || point.customdata === undefined || point.customdata === null) return null;
  return Number(point.customdata);
}

function clickCma(i) {
  if (state.selected === null) setState({ selected: i });
  else if (i === state.selected) return;
  else if (i === state.compare) setState({ compare: null });
  else setState({ compare: i });
}

// Redrawing a chart under the mouse makes Plotly send "unhover" and then "hover"
// again. Waiting a moment before clearing the hover (and cancelling if a new
// hover arrives) stops the highlight from flickering on and off.
let unhoverTimer = null;

function linkChart(div) {
  div.on("plotly_hover", (event) => {
    clearTimeout(unhoverTimer);
    const i = cmaFromEvent(event);
    if (i !== null && i !== state.hovered) setState({ hovered: i });
  });
  div.on("plotly_unhover", () => {
    clearTimeout(unhoverTimer);
    unhoverTimer = setTimeout(() => {
      if (state.hovered !== null) setState({ hovered: null });
    }, 100);
  });
  div.on("plotly_click", (event) => {
    const i = cmaFromEvent(event);
    if (i !== null) clickCma(i);
  });
}

function plot(id, data, layout) {
  const div = document.getElementById(id);
  const firstTime = !div.data;
  Plotly.react(div, data, layout, PLOTLY_CONFIG);
  if (firstTime) linkChart(div);
  return div;
}
