// 1d Stacked timelines: four rows on one shared time axis.
// Row 1 caseloads (OW blue, ODSP orange), rows 2-3 rent and income, all
// indexed so 2003 = 100; row 4 unemployment rate. Grey = 15-CMA average.
// In rows 2-4 the selected CMA is black and the second CMA purple.
// With two CMAs chosen, the caseload row splits into one panel per CMA, so OW
// and ODSP keep their blue and orange and the two cities are kept apart.
// Clicking the "Caseload" label opens an enlarged caseload page.
// Under the chart, a thin bar lets the reader drag to choose a period (2c).

const TIME_ROWS = [
  { column: "rent", row: 2, format: ".0f" },
  { column: "income", row: 3, format: ".0f" },
  { column: "unemployment", row: 4, format: ".1f" },
];

function axisNames(row) {
  return row === 1 ? ["x", "y"] : ["x" + row, "y" + row];
}

function seriesFor(column, i) {
  return APP.timelines.series[column].map((quarter) => quarter[i]);
}

// The programs shown by the Program filter: [column, colour, label].
function caseloadPrograms() {
  const programs = [];
  if (showOW()) programs.push(["ow_rate", STYLE.ow, "OW"]);
  if (showODSP()) programs.push(["odsp_rate", STYLE.odsp, "ODSP"]);
  return programs;
}

function averageLine(column, [xaxis, yaxis]) {
  const y = APP.timelines.average[column];
  return {
    x: APP.timeX, y: y, xaxis: xaxis, yaxis: yaxis, mode: "lines",
    line: { color: STYLE.grey, width: 1.5 },
    hovertext: y.map((v, t) => `Average of 15 CMAs, ${APP.periods[t]}: ${v === null ? "no data" : v.toFixed(1)}`),
    hovertemplate: "%{hovertext}<extra></extra>",
  };
}

// The line of one CMA. Hovering it shows the same tooltip as everywhere else.
function cmaLine(column, [xaxis, yaxis], i, colour) {
  return {
    x: APP.timeX, y: seriesFor(column, i), xaxis: xaxis, yaxis: yaxis, mode: "lines",
    line: { color: colour, width: 2 },
    opacity: opacityFor(i),
    customdata: APP.timeX.map(() => i),
    hovertext: APP.tooltip.map((quarter) => quarter[i]),
    hovertemplate: "%{hovertext}<extra></extra>",
  };
}

// A text label at the last point of a line, or null if the line is empty.
function endLabel(y, text, colour, [xaxis, yaxis]) {
  const last = y.map((v, t) => (v === null ? -1 : t)).reduce((a, b) => Math.max(a, b));
  if (last < 0) return null;
  return { text: text, x: APP.timeX[last], y: y[last], xref: xaxis, yref: yaxis, xanchor: "left", xshift: 4,
    showarrow: false, font: { size: 11, color: colour } };
}

// Labels at the line ends can sit on top of each other. Sort them by height
// and push each one up until it is at least `gap` above the one below it.
function spreadLabels(labels, gap) {
  labels.sort((a, b) => a.y - b.y);
  for (let k = 1; k < labels.length; k++) {
    labels[k].y = Math.max(labels[k].y, labels[k - 1].y + gap);
  }
  return labels;
}

// Lowest and highest value of some traces' y values (null if there are none).
function valueRange(traces) {
  const values = traces.flatMap((tr) => tr.y).filter((v) => v !== null);
  return values.length ? [Math.min(...values), Math.max(...values)] : null;
}

// Show only the lowest and highest value on each row's y axis, as in the mock.
function minMaxTicks(traces, format) {
  const range = valueRange(traces);
  return range ? { tickvals: range, tickformat: format } : { tickvals: [] };
}

// One caseload panel for CMA i (or only the averages if i is null): grey
// 15-CMA averages and the CMA's OW (blue) and ODSP (orange) lines, each
// named at its right end.
function caseloadPanel(axes, i) {
  const traces = [];
  const labels = [];
  caseloadPrograms().forEach(([column, colour, label]) => {
    traces.push(averageLine(column, axes));
    labels.push(endLabel(APP.timelines.average[column], label + " avg", STYLE.greyDark, axes));
    if (i !== null) {
      traces.push(cmaLine(column, axes, i, colour));
      labels.push(endLabel(seriesFor(column, i), label, colour, axes));
    }
  });
  return { traces: traces, labels: labels.filter((l) => l !== null) };
}

// The CMA's name in its pair colour, at the top left of its caseload panel.
function panelName(i, yaxis, size = 11) {
  return { text: `<b>${cmaName(i)}</b>`, xref: "x domain", yref: `${yaxis} domain`, x: 0.01, y: 1,
    xanchor: "left", yanchor: "top", showarrow: false, font: { size: size, color: pairColour(i) } };
}

// Draws one or two caseload panels on the given axes, all on the same y scale
// so the two CMAs can be compared fairly. Returns the traces.
// `compact`: the half-height panels inside 1d have no room for end labels;
// the enlarged caseload page shows them.
function drawCaseloadPanels(layout, panelAxes, nameSize, compact) {
  const pair = state.selected !== null && state.compare !== null;
  const cmas = pair ? [state.selected, state.compare] : [state.selected];
  const panels = cmas.map((i, k) => caseloadPanel(panelAxes[k], i));
  const traces = panels.flatMap((p) => p.traces);
  const range = valueRange(traces);
  if (range === null) return traces;
  const pad = (range[1] - range[0]) * 0.05;
  panels.forEach((panel, k) => {
    const axis = layout["yaxis" + panelAxes[k][1].slice(1)];
    axis.range = [range[0] - pad, range[1] + pad];
    if (!(pair && compact)) layout.annotations.push(...spreadLabels(panel.labels, (range[1] - range[0]) * 0.15));
    if (pair) layout.annotations.push(panelName(cmas[k], panelAxes[k][1], nameSize));
  });
  return traces;
}

// With two CMAs chosen, split the caseload row's space between two y axes:
// the selected CMA on top (y), the second CMA underneath (y5).
function splitCaseloadRow(layout) {
  const [bottom, top] = layout.yaxis.domain;
  const middle = (bottom + top) / 2;
  layout.yaxis.domain = [middle + 0.01, top];
  layout.yaxis5 = { ...layout.yaxis, domain: [bottom, middle - 0.01], anchor: "x" };
  // Keep the clickable "Caseload" label centred on both panels.
  const label = layout.annotations.find((a) => a.name === "caseload-label");
  label.yref = "paper";
  label.y = (bottom + top) / 2;
}

function drawTimelines() {
  const figure = copyFigure(APP.timelines.figure);
  const layout = figure.layout;
  const pair = state.selected !== null && state.compare !== null;
  const cmas = [state.selected, state.compare].filter((i) => i !== null);

  // Row 1: caseloads (split into two panels when two CMAs are chosen).
  if (pair) splitCaseloadRow(layout);
  const data = drawCaseloadPanels(layout, [["x", "y"], ["x", "y5"]], 10, true);
  // Split panels are too short for tick numbers (they would hit the label); both share one scale.
  const caseTicks = pair ? { showticklabels: false } : minMaxTicks(data, ".0f");
  Object.assign(layout.yaxis, caseTicks);
  if (pair) Object.assign(layout.yaxis5, caseTicks);

  // Rows 2-4: rent, income and unemployment; selected CMA black, second CMA purple.
  TIME_ROWS.forEach(({ column, row, format }) => {
    const axes = axisNames(row);
    const rowTraces = [averageLine(column, axes)];
    cmas.forEach((i) => rowTraces.push(cmaLine(column, axes, i, pairColour(i))));
    Object.assign(layout["yaxis" + row], minMaxTicks(rowTraces, format));
    data.push(...rowTraces);
  });

  addTimeMarks(layout, "x");
  plot("timelines", data, layout);
}

// The current quarter (dotted line) and the brushed period (shaded), across the whole chart.
function addTimeMarks(layout, xref) {
  const now = APP.timeX[state.t];
  layout.shapes.push({ type: "line", xref: xref, yref: "paper", x0: now, x1: now, y0: 0, y1: 1,
    line: { color: STYLE.text, width: 1, dash: "dot" } });
  layout.annotations.push({ text: `<b>${APP.periods[state.t]}</b>`, x: now, xref: xref, y: 0, yref: "paper",
    xanchor: "right", yanchor: "bottom", xshift: -3, showarrow: false, font: { size: 11, color: STYLE.text } });
  if (state.brush) {
    const [t0, t1] = state.brush;
    layout.shapes.push({ type: "rect", xref: xref, yref: "paper", x0: APP.timeX[t0], x1: APP.timeX[t1], y0: 0, y1: 1,
      fillcolor: "rgba(0,0,0,0.07)", line: { width: 0 }, layer: "below" });
  }
}

// ---------- the enlarged caseload page ----------
// Clicking the "Caseload" label opens it. It is a full-page overlay with its own
// address (#caseload), so the browser's Back button, the "Back" button and Esc
// all return to the overview.

const zoomPage = document.getElementById("caseload-page");
let zoomOpenedByClick = false;

function zoomIsOpen() {
  return !zoomPage.hidden;
}

function drawCaseloadZoom() {
  if (!zoomIsOpen()) return;
  const figure = copyFigure(APP.timelines.zoomFigure);
  const layout = figure.layout;
  const pair = state.selected !== null && state.compare !== null;
  if (!pair) {
    // One CMA (or none): the first panel fills the chart, the second is hidden.
    layout.yaxis.domain = [0, 1];
    layout.xaxis2.visible = false;
    layout.yaxis2.visible = false;
    if (state.selected !== null) layout.annotations.push(panelName(state.selected, "y", 13));
  }
  const data = drawCaseloadPanels(layout, [["x", "y"], ["x2", "y2"]], 13, false);
  addTimeMarks(layout, "x");
  plot("caseload-zoom", data, layout);

  const names = [state.selected, state.compare].filter((i) => i !== null).map(cmaName);
  document.getElementById("zoom-who").textContent = names.length ? names.join(" and ") : "no CMA selected";
}

function showZoom(open) {
  zoomPage.hidden = !open;
  document.body.style.overflow = open ? "hidden" : "";
  if (open) drawCaseloadZoom();
}

function closeZoom() {
  if (zoomOpenedByClick) {
    history.back(); // same as the browser's Back button
  } else {
    // The page was opened straight on #caseload: drop the #caseload from the address instead.
    history.replaceState(null, "", location.pathname + location.search);
    showZoom(false);
  }
}

function setUpCaseloadZoom() {
  document.getElementById("timelines").on("plotly_clickannotation", (event) => {
    if (event.annotation.name === "caseload-label") {
      zoomOpenedByClick = true;
      location.hash = "caseload";
    }
  });
  window.addEventListener("hashchange", () => {
    showZoom(location.hash === "#caseload");
    if (!zoomIsOpen()) zoomOpenedByClick = false;
  });
  document.getElementById("zoom-back").addEventListener("click", closeZoom);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && zoomIsOpen()) closeZoom();
  });
  if (location.hash === "#caseload") showZoom(true); // page opened straight on the zoom
}

// ---------- the brush bar (2c) ----------

function quarterFromYear(x) {
  const t = Math.round((x - APP.timeX[0]) * 4);
  return Math.min(Math.max(t, 0), LAST_T);
}

function setUpBrush() {
  const figure = copyFigure(APP.timelines.brushFigure);
  const div = document.getElementById("brush");
  Plotly.newPlot(div, figure.data, figure.layout, PLOTLY_CONFIG);
  div.on("plotly_selected", (event) => {
    if (!event || !event.range) return;
    const t0 = quarterFromYear(event.range.x[0]);
    const t1 = quarterFromYear(event.range.x[1]);
    if (t1 > t0) setState({ brush: [t0, t1] });
  });
  div.on("plotly_deselect", () => setState({ brush: null }));
}

function clearBrush() {
  Plotly.relayout("brush", { selections: [] });
}
