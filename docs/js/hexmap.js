// 1b Hexagon tile map: one equal-sized hexagon per CMA.
// Left half = OW (blue scale), right half = ODSP (orange scale).
// With one program chosen, the whole hexagon uses that program's scale (2d).

function hexHalf(points, fill, opacity) {
  return {
    x: points.x, y: points.y, mode: "lines", fill: "toself", fillcolor: fill,
    line: { color: "white", width: 1 }, opacity: opacity, hoverinfo: "skip",
  };
}

// Black outline around a hexagon: solid for the selected CMA, dashed for the second.
function hexOutline(i, dash) {
  const outline = i === null ? { x: [], y: [] } : APP.hexmap.shapes[i].outline;
  return {
    x: outline.x, y: outline.y, mode: "lines", hoverinfo: "skip",
    line: { color: STYLE.selected, width: 3, dash: dash },
    opacity: i === null ? 1 : opacityFor(i),
  };
}

function drawHexmap() {
  const H = APP.hexmap;
  const t = state.t;
  const figure = copyFigure(H.figure);

  // The two colour legends come from Python; hide the one for a hidden program.
  figure.data[0].visible = showOW();
  figure.data[1].visible = showODSP();

  const traces = [];
  for (let i = 0; i < N_CMAS; i++) {
    const ow = H.owFill[t][i];
    const odsp = H.odspFill[t][i];
    const left = state.program === "odsp" ? odsp : ow;
    const right = state.program === "ow" ? ow : odsp;
    traces.push(hexHalf(H.shapes[i].left, left, opacityFor(i)));
    traces.push(hexHalf(H.shapes[i].right, right, opacityFor(i)));
  }
  traces.push(hexOutline(state.compare, "dash"));
  traces.push(hexOutline(state.selected, "solid"));

  // Abbreviation labels. Invisible markers at each centre catch hover and clicks,
  // and carry the shared tooltip text.
  traces.push({
    x: H.shapes.map((s) => s.cx),
    y: H.shapes.map((s) => s.cy),
    mode: "markers+text",
    text: APP.cmas.map((c) => c.abbr),
    textfont: { size: 11, color: H.labelColour[state.program][t] },
    marker: { size: 42, symbol: "hexagon", opacity: 0 },
    customdata: APP.cmas.map((c, i) => i),
    hovertext: APP.tooltip[t],
    hovertemplate: "%{hovertext}<extra></extra>",
  });

  // Callout naming the selected CMA, as in the mock.
  if (state.selected !== null) {
    const s = H.shapes[state.selected];
    figure.layout.annotations.push({
      x: s.cx + 0.25, y: s.cy - 0.9, ax: s.cx + 2.6, ay: s.cy - 2.6, axref: "x", ayref: "y",
      text: `Selected: ${cmaName(state.selected)}<br>(black outline in every view)`,
      showarrow: true, arrowhead: 0, arrowwidth: 1, arrowcolor: STYLE.text,
      xanchor: "left", align: "left", font: { size: 11, color: STYLE.text },
    });
  }

  if (APP.values.ow_rate[t].every((v) => v === null)) {
    figure.layout.annotations.push({ ...noDataNote(`No population data for ${APP.periods[t]} yet`), y: 1, yanchor: "top" });
  }

  plot("hexmap", figure.data.concat(traces), figure.layout);
}
