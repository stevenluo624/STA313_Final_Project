"""1b Hexagon tile map: Python side.

Python works out everything that only depends on the data:
- the corner points of each hexagon (left half = OW, right half = ODSP),
- the fill colour of each half in every quarter,
- the static part of the figure (the two colour legends).
docs/js/hexmap.js then draws the hexagons for the current quarter and selection.
"""

import math

import plotly.graph_objects as go
from plotly.colors import make_colorscale, sample_colorscale

import style
from data_pipeline import grid

WIDTH = math.sqrt(3)  # width of a pointy-top hexagon with radius 1
SHRINK = 0.95         # leave a thin white gap between neighbouring hexagons


def hexagon_points(col, row):
    """Corner points of one hexagon, plus its two halves."""
    cx, cy = col * WIDTH, -row * 1.5
    half_w, r = WIDTH / 2 * SHRINK, 1 * SHRINK
    top, bottom = (cx, cy + r), (cx, cy - r)
    upper_left, lower_left = (cx - half_w, cy + r / 2), (cx - half_w, cy - r / 2)
    upper_right, lower_right = (cx + half_w, cy + r / 2), (cx + half_w, cy - r / 2)

    def xy(points):
        return {"x": [round(p[0], 3) for p in points], "y": [round(p[1], 3) for p in points]}

    return {
        "cx": round(cx, 3),
        "cy": round(cy, 3),
        "left": xy([top, upper_left, lower_left, bottom, top]),
        "right": xy([top, upper_right, lower_right, bottom, top]),
        "outline": xy([top, upper_right, lower_right, bottom, lower_left, upper_left, top]),
    }


def colour_domain(df):
    """One shared range for both scales, so equal shades mean equal rates."""
    low = math.floor(min(df["ow_rate"].min(), df["odsp_rate"].min()))
    high = math.ceil(max(df["ow_rate"].max(), df["odsp_rate"].max()))
    return low, high


def colours(df, column, scale, low, high):
    """Fill colour of every CMA in every quarter for one program."""
    share = ((df[column] - low) / (high - low)).clip(0, 1)
    colourscale = make_colorscale(scale)
    filled = [style.NO_DATA if v != v else sample_colorscale(colourscale, [v])[0] for v in share]  # v != v means NaN
    return grid(df.assign(fill=filled), "fill")


def label_colours(df, low, high):
    """White labels on dark hexagons, dark labels on light ones, for each program choice."""
    ow = (df["ow_rate"] - low) / (high - low)
    odsp = (df["odsp_rate"] - low) / (high - low)
    out = {}
    for program, darkness in {"ow": ow, "odsp": odsp, "both": (ow + odsp) / 2}.items():
        text = ["white" if v > 0.55 else style.TEXT for v in darkness.fillna(0)]
        out[program] = grid(df.assign(label=text), "label")
    return out


def legend_trace(scale, low, high, title, colour, x):
    """An invisible trace whose only job is to draw a horizontal colour legend."""
    return go.Scatter(
        x=[None], y=[None], mode="markers", hoverinfo="skip",
        marker=dict(
            color=[low], cmin=low, cmax=high, colorscale=make_colorscale(scale), showscale=True,
            colorbar=dict(
                orientation="h", x=x, xanchor="left", y=0.0, yanchor="top", len=0.44, thickness=10,
                outlinewidth=0, tickvals=[low, high], ticks="", tickfont=dict(size=11, color=style.MUTED),
                title=dict(text=title, side="bottom", font=dict(size=11, color=colour)),
            ),
        ),
    )


def base_figure(low, high):
    fig = go.Figure([
        legend_trace(style.OW_SCALE, low, high, "Ontario Works (left half)", style.OW, 0.0),
        legend_trace(style.ODSP_SCALE, low, high, "ODSP (right half)", style.ODSP, 0.53),
    ])
    fig.update_layout(
        **style.base_layout(),
        margin=dict(l=10, r=10, t=10, b=70),
        xaxis=dict(visible=False, range=[-1.9, 12.2], fixedrange=True),
        yaxis=dict(visible=False, range=[-7.4, 1.2], scaleanchor="x", fixedrange=True),
        annotations=[
            dict(text="far north west,<br>not to scale", x=0.3 * WIDTH, y=-1.35, showarrow=False,
                 font=dict(size=10, color=style.MUTED)),
            dict(text="Cases per 1,000 residents", xref="paper", yref="paper", x=0, y=0.06,
                 xanchor="left", yanchor="bottom", showarrow=False, font=dict(size=11, color=style.TEXT)),
        ],
    )
    return fig


def prepare(df, cmas):
    """Everything docs/js/hexmap.js needs."""
    low, high = colour_domain(df)
    return {
        "shapes": [hexagon_points(*style.HEX_POSITIONS[abbr]) for abbr in cmas["cma_abbr"]],
        "owFill": colours(df, "ow_rate", style.OW_SCALE, low, high),
        "odspFill": colours(df, "odsp_rate", style.ODSP_SCALE, low, high),
        "labelColour": label_colours(df, low, high),
        "figure": base_figure(low, high).to_plotly_json(),
    }
