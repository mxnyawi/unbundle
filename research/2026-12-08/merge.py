#!/usr/bin/env python3
"""
One-off import of the 2026-12-08 verification pass into data/catalogue.json.

Rules (from the PRD and CONTRIBUTING.md):
- Only claims marked verified, with a sourceUrl and a quote, are imported.
- Plans left with no verified inclusions are dropped.
- Perk tiers (Disney+ Standard with Ads / Standard / Premium) are folded into one
  node per service; each edge keeps its tier. The direct price used is the
  cheapest verified tier, so savings are a floor, never an overstatement.
- Prices only come from the provider's own page; reseller or press figures are null.

Run from the repo root:  python3 research/2026-12-08/merge.py
"""
import json
import pathlib

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parent.parent
TODAY = "2026-12-08"

files = [json.loads((HERE / f).read_text()) for f in ("banks.json", "telco.json", "memberships.json")]
cancel_path = HERE / "cancel.json"
cancel = json.loads(cancel_path.read_text()) if cancel_path.exists() else []

# ---- id folding -------------------------------------------------------------

FAMILY = {
    # perk id in research -> (node id, tier shown on the edge)
    "disney-plus-standard-ads": ("disney-plus", "Standard with Ads"),
    "disney-plus-standard": ("disney-plus", "Standard"),
    "disney-plus-premium": ("disney-plus", "Premium"),
    "netflix-standard-ads": ("netflix", "Standard with adverts"),
    "netflix-standard": ("netflix", "Standard"),
    "netflix-premium": ("netflix", "Premium"),
    "hbo-max-basic-ads": ("hbo-max", "Basic with Ads"),
    "hbo-max-standard-ads": ("hbo-max", "Standard with Ads"),
    "apple-music-family": ("apple-music", "Family"),
    "paramount-plus-standard": ("paramount-plus", "Standard"),
    "deliveroo-plus-silver": ("deliveroo-plus", "Silver"),
    "clubcard-plus": ("clubcard-plus", None),
    "apple-one": ("apple-one", "Individual"),
}
PLAN_FOLD = {
    "uber-one-monthly": "uber-one",
    "uber-one-annual": "uber-one",
    "amazon-prime-monthly": "amazon-prime",
    "amazon-prime-annual": "amazon-prime",
    "apple-one-individual": "apple-one",
}

# Node names and the verified direct price used for each folded service.
PERK_OVERRIDES = {
    "disney-plus": dict(name="Disney+", price_from="disney-plus-standard-ads"),
    "netflix": dict(name="Netflix", price_from="netflix-standard-ads"),
    "hbo-max": dict(name="HBO Max", price_from=None),
    "apple-music": dict(name="Apple Music", price_from="apple-music"),
    "apple-tv-plus": dict(name="Apple TV", price_from="apple-tv-plus"),
    "paramount-plus": dict(name="Paramount+", price_from=None),
    "deliveroo-plus": dict(name="Deliveroo Plus", price_from=None),
    "discovery-plus": dict(name="discovery+", price_from=None),
    "tnt-sports": dict(name="TNT Sports", price_from=None),
    "youtube-premium": dict(name="YouTube Premium", price_from=None),
    "youtube-premium-lite": dict(name="YouTube Premium Lite", price_from="youtube-premium-lite"),
    "railcard": dict(name="Railcard", price_from=None),
    "greggs-treat": dict(name="Greggs treat", price_from=None),
    "cinema-tickets": dict(name="Vue cinema ticket", price_from=None),
    "travel-insurance": dict(name="Travel insurance", price_from=None),
    "phone-insurance": dict(name="Phone insurance", price_from=None),
    "breakdown-cover": dict(name="Breakdown cover", price_from=None),
    "tastecard": dict(name="tastecard", price_from=None),
    "hayu": dict(name="hayu", price_from=None),
    "now-entertainment": dict(name="NOW Entertainment", price_from="now-entertainment"),
    "now-cinema": dict(name="NOW Cinema", price_from="now-cinema"),
    "now-sports": dict(name="NOW Sports", price_from=None),
    "xbox-game-pass-ultimate": dict(name="Xbox Game Pass Ultimate", price_from="xbox-game-pass-ultimate"),
    "audible": dict(name="Audible", price_from="audible"),
    "amazon-music-unlimited": dict(name="Amazon Music Unlimited", price_from=None),
    "amazon-music-prime": dict(name="Amazon Music Prime", price_from=None),
    "prime-video": dict(name="Prime Video", price_from=None),
    "prime-gaming": dict(name="Prime Gaming", price_from=None),
    "cafeyn": dict(name="Cafeyn", price_from=None),
    "google-ai-plus-2tb": dict(name="Google AI Plus", price_from=None),
    "google-ai-pro": dict(name="Google AI Pro", price_from=None),
    "mcafee-protect-advanced": dict(name="McAfee Protect Advanced", price_from=None),
}

# Research marked these prices verified but they come from a third party, or
# the provider's own page contradicts itself: keep them null.
NULL_PRICE_REASON = {
    "deliveroo-plus": "Deliveroo's FAQ gives three different Gold prices",
    "paramount-plus": "only found on a reseller's page",
    "discovery-plus": "only found in a 2025 press article",
    "tnt-sports": "only found in a 2025 press article",
    "railcard": "many Railcard types and prices; counted as included, not as a saving",
}

FEATURED = [
    "monzo-perks",
    "monzo-max",
    "barclays-blue-rewards",
    "natwest-reward-platinum",
    "sky-essential-tv",
    "sky-ultimate-tv",
    "ee-all-rounder",
    "ee-full-works",
    "o2-ultimate-plan",
    "vodafone-entertainment-plan",
    "three-complete-sim-24m",
    "virgin-media-entertainment",
]

# Short notes shown in the perk sheet (max 140 chars). Long research notes stay in research/.
EDGE_NOTES = {
    ("uber-one", "disney-plus"): "Annual Uber One billed by Uber. New or returning Disney+ subscribers only. Claim by 24 May 2027.",
    ("monzo-perks", "uber-one"): "Annual membership. If you already pay for Uber One, Monzo's starts when yours ends.",
    ("monzo-max", "uber-one"): "Annual membership. If you already pay for Uber One, Monzo's starts when yours ends.",
    ("monzo-perks", "railcard"): "Through Trainline, if eligible. A fee applies if you cancel Perks after claiming.",
    ("monzo-max", "railcard"): "Through Trainline, if eligible.",
    ("monzo-max", "travel-insurance"): "Ages 18 to 69.",
    ("barclays-blue-rewards", "apple-tv-plus"): "Pay in £800 a month to keep Blue Rewards.",
    ("barclays-premier", "apple-tv-plus"): "Premier eligibility rules apply.",
    ("hsbc-premier", "travel-insurance"): "Premier eligibility rules apply.",
    ("vodafone-entertainment-plan", "disney-plus"): "Choose at sign-up; fixed for the 24-month contract.",
    ("vodafone-entertainment-plan", "amazon-prime"): "Choose at sign-up; fixed for the 24-month contract.",
    ("three-complete-sim-24m", "paramount-plus"): "For the full contract term.",
    ("amazon-prime", "deliveroo-plus"): "Silver tier, for at least 12 months while you keep Prime.",
}

KIND_OVERRIDE = {
    # Conditions the schema does not model become plain inclusions with a note.
    ("hsbc-premier", "travel-insurance"): ("included", None),
}

GROUP_RENAME = {
    "ee-inclusive-extras-all-rounder": "ee-extras-all-rounder",
    "ee-inclusive-extras-full-works": "ee-extras-full-works",
}


def node_id(i):
    i = PLAN_FOLD.get(i, i)
    return FAMILY.get(i, (i, None))[0]


# ---- collect ----------------------------------------------------------------

providers, plans, perks_raw, edges = {}, {}, {}, []
for f in files:
    for p in f["providers"]:
        providers.setdefault(p["id"], p)
    for p in f["plans"]:
        plans.setdefault(p["id"], p)
    for p in f["perks"]:
        prev = perks_raw.get(p["id"])
        if prev is None or (prev.get("directPriceMonthly") is None and p.get("directPriceMonthly") is not None):
            perks_raw[p["id"]] = p
    edges.extend(f["edges"])

# Plans merged into one node with monthly + annual prices.
merged_plans = {}
for pid, p in plans.items():
    if p.get("confidence") == "unverified":
        continue
    nid = PLAN_FOLD.get(pid, pid)
    cur = merged_plans.get(nid)
    if cur is None:
        cur = {
            "id": nid,
            "providerId": p["providerId"],
            "name": p["name"],
            "priceMonthly": p.get("priceMonthly"),
            "priceAnnual": p.get("priceAnnual"),
            "cancelUrl": p.get("cancelUrl"),
            "sourceUrl": p["sourceUrl"],
            "quote": p.get("quote"),
            "checkedAt": p["checkedAt"],
        }
        merged_plans[nid] = cur
    else:
        if cur["priceMonthly"] is None and p.get("priceMonthly") is not None:
            cur["priceMonthly"] = p["priceMonthly"]
        if cur["priceAnnual"] is None and p.get("priceAnnual") is not None:
            cur["priceAnnual"] = p["priceAnnual"]
        cur["cancelUrl"] = cur["cancelUrl"] or p.get("cancelUrl")

names = {
    "uber-one": "Uber One",
    "amazon-prime": "Amazon Prime",
    "apple-one": "Apple One",
    "amazon-prime-young-adult": "Prime for Young Adults",
    "o2-ultimate-plan": "O2 Ultimate plan",
    "o2-plus-plan": "O2 Plus plan",
    "o2-classic-plan": "O2 Classic plan",
    "vodafone-entertainment-plan": "Vodafone Entertainment",
    "vodafone-pay-monthly": "Vodafone pay monthly",
    "vodafone-together-supermobile": "Vodafone Together, 3+ lines",
    "three-complete-sim-24m": "Three Complete SIM",
    "tesco-mobile-sim-12-18m": "Tesco Mobile SIM, 12 or 18 months",
    "ee-tv-entertainment-ff900": "EE TV Entertainment",
    "bt-tv-entertainment-ff150": "BT TV Entertainment",
    "bt-tv-entertainment-plus": "BT TV Entertainment Plus",
    "virgin-media-max-volt": "Virgin Media Max Volt",
    "chase-protect": "Chase Protect",
    "ee-all-rounder": "EE All Rounder",
    "ee-full-works": "EE Full Works",
    "ee-full-works-plus": "EE Full Works Plus",
    "virgin-media-entertainment": "Virgin Media Entertainment",
    "sky-cinema": "Sky Cinema",
    "hsbc-premier": "HSBC Premier",
    "virgin-money-club-m": "Virgin Money Club M",
    "barclays-premier": "Barclays Premier",
}
plan_notes = {
    "sky-ultimate-tv": "New customer price",
    "sky-essential-tv": "New customer price",
    "ee-all-rounder": "Lowest price in range",
    "ee-full-works": "Lowest price in range",
    "ee-full-works-plus": "Lowest price in range",
    "amazon-prime-young-adult": "Students or ages 18 to 24",
    "barclays-blue-rewards": "Pay in £800 a month",
    "hsbc-premier": "Eligibility rules apply",
    "barclays-premier": "Eligibility rules apply",
    "chase-protect": "Ages 18 to 69",
    "sky-cinema": "Add-on to Sky TV",
}
for nid, n in names.items():
    if nid in merged_plans:
        merged_plans[nid]["name"] = n

# Perk-shaped plans that have no outgoing edges become perks instead.
plan_to_perk = {"tesco-clubcard-plus": "clubcard-plus", "deliveroo-plus-gold": None, "deliveroo-plus-silver": None,
                "deliveroo-plus-diamond": None, "just-eat-plus": None, "youtube-premium": None}
for k in plan_to_perk:
    merged_plans.pop(k, None)

# ---- edges ------------------------------------------------------------------

out_edges = {}
dropped = []
for e in edges:
    if e.get("confidence") == "unverified" or not e.get("quote") or not e.get("sourceUrl"):
        dropped.append((e["from"], e["to"], "unverified"))
        continue
    frm = PLAN_FOLD.get(e["from"], e["from"])
    if frm not in merged_plans:
        dropped.append((e["from"], e["to"], "plan dropped"))
        continue
    to_raw = PLAN_FOLD.get(e["to"], e["to"])
    to, tier = FAMILY.get(to_raw, (to_raw, None))
    kind = e["kind"]
    cond = e.get("condition")
    if (frm, to) in KIND_OVERRIDE:
        kind, cond = KIND_OVERRIDE[(frm, to)]
    if cond not in (None, "paidDirect", "annualBilling", "newCustomer", "age18to24"):
        cond = None
        if kind == "conditional":
            kind = "included"
    if kind == "conditional" and cond is None:
        kind = "included"
    edge = {"from": frm, "to": to, "kind": kind}
    if kind == "pickOne":
        edge["group"] = GROUP_RENAME.get(e["group"], e["group"])
    if kind == "conditional":
        edge["condition"] = cond
    if kind == "trial":
        edge["duration"] = e.get("duration") or "a limited time"
    if tier:
        edge["tier"] = tier
    note = EDGE_NOTES.get((frm, to))
    if note:
        edge["note"] = note
    elif kind == "trial" and e.get("group"):
        edge["note"] = "Pick one extra. It becomes a paid subscription afterwards."
    edge["sourceUrl"] = e["sourceUrl"]
    edge["quote"] = e["quote"]
    edge["checkedAt"] = e["checkedAt"]
    if e.get("expiresAt"):
        edge["expiresAt"] = e["expiresAt"]
    key = (frm, to)
    if key in out_edges:
        # Same plan reaches the same service twice (two tiers): keep the first.
        dropped.append((e["from"], e["to"], "duplicate tier"))
        continue
    out_edges[key] = edge

# Plans with no surviving outgoing edges, which nothing points at, are dropped.
targets = {k[1] for k in out_edges}
sources_ = {k[0] for k in out_edges}
for pid in list(merged_plans):
    if pid not in sources_ and pid not in targets:
        dropped.append((pid, "*", "plan has no verified inclusions"))
        merged_plans.pop(pid)

# ---- perks ------------------------------------------------------------------

out_perks = {}
for to in sorted(targets):
    if to in merged_plans:
        continue
    o = PERK_OVERRIDES.get(to, {})
    raw_id = o.get("price_from", to) if "price_from" in o else to
    raw = perks_raw.get(raw_id) if raw_id else None
    base = perks_raw.get(to) or raw or {}
    price = raw.get("directPriceMonthly") if raw else None
    if raw and raw.get("confidence") == "unverified":
        price = None
    if to in NULL_PRICE_REASON:
        price = None
    src = (raw or base).get("sourceUrl")
    perk = {
        "id": to,
        "name": o.get("name") or base.get("name") or to,
        "directPriceMonthly": price,
        "directPlanName": (raw or {}).get("name") if price is not None else NULL_PRICE_REASON.get(to),
        "sourceUrl": src if price is not None else (src or None),
        "checkedAt": (raw or base).get("checkedAt") if (raw or base).get("checkedAt") else None,
    }
    if price is not None and (raw or {}).get("quote"):
        perk["quote"] = raw["quote"]
    out_perks[to] = perk

# Clubcard Plus price from Tesco's own plan entry.
tcp = plans.get("tesco-clubcard-plus")
if tcp and "clubcard-plus" in out_perks:
    out_perks["clubcard-plus"].update(
        directPriceMonthly=tcp["priceMonthly"], directPlanName="Tesco Clubcard Plus, monthly",
        sourceUrl=tcp["sourceUrl"], quote=tcp.get("quote"), checkedAt=tcp["checkedAt"])

# Cancel pages, if the cancel pass ran.
for c in cancel:
    if c.get("confidence") != "verified":
        continue
    pid = c.get("perkId")
    if pid in out_perks:
        out_perks[pid]["cancelUrl"] = c["cancelUrl"]
    if pid in merged_plans and not merged_plans[pid].get("cancelUrl"):
        merged_plans[pid]["cancelUrl"] = c["cancelUrl"]

# ---- providers + output -----------------------------------------------------

used_providers = {p["providerId"] for p in merged_plans.values()}
out_providers = []
for pid in sorted(used_providers):
    p = providers[pid]
    kind = p["kind"]
    if kind not in ("bank", "mobile", "broadband", "tv", "delivery", "retail", "membership", "streaming"):
        kind = "membership"
    out_providers.append({"id": p["id"], "name": p["name"], "kind": kind})

kind_order = {"bank": 0, "mobile": 1, "tv": 2, "broadband": 3, "membership": 4, "delivery": 5, "retail": 6, "streaming": 7}
prov_kind = {p["id"]: p["kind"] for p in out_providers}
out_plans = []
for p in sorted(merged_plans.values(), key=lambda p: (kind_order.get(prov_kind[p["providerId"]], 9), p["providerId"], p["id"])):
    item = {k: p[k] for k in ("id", "providerId", "name", "priceMonthly", "priceAnnual", "cancelUrl", "sourceUrl") if p.get(k) is not None or k in ("priceMonthly",)}
    if p.get("quote"):
        item["quote"] = p["quote"]
    item["checkedAt"] = p["checkedAt"]
    if p["id"] in FEATURED:
        item["featured"] = True
    if p["id"] in plan_notes:
        item["note"] = plan_notes[p["id"]]
    out_plans.append(item)

catalogue = {
    "version": 1,
    "updatedAt": TODAY,
    "providers": out_providers,
    "plans": out_plans,
    "perks": sorted(out_perks.values(), key=lambda p: p["name"].lower()),
    "edges": sorted(out_edges.values(), key=lambda e: (e["from"], e["to"])),
}
(ROOT / "data" / "catalogue.json").write_text(json.dumps(catalogue, indent=2, ensure_ascii=False) + "\n")
(HERE / "dropped.json").write_text(json.dumps(dropped, indent=1) + "\n")
print(f"providers {len(out_providers)}, plans {len(out_plans)}, perks {len(out_perks)}, edges {len(out_edges)}, dropped {len(dropped)}")
