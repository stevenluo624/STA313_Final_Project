"""Data pipeline: load, clean and join everything into one table.

Output: one row per CMA per quarter (15 CMAs x 92 quarters, 2003 Q1 to 2025 Q4),
saved to data/clean/cma_quarter.csv. The app only reads that small file.

It also cuts the 15 CMA outlines for the map (1b) out of Statistics Canada's
2021 CMA boundary file and saves them to data/clean/cma_boundaries.geojson.

Run it again whenever the raw files change:
    python data_pipeline.py
"""

import json

from pathlib import Path

import pandas as pd

RAW = Path("data/raw")            # OW / ODSP files from mjmoon/sta313-project-datasets
EXTERNAL = Path("data/external")  # Statistics Canada tables (one folder per table)
CLEAN_FILE = Path("data/clean/cma_quarter.csv")
BOUNDARY_ZIP = EXTERNAL / "boundaries" / "lcma000b21a_e.zip"  # 2021 CMA cartographic boundary file
BOUNDARY_FILE = Path("data/clean/cma_boundaries.geojson")

# The 15 CMAs. Each StatCan table spells the CMA names a little differently,
# so we list the exact GEO label used in each table.
# For Ottawa-Gatineau we always take the "Ontario part" only,
# because the OW and ODSP counts only cover Ontario.
CMAS = pd.DataFrame(
    [
        # code, name,                          abbr,  population table (17-10-0148),                       other tables (rent, income, unemployment)
        (505, "Ottawa", "OTT", "Ottawa - Gatineau (CMA), Ontario part, Ontario", "Ottawa-Gatineau, Ontario part"),
        (521, "Kingston", "KGN", "Kingston (CMA), Ontario", "Kingston, Ontario"),
        (529, "Peterborough", "PTB", "Peterborough (CMA), Ontario", "Peterborough, Ontario"),
        (532, "Oshawa", "OSH", "Oshawa (CMA), Ontario", "Oshawa, Ontario"),
        (535, "Toronto", "TOR", "Toronto (CMA), Ontario", "Toronto, Ontario"),
        (537, "Hamilton", "HAM", "Hamilton (CMA), Ontario", "Hamilton, Ontario"),
        (539, "St. Catharines–Niagara", "STC", "St. Catharines - Niagara (CMA), Ontario", "St. Catharines-Niagara, Ontario"),
        (541, "Kitchener–Cambridge–Waterloo", "KCW", "Kitchener - Cambridge - Waterloo (CMA), Ontario", "Kitchener-Cambridge-Waterloo, Ontario"),
        (543, "Brantford", "BRA", "Brantford (CMA), Ontario", "Brantford, Ontario"),
        (550, "Guelph", "GPH", "Guelph (CMA), Ontario", "Guelph, Ontario"),
        (555, "London", "LDN", "London (CMA), Ontario", "London, Ontario"),
        (559, "Windsor", "WSR", "Windsor (CMA), Ontario", "Windsor, Ontario"),
        (568, "Barrie", "BAR", "Barrie (CMA), Ontario", "Barrie, Ontario"),
        (580, "Greater Sudbury", "SUD", "Greater Sudbury (CMA), Ontario", "Greater Sudbury, Ontario"),
        (595, "Thunder Bay", "TBY", "Thunder Bay (CMA), Ontario", "Thunder Bay, Ontario"),
    ],
    columns=["cma_code", "cma_name", "cma_abbr", "geo_pop", "geo_other"],
)


def read_statcan(table_id, filters):
    """Read one StatCan table and keep the rows matching `filters`.

    Returns columns: year, geo, value.
    `filters` is a dict like {"Type of unit": "Two bedroom units"}.
    """
    df = pd.read_csv(EXTERNAL / table_id / f"{table_id}.csv", dtype=str, encoding="utf-8-sig")
    for column, wanted in filters.items():
        df = df[df[column] == wanted]
    out = pd.DataFrame({
        "year": df["REF_DATE"].astype(int),
        "geo": df["GEO"],
        "value": pd.to_numeric(df["VALUE"], errors="coerce"),  # ".." (suppressed) -> NaN
    })
    return out


def attach_cma_code(df, geo_column):
    """Map StatCan GEO labels to our CMA codes; drop every other geography."""
    rows = []
    for _, cma in CMAS.iterrows():
        label = cma[geo_column]
        # startswith(): the rent and jobs tables add ", Ontario/Quebec" after the
        # Ottawa "Ontario part" label. The combined Ottawa row does not match it.
        match = df[df["geo"].str.startswith(label)]
        rows.append(match.assign(cma_code=cma["cma_code"]))
    out = pd.concat(rows)
    # Each CMA-year should now appear exactly once.
    assert not out.duplicated(["cma_code", "year"]).any(), "duplicate CMA-year rows"
    return out[["cma_code", "year", "value"]]


def load_caseloads():
    """Quarterly OW and ODSP case counts, one row per CMA per quarter."""
    ow = pd.read_csv(RAW / "ont-sa-characteristic-ow-cma.csv")
    odsp = pd.read_csv(RAW / "ont-sa-characteristic-odsp-cma.csv")
    ow = ow[["year", "month", "cma_code", "cases"]].rename(columns={"cases": "ow_cases"})
    odsp = odsp[["year", "month", "cma_code", "cases"]].rename(columns={"cases": "odsp_cases"})
    df = ow.merge(odsp, on=["year", "month", "cma_code"], how="outer")
    df["quarter"] = df["month"] // 3  # months are 3, 6, 9, 12 -> Q1..Q4
    return df.drop(columns="month")


def load_external():
    """The four annual StatCan measures, one row per CMA per year."""
    population = attach_cma_code(
        read_statcan("17100148", {"Gender": "Total - gender", "Age group": "All ages"}),
        "geo_pop",
    ).rename(columns={"value": "population"})

    # CMHC average rent, 2-bedroom units in row and apartment buildings (3+ units).
    rent = attach_cma_code(
        read_statcan("34100133", {
            "Type of structure": "Row and apartment structures of three units and over",
            "Type of unit": "Two bedroom units",
        }),
        "geo_other",
    ).rename(columns={"value": "rent"})

    income = attach_cma_code(
        read_statcan("11100009", {"Family characteristics": "Median total income, all families"}),
        "geo_other",
    ).rename(columns={"value": "income"})

    unemployment = attach_cma_code(
        read_statcan("14100461", {
            "Labour force characteristics": "Unemployment rate",
            "Gender": "Total - Gender",
            "Age group": "15 years and over",
        }),
        "geo_other",
    ).rename(columns={"value": "unemployment"})

    df = population
    for table in [rent, income, unemployment]:
        df = df.merge(table, on=["cma_code", "year"], how="outer")
    return df


def build_table():
    caseloads = load_caseloads()
    external = load_external()

    # Annual values are repeated across the four quarters of each year (a left
    # join on year does exactly that). Years StatCan has not published yet stay blank.
    df = caseloads.merge(external, on=["cma_code", "year"], how="left")
    df = df.merge(CMAS[["cma_code", "cma_name", "cma_abbr"]], on="cma_code")

    # Main measure: cases per 1,000 residents.
    df["ow_rate"] = df["ow_cases"] / df["population"] * 1000
    df["odsp_rate"] = df["odsp_cases"] / df["population"] * 1000
    # Rent as a share of median family income (%): 12 months of rent / annual income.
    df["rent_share"] = df["rent"] * 12 / df["income"] * 100

    df = df.sort_values(["year", "quarter", "cma_code"]).reset_index(drop=True)
    df["period"] = df["year"].astype(str) + " Q" + df["quarter"].astype(str)
    # t = 0, 1, 2, ... one step per quarter; the time slider uses it.
    df["t"] = (df["year"] - df["year"].min()) * 4 + df["quarter"] - 1
    # Drop the latest quarters that have no population yet: without it there are
    # no rates (and no StatCan values), so every chart would be empty.
    df = df[df["t"] <= df.loc[df["population"].notna(), "t"].max()]

    columns = [
        "cma_code", "cma_name", "cma_abbr", "year", "quarter", "period", "t",
        "ow_cases", "odsp_cases", "population", "ow_rate", "odsp_rate",
        "rent", "income", "unemployment", "rent_share",
    ]
    return df[columns]


def build_boundaries():
    """Outlines of the 15 CMAs as GeoJSON (longitude / latitude), for the map."""
    import geopandas  # only needed here, to read the shapefile

    shapes = geopandas.read_file(f"zip://{BOUNDARY_ZIP}")
    # CMAPUID = province code (35 = Ontario) + CMA code. For Ottawa - Gatineau,
    # 35505 is the Ontario part only, which matches the OW and ODSP counts.
    shapes = shapes[shapes["CMAPUID"].isin([f"35{code}" for code in CMAS["cma_code"]])]
    assert len(shapes) == len(CMAS), "some CMAs are missing from the boundary file"
    shapes = shapes.to_crs(epsg=4326)
    # Simplify to about 500 m detail: plenty for a map this size, and a much smaller file.
    # Coordinates rounded to 0.001 degrees (about 100 m) keep the file small.
    shapes["geometry"] = shapes.simplify(0.005, preserve_topology=True).set_precision(0.001)
    shapes["cma_code"] = shapes["CMAPUID"].str[2:].astype(int)
    geojson = json.loads(shapes[["cma_code", "geometry"]].to_json())
    for feature in geojson["features"]:
        feature.pop("id", None)
    return geojson


def load_clean():
    """Used by the app: read the cleaned table."""
    return pd.read_csv(CLEAN_FILE)


def grid(df, column, digits=2):
    """Reshape one column into a list of quarters, each a list of 15 CMA values.

    grid(df, "ow_rate")[t][i] is the OW rate of CMA number i in quarter t
    (CMAs in cma_code order). Missing values become None (null in JavaScript).
    """
    wide = df.pivot(index="t", columns="cma_code", values=column).sort_index()
    wide = wide.round(digits).astype(object)
    wide = wide.where(wide.notna(), None)
    return wide.values.tolist()


if __name__ == "__main__":
    table = build_table()
    CLEAN_FILE.parent.mkdir(parents=True, exist_ok=True)
    table.to_csv(CLEAN_FILE, index=False)
    print(f"Wrote {CLEAN_FILE}: {len(table)} rows")
    BOUNDARY_FILE.write_text(json.dumps(build_boundaries(), separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {BOUNDARY_FILE}")
