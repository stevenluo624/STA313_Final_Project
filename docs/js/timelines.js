// 1d Stacked timelines: four rows on one shared time axis.
// Row 1 caseloads (OW blue, ODSP orange), rows 2-3 rent and income (black),
// all indexed so 2003 = 100; row 4 unemployment rate. Grey = 15-CMA average.
// The selected CMA is solid, the second CMA is dashed.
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

function averageLine(column, row) {
  const [xaxis, yaxis] = axisNames(row);
  const y = APP.timelines.average[column];
  return {
    x: APP.timeX, y: y, xaxis: xaxis, yaxis: yaxis, mode: "lines",
    line: { color: STYLE.grey, width: 1.5 },
    hovertext: y.map((v, t) => `Average of 15 CMAs, ${APP.periods[t]}: ${v === null ? "no data" : v.toFixed(1)}`),
    hovertemplate: "%{hovertext}<extra></extra>",
  };
}

// The line of one CMA. Hovering it shows the same tooltip as everywhere else.
function cmaLine(column, row, i, colour, dash) {
  const [xaxis, yaxis] = axisNames(row);
  return {
    x: APP.timeX, y: seriesFor(column, i), xaxis: xaxis, yaxis: yaxis, mode: "lines",
    line: { color: colour, width: 2, dash: dash },
    opacity: opacityFor(i),
    customdata: APP.timeX.map(() => i),
    hovertext: APP.tooltip.map((quarter) => quarter[i]),
    hovertemplate: "%{hovertext}<extra></extra>",
  };
}

// Show only the lowest and highest value on each row's y axis, as in the mock.
function minMaxTicks(traces, format) {
  const values = traces.flatMap((tr) => tr.y).filter((v) => v !== null);
  if (values.length === 0) return { tickvals: [] };
  return { tickvals: [Math.min(...values), Math.max(...values)], tickformat: format };
}

function drawTimelines() {
  const figure = copyFigure(APP.timelines.figure);
  const layout = figure.layout;
  const data = [];
  const cmas = [[state.selected, "solid"], [state.compare, "dash"]].filter(([i]) => i !== null);

  // Row 1: caseloads, one colour per program.
  const caseRow = [];
  const programs = [];
  if (showOW()) programs.push(["ow_rate", STYLE.ow, "OW"]);
  if (showODSP()) programs.push(["odsp_rate", STYLE.odsp, "ODSP"]);
  programs.forEach(([column]) => caseRow.push(averageLine(column, 1)));
  cmas.forEach(([i, dash]) => programs.forEach(([column, colour]) => caseRow.push(cmaLine(column, 1, i, colour, dash))));
  // Name each selected caseload line at its right end.
  if (state.selected !== null) {
    programs.forEach(([column, colour, label]) => {
      const y = seriesFor(column, state.selected);
      const last = y.map((v, t) => (v === null ? -1 : t)).reduce((a, b) => Math.max(a, b));
      if (last >= 0) {
        layout.annotations.push({ text: label, x: APP.timeX[last], y: y[last], xref: "x", yref: "y", xanchor: "left",
          xshift: 4, showarrow: false, font: { size: 11, color: colour } });
      }
    });
  }
  Object.assign(layout.yaxis, minMaxTicks(caseRow, ".0f"));
  data.push(...caseRow);

  // Rows 2-4: rent, income and unemployment in black.
  TIME_ROWS.forEach(({ column, row, format }) => {
    const rowTraces = [averageLine(column, row)];
    cmas.forEach(([i, dash]) => rowTraces.push(cmaLine(column, row, i, STYLE.selected, dash)));
    Object.assign(layout["yaxis" + row], minMaxTicks(rowTraces, format));
    data.push(...rowTraces);
  });

  // The current quarter from the time slider.
  const now = APP.timeX[state.t];
  layout.shapes.push({ type: "line", xref: "x", yref: "paper", x0: now, x1: now, y0: 0, y1: 1,
    line: { color: STYLE.text, width: 1, dash: "dot" } });
  layout.annotations.push({ text: `<b>${APP.periods[state.t]}</b>`, x: now, xref: "x", y: 0, yref: "paper",
    xanchor: "right", yanchor: "bottom", xshift: -3, showarrow: false, font: { size: 11, color: STYLE.text } });

  // The brushed period, shaded across all rows.
  if (state.brush) {
    const [t0, t1] = state.brush;
    layout.shapes.push({ type: "rect", xref: "x", yref: "paper", x0: APP.timeX[t0], x1: APP.timeX[t1], y0: 0, y1: 1,
      fillcolor: "rgba(0,0,0,0.07)", line: { width: 0 }, layer: "below" });
  }

  plot("timelines", data, layout);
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
