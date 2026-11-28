// 1e Strip plot: each row places the 15 CMAs from lowest (left) to highest
// (right) on one measure, for the chosen quarter. The selected CMA is joined
// across rows (solid black); the second CMA is joined with a dashed line.

function rowIsShown(column) {
  if (column === "ow_rate") return showOW();
  if (column === "odsp_rate") return showODSP();
  return true;
}

// Position of a value on its row: 0 = lowest CMA, 1 = highest CMA.
function rowPosition(column, v) {
  const range = APP.strip.ranges[column][state.t];
  if (v === null || range === null) return null;
  const [low, high] = range;
  return high === low ? 0.5 : (v - low) / (high - low);
}

// The profile of one CMA: one point per row, joined top to bottom.
function profileTrace(i, dash) {
  const rows = APP.strip.rows;
  const x = [], y = [], text = [];
  rows.forEach(({ column }, r) => {
    if (!rowIsShown(column)) return;
    const v = value(column, state.t, i);
    x.push(rowPosition(column, v));
    y.push(rows.length - 1 - r);
    text.push(formatValue(column, v));
  });
  const solid = dash === "solid";
  return {
    x: x, y: y, mode: "lines+markers+text", text: solid ? text : [],
    textposition: "top right", textfont: { size: 11, color: STYLE.text },
    line: { color: STYLE.selected, width: solid ? 2 : 1.5, dash: dash },
    marker: { size: 12, color: solid ? STYLE.selected : "white", line: { color: STYLE.selected, width: 2 } },
    opacity: opacityFor(i),
    customdata: x.map(() => i),
    hovertext: x.map(() => APP.tooltip[state.t][i]),
    hovertemplate: "%{hovertext}<extra></extra>",
  };
}

function drawStrip() {
  const figure = copyFigure(APP.strip.figure);
  const layout = figure.layout;
  const rows = APP.strip.rows;
  const dots = { x: [], y: [], customdata: [], opacity: [] };

  rows.forEach(({ column }, r) => {
    const rowY = rows.length - 1 - r;
    if (!rowIsShown(column)) {
      layout.annotations[r].font.color = "#cccccc"; // grey out the label of a hidden program
      return;
    }
    const range = APP.strip.ranges[column][state.t];
    if (range === null) {
      layout.annotations.push({ text: `no data for ${APP.periods[state.t]}`, x: 0.5, y: rowY, showarrow: false,
        font: { size: 11, color: STYLE.muted } });
      return;
    }
    // Lowest and highest value under the two ends of the row.
    range.forEach((v, end) => {
      layout.annotations.push({ text: formatValue(column, v), x: end, y: rowY, yshift: -14, showarrow: false,
        font: { size: 10, color: STYLE.muted } });
    });
    for (let i = 0; i < N_CMAS; i++) {
      const x = rowPosition(column, value(column, state.t, i));
      if (x === null) continue;
      dots.x.push(x);
      dots.y.push(rowY);
      dots.customdata.push(i);
      dots.opacity.push(opacityFor(i));
    }
  });

  const data = [{
    x: dots.x, y: dots.y, mode: "markers", customdata: dots.customdata,
    marker: {
      // The hovered CMA turns dark so it stands out in its row (2a).
      size: dots.customdata.map((i) => (i === state.hovered ? 12 : 10)),
      color: dots.customdata.map((i) => (i === state.hovered ? STYLE.text : "#c9c9c9")),
      opacity: dots.opacity, line: { color: "white", width: 1 },
    },
    hovertext: dots.customdata.map((i) => APP.tooltip[state.t][i]),
    hovertemplate: "%{hovertext}<extra></extra>",
  }];
  if (state.compare !== null) data.push(profileTrace(state.compare, "dash"));
  if (state.selected !== null) data.push(profileTrace(state.selected, "solid"));

  plot("strip", data, layout);
}
