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
}

function syncMenus() {
    primaryMenu.value = state.selected ?? "";
    compareMenu.value = state.compare ?? "";
    compareMenu.disabled = state.selected === null;
    for(const option of compareMenu.options) {
        option.disabled = option.value !== "" && Number(option.value) === state.selected;
    }
}