"""1d Stacked timelines: Python side.

Python computes:
- the indexed series (2003 = 100) for caseloads, rent and income,
- the average of the 15 CMAs for each row (the grey lines),
- the static figure: four rows on one time axis, recession and COVID bands,
- the small "drag to set period" brush figure under the timelines (2c),
- the enlarged caseload chart that opens when the "Caseload" label is clicked.
docs/js/timelines.js draws the lines for the selected (and second) CMA.
"""

from plotly.subplots import make_subplots
import plotly.graph_objects as go

import style
from data_pipeline import grid

INDEXED = ["ow_rate", "odsp_rate", "rent", "income"]
# The caseload label is clickable (it opens the enlarged caseload chart), so it
# carries a small hint underneath.
CASELOAD_LABEL = f"Caseload<br>(index)<br><span style='font-size:10px;color:{style.MUTED}'>↗ click to enlarge</span>"
ROW_LABELS = [CASELOAD_LABEL, "Average rent<br>(index)", "Median family<br>income (index)", "Unemployment<br>rate (%)"]
X_RANGE = [2002.8, 2026.4]
X_TICKS = [2003, 2008, 2013, 2018, 2023]


def add_index(df):
    """value / (CMA's 2003 average) x 100. Blank if the CMA has no 2003 value."""
    df = df.copy()
    for col in INDEXED:
        base = df[df["year"] == 2003].groupby("cma_code")[col].mean()
        df[col + "_index"] = df[col] / df["cma_code"].map(base) * 100
    return df


def average_of_cmas(df, col):
    """Mean of the 15 CMAs in each quarter (CMAs with no value are skipped)."""
    means = df.groupby("t")[col].mean()
    return [None if v != v else round(v, 2) for v in means]  # v != v means NaN


def band_shapes():
    shapes, labels = [], []
    for band in style.BANDS:
        shapes.append(dict(type="rect", xref="x", yref="paper", x0=band["start"], x1=band["end"], y0=0, y1=1,
                           fillcolor=style.BAND, line_width=0, layer="below"))
        labels.append(dict(text=band["label"], x=(band["start"] + band["end"]) / 2, xref="x", y=1.0, yref="paper",
                           yanchor="bottom", showarrow=False, font=dict(size=10, color=style.MUTED)))
    return shapes, labels


def base_figure():
    fig = make_subplots(rows=4, cols=1, shared_xaxes=True, vertical_spacing=0.05)
    shapes, labels = band_shapes()
    row_labels = [
        dict(text=text, xref="paper", yref=f"y{i + 1 if i else ''} domain", x=-0.02, y=0.5, xanchor="right",
             align="left", showarrow=False, font=dict(size=12, color=style.TEXT))
        for i, text in enumerate(ROW_LABELS)
    ]
    # captureevents lets JavaScript hear clicks on this label (plotly_clickannotation).
    row_labels[0].update(name="caseload-label", captureevents=True)
    fig.update_layout(
        **style.base_layout(),
        margin=dict(l=120, r=50, t=22, b=30),
        shapes=shapes,
        annotations=labels + row_labels,
        hovermode="closest",
    )
    fig.update_xaxes(range=X_RANGE, tickvals=X_TICKS, showgrid=False, zeroline=False, fixedrange=True,
                     linecolor="#cccccc", tickfont=dict(size=11, color=style.MUTED))
    fig.update_yaxes(showgrid=False, zeroline=False, fixedrange=True, tickfont=dict(size=10, color=style.MUTED))
    return fig


def zoom_figure():
    """The enlarged caseload chart: one panel per CMA (the second panel is
    only used when two CMAs are selected), with gridlines for reading values."""
    fig = make_subplots(rows=2, cols=1, vertical_spacing=0.12)
    shapes, labels = band_shapes()
    fig.update_layout(
        **style.base_layout(),
        margin=dict(l=60, r=80, t=30, b=40),
        shapes=shapes,
        annotations=labels,
        hovermode="closest",
    )
    fig.update_xaxes(range=X_RANGE, dtick=1, tickvals=list(range(2003, 2027)), showgrid=True, gridcolor=style.GRID,
                     zeroline=False, fixedrange=True, linecolor="#cccccc", tickfont=dict(size=11, color=style.MUTED))
    fig.update_yaxes(showgrid=True, gridcolor=style.GRID, zeroline=False, fixedrange=True,
                     tickfont=dict(size=11, color=style.MUTED), title=dict(text="Index (2003 = 100)", font=dict(size=12)))
    return fig


def brush_figure(time_x):
    """A thin bar under the timelines. Dragging across it selects a period (2c)."""
    fig = go.Figure(go.Scatter(
        # Invisible points, one per quarter: Plotly's box select needs points to select.
        x=time_x, y=[0.5] * len(time_x), mode="markers", marker=dict(opacity=0, size=4), hoverinfo="skip",
    ))
    fig.update_layout(
        **style.base_layout(),
        margin=dict(l=0, r=50, t=0, b=0),  # the "Drag to set period" label fills the 120px on the left
        dragmode="select",
        selectdirection="h",
        xaxis=dict(range=X_RANGE, visible=False, fixedrange=True),
        yaxis=dict(range=[0, 1], visible=False, fixedrange=True),
        shapes=[dict(type="rect", xref="x", yref="y", x0=X_RANGE[0], x1=X_RANGE[1], y0=0.2, y1=0.8,
                     fillcolor="#e9e9e9", line=dict(color="#d0d0d0", width=1), layer="below")],
        newselection=dict(line=dict(color=style.TEXT, width=1, dash="solid")),
        activeselection=dict(fillcolor="#9a9a9a", opacity=0.35),
    )
    return fig


def prepare(df, time_x):
    """Everything docs/js/timelines.js needs."""
    df = add_index(df)
    return {
        "series": {col: grid(df, col + "_index") for col in INDEXED} | {"unemployment": grid(df, "unemployment")},
        "average": {col: average_of_cmas(df, col + "_index") for col in INDEXED}
        | {"unemployment": average_of_cmas(df, "unemployment")},
        "figure": base_figure().to_plotly_json(),
        "brushFigure": brush_figure(time_x).to_plotly_json(),
        "zoomFigure": zoom_figure().to_plotly_json(),
    }
