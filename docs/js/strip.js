function rowIsShown(column) {
  if (column === "ow_rate") return showOW();
  if (column === "odsp_rate") return showODSP();
  return true;
}

function rowPosition(column, v) {
  const range = APP.strip.ranges[column][state.t];
  if (v === null || range === null) return null;
  const [low, high] = range;
  return high === low ? 0.5 : (v - low) / (high - low);
}

function profileTrace(i) {
  const rows = APP.strip.rows;
  const x = [];
  const y = [];
  const text = [];
  rows.forEach(({ column }, r) => {
    if (!rowIsShown(column)) return;
    const v = value(column, state.t, i);
    x.push(rowPosition(column, v));
    y.push(rows.length - 1 - r);
    text.push(formatValue(column, v));
  });
  const colour = pairColour(i);
  return {
    x,
    y,
    mode: "markers+text",
    text: i === state.selected ? text : [],
    textposition: "top right",
    textfont: { size: 11, color: colour },
    marker: { size: 12, color: colour, line: { color: "white", width: 1 } },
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
      layout.annotations[r].font.color = "#cccccc";
      return;
    }
    const range = APP.strip.ranges[column][state.t];
    if (range === null) {
      layout.annotations.push({
        text: `no data for ${APP.periods[state.t]}`,
        x: 0.5,
        y: rowY,
        showarrow: false,
        font: { size: 11, color: STYLE.muted },
      });
      return;
    }
    range.forEach((v, end) => {
      layout.annotations.push({
        text: formatValue(column, v),
        x: end,
        y: rowY,
        yshift: -14,
        showarrow: false,
        font: { size: 10, color: STYLE.muted },
      });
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

  const data = [
    {
      x: dots.x,
      y: dots.y,
      mode: "markers",
      customdata: dots.customdata,
      marker: {
        // Same size when hovered: a bigger dot makes Plotly pass the hover to an overlapping
        // neighbour, and the highlight would flip back and forth between them.
        size: 10,
        color: dots.customdata.map((i) => (i === state.hovered ? STYLE.text : "#c9c9c9")),
        opacity: dots.opacity,
        line: { color: "white", width: 1 },
      },
      hovertext: dots.customdata.map((i) => APP.tooltip[state.t][i]),
      hovertemplate: "%{hovertext}<extra></extra>",
    },
  ];
  if (state.compare !== null) data.push(profileTrace(state.compare));
  if (state.selected !== null) data.push(profileTrace(state.selected));

  plot("strip", data, layout);
}
