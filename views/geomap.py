"""1b Map: Python side.

A geographic map of southern Ontario with one dot per CMA. Thunder Bay is far
to the north west, so it has a small inset map of its own. Each dot takes one of
4 colours (style.BIVARIATE): its OW rate and its ODSP rate are each above or at/below
the median of the 15 CMAs in the chosen quarter.

Python stores the dot positions and the static figure (the two map areas).
docs/js/geomap.js colours the dots for the current quarter and draws the 2 x 2 legend.
The map outlines come from docs/js/topojson/ (Plotly's North America file), so
the page needs no map server.
"""

import plotly.graph_objects as go

import style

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


def prepare(cmas):
    """Everything docs/js/geomap.js needs."""
    abbrs = cmas["cma_abbr"].tolist()
    return {
        "lat": [style.CMA_CENTRES[a][0] for a in abbrs],
        "lon": [style.CMA_CENTRES[a][1] for a in abbrs],
        "labelPosition": [style.LABEL_POSITIONS[a] for a in abbrs],
        "inset": [a in INSET for a in abbrs],
        "figure": base_figure().to_plotly_json(),
    }
