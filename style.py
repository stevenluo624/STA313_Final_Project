"""Shared style: colours, fonts, labels and the hex map layout.

Every view (Python and JavaScript) reads its colours from here, so OW is always
blue, ODSP is always orange, the selected CMA is always green, and the second CMA is purple.
app.py copies these values into the web page as window.APP.style.
"""

FONT = "Inter, -apple-system, 'Helvetica Neue', Arial, sans-serif"
TEXT = "#222222"
MUTED = "#6b6b6b"
GRID = "#ececec"

OW = "#3a6bb0"        # Ontario Works: blue
ODSP = "#cf6a2c"      # ODSP: orange
# The selected CMA is green, not black: the text is near-black, so a black mark did not stand out.
SELECTED = "#0f8b6c"  # selected CMA outline / line
COMPARE = "#8e3fa8"   # second CMA (purple), so the pair is easy to tell apart
GREY = "#b8b8b8"      # other CMAs, 15-CMA average
GREY_DARK = "#8c8c8c"
NO_DATA = "#e4e4e4"   # hexagon fill when a value is missing
BAND = "#f0f0f0"      # recession / COVID bands

FADE = 0.3            # opacity of non-hovered marks while hovering

# 2 x 2 colours for the map (1b). Each CMA is above or below the 15-CMA median
# on OW and on ODSP in the chosen quarter: key = "OW class, ODSP class".
BIVARIATE = {
    "low,low": "#e3e3e3",    # both rates at or below the median
    "high,low": "#4f86c9",   # OW above the median only (blue, as OW)
    "low,high": "#e8914f",   # ODSP above the median only (orange, as ODSP)
    "high,high": "#5c3a26",  # both rates above the median (dark: blue and orange mixed)
}

# Cost measures in the dropdown: column name -> labels.
MEASURES = {
    "rent": {"menu": "Average 2 bedroom rent ($/month)", "axis": "Average 2 bedroom rent ($/month)"},
    "rent_share": {"menu": "Rent as share of median income", "axis": "Rent as % of median income"},
    "income": {"menu": "Median family income", "axis": "Median family income ($)"},
    "unemployment": {"menu": "Unemployment rate", "axis": "Unemployment rate (%)"},
}

# Shaded periods on the timelines (decimal years: 2008.75 = start of Q4 2008).
BANDS = [
    {"label": "2008 to 09 recession", "start": 2008.75, "end": 2009.5},
    {"label": "COVID-19", "start": 2020.0, "end": 2021.0},
]

DEFAULT_CMA = 537          # Hamilton is selected when the page opens
DEFAULT_PERIOD = "2025 Q4"  # latest quarter with population data

# Map (1b): approximate centre (latitude, longitude) of each CMA.
CMA_CENTRES = {
    "TBY": (48.38, -89.25),
    "SUD": (46.49, -80.99),
    "BAR": (44.39, -79.69),
    "PTB": (44.30, -78.32),
    "OTT": (45.42, -75.70),
    "KCW": (43.45, -80.49),
    "GPH": (43.55, -80.25),
    "TOR": (43.70, -79.42),
    "OSH": (43.90, -78.86),
    "KGN": (44.23, -76.49),
    "LDN": (42.98, -81.25),
    "BRA": (43.14, -80.26),
    "HAM": (43.26, -79.87),
    "STC": (43.16, -79.24),
    "WSR": (42.31, -83.04),
}
# Where each map label sits relative to its dot, so labels in the crowded south do not touch.
LABEL_POSITIONS = {
    "TBY": "middle right", "SUD": "middle right", "BAR": "top center", "PTB": "top center",
    "OTT": "top center", "KCW": "middle left", "GPH": "top center", "TOR": "top right",
    "OSH": "bottom right", "KGN": "bottom center", "LDN": "bottom center", "BRA": "bottom center",
    "HAM": "middle left", "STC": "bottom right", "WSR": "bottom center",
}


def base_layout():
    """Plotly layout settings shared by every figure."""
    return dict(
        font=dict(family=FONT, size=12, color=TEXT),
        paper_bgcolor="white",
        plot_bgcolor="white",
        hoverlabel=dict(bgcolor="white", bordercolor="#cccccc", font=dict(family=FONT, size=12, color=TEXT), align="left"),
        showlegend=False,
    )


def for_javascript():
    """The style values the JavaScript files need."""
    return {
        "font": FONT, "text": TEXT, "muted": MUTED, "ow": OW, "odsp": ODSP,
        "selected": SELECTED, "compare": COMPARE, "bivariate": BIVARIATE, "grey": GREY, "greyDark": GREY_DARK, "noData": NO_DATA,
        "fade": FADE, "measures": MEASURES,
    }
