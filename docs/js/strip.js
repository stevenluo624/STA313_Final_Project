function rowIsShown(column) {
  if (column === "ow_rate") return showOW();
  if (column === "odsp_rate") return showODSP();
  return true;
}

function rowPosition(column, amount) {
  const range = APP.strip.ranges[column][state.quarter];
  if (amount === null || range === null) return null;
  const [low, high] = range;
  return high === low ? 0.5 : (amount - low) / (high - low);
}

function rowY(rowIndex) {
  return APP.strip.rows.length - 1 - rowIndex;
}

function profileTrace(cma) {
  const positions = [];
  const rowYs = [];
  const text = [];
  APP.strip.rows.forEach(({ column }, rowIndex) => {
    if (!rowIsShown(column)) return;
    const amount = measureValue(column, state.quarter, cma);
    positions.push(rowPosition(column, amount));
    rowYs.push(rowY(rowIndex));
    text.push(formatValue(column, amount));
  });
  const colour = pairColour(cma);
  return {
    x: positions,
    y: rowYs,
    mode: "markers+text",
    text: cma === state.selected ? text : [],
    textposition: "top right",
    textfont: { size: 11, color: colour },
    marker: { size: 12, color: colour, line: { color: "white", width: 1 } },
    opacity: opacityFor(cma),
    customdata: positions.map(() => cma),
    hovertext: positions.map(() => APP.tooltip[state.quarter][cma]),
    hovertemplate: HOVER_TEMPLATE,
  };
}

function drawStrip() {
  const figure = copyFigure(APP.strip.figure);
  const layout = figure.layout;
  const rows = APP.strip.rows;
  const dots = { x: [], y: [], customdata: [], opacity: [] };

  rows.forEach(({ column }, rowIndex) => {
    const y = rowY(rowIndex);
    if (!rowIsShown(column)) {
      layout.annotations[rowIndex].font.color = "#cccccc";
      return;
    }
    const range = APP.strip.ranges[column][state.quarter];
    if (range === null) {
      layout.annotations.push({
        text: missingText(column, state.quarter),
        x: 0.5,
        y,
        showarrow: false,
        font: { size: 11, color: STYLE.muted },
      });
      return;
    }
    range.forEach((amount, end) => {
      layout.annotations.push({
        text: formatValue(column, amount),
        x: end,
        y,
        yshift: -14,
        showarrow: false,
        font: { size: 10, color: STYLE.muted },
      });
    });
    for (let cma = 0; cma < CMA_COUNT; cma++) {
      const position = rowPosition(column, measureValue(column, state.quarter, cma));
      if (position === null) continue;
      dots.x.push(position);
      dots.y.push(y);
      dots.customdata.push(cma);
      dots.opacity.push(opacityFor(cma));
    }
  });

  const data = [
    {
      x: dots.x,
      y: dots.y,
      mode: "markers",
      customdata: dots.customdata,
      marker: {
        size: 10,
        color: dots.customdata.map((cma) => (cma === state.hovered ? STYLE.text : "#c9c9c9")),
        opacity: dots.opacity,
        line: { color: "white", width: 1 },
      },
      hovertext: tooltipsFor(dots.customdata),
      hovertemplate: HOVER_TEMPLATE,
    },
  ];
  if (state.compare !== null) data.push(profileTrace(state.compare));
  if (state.selected !== null) data.push(profileTrace(state.selected));

  plot("strip", data, layout);
}
