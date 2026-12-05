const primaryMenu = document.getElementById("primary-cma");
const compareMenu = document.getElementById("compare-cma");

function setUpEnhancements(){
    for(const menu of [primaryMenu, compareMenu]){
        menu.add(new Option("None", ""));

        APP.cmas.forEach((cma, i) => {
            menu.add(new Option(cma.name, String(i)));
        });
    }
    primaryMenu.addEventListener("change", () => {
        const selected = primaryMenu.value === "" ? null : Number(primaryMenu.value);
        setState({selected, compare: selected === null || selected === state.compare ?null : state.compare});
    });
    compareMenu.addEventListener("change", () => {
        setState({compare: compareMenu.value === "" ? null : Number(compareMenu.value)});
    });

    document
  .querySelectorAll("[data-period]")
  .forEach(button => {
    button.addEventListener("click", () => {
      if (button.dataset.period === "recent") {
        setBrushPeriod(
          Math.max(0, LAST_QUARTER - 20),
          LAST_QUARTER
        );
      } else {
        const [a, b] = button.dataset.period
          .split(",")
          .map(period => APP.periods.indexOf(period));

        setBrushPeriod(a, b);
      }
    });
  });
  
    document
        .getElementById("clear-period")
        .addEventListener("click", () => {
            clearBrush();
            setState({brush:null});
        });
}

function syncMenus() {
    primaryMenu.value = state.selected ?? "";
    compareMenu.value = state.compare ?? "";
    compareMenu.disabled = state.selected === null;
    for(const option of compareMenu.options) {
        option.disabled = option.value !== "" && Number(option.value) === state.selected;
    }
}

function drawBrushControls (){
    const label = document.getElementById("brush-period");
    const clearButton = document.getElementById("clear-period");
    if (state.brush) {
        const [start, end] = state.brush;
        label.textContent = `${APP.periods[start]} – ${APP.periods[end]}`;
        clearButton.hidden = false;
    } else {
        label.textContent = "No period selected";
        clearButton.hidden = true;
    }
}

