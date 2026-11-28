"""Tooltip text (2a), shared by every view so hovering always shows the same details.

Example:
    Hamilton, 2025 Q4
    OW: 15.9 per 1,000 (6th of 15)
    ODSP: 25.9 per 1,000 (9th of 15)
    Rent: $1,659 per month
    Income: $100k   Jobless: 7.0%
    Click to select
"""

import pandas as pd

import style


def ordinal(n):
    """1 -> '1st', 2 -> '2nd', 11 -> '11th'."""
    if 10 <= n % 100 <= 20:
        suffix = "th"
    else:
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return f"{n}{suffix}"


def rate_line(label, rate, rank, colour):
    if pd.isna(rate):
        text = f"{label}: no data"
    else:
        text = f"{label}: {rate:.1f} per 1,000 ({ordinal(int(rank))} of 15)"
    return f"<span style='color:{colour}'>{text}</span>"


def make_text(row):
    rent = "no data" if pd.isna(row["rent"]) else f"${row['rent']:,.0f} per month"
    income = "no data" if pd.isna(row["income"]) else f"${row['income'] / 1000:,.0f}k"
    jobless = "no data" if pd.isna(row["unemployment"]) else f"{row['unemployment']:.1f}%"
    return "<br>".join([
        f"<b>{row['cma_name']}, {row['period']}</b>",
        rate_line("OW", row["ow_rate"], row["ow_rank"], style.OW),
        rate_line("ODSP", row["odsp_rate"], row["odsp_rank"], style.ODSP),
        f"Rent: {rent}",
        f"Income: {income}   Jobless: {jobless}",
        f"<span style='color:{style.MUTED}'>Click to select</span>",
    ])


def tooltips(df):
    """Tooltip text for every CMA in every quarter: tooltips(df)[t][i]."""
    df = df.copy()
    # Rank 1 = highest caseload rate in that quarter.
    df["ow_rank"] = df.groupby("t")["ow_rate"].rank(ascending=False, method="min")
    df["odsp_rank"] = df.groupby("t")["odsp_rate"].rank(ascending=False, method="min")
    df["text"] = df.apply(make_text, axis=1)
    wide = df.pivot(index="t", columns="cma_code", values="text").sort_index()
    return wide.values.tolist()
