// 1a Controls: program buttons, cost measure menu, quarter slider with play,
// reset, and "Clear selection". Also starts the page.

const slider = document.getElementById("quarter");
const playButton = document.getElementById("play");
const measureMenu = document.getElementById("measure");
let playTimer = null;

// Keep every control (and the text that names the selected CMA) in step with the state.
function drawControls() {
  document.querySelectorAll(".program").forEach((button) => {
    button.classList.toggle("active", button.dataset.program === state.program);
  });
  measureMenu.value = state.measure;
  slider.value = state.t;
  document.getElementById("period-label").textContent = APP.periods[state.t];
  playButton.textContent = playTimer ? "❚❚" : "▶";

  const name = state.selected === null ? "none" : cmaName(state.selected);
  document.querySelectorAll(".selected-name").forEach((el) => { el.textContent = name; });
  document.getElementById("clear-selection").hidden = state.selected === null && state.compare === null;

  // Strip plot legend: says who is black and who is purple.
  const solid = state.selected === null
    ? "click any CMA to select it"
    : `${cmaName(state.selected)} (selected)`;
  const second = state.compare === null
    ? "second CMA appears here as a purple profile once clicked"
    : `${cmaName(state.compare)} (second CMA)`;
  document.getElementById("strip-legend").innerHTML =
    `<span><i class="dot" style="background:#000"></i>${solid}</span>` +
    `<span><i class="dot" style="background:var(--compare);border-color:var(--compare)"></i>${second}</span>`;
}

function stopPlaying() {
  clearInterval(playTimer);
  playTimer = null;
}

// Play: step forward one quarter at a time until the last quarter.
function togglePlay() {
  if (playTimer) {
    stopPlaying();
    drawControls();
    return;
  }
  if (state.t === LAST_T) setState({ t: 0 }); // start again from 2003
  playTimer = setInterval(() => {
    if (state.t >= LAST_T) stopPlaying();
    setState({ t: Math.min(state.t + 1, LAST_T) });
  }, 450);
  drawControls();
}

function setUpControls() {
  Object.entries(STYLE.measures).forEach(([column, labels]) => {
    measureMenu.add(new Option(labels.menu, column));
  });
  slider.max = LAST_T;

  document.querySelectorAll(".program").forEach((button) => {
    button.addEventListener("click", () => setState({ program: button.dataset.program }));
  });
  measureMenu.addEventListener("change", () => setState({ measure: measureMenu.value }, { animate: true }));
  slider.addEventListener("input", () => setState({ t: Number(slider.value) }));
  playButton.addEventListener("click", togglePlay);
  document.getElementById("reset").addEventListener("click", () => {
    stopPlaying();
    clearBrush();
    // Back to the default filters, with no CMA selected, so the next two
    // clicks pick a new pair (first = black, second = purple).
    setState({ ...DEFAULTS, selected: null, compare: null });
  });
  document.getElementById("clear-selection").addEventListener("click", () => {
    setState({ selected: null, compare: null });
  });
}

setUpControls();
setUpBrush();
drawAll({});
setUpCaseloadZoom();
