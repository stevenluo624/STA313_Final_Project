const PANELS = [
  { program: "ow", column: "ow_rate", colour: STYLE.ow, xaxis: "x", yaxis: "y", name: "Ontario Works", shown: showOW },
  { program: "odsp", column: "odsp_rate", colour: STYLE.odsp, xaxis: "x2", yaxis: "y2", name: "ODSP", shown: showODSP },
];

const X_TICK_FORMAT = {
  rent: { tickprefix: "$", tickformat: ",.0f", ticksuffix: "" },
  rent_share: { tickprefix: "", tickformat: ".0f", ticksuffix: "%" },
  income: { tickprefix: "$", tickformat: "~s", ticksuffix: "" },
  unemployment: { tickprefix: "", tickformat: ".0f", ticksuffix: "%" },
};

const TRACE_ORDER = ["fit", "trail", "dots", "text", "ends"];
const DOT_TRACES = PANELS.map((_, index) => index * TRACE_ORDER.length + TRACE_ORDER.indexOf("dots"));
const GLIDE_MS = 700;

let previousMeasure = "rent";

function emptyTrace(panel, mode) {
  return { x: [], y: [], mode, xaxis: panel.xaxis, yaxis: panel.yaxis, hoverinfo: "skip" };
}

function domainRefs(panel) {
  return { xref: `${panel.xaxis} domain`, yref: `${panel.yaxis} domain` };
}

function shownInScatter(cma) {
  return state.compare === null || isInPair(cma);
}

function pairLabels() {
  const labels = {};
  if (state.compare !== null) labels[state.compare] = `<b>${cmaName(state.compare)}</b>`;
  if (state.selected !== null) labels[state.selected] = `<b>${cmaName(state.selected)}</b>`;
  return labels;
}

function labelledCmas(xValues, yValues) {
  const have = ALL_CMAS.filter((cma) => xValues[cma] !== null && yValues[cma] !== null);
  if (have.length === 0) return {};
  const labels = {};
  if (state.compare === null) {
    const sortedByX = [...have].sort((left, right) => xValues[left] - xValues[right]);
    const sortedByY = [...have].sort((lower, upper) => yValues[lower] - yValues[upper]);
    const extremes = [sortedByX[0], sortedByX.at(-1), sortedByY[0], sortedByY.at(-1)];
    extremes.forEach((cma) => {
      labels[cma] = APP.cmas[cma].abbr;
    });
  }
  return { ...labels, ...pairLabels() };
}

function labelTrace(panel, xValues, yValues, labels, above = false) {
  const cmaIds = Object.keys(labels).map(Number);
  const maxX = Math.max(...cmaIds.map((cma) => xValues[cma]));
  const position = (cma) => {
    if (above) return "top center";
    return xValues[cma] === maxX ? "middle left" : "middle right";
  };
  return {
    ...emptyTrace(panel, "markers+text"),
    marker: { size: 12, opacity: 0 },
    x: cmaIds.map((cma) => xValues[cma]),
    y: cmaIds.map((cma) => yValues[cma]),
    text: cmaIds.map((cma) => labels[cma]),
    textposition: cmaIds.map(position),
    textfont: { size: 11, color: cmaIds.map((cma) => (isInPair(cma) ? pairColour(cma) : STYLE.text)) },
    opacity: 1,
  };
}

function trailTrace(panel) {
  const trace = {
    ...emptyTrace(panel, "lines+markers"),
    line: { color: STYLE.grey, width: 1.5 },
    marker: { color: STYLE.grey, size: 5 },
  };
  const cma = state.selected;
  if (cma === null || state.brush) return [trace, null];
  let firstYear = null;
  for (let quarter = state.quarter % 4; quarter <= state.quarter; quarter += 4) {
    const x = measureValue(state.measure, quarter, cma);
    const y = measureValue(panel.column, quarter, cma);
    if (x === null || y === null) continue;
    if (firstYear === null) firstYear = APP.periods[quarter].slice(0, 4);
    trace.x.push(x);
    trace.y.push(y);
  }
  return [trace, trace.x.length > 1 ? firstYear : null];
}

function addMedianLines(panel, layout) {
  const medianX = APP.scatter.medianX[state.measure][state.quarter];
  const medianY = APP.scatter.medianY[panel.program][state.quarter];
  const line = { type: "line", line: { color: STYLE.greyDark, width: 1, dash: "dash" }, layer: "below" };
  const { xref, yref } = domainRefs(panel);
  if (medianX !== null) {
    layout.shapes.push({ ...line, xref: panel.xaxis, yref, x0: medianX, x1: medianX, y0: 0, y1: 1 });
  }
  if (medianY !== null) {
    layout.shapes.push({ ...line, xref, yref: panel.yaxis, x0: 0, x1: 1, y0: medianY, y1: medianY });
  }
}

function addTrendLine(panel, traces, layout) {
  const fit = APP.scatter.fit[state.measure][panel.program][state.quarter];
  if (!fit) return;
  traces.fit.x = fit.x;
  traces.fit.y = fit.y;
  layout.annotations.push({
    ...domainRefs(panel),
    text: `trend line, r = ${fit.r.toFixed(2)}`,
    x: 1,
    y: 1,
    xanchor: "right",
    yanchor: "top",
    showarrow: false,
    font: { size: 11, color: panel.colour },
  });
}

function addTrail(panel, traces, layout) {
  const [trail, firstYear] = trailTrace(panel);
  traces.trail = trail;
  if (!firstYear) return;
  layout.annotations.push({
    text: firstYear,
    x: trail.x[0],
    y: trail.y[0],
    xref: panel.xaxis,
    yref: panel.yaxis,
    showarrow: false,
    yshift: 10,
    font: { size: 10, color: STYLE.muted },
  });
}

function dotsTrace(panel, xValues, yValues) {
  return {
    ...emptyTrace(panel, "markers"),
    x: xValues.map((x, cma) => (shownInScatter(cma) ? x : null)),
    y: yValues.map((y, cma) => (shownInScatter(cma) ? y : null)),
    customdata: ALL_CMAS,
    hovertext: APP.tooltip[state.quarter],
    hovertemplate: HOVER_TEMPLATE,
    marker: {
      color: panel.colour,
      size: 11,
      opacity: ALL_CMAS.map(opacityFor),
      line: {
        color: ALL_CMAS.map((cma) => (isInPair(cma) ? pairColour(cma) : "white")),
        width: ALL_CMAS.map((cma) => (isInPair(cma) ? 2.5 : 1)),
      },
    },
  };
}

function missingColumn(panel, xValues, yValues) {
  if (xValues.every((amount) => amount === null)) return state.measure;
  if (yValues.every((amount) => amount === null)) return panel.column;
  return null;
}

function drawScatterPanel(panel, data, layout) {
  const xValues = APP.values[state.measure][state.quarter];
  const yValues = APP.values[panel.column][state.quarter];
  const traces = {
    fit: { ...emptyTrace(panel, "lines"), line: { color: panel.colour, width: 1.5, dash: "dash" } },
    trail: emptyTrace(panel, "lines+markers"),
    dots: emptyTrace(panel, "markers"),
    text: emptyTrace(panel, "text"),
    ends: emptyTrace(panel, "markers"),
  };
  const { xref, yref } = domainRefs(panel);

  if (!panel.shown()) {
    layout.annotations.push(noDataNote(`${panel.name} is hidden by the Program filter`, xref, yref));
  } else if (state.brush) {
    drawArrows(panel, traces, layout);
  } else {
    addMedianLines(panel, layout);
    addTrendLine(panel, traces, layout);
    addTrail(panel, traces, layout);
    traces.dots = dotsTrace(panel, xValues, yValues);
    traces.text = labelTrace(panel, xValues, yValues, labelledCmas(xValues, yValues));
    const missing = missingColumn(panel, xValues, yValues);
    if (missing) layout.annotations.push(noDataNote(missingText(missing, state.quarter), xref, yref));
  }
  data.push(...TRACE_ORDER.map((name) => traces[name]));
}

function arrowAnnotation(panel, cma, [x0, y0], [x1, y1]) {
  const highlighted = isInPair(cma);
  return {
    x: x1,
    y: y1,
    ax: x0,
    ay: y0,
    xref: panel.xaxis,
    yref: panel.yaxis,
    axref: panel.xaxis,
    ayref: panel.yaxis,
    showarrow: true,
    text: "",
    arrowhead: 2,
    arrowsize: 1,
    arrowwidth: highlighted ? 2.5 : 1.5,
    arrowcolor: highlighted ? pairColour(cma) : panel.colour,
    opacity: opacityFor(cma),
  };
}

function drawArrows(panel, traces, layout) {
  const [startQuarter, endQuarter] = state.brush;
  const pointAt = (quarter, cma) => [
    measureValue(state.measure, quarter, cma),
    measureValue(panel.column, quarter, cma),
  ];
  const formatChange = (column, change) => {
    const sign = change >= 0 ? "+" : "-";
    const amount = Math.abs(change);
    if (column == "rent" || column == "income"){
      return sign + "$" + amount.toLocaleString("en-CA", {
        maximumFractionDigits: 0
      });
    }
    if (column == "rent_share" || column == "unemployment") {
      return sign + amount.toFixed(1) + "pp";
    }
    return sign + amount.toFixed(1);
  }
  const changeTooltip = (cma) => {
    const [x0, y0] = pointAt(startQuarter, cma);
    const [x1, y1] = pointAt(endQuarter, cma);
    const economicChange = x1 - x0;
    const caseloadChange = y1 - y0;
    return [
      `<b>${cmaName(cma)}</b>`,
      `${APP.periods[startQuarter]} -> ${APP.periods[endQuarter]}`,
      "",
      `${STYLE.measures[state.measure].axis}:`,
      `${formatValue(state.measure, x0)} -> ${formatValue(state.measure, x1)}`,
      `Change: ${formatChange(state.measure, economicChange)}`,
      "",
      `${panel.name} cases per 1,000`,
      `${y0.toFixed(1)} -> ${y1.toFixed(1)}`,
      `Change: ${formatChange(panel.column, caseloadChange)}`
    ].join("<br>");
    };
  
    const cmaIds = ALL_CMAS.filter(
    (cma) => shownInScatter(cma) && ![...pointAt(startQuarter, cma), ...pointAt(endQuarter, cma)].includes(null),
  );
  cmaIds.forEach((cma) =>
    layout.annotations.push(arrowAnnotation(panel, cma, pointAt(startQuarter, cma), pointAt(endQuarter, cma))),
  );

  traces.ends = {
    ...emptyTrace(panel, "markers"),
    x: cmaIds.map((cma) => pointAt(endQuarter, cma)[0]),
    y: cmaIds.map((cma) => pointAt(endQuarter, cma)[1]),
    customdata: cmaIds,
    hovertext: cmaIds.map(changeTooltip),
    hovertemplate: HOVER_TEMPLATE,
    marker: { size: 14, opacity: 0 },
  };

  const xValues = ALL_CMAS.map((cma) => pointAt(endQuarter, cma)[0]);
  const yValues = ALL_CMAS.map((cma) => pointAt(endQuarter, cma)[1]);
  const shown = Object.fromEntries(
    Object.entries(pairLabels()).filter(([cma]) => xValues[cma] !== null && yValues[cma] !== null),
  );
  traces.text = labelTrace(panel, xValues, yValues, shown, true);
}

function dataStamp() {
  if (!state.brush) return `Data: ${APP.periods[state.quarter]}`;
  const [startQuarter, endQuarter] = state.brush;
  return `Data: ${APP.periods[startQuarter]} to ${APP.periods[endQuarter]}`;
}

function updateScatterNote() {
  const note = document.getElementById("scatter-note");
  if (!note.dataset.default) note.dataset.default = note.textContent;
  if (!state.brush) {
    note.textContent = note.dataset.default;
    return;
  }
  const [startQuarter, endQuarter] = state.brush;
  note.textContent =
    `Each arrow runs from ${APP.periods[startQuarter]} to ${APP.periods[endQuarter]}. ` +
    "Double-click the period bar to clear it.";
}

function drawScatter(options = {}) {
  const scatterData = APP.scatter;
  const layout = copyFigure(scatterData.figure).layout;
  layout.shapes = [];
  const data = [];

  PANELS.forEach((panel) => drawScatterPanel(panel, data, layout));

  ["xaxis", "xaxis2"].forEach((axis) => {
    Object.assign(layout[axis], X_TICK_FORMAT[state.measure], { range: scatterData.xRange[state.measure] });
    layout[axis].title = { text: STYLE.measures[state.measure].axis, font: { size: 12 } };
  });
  layout.yaxis.range = scatterData.yRange;
  layout.yaxis2.range = scatterData.yRange;
  layout.annotations.push({
    text: dataStamp(),
    xref: "paper",
    yref: "paper",
    x: 1,
    y: 1,
    xanchor: "right",
    yanchor: "bottom",
    showarrow: false,
    font: { size: 12, color: STYLE.text },
  });
  updateScatterNote();

  const measureChanged = previousMeasure !== state.measure;
  if (options.animate && measureChanged && !state.brush) glideDots(data, layout);
  else plot("scatter", data, layout);
  previousMeasure = state.measure;
}

function glideDots(data, layout) {
  const [oldLow, oldHigh] = APP.scatter.xRange[previousMeasure];
  const [newLow, newHigh] = APP.scatter.xRange[state.measure];
  const rescale = (amount) =>
    amount === null ? null : newLow + ((amount - oldLow) / (oldHigh - oldLow)) * (newHigh - newLow);
  const oldX = APP.values[previousMeasure][state.quarter].map((amount, cma) =>
    shownInScatter(cma) ? rescale(amount) : null,
  );

  const start = data.map((trace, index) => {
    if (DOT_TRACES.includes(index) && trace.x.length) return { ...trace, x: oldX };
    return { ...trace, x: [], y: [] };
  });
  const panelTitles = layout.annotations.slice(0, PANELS.length);
  plot("scatter", start, { ...layout, shapes: [], annotations: panelTitles });

  const frame = { data: DOT_TRACES.map((index) => ({ x: data[index].x, y: data[index].y })), traces: DOT_TRACES };
  const timing = {
    transition: { duration: GLIDE_MS, easing: "cubic-in-out" },
    frame: { duration: GLIDE_MS, redraw: false },
  };
  Plotly.animate("scatter", frame, timing).then(() => plot("scatter", data, layout));
}
