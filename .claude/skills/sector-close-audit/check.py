"""Sequential browser check for sector-close-audit (§4).

Edit BASE and P (name, query string) for the sector's changed tabs, then run in the background:
    uv run --with playwright python check.py
One page at a time, never in parallel: `next dev` falls over under concurrent loads.
Writes out.json with each page's console errors and the first 2,500 characters of <main> text.
Read the text for the fixed figures and titles, not just the error count.
"""
BASE = "http://localhost:3000/housing"
import asyncio, json
from playwright.async_api import async_playwright
P = [
 ("prices-history","domain=prices&view=history"),
 ("prices-real","domain=prices&view=history&measure=real"),
 ("prices-types","domain=prices&view=types"),
 ("prices-tx","domain=prices&view=transactions"),
 ("prices-map-sales","domain=prices&view=map&type=sales-volume"),
 ("land-appeals","domain=land&view=decisions&pm=appeals"),
 ("land-sites","domain=land&view=sites"),
 ("disp-share","domain=insecurity&view=displacement&mode=share"),
 ("rent-regions","domain=renting&view=regions"),
 ("quality-inside","domain=quality&view=inside"),
 ("quality-table","domain=quality&view=table"),
 ("own-wealth","domain=ownership&view=wealth"),
 ("own-table","domain=ownership&view=table"),
 ("afford-ages","domain=affordability&view=ages"),
 ("policy-promise","domain=policy&view=promise"),
]
async def main():
    out={}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width":1440,"height":1100})
        errs=[]
        pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        pg.on("pageerror", lambda e: errs.append(str(e)))
        for n,q in P:
            errs.clear()
            try:
                await pg.goto(f"{BASE}?{q}", wait_until="load", timeout=300000)
                await pg.wait_for_timeout(9000)
                txt = await pg.inner_text("main")
            except Exception as e:
                txt = f"LOAD FAILED: {e}"
            out[n]={"errors":list(errs)[:6],"text":txt[:2500]}
            print(n, "errors:", len(errs), flush=True)
        await b.close()
    json.dump(out, open("out.json","w"), indent=1)
asyncio.run(main())
