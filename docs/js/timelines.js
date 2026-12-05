const TIME_ROWS = [
  { column: "rent", row: 2, ticks: { tickformat: "$,.0f" } },
  { column: "income", row: 3, ticks: { tickformat: "$,.0f" } },
  { column: "unemployment", row: 4, ticks: { tickformat: ".1f", ticksuffix: "%" } },
];
const CASELOAD_TICKS = { tickformat: ".0f" };
const TIMELINE_PANEL_AXES = [
  ["x", "y"],
  ["x", "y5"],
];
const ZOOM_PANEL_AXES = [
  ["x", "y"],
  ["x2", "y2"],
];

function formatWithUnit(column, amount) {
  if (amount === null || amount === undefined) return "no data";
  if (column === "rent") return "$" + Math.round(amount).toLocaleString("en-CA") + " per month";
  if (column === "income") return "$" + Math.round(amount).toLocaleString("en-CA");
  if (column === "unemployment") return amount.toFixed(1) + "%";
  return amount.toFixed(1) + " cases per 1,000";
}

function rowAxes(row) {
  return row === 1 ? ["x", "y"] : ["x" + row, "y" + row];
}

function cmaSeries(column, cma) {
  return APP.timelines.series[column].map((quarterValues) => quarterValues[cma]);
}

function caseloadPrograms() {
  const programs = [];
  if (showOW()) programs.push({ column: "ow_rate", colour: STYLE.ow, label: "OW", dash: "solid" });
  if (showODSP()) programs.push({ column: "odsp_rate", colour: STYLE.odsp, label: "ODSP", dash: "dot" });
  return programs;
}

function averageLine(column, [xaxis, yaxis], dash = "solid") {
  const averages = APP.timelines.average[column];
  const solid = dash === "solid";
  return {
    x: APP.timeX,
    y: averages,
    xaxis,
    yaxis,
    mode: "lines",
    line: { color: solid ? STYLE.grey : STYLE.greyDark, width: solid ? 1.5 : 2, dash },
    hovertext: averages.map(
      (amount, quarter) => `Average of 15 CMAs, ${APP.periods[quarter]}: ${formatWithUnit(column, amount)}`,
    ),
    hovertemplate: HOVER_TEMPLATE,
  };
}

function cmaLine(column, [xaxis, yaxis], cma, colour) {
  return {
    x: APP.timeX,
    y: cmaSeries(column, cma),
    xaxis,
    yaxis,
    mode: "lines",
    line: { color: colour, width: 2 },
    opacity: opacityFor(cma),
    customdata: APP.timeX.map(() => cma),
    hovertext: APP.tooltip.map((quarterValues) => quarterValues[cma]),
    hovertemplate: HOVER_TEMPLATE,
  };
}

function endLabel(values, text, colour, [xaxis, yaxis]) {
  const last = values.findLastIndex((amount) => amount !== null);
  if (last < 0) return null;
  return {
    text,
    x: APP.timeX[last],
    y: values[last],
    xref: xaxis,
    yref: yaxis,
    xanchor: "left",
    xshift: 4,
    showarrow: false,
    font: { size: 11, color: colour },
  };
}

function spreadLabels(labels, gap) {
  labels.sort((lower, upper) => lower.y - upper.y);
  for (let index = 1; index < labels.length; index++) {
    labels[index].y = Math.max(labels[index].y, labels[index - 1].y + gap);
  }
  return labels;
}

function valueRange(traces) {
  const values = traces.flatMap((trace) => trace.y).filter((amount) => amount !== null);
  return values.length ? [Math.min(...values), Math.max(...values)] : null;
}

function minMaxTicks(traces, ticks) {
  const range = valueRange(traces);
  return range ? { tickvals: range, ...ticks } : { tickvals: [] };
}

function caseloadPanel(axes, cma) {
  const traces = [];
  const labels = [];
  caseloadPrograms().forEach(({ column, colour, label, dash }) => {
    if (cma === null) {
      traces.push(averageLine(column, axes, dash));
      labels.push(endLabel(APP.timelines.average[column], label + " avg", STYLE.greyDark, axes));
    } else {
      traces.push(cmaLine(column, axes, cma, colour));
      labels.push(endLabel(cmaSeries(column, cma), label, colour, axes));
    }
  });
  return { traces, labels: labels.filter((label) => label !== null) };
}

function panelNameLabel(cma, yaxis, size = 11) {
  return {
    text: `<b>${cmaName(cma)}</b>`,
    xref: "x domain",
    yref: `${yaxis} domain`,
    x: 0.01,
    y: 1,
    xanchor: "left",
    yanchor: "top",
    showarrow: false,
    font: { size, color: pairColour(cma) },
  };
}

function drawCaseloadPanels(layout, panelAxes, nameSize, compact) {
  const pair = hasPair();
  const cmas = pair ? [state.selected, state.compare] : [state.selected];
  const panels = cmas.map((cma, index) => caseloadPanel(panelAxes[index], cma));
  const traces = panels.flatMap((panel) => panel.traces);
  const range = valueRange(traces);
  if (range === null) return traces;
  const padding = (range[1] - range[0]) * 0.05;
  panels.forEach((panel, index) => {
    const axis = layout["yaxis" + panelAxes[index][1].slice(1)];
    axis.range = [range[0] - padding, range[1] + padding];
    if (!(pair && compact)) layout.annotations.push(...spreadLabels(panel.labels, (range[1] - range[0]) * 0.15));
    if (pair) layout.annotations.push(panelNameLabel(cmas[index], panelAxes[index][1], nameSize));
  });
  return traces;
}

function splitCaseloadRow(layout) {
  const [bottom, top] = layout.yaxis.domain;
  const middle = (bottom + top) / 2;
  layout.yaxis.domain = [middle + 0.01, top];
  layout.yaxis5 = { ...layout.yaxis, domain: [bottom, middle - 0.01], anchor: "x" };
  const label = layout.annotations.find((annotation) => annotation.name === "caseload-label");
  label.yref = "paper";
  label.y = (bottom + top) / 2;
}

function drawTimelines() {
  const figure = copyFigure(APP.timelines.figure);
  const layout = figure.layout;
  const pair = hasPair();
  const cmas = chosenCmas();

  if (pair) splitCaseloadRow(layout);
  const data = drawCaseloadPanels(layout, TIMELINE_PANEL_AXES, 10, true);
  const caseTicks = pair ? { showticklabels: false } : minMaxTicks(data, CASELOAD_TICKS);
  Object.assign(layout.yaxis, caseTicks);
  if (pair) Object.assign(layout.yaxis5, caseTicks);

  TIME_ROWS.forEach(({ column, row, ticks }) => {
    const axes = rowAxes(row);
    const rowTraces = cmas.length
      ? cmas.map((cma) => cmaLine(column, axes, cma, pairColour(cma)))
      : [averageLine(column, axes)];
    Object.assign(layout["yaxis" + row], minMaxTicks(rowTraces, ticks));
    data.push(...rowTraces);
  });

  addTimeMarks(layout, "x");
  plot("timelines", data, layout);
  drawTimelineLegend("timeline-legend", true);
}

function swatch(colour, dotted = false) {
  if (dotted) return `<i class="swatch dotted" style="border-color:${colour}"></i>`;
  return `<i class="swatch" style="background:${colour}"></i>`;
}

function drawTimelineLegend(id, rows) {
  const items = [];
  if (state.selected === null) {
    if (showOW()) items.push(`${swatch(STYLE.grey)}OW average`);
    if (showODSP()) items.push(`${swatch(STYLE.greyDark, true)}ODSP average`);
  } else {
    if (showOW()) items.push(`${swatch(STYLE.ow)}OW`);
    if (showODSP()) items.push(`${swatch(STYLE.odsp)}ODSP`);
    chosenCmas().forEach((cma) => {
      const name = `<b style="color:${pairColour(cma)}">${cmaName(cma)}</b>`;
      items.push(rows ? swatch(pairColour(cma)) + name : name);
    });
  }
  document.getElementById(id).innerHTML = items.map((item) => `<span>${item}</span>`).join("");
}

function addTimeMarks(layout, xref) {
  const currentX = APP.timeX[state.quarter];
  layout.shapes.push({
    type: "line",
    xref,
    yref: "paper",
    x0: currentX,
    x1: currentX,
    y0: 0,
    y1: 1,
    line: { color: STYLE.text, width: 1, dash: "dot" },
  });
  layout.annotations.push({
    text: `<b>${APP.periods[state.quarter]}</b>`,
    x: currentX,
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
    const [startQuarter, endQuarter] = state.brush;
    layout.shapes.push({
      type: "rect",
      xref,
      yref: "paper",
      x0: APP.timeX[startQuarter],
      x1: APP.timeX[endQuarter],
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
  if (!hasPair()) {
    layout.yaxis.domain = [0, 1];
    layout.xaxis2.visible = false;
    layout.yaxis2.visible = false;
    if (state.selected !== null) layout.annotations.push(panelNameLabel(state.selected, "y", 13));
  }
  const data = drawCaseloadPanels(layout, ZOOM_PANEL_AXES, 13, false);
  addTimeMarks(layout, "x");
  plot("caseload-zoom", data, layout);
  drawTimelineLegend("zoom-legend", false);

  const names = chosenCmas().map(cmaName);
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
  const quarter = Math.round((x - APP.timeX[0]) * 4);
  return Math.min(Math.max(quarter, 0), LAST_QUARTER);
}

function setUpBrush() {
  const figure = copyFigure(APP.timelines.brushFigure);
  const div = document.getElementById("brush");
  Plotly.newPlot(div, figure.data, figure.layout, PLOTLY_CONFIG);
  div.on("plotly_selected", (event) => {
    if (!event?.range?.x) return;
    const [a,b] = event.range.x;
    const startQuarter = quarterFromYear(
      Math.min(a,b)
    );
    const endQuarter = quarterFromYear(
      Math.max(a,b)
    );
    if (endQuarter > startQuarter) 
      stopPlaying();
    setState({ brush: [startQuarter, endQuarter] });
  });
  div.on("plotly_deselect", () => setState({ brush: null }));
}

function clearBrush() {
  Plotly.relayout("brush", { selections: [] });
}

function setBrushPeriod(start, end) {
  if (
    start < 0 ||
    end <= start ||
    end > LAST_QUARTER
  ) return;

  stopPlaying();

  setState({brush: [start, end]});

  Plotly.relayout("brush", {
    selections: [{
      type: "rect",
      xref: "x",
      yref: "y",
      x0: APP.timeX[start],
      x1: APP.timeX[end],
      y0: 0,
      y1: 1,
    }]
  });
}