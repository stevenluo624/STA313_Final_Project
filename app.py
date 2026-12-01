"""Entry point: build the static website in docs/.

    python app.py

1. Reads the cleaned table (data/clean/cma_quarter.csv, made by data_pipeline.py).
2. Each view module precomputes what its chart needs (Plotly figures, medians, fits...).
3. Everything is written to docs/data/app_data.js as one JavaScript object, window.APP.
4. Plotly's JavaScript library is copied to docs/js/plotly.min.js.

docs/ is then a plain static site: open docs/index.html in a browser, or let
GitHub Pages serve the docs/ folder. The interactions themselves (hover, click,
brush, play) are in docs/js/, because a static site has no Python running.
"""

import shutil
from pathlib import Path

import plotly
import plotly.io

import style
from data_pipeline import grid, load_clean
from views import geomap, scatter, strip, timelines, tooltip

DOCS = Path("docs")
VALUE_COLUMNS = ["ow_rate", "odsp_rate", "rent", "income", "unemployment", "rent_share"]


def build_app_data():
    df = load_clean().sort_values(["t", "cma_code"])

    cmas = df[["cma_code", "cma_name", "cma_abbr"]].drop_duplicates().sort_values("cma_code")
    quarters = df[["t", "period", "year", "quarter"]].drop_duplicates().sort_values("t")
    # Decimal year for the time axis: 2003 Q1 -> 2003.0, 2003 Q2 -> 2003.25, ...
    time_x = (quarters["year"] + (quarters["quarter"] - 1) / 4).tolist()

    return {
        "style": style.for_javascript(),
        "cmas": [{"code": int(r.cma_code), "name": r.cma_name, "abbr": r.cma_abbr} for r in cmas.itertuples()],
        "periods": quarters["period"].tolist(),
        "timeX": time_x,
        "defaultT": int(quarters.loc[quarters["period"] == style.DEFAULT_PERIOD, "t"].iloc[0]),
        "defaultCma": cmas["cma_code"].tolist().index(style.DEFAULT_CMA),
        "values": {col: grid(df, col) for col in VALUE_COLUMNS},
        "tooltip": tooltip.tooltips(df),
        "geomap": geomap.prepare(df, cmas),
        "scatter": scatter.prepare(df),
        "timelines": timelines.prepare(df, time_x),
        "strip": strip.prepare(df),
    }


if __name__ == "__main__":
    data = build_app_data()
    (DOCS / "data").mkdir(parents=True, exist_ok=True)
    # to_json_plotly turns numpy numbers and NaN into plain JSON.
    js = "window.APP = " + plotly.io.json.to_json_plotly(data) + ";\n"
    (DOCS / "data" / "app_data.js").write_text(js, encoding="utf-8")

    plotly_js = Path(plotly.__file__).parent / "package_data" / "plotly.min.js"
    shutil.copy(plotly_js, DOCS / "js" / "plotly.min.js")

    # Map outlines for 1b. Plotly normally downloads this file when the map is drawn,
    # but browsers block downloads on pages opened straight from disk (file://).
    # Plotly first looks in window.PlotlyGeoAssets, so we hand it the outlines in a
    # plain <script> file, which works both from disk and on GitHub Pages.
    outline = (DOCS / "js" / "topojson" / "north-america_50m.json").read_text(encoding="utf-8")
    outline_js = 'window.PlotlyGeoAssets = { topojson: { "north-america_50m": ' + outline + " } };\n"
    (DOCS / "data" / "map_outline.js").write_text(outline_js, encoding="utf-8")
    print(f"Built {DOCS}/ ({len(js) / 1e6:.1f} MB of data). Open {DOCS}/index.html in a browser.")
