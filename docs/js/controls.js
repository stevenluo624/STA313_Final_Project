const slider = document.getElementById("quarter");
const playButton = document.getElementById("play");
const measureMenu = document.getElementById("measure");
const PLAY_STEP_MS = 450;
let playTimer = null;

function legendItem(colourVar, text) {
  return `<span><i class="dot" style="background:var(${colourVar});border-color:var(${colourVar})"></i>${text}</span>`;
}

function drawControls() {
  document.querySelectorAll(".program").forEach((button) => {
    button.classList.toggle("active", button.dataset.program === state.program);
  });
  measureMenu.value = state.measure;
  slider.value = state.quarter;
  document.getElementById("period-label").textContent = APP.periods[state.quarter];
  playButton.textContent = playTimer ? "❚❚" : "▶";

  document.getElementById("clear-selection").hidden = state.selected === null && state.compare === null;

  const selectedText = state.selected === null ? "selected CMA" : cmaName(state.selected);
  const compareText = state.compare === null ? "second CMA" : cmaName(state.compare);
  document.getElementById("strip-legend").innerHTML =
    legendItem("--selected", selectedText) + legendItem("--compare", compareText);
}

function stopPlaying() {
  clearInterval(playTimer);
  playTimer = null;
}

function togglePlay() {
  if (playTimer) {
    stopPlaying();
    drawControls();
    return;
  }
  if (state.quarter === LAST_QUARTER) setState({ quarter: 0 });
  playTimer = setInterval(() => {
    if (state.quarter >= LAST_QUARTER) stopPlaying();
    setState({ quarter: Math.min(state.quarter + 1, LAST_QUARTER) });
  }, PLAY_STEP_MS);
  drawControls();
}

function setUpControls() {
  Object.entries(STYLE.measures).forEach(([column, labels]) => {
    measureMenu.add(new Option(labels.menu, column));
  });
  slider.max = LAST_QUARTER;

  document.querySelectorAll(".program").forEach((button) => {
    button.addEventListener("click", () => setState({ program: button.dataset.program }));
  });
  measureMenu.addEventListener("change", () => setState({ measure: measureMenu.value }, { animate: true }));
  slider.addEventListener("input", () => setState({ quarter: Number(slider.value) }));
  playButton.addEventListener("click", togglePlay);
  document.getElementById("reset").addEventListener("click", () => {
    stopPlaying();
    clearBrush();
    setState({ ...DEFAULTS });
  });
  document.getElementById("clear-selection").addEventListener("click", () => {
    setState({ selected: null, compare: null });
  });
}

setUpControls();
setUpEnhancements();
setUpBrush();
drawAll({});
setUpCaseloadZoom();
