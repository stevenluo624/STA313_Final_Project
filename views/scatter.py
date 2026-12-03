"""1c Paired scatterplots: Python side.

Python computes the statistics for every quarter and cost measure:
- the 15-CMA medians (dashed grey lines),
- the least-squares trend line and Pearson r,
- fixed axis ranges, so dots move against a still background when time or
  the cost measure changes.
docs/js/scatter.js draws the dots, trails, labels and brush arrows.
"""

import numpy as np
from plotly.subplots import make_subplots

import style

PROGRAMS = {"ow": "ow_rate", "odsp": "odsp_rate"}


def padded_range(values, pad=0.06):
    low, high = values.min(), values.max()
    margin = (high - low) * pad
    return [round(low - margin, 2), round(high + margin, 2)]


def trend_line(quarter, x_col, y_col):
    """Straight-line fit of y on x for one quarter, or None if too few CMAs have data."""
    pairs = quarter[[x_col, y_col]].dropna()
    if len(pairs) < 3:
        return None
    slope, intercept = np.polyfit(pairs[x_col], pairs[y_col], 1)
    r = np.corrcoef(pairs[x_col], pairs[y_col])[0, 1]
    x0, x1 = pairs[x_col].min(), pairs[x_col].max()
    return {
        "x": [round(x0, 3), round(x1, 3)],
        "y": [round(slope * x0 + intercept, 3), round(slope * x1 + intercept, 3)],
        "r": round(r, 2),
    }


def median_or_none(values):
    return None if values.isna().all() else round(values.median(), 3)


def base_figure():
    fig = make_subplots(rows=1, cols=2, shared_yaxes=True, horizontal_spacing=0.06)
    fig.update_layout(
        **style.base_layout(),
        margin=dict(l=55, r=15, t=30, b=50),
        annotations=[
            dict(text="<b>Ontario Works</b>", xref="x domain", yref="paper", x=0, y=1.0, yanchor="bottom",
                 xanchor="left", showarrow=False, font=dict(size=13, color=style.OW)),
            dict(text="<b>ODSP</b>", xref="x2 domain", yref="paper", x=0, y=1.0, yanchor="bottom",
                 xanchor="left", showarrow=False, font=dict(size=13, color=style.ODSP)),
        ],
    )
    axis = dict(showgrid=True, gridcolor=style.GRID, zeroline=False, linecolor="#cccccc",
                tickfont=dict(size=11, color=style.MUTED), fixedrange=True)
    fig.update_xaxes(**axis, title_font=dict(size=12))
    fig.update_yaxes(**axis)
    fig.update_yaxes(title_text="Cases per 1,000 residents", title_font=dict(size=12), row=1, col=1)
    return fig


def prepare(df):
    """Everything docs/js/scatter.js needs."""
    y_max = max(df["ow_rate"].max(), df["odsp_rate"].max())
    quarters = [q for _, q in df.groupby("t")]

    out = {
        "yRange": [0, float(np.ceil(y_max / 10) * 10)],
        "xRange": {},
        "medianX": {},
        "medianY": {p: [median_or_none(q[col]) for q in quarters] for p, col in PROGRAMS.items()},
        "fit": {},
        "figure": base_figure().to_plotly_json(),
    }
    for measure in style.MEASURES:
        out["xRange"][measure] = padded_range(df[measure].dropna())
        out["medianX"][measure] = [median_or_none(q[measure]) for q in quarters]
        out["fit"][measure] = {p: [trend_line(q, measure, col) for q in quarters] for p, col in PROGRAMS.items()}
    return out
