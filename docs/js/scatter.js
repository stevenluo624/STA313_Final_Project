// 1c Paired scatterplots: OW (left) and ODSP (right) on shared axes.
// x = the chosen cost measure, y = cases per 1,000 residents.
//
// Each panel always has the same 5 traces, in the same order:
//   trend line, grey trail, dots, text labels, arrow-end hover targets.
// Keeping the structure fixed lets Plotly animate the dots to their new
// positions when the cost measure changes (2d).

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

function emptyTrace(panel, mode) {
  return { x: [], y: [], mode: mode, xaxis: panel.xaxis, yaxis: panel.yaxis, hoverinfo: "skip" };
}

// Once two CMAs are chosen (2b), 1c shows only that pair; the other 13 are hidden.
// They come back when the second CMA is removed (Reset, Clear selection, or a click).
function shownInScatter(i) {
  return state.compare === null || i === state.selected || i === state.compare;
}

// The few CMAs that get a text label: selected, second CMA, and the extremes on each axis.
function labelledCmas(xs, ys) {
  const have = [...Array(N_CMAS).keys()].filter((i) => xs[i] !== null && ys[i] !== null);
  if (have.length === 0) return {};
  const byX = [...have].sort((a, b) => xs[a] - xs[b]);
  const byY = [...have].sort((a, b) => ys[a] - ys[b]);
  const labels = {};
  if (state.compare === null) {
    [byX[0], byX[byX.length - 1], byY[0], byY[byY.length - 1]].forEach((i) => { labels[i] = APP.cmas[i].abbr; });
  }
  if (state.compare !== null) labels[state.compare] = `<b>${cmaName(state.compare)}</b>`;
  if (state.selected !== null) labels[state.selected] = `<b>${cmaName(state.selected)}</b>`;
  return labels;
}

// Text labels. The pair's names take the pair colours (black / purple).
// `above` puts labels above the point (used for the brush arrows).
function textTrace(panel, xs, ys, labels, above = false) {
  const ids = Object.keys(labels).map(Number);
  const maxX = Math.max(...ids.map((i) => xs[i]));
  const inPair = (i) => i === state.selected || i === state.compare;
  return {
    ...emptyTrace(panel, "markers+text"),
    marker: { size: 12, opacity: 0 }, // invisible, but pushes the label clear of the dot
    x: ids.map((i) => xs[i]),
    y: ids.map((i) => ys[i]),
    text: ids.map((i) => labels[i]),
    // Labels sit to the right of the dot, except for the right-most dot.
    textposition: ids.map((i) => (above ? "top center" : xs[i] === maxX ? "middle left" : "middle right")),
    textfont: { size: 11, color: ids.map((i) => (inPair(i) ? pairColour(i) : STYLE.text)) },
    opacity: 1,
  };
}

// Where the selected CMA sat in the same quarter of each earlier year.
function trailTrace(panel) {
  const trace = { ...emptyTrace(panel, "lines+markers"), line: { color: STYLE.grey, width: 1.5 },
    marker: { color: STYLE.grey, size: 5 } };
  const i = state.selected;
  if (i === null || state.brush) return [trace, null];
  let firstYear = null;
  for (let t = state.t % 4; t <= state.t; t += 4) {
    const x = value(state.measure, t, i);
    const y = value(panel.column, t, i);
    if (x === null || y === null) continue;
    if (firstYear === null) firstYear = APP.periods[t].slice(0, 4); // label the trail's first point
    trace.x.push(x);
    trace.y.push(y);
  }
  return [trace, trace.x.length > 1 ? firstYear : null];
}

function drawPanel(panel, data, layout) {
  const S = APP.scatter;
  const t = state.t;
  const xs = APP.values[state.measure][t];
  const ys = APP.values[panel.column][t];
  const traces = {
    fit: { ...emptyTrace(panel, "lines"), line: { color: panel.colour, width: 1.5, dash: "dash" } },
    trail: emptyTrace(panel, "lines+markers"),
    dots: emptyTrace(panel, "markers"),
    text: emptyTrace(panel, "text"),
    ends: emptyTrace(panel, "markers"),
  };

  if (!panel.shown()) {
    layout.annotations.push(noDataNote(`${panel.name} is hidden by the Program filter`, `${panel.xaxis} domain`, `${panel.yaxis} domain`));
  } else if (state.brush) {
    drawArrows(panel, traces, layout);
  } else {
    // Median lines of the 15 CMAs (dashed grey).
    const mx = S.medianX[state.measure][t];
    const my = S.medianY[panel.program][t];
    const median = { type: "line", line: { color: STYLE.greyDark, width: 1, dash: "dash" }, layer: "below" };
    if (mx !== null) layout.shapes.push({ ...median, xref: panel.xaxis, yref: `${panel.yaxis} domain`, x0: mx, x1: mx, y0: 0, y1: 1 });
    if (my !== null) layout.shapes.push({ ...median, xref: `${panel.xaxis} domain`, yref: panel.yaxis, x0: 0, x1: 1, y0: my, y1: my });

    // Trend line with its correlation.
    const fit = S.fit[state.measure][panel.program][t];
    if (fit) {
      traces.fit.x = fit.x;
      traces.fit.y = fit.y;
      layout.annotations.push({
        text: `trend line, r = ${fit.r.toFixed(2)}`, xref: `${panel.xaxis} domain`, yref: `${panel.yaxis} domain`,
        x: 1, y: 1, xanchor: "right", yanchor: "top", showarrow: false, font: { size: 11, color: panel.colour },
      });
    }

    const [trail, firstYear] = trailTrace(panel);
    traces.trail = trail;
    if (firstYear) {
      layout.annotations.push({ text: firstYear, x: trail.x[0], y: trail.y[0], xref: panel.xaxis, yref: panel.yaxis,
        showarrow: false, yshift: 10, font: { size: 10, color: STYLE.muted } });
    }

    // One dot per CMA. The pair gets thick outlines: black (selected) and purple (second CMA).
    const ids = [...Array(N_CMAS).keys()];
    traces.dots = {
      ...emptyTrace(panel, "markers"),
      x: xs.map((x, i) => (shownInScatter(i) ? x : null)),
      y: ys.map((y, i) => (shownInScatter(i) ? y : null)),
      customdata: ids,
      hovertext: APP.tooltip[t],
      hovertemplate: "%{hovertext}<extra></extra>",
      marker: {
        color: panel.colour, size: 11,
        opacity: ids.map(opacityFor),
        line: {
          color: ids.map((i) => (i === state.selected || i === state.compare ? pairColour(i) : "white")),
          width: ids.map((i) => (i === state.selected || i === state.compare ? 2.5 : 1)),
        },
      },
    };
    traces.text = textTrace(panel, xs, ys, labelledCmas(xs, ys));

    if (xs.every((v) => v === null) || ys.every((v) => v === null)) {
      layout.annotations.push(noDataNote(`No data for ${APP.periods[t]}`, `${panel.xaxis} domain`, `${panel.yaxis} domain`));
    }
  }
  data.push(traces.fit, traces.trail, traces.dots, traces.text, traces.ends);
}

// Time brush (2c): each CMA becomes an arrow from its position at the start of
// the brushed period to its position at the end.
function drawArrows(panel, traces, layout) {
  const [t0, t1] = state.brush;
  const ends = { x: [], y: [], ids: [] };
  for (let i = 0; i < N_CMAS; i++) {
    const x0 = value(state.measure, t0, i), y0 = value(panel.column, t0, i);
    const x1 = value(state.measure, t1, i), y1 = value(panel.column, t1, i);
    if ([x0, y0, x1, y1].includes(null) || !shownInScatter(i)) continue;
    const highlighted = i === state.selected || i === state.compare;
    layout.annotations.push({
      x: x1, y: y1, ax: x0, ay: y0, xref: panel.xaxis, yref: panel.yaxis, axref: panel.xaxis, ayref: panel.yaxis,
      showarrow: true, text: "", arrowhead: 2, arrowsize: 1, arrowwidth: highlighted ? 2.5 : 1.5,
      arrowcolor: highlighted ? pairColour(i) : panel.colour, opacity: opacityFor(i),
    });
    ends.x.push(x1); ends.y.push(y1); ends.ids.push(i);
  }
  // Invisible points at the arrow heads, so arrows can be hovered and clicked.
  traces.ends = {
    ...emptyTrace(panel, "markers"), x: ends.x, y: ends.y, customdata: ends.ids,
    hovertext: ends.ids.map((i) => APP.tooltip[t1][i]), hovertemplate: "%{hovertext}<extra></extra>",
    marker: { size: 14, opacity: 0 },
  };
  const labels = {};
  if (state.compare !== null) labels[state.compare] = `<b>${cmaName(state.compare)}</b>`;
  if (state.selected !== null) labels[state.selected] = `<b>${cmaName(state.selected)}</b>`;
  const xs = [], ys = [];
  for (let i = 0; i < N_CMAS; i++) { xs.push(value(state.measure, t1, i)); ys.push(value(panel.column, t1, i)); }
  const shown = Object.fromEntries(Object.entries(labels).filter(([i]) => xs[i] !== null && ys[i] !== null));
  traces.text = textTrace(panel, xs, ys, shown, true); // above the arrow head, so it doesn't cover it
}

function drawScatter(options = {}) {
  const S = APP.scatter;
  const figure = copyFigure(S.figure);
  const layout = figure.layout;
  layout.shapes = [];
  const data = [];

  PANELS.forEach((panel) => drawPanel(panel, data, layout));

  ["xaxis", "xaxis2"].forEach((axis) => {
    Object.assign(layout[axis], X_TICK_FORMAT[state.measure], { range: S.xRange[state.measure] });
    layout[axis].title = { text: STYLE.measures[state.measure].axis, font: { size: 12 } };
  });
  layout.yaxis.range = S.yRange;
  layout.yaxis2.range = S.yRange;

  // Under the chart: explain the arrows while a period is brushed (2c).
  const note = document.getElementById("scatter-note");
  if (!note.dataset.default) note.dataset.default = note.textContent;
  if (state.brush) {
    const [t0, t1] = state.brush;
    note.textContent = `Showing change from ${APP.periods[t0]} to ${APP.periods[t1]}: each arrow runs from a CMA's ` +
      "position at the start of the period to its position at the end. Double-click the period bar to clear it.";
  } else {
    note.textContent = note.dataset.default;
  }

  if (options.animate && previousMeasure !== state.measure && !state.brush) {
    glideDots(data, layout);
  } else {
    plot("scatter", data, layout);
  }
  previousMeasure = state.measure;
}

// 2d: when the cost measure changes, the dots glide to their new x positions.
// Step 1: switch to the new x axis, but place each dot where it was on screen
//         (its old value, rescaled from the old axis range to the new one).
// Step 2: animate the dots to their real new values, with the axis held still.
let previousMeasure = "rent";
const DOT_TRACES = [2, 7]; // the "dots" trace of each panel (5 traces per panel)

function glideDots(data, layout) {
  const [oldLow, oldHigh] = APP.scatter.xRange[previousMeasure];
  const [newLow, newHigh] = APP.scatter.xRange[state.measure];
  const rescale = (v) => (v === null ? null : newLow + ((v - oldLow) / (oldHigh - oldLow)) * (newHigh - newLow));
  const oldX = APP.values[previousMeasure][state.t].map((v, i) => (shownInScatter(i) ? rescale(v) : null));

  // Only the dots are shown during the glide; labels, trails and trend lines appear when it ends.
  const start = data.map((trace, k) => (DOT_TRACES.includes(k) && trace.x.length ? { ...trace, x: oldX } : { ...trace, x: [], y: [] }));
  plot("scatter", start, { ...layout, shapes: [], annotations: layout.annotations.slice(0, 2) });

  const ends = DOT_TRACES.map((k) => ({ x: data[k].x, y: data[k].y }));
  Plotly.animate("scatter", { data: ends, traces: DOT_TRACES },
    { transition: { duration: 700, easing: "cubic-in-out" }, frame: { duration: 700, redraw: false } })
    .then(() => plot("scatter", data, layout));
}
