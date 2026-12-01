"""Shared style: colours, fonts, labels and the hex map layout.

Every view (Python and JavaScript) reads its colours from here, so OW is always
blue, ODSP is always orange, and the selected CMA is always outlined in black.
app.py copies these values into the web page as window.APP.style.
"""

FONT = "Inter, -apple-system, 'Helvetica Neue', Arial, sans-serif"
TEXT = "#222222"
MUTED = "#6b6b6b"
GRID = "#ececec"

OW = "#3a6bb0"        # Ontario Works: blue
ODSP = "#cf6a2c"      # ODSP: orange
SELECTED = "#000000"  # selected CMA outline / line
COMPARE = "#8e3fa8"   # second CMA (purple), so the pair is easy to tell apart
GREY = "#b8b8b8"      # other CMAs, 15-CMA average
GREY_DARK = "#8c8c8c"
NO_DATA = "#e4e4e4"   # hexagon fill when a value is missing
BAND = "#f0f0f0"      # recession / COVID bands

FADE = 0.3            # opacity of non-hovered marks while hovering

# Sequential scales for the hex map (light = few cases, dark = many cases).
OW_SCALE = ["#e8eef7", "#b3c7e3", "#7499cb", "#3a6bb0", "#21467f"]
ODSP_SCALE = ["#f9eadf", "#efc3a2", "#e0925f", "#c0622a", "#8a3f15"]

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

# Hex tile map: (column, row) of each hexagon, laid out roughly like Ontario.
# Columns are in hexagon widths, rows go downwards. Odd rows sit half a
# hexagon to the right, as in any hex grid. TBY, OTT and WSR float off the grid
# like in the mock.
HEX_POSITIONS = {
    "TBY": (0.3, 0.1),
    "SUD": (3.0, 0.0),
    "BAR": (2.5, 1.0),
    "PTB": (3.5, 1.0),
    "OTT": (6.4, 1.3),
    "KCW": (1.0, 2.0),
    "GPH": (2.0, 2.0),
    "TOR": (3.0, 2.0),
    "OSH": (4.0, 2.0),
    "KGN": (5.0, 2.0),
    "LDN": (0.5, 3.0),
    "BRA": (1.5, 3.0),
    "HAM": (2.5, 3.0),
    "STC": (3.5, 3.0),
    "WSR": (-0.5, 4.2),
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
        "selected": SELECTED, "compare": COMPARE, "grey": GREY, "greyDark": GREY_DARK, "noData": NO_DATA,
        "fade": FADE, "measures": MEASURES,
    }
