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

function getProgramSummary(column){
    const valid = ALL_CMAS
        .map(cma => ({
            cma, value: measureValue(column, state.quarter, cma)
        }))
        .filter(d => Number.isFinite(d.value));

    const mean = valid.length
        ? valid.reduce((sum, d) => sum + d.value, 0) / valid.length
        : null;
    const max = valid.length
        ? Math.max(...valid.map(d => d.value))
        : null;
    const highest = valid.filter(d => d.value === max);
    

    return {
        mean,
        max,
        highest,
        count: valid.length
    };
}

function drawOverview() {
    const container = document.getElementById("overview-cards");
    const period = document.getElementById("overview-period");
    period.textContent = APP.periods[state.quarter];

    const programs = [
        {
            name: "OW",
            column: "ow_rate",
            colour: STYLE.ow,
            visible: showOW()
        },
        {
            name: "ODSP",
            column: "odsp_rate",
            colour: STYLE.odsp,
            visible: showODSP()
        }
    ];
    container.innerHTML = programs.filter(program => program.visible).map(program => {
        const summary = getProgramSummary(program.column);
        const mean = summary.mean === null ? "No data" : summary.mean.toFixed(1);
        const max = summary.max === null ? "No data" : summary.max.toFixed(1);
        const highestNames = summary.highest.map(d => cmaName(d.cma)).join(", ") || "No data";
        return `
            <div class="overview-card"
                style="--accent: ${program.colour}">
            <span>Average ${program.name} rate</span>
            <strong>${mean}</strong>
            <small>Cases per 1,000 residents</small>
            </div>
            
            <div class="overview-card"
                style="--accent: ${program.colour}">
            <span>Highest ${program.name} rate</span>
            <strong class="overview-city">${highestNames}</strong>
            <small>${max} cases per 1,000 residents</small>
            </div>`;
    })
    .join("");
}
