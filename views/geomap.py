"""1b Map: Python side.

A geographic map of southern Ontario where each CMA's area is filled with its
colour. Thunder Bay is far to the north west, so it has a small inset map of its own.

Bivariate colour: each CMA's OW rate is low, mid or high (light to dark blue),
and so is its ODSP rate (light to dark orange). The area's colour mixes the two
shades, so darker always means more cases. Low / mid / high are thirds of all
CMA-quarter rates since 2003, fixed over time, so colours change as rates change.

Python stores the CMA outlines (data/clean/cma_boundaries.geojson, made by
data_pipeline.py), the label positions, the class breaks, the 3 x 3 mixed colours
and the static figure (the two map areas).
docs/js/geomap.js colours the areas for the current quarter and draws the legend.
The background map (land, lakes, borders) comes from Plotly's North America file,
so the page needs no map server.
"""

import json

import plotly.graph_objects as go

import style
from data_pipeline import BOUNDARY_FILE

INSET = ["TBY"]  # CMAs drawn in the inset map, not in the main map

LAND = "#f4f2ed"
WATER = "#dde8f2"
BORDER = "#c4c4c4"


def geo_settings(lon_range, lat_range, domain, frame):
    return dict(
        scope="north america", resolution=50, projection_type="mercator", domain=domain,
        lonaxis_range=lon_range, lataxis_range=lat_range,
        showland=True, landcolor=LAND, showlakes=True, lakecolor=WATER, showocean=True, oceancolor=WATER,
        showcountries=True, countrycolor=BORDER, showsubunits=True, subunitcolor=BORDER,
        showcoastlines=True, coastlinecolor=BORDER, showframe=frame, framecolor="#9a9a9a", bgcolor="white",
    )


def base_figure():
    fig = go.Figure()
    fig.update_layout(
        **style.base_layout(),
        margin=dict(l=0, r=0, t=0, b=0),
        # Main map: southern Ontario, Windsor to Ottawa and up to Sudbury.
        geo=geo_settings([-83.7, -75.2], [41.8, 47.1], dict(x=[0, 1], y=[0, 1]), False),
        # Inset: Thunder Bay, in the top left corner over Lake Huron.
        geo2=geo_settings([-90.6, -87.6], [47.7, 49.1], dict(x=[0.0, 0.27], y=[0.74, 1.0]), True),
        annotations=[dict(text="Thunder Bay (inset)", xref="paper", yref="paper", x=0.0, y=0.73, xanchor="left",
                          yanchor="top", showarrow=False, font=dict(size=10, color=style.MUTED))],
        hovermode="closest",
        dragmode=False,
    )
    return fig


def mix(colour_a, colour_b):
    """Mix two colours like overlapping inks (multiply): light + light stays light,
    dark + dark becomes darker."""
    a = [int(colour_a[k:k + 2], 16) for k in (1, 3, 5)]
    b = [int(colour_b[k:k + 2], 16) for k in (1, 3, 5)]
    return "#" + "".join(f"{round(x * y / 255):02x}" for x, y in zip(a, b))


def class_breaks(values):
    """The two cut points that split all rates into thirds (low, mid, high)."""
    return [round(values.quantile(1 / 3), 1), round(values.quantile(2 / 3), 1)]


def prepare(df, cmas):
    """Everything docs/js/geomap.js needs."""
    abbrs = cmas["cma_abbr"].tolist()
    return {
        "breaks": {"ow": class_breaks(df["ow_rate"].dropna()), "odsp": class_breaks(df["odsp_rate"].dropna())},
        # palette[ow class][odsp class], classes 0 = low, 1 = mid, 2 = high
        "palette": [[mix(ow, odsp) for odsp in style.ODSP_RAMP] for ow in style.OW_RAMP],
        "owRamp": style.OW_RAMP,    # used alone when only Ontario Works is shown
        "odspRamp": style.ODSP_RAMP,  # used alone when only ODSP is shown
        "outlines": json.loads(BOUNDARY_FILE.read_text(encoding="utf-8")),  # feature property: cma_code
        # Labels sit next to each CMA's centre.
        "lat": [style.CMA_CENTRES[a][0] for a in abbrs],
        "lon": [style.CMA_CENTRES[a][1] for a in abbrs],
        "labelPosition": [style.LABEL_POSITIONS[a] for a in abbrs],
        "inset": [a in INSET for a in abbrs],
        "figure": base_figure().to_plotly_json(),
    }
