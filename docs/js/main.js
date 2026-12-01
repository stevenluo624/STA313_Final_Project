// Shared state and linking for every view.
//
// All views read from one `state` object. Any interaction (button, slider,
// hover, click, brush) calls setState(), which redraws every view. That is
// what keeps the views linked: they never talk to each other directly.

const APP = window.APP;
const STYLE = APP.style;
const N_CMAS = APP.cmas.length;
const LAST_T = APP.periods.length - 1;

const DEFAULTS = {
  program: "both",       // "ow", "odsp" or "both"
  measure: "rent",       // x axis of the scatterplots
  t: APP.defaultT,       // quarter index (0 = 2003 Q1)
  selected: APP.defaultCma, // index of the selected CMA (solid black), or null
  compare: null,         // index of the second CMA (purple), or null
  hovered: null,         // index of the CMA under the mouse, or null
  brush: null,           // [startT, endT] when a period is brushed on the timeline
};
const state = { ...DEFAULTS };

// Plotly options used by every chart: no toolbar, resize with the window.
const PLOTLY_CONFIG = { displayModeBar: false, responsive: true };

// ---------- small helpers used by the view files ----------

function value(column, t, i) {
  return APP.values[column][t][i];
}

function showOW() { return state.program !== "odsp"; }
function showODSP() { return state.program !== "ow"; }

// Hover highlighting (2a): the hovered CMA stays solid, everything else fades.
function opacityFor(i) {
  if (state.hovered === null || state.hovered === i) return 1;
  return STYLE.fade;
}

function cmaName(i) { return i === null ? "" : APP.cmas[i].name; }

// The pair's colours, used in every view: selected CMA black, second CMA purple.
function pairColour(i) {
  return i === state.compare ? STYLE.compare : STYLE.selected;
}

// Deep copy of a figure prepared in Python, so each redraw starts clean.
function copyFigure(figure) {
  return JSON.parse(JSON.stringify(figure));
}

// Number formats shared by the scatterplot and strip plot.
function formatValue(column, v) {
  if (v === null || v === undefined) return "";
  if (column === "rent") return "$" + Math.round(v).toLocaleString("en-CA");
  if (column === "income") return "$" + Math.round(v / 1000) + "k";
  if (column === "unemployment" || column === "rent_share") return v.toFixed(1) + "%";
  return Math.round(v).toString(); // caseload rates
}

// A grey note in the middle of a chart when the quarter has no data.
function noDataNote(text, xref = "paper", yref = "paper") {
  return {
    text: text, xref: xref, yref: yref, x: 0.5, y: 0.5, showarrow: false,
    font: { size: 12, color: STYLE.muted }, bgcolor: "rgba(255,255,255,0.85)",
  };
}

// ---------- updating and drawing ----------

let drawPending = false;
let pendingOptions = {};

function setState(changes, options = {}) {
  Object.assign(state, changes);
  Object.assign(pendingOptions, options);
  // Many hover events can arrive in one frame; draw at most once per frame.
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
  drawHexmap();
  drawScatter(options);
  drawTimelines();
  drawCaseloadZoom(); // only draws while the enlarged caseload page is open
  drawStrip();
}

// ---------- linking: hover and click work the same in every view ----------

// Every mark that stands for a CMA carries that CMA's index as `customdata`.
function cmaFromEvent(event) {
  const point = event && event.points && event.points[0];
  if (!point || point.customdata === undefined || point.customdata === null) return null;
  return Number(point.customdata);
}

// Click to compare (2b): the first click selects a CMA (black), a click
// on another CMA adds it as the second CMA (purple). Clicking the second CMA
// again removes it; "Clear selection" removes both.
function clickCma(i) {
  if (state.selected === null) setState({ selected: i });
  else if (i === state.selected) return;
  else if (i === state.compare) setState({ compare: null });
  else setState({ compare: i });
}

function linkChart(div) {
  div.on("plotly_hover", (event) => {
    const i = cmaFromEvent(event);
    if (i !== null && i !== state.hovered) setState({ hovered: i });
  });
  div.on("plotly_unhover", () => {
    if (state.hovered !== null) setState({ hovered: null });
  });
  div.on("plotly_click", (event) => {
    const i = cmaFromEvent(event);
    if (i !== null) clickCma(i);
  });
}

// Draws a chart; on the first draw also attaches the hover/click listeners.
function plot(id, data, layout) {
  const div = document.getElementById(id);
  const firstTime = !div.data;
  Plotly.react(div, data, layout, PLOTLY_CONFIG);
  if (firstTime) linkChart(div);
  return div;
}
