"""1e Strip plot: Python side.

Each row places the 15 CMAs from lowest (left) to highest (right) on one
measure. Every row has its own scale (that quarter's min to max), so Python
stores the min and max of each row in every quarter.
docs/js/strip.js draws the dots and joins the selected CMA across rows.
"""

import plotly.graph_objects as go

import style

# Rows from top to bottom: (column, label, label colour)
ROWS = [
    ("rent", "Average rent", style.TEXT),
    ("income", "Median family income", style.TEXT),
    ("unemployment", "Unemployment rate", style.TEXT),
    ("ow_rate", "OW cases per 1,000", style.OW),
    ("odsp_rate", "ODSP cases per 1,000", style.ODSP),
]


def row_ranges(df, col):
    """[min, max] of one measure in every quarter (None when no CMA has data)."""
    out = []
    for _, quarter in df.groupby("t"):
        values = quarter[col].dropna()
        out.append(None if values.empty else [round(values.min(), 2), round(values.max(), 2)])
    return out


def base_figure():
    fig = go.Figure()
    n = len(ROWS)
    fig.update_layout(
        **style.base_layout(),
        margin=dict(l=150, r=30, t=10, b=10),
        xaxis=dict(range=[-0.04, 1.06], visible=False, fixedrange=True),
        yaxis=dict(range=[-0.7, n - 0.4], visible=False, fixedrange=True),
        hovermode="closest",
        # A light grey guide line for each row.
        shapes=[dict(type="line", x0=0, x1=1, y0=n - 1 - i, y1=n - 1 - i, line=dict(color=style.GRID, width=1),
                     layer="below") for i in range(n)],
        annotations=[dict(text=label, xref="paper", x=-0.02, xanchor="right", y=n - 1 - i, showarrow=False,
                          font=dict(size=12, color=colour)) for i, (_, label, colour) in enumerate(ROWS)],
    )
    return fig


def prepare(df):
    """Everything docs/js/strip.js needs."""
    return {
        "rows": [{"column": col, "label": label} for col, label, _ in ROWS],
        "ranges": {col: row_ranges(df, col) for col, _, _ in ROWS},
        "figure": base_figure().to_plotly_json(),
    }
