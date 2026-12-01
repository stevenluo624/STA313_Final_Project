const TIME_ROWS = [
  { column: "rent", row: 2, ticks: { tickformat: "$,.0f" } },
  { column: "income", row: 3, ticks: { tickformat: "$,.0f" } },
  { column: "unemployment", row: 4, ticks: { tickformat: ".1f", ticksuffix: "%" } },
];
const CASELOAD_TICKS = { tickformat: ".0f" };

function withUnit(column, v) {
  if (v === null || v === undefined) return "no data";
  if (column === "rent") return "$" + Math.round(v).toLocaleString("en-CA") + " per month";
  if (column === "income") return "$" + Math.round(v).toLocaleString("en-CA");
  if (column === "unemployment") return v.toFixed(1) + "%";
  return v.toFixed(1) + " cases per 1,000";
}

function axisNames(row) {
  return row === 1 ? ["x", "y"] : ["x" + row, "y" + row];
}

function seriesFor(column, i) {
  return APP.timelines.series[column].map((quarter) => quarter[i]);
}

function caseloadPrograms() {
  const programs = [];
  if (showOW()) programs.push(["ow_rate", STYLE.ow, "OW", "solid"]);
  if (showODSP()) programs.push(["odsp_rate", STYLE.odsp, "ODSP", "dot"]);
  return programs;
}

function averageLine(column, [xaxis, yaxis], dash = "solid") {
  const y = APP.timelines.average[column];
  return {
    x: APP.timeX,
    y,
    xaxis,
    yaxis,
    mode: "lines",
    line: { color: dash === "solid" ? STYLE.grey : STYLE.greyDark, width: dash === "solid" ? 1.5 : 2, dash },
    hovertext: y.map((v, t) => `Average of 15 CMAs, ${APP.periods[t]}: ${withUnit(column, v)}`),
    hovertemplate: "%{hovertext}<extra></extra>",
  };
}

function cmaLine(column, [xaxis, yaxis], i, colour) {
  return {
    x: APP.timeX,
    y: seriesFor(column, i),
    xaxis,
    yaxis,
    mode: "lines",
    line: { color: colour, width: 2 },
    opacity: opacityFor(i),
    customdata: APP.timeX.map(() => i),
    hovertext: APP.tooltip.map((quarter) => quarter[i]),
    hovertemplate: "%{hovertext}<extra></extra>",
  };
}

function endLabel(y, text, colour, [xaxis, yaxis]) {
  const last = y.map((v, t) => (v === null ? -1 : t)).reduce((a, b) => Math.max(a, b));
  if (last < 0) return null;
  return {
    text,
    x: APP.timeX[last],
    y: y[last],
    xref: xaxis,
    yref: yaxis,
    xanchor: "left",
    xshift: 4,
    showarrow: false,
    font: { size: 11, color: colour },
  };
}

function spreadLabels(labels, gap) {
  labels.sort((a, b) => a.y - b.y);
  for (let k = 1; k < labels.length; k++) {
    labels[k].y = Math.max(labels[k].y, labels[k - 1].y + gap);
  }
  return labels;
}

function valueRange(traces) {
  const values = traces.flatMap((tr) => tr.y).filter((v) => v !== null);
  return values.length ? [Math.min(...values), Math.max(...values)] : null;
}

function minMaxTicks(traces, ticks) {
  const range = valueRange(traces);
  return range ? { tickvals: range, ...ticks } : { tickvals: [] };
}

function caseloadPanel(axes, i) {
  const traces = [];
  const labels = [];
  caseloadPrograms().forEach(([column, colour, label, dash]) => {
    if (i === null) {
      traces.push(averageLine(column, axes, dash));
      labels.push(endLabel(APP.timelines.average[column], label + " avg", STYLE.greyDark, axes));
    } else {
      traces.push(cmaLine(column, axes, i, colour));
      labels.push(endLabel(seriesFor(column, i), label, colour, axes));
    }
  });
  return { traces, labels: labels.filter((l) => l !== null) };
}

function panelName(i, yaxis, size = 11) {
  return {
    text: `<b>${cmaName(i)}</b>`,
    xref: "x domain",
    yref: `${yaxis} domain`,
    x: 0.01,
    y: 1,
    xanchor: "left",
    yanchor: "top",
    showarrow: false,
    font: { size, color: pairColour(i) },
  };
}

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

function splitCaseloadRow(layout) {
  const [bottom, top] = layout.yaxis.domain;
  const middle = (bottom + top) / 2;
  layout.yaxis.domain = [middle + 0.01, top];
  layout.yaxis5 = { ...layout.yaxis, domain: [bottom, middle - 0.01], anchor: "x" };
  const label = layout.annotations.find((a) => a.name === "caseload-label");
  label.yref = "paper";
  label.y = (bottom + top) / 2;
}

function drawTimelines() {
  const figure = copyFigure(APP.timelines.figure);
  const layout = figure.layout;
  const pair = state.selected !== null && state.compare !== null;
  const cmas = [state.selected, state.compare].filter((i) => i !== null);

  if (pair) splitCaseloadRow(layout);
  const data = drawCaseloadPanels(
    layout,
    [
      ["x", "y"],
      ["x", "y5"],
    ],
    10,
    true,
  );
  const caseTicks = pair ? { showticklabels: false } : minMaxTicks(data, CASELOAD_TICKS);
  Object.assign(layout.yaxis, caseTicks);
  if (pair) Object.assign(layout.yaxis5, caseTicks);

  TIME_ROWS.forEach(({ column, row, ticks }) => {
    const axes = axisNames(row);
    const rowTraces = cmas.length
      ? cmas.map((i) => cmaLine(column, axes, i, pairColour(i)))
      : [averageLine(column, axes)];
    Object.assign(layout["yaxis" + row], minMaxTicks(rowTraces, ticks));
    data.push(...rowTraces);
  });

  addTimeMarks(layout, "x");
  plot("timelines", data, layout);
  drawTimelineLegend("timeline-legend", true);
}

function drawTimelineLegend(id, rows) {
  const swatch = (colour, dash = false) =>
    `<i class="swatch${dash ? " dotted" : ""}" style="${dash ? `border-color:${colour}` : `background:${colour}`}"></i>`;
  const items = [];
  if (state.selected === null) {
    if (showOW()) items.push(`${swatch(STYLE.grey)}OW, average of 15 CMAs`);
    if (showODSP()) items.push(`${swatch(STYLE.greyDark, true)}ODSP, average of 15 CMAs`);
    if (rows) items.push(`${swatch(STYLE.grey)}average of 15 CMAs (rows 2 to 4)`);
    items.push("Select a CMA to see its own lines");
  } else {
    if (showOW()) items.push(`${swatch(STYLE.ow)}OW`);
    if (showODSP()) items.push(`${swatch(STYLE.odsp)}ODSP`);
    [state.selected, state.compare]
      .filter((i) => i !== null)
      .forEach((i) => {
        items.push(`${rows ? swatch(pairColour(i)) : ""}<b style="color:${pairColour(i)}">${cmaName(i)}</b>`);
      });
  }
  document.getElementById(id).innerHTML = items.map((item) => `<span>${item}</span>`).join("");
}

function addTimeMarks(layout, xref) {
  const now = APP.timeX[state.t];
  layout.shapes.push({
    type: "line",
    xref,
    yref: "paper",
    x0: now,
    x1: now,
    y0: 0,
    y1: 1,
    line: { color: STYLE.text, width: 1, dash: "dot" },
  });
  layout.annotations.push({
    text: `<b>${APP.periods[state.t]}</b>`,
    x: now,
    xref,
    y: 0,
    yref: "paper",
    xanchor: "right",
    yanchor: "bottom",
    xshift: -3,
    showarrow: false,
    font: { size: 11, color: STYLE.text },
  });
  if (state.brush) {
    const [t0, t1] = state.brush;
    layout.shapes.push({
      type: "rect",
      xref,
      yref: "paper",
      x0: APP.timeX[t0],
      x1: APP.timeX[t1],
      y0: 0,
      y1: 1,
      fillcolor: "rgba(0,0,0,0.07)",
      line: { width: 0 },
      layer: "below",
    });
  }
}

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
    layout.yaxis.domain = [0, 1];
    layout.xaxis2.visible = false;
    layout.yaxis2.visible = false;
    if (state.selected !== null) layout.annotations.push(panelName(state.selected, "y", 13));
  }
  const data = drawCaseloadPanels(
    layout,
    [
      ["x", "y"],
      ["x2", "y2"],
    ],
    13,
    false,
  );
  addTimeMarks(layout, "x");
  plot("caseload-zoom", data, layout);
  drawTimelineLegend("zoom-legend", false);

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
    history.back();
  } else {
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
  if (location.hash === "#caseload") showZoom(true);
}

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
