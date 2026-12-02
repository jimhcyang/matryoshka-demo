"""Read-only real-page comparison of HEAD runtime vs candidate runtime.

Serves a temporary copy-on-write snapshot on ephemeral ports. Uses retained
source/PDF/graph assertions, managed Chromium, read-only local dataset mirrors,
and blocked external traffic. No releases are installed, resealed or activated.
"""
import argparse
from functools import partial
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
import time
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "release-tools"))
sys.path.insert(0, str(ROOT / "release-tools/ci"))
import serve_static
import fresh_source_smoke as F


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--latency-ms", type=float, default=0)
    parser.add_argument("--mbps", type=float, default=0)
    parser.add_argument("--case", default="delegation_later_p134_slot1_v1")
    parser.add_argument("--runtime", choices=["both", "candidate", "baseline"], default="both")
    parser.add_argument("--width", type=int, default=1440)
    parser.add_argument("--settle-cache", action="store_true", help="Wait outside measured intervals for queued cache writes before warm navigation")
    parser.add_argument("--baseline-ref", default="HEAD", help="Local git ref for the old runtime only; both variants use the same frozen UI/data")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=False)
    baseline = subprocess.check_output(["git", "show", args.baseline_ref + ":site/runtime/public-runtime.js"], cwd=ROOT)
    receipt = dict(managed_chromium_headless_shell=True, API_calls=0, external_requests=[], errors=[], cells=[],
                   case_id=args.case, latency_ms=args.latency_ms, mbps=args.mbps, width=args.width,
                   settle_cache=args.settle_cache,
                   baseline_runtime_sha256=digest(baseline), candidate_runtime_sha256=digest((ROOT / "site/runtime/public-runtime.js").read_bytes()),
                   baseline_commit=subprocess.check_output(["git", "rev-parse", args.baseline_ref], cwd=ROOT, text=True).strip(),
                   network_note="Controlled CDP shaping; external requests blocked; page resource timing and counts retained. Not hosted latency.")
    with TemporaryDirectory(prefix="iarpa-runtime-perf-") as temp:
        snapshot = Path(temp) / "site"
        subprocess.run(["cp", "-cR", str(ROOT / "site"), str(snapshot)], check=True)
        snapshot = snapshot.resolve(strict=True)
        receipt["snapshot_js_sha256"] = {str(path.relative_to(snapshot)): digest(path.read_bytes()) for path in snapshot.glob("*.js")}
        report = json.loads((snapshot / "data/report-v6.json").read_bytes())
        inventory = F.read_publication(snapshot, report)
        entry = inventory["by_case"][args.case]
        http = serve_static.server(snapshot, prefix="/perf/", datasets_root=ROOT / "datasets")
        base = "http://127.0.0.1:" + str(http.server_port) + "/perf/"
        original = http.RequestHandlerClass.func
        mode = dict(baseline=False)

        class Handler(original):
            def do_GET(self):
                if mode["baseline"] and urlsplit(self.path).path == "/perf/runtime/public-runtime.js":
                    self.send_response(200)
                    self.send_header("Content-Type", "application/javascript")
                    self.send_header("Content-Length", str(len(baseline)))
                    self.end_headers()
                    self.wfile.write(baseline)
                    return
                super().do_GET()

        http.RequestHandlerClass = partial(Handler, directory=str(snapshot))
        thread = Thread(target=http.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                try:
                    for variant in (["baseline", "candidate"] if args.runtime == "both" else [args.runtime]):
                        mode["baseline"] = variant == "baseline"
                        context = browser.new_context(viewport=dict(width=args.width, height=1000),
                                                      reduced_motion="reduce", service_workers="block")

                        def guard(route):
                            target = urlsplit(route.request.url)
                            if target.hostname == "127.0.0.1" and target.port == http.server_port and route.request.method in ("GET", "HEAD"):
                                route.continue_()
                            else:
                                receipt["external_requests"].append(route.request.url)
                                route.abort()

                        context.route("**/*", guard)
                        page = context.new_page()
                        page.set_default_timeout(180_000)
                        page.on("pageerror", lambda error: receipt["errors"].append(str(error)))
                        cdp = context.new_cdp_session(page)
                        cdp.send("Network.enable")
                        cdp.send("Network.setCacheDisabled", dict(cacheDisabled=False))
                        if args.latency_ms or args.mbps:
                            cdp.send("Network.emulateNetworkConditions", dict(offline=False, latency=args.latency_ms,
                                downloadThroughput=args.mbps * 1024 ** 2 / 8 if args.mbps else -1, uploadThroughput=-1))

                        def measure(name, action):
                            start = time.monotonic()
                            cell = dict(runtime=variant, name=name, status="RUNNING")
                            receipt["cells"].append(cell)
                            print(variant, name, flush=True)
                            try:
                                details = action() or {}
                                cell.update(status="PASS", seconds=round(time.monotonic() - start, 3), **details)
                                cell["resource_timing"] = page.evaluate("performance.getEntriesByType('resource').map(r=>({url:r.name,duration_ms:Math.round(r.duration),transfer:r.transferSize,encoded:r.encodedBodySize,decoded:r.decodedBodySize}))")
                                cell["transport"] = page.evaluate("PublicReplay.transportStats?.()||null")
                                cell["persistent_cache"] = page.evaluate("""async()=>{
                                  const c=await caches.open('matryoshka-verified-transport-v1'),keys=await c.keys();
                                  return {entries:keys.length,bytes:(await Promise.all(keys.map(async k=>Number((await c.match(k))?.headers.get('Content-Length')||0)))).reduce((a,b)=>a+b,0)};
                                }""")
                                if args.settle_cache:
                                    settle = time.monotonic()
                                    page.wait_for_function("()=>!PublicReplay.transportStats||PublicReplay.transportStats().cacheWritesPending===0")
                                    cell["cache_settle_seconds_outside_measurement"] = round(time.monotonic() - settle, 3)
                                print(variant, name, cell["seconds"], flush=True)
                            except Exception as error:
                                cell.update(status="HOLD", seconds=round(time.monotonic() - start, 3), error=str(error))
                                page.screenshot(path=str(args.output / (variant + "-" + name + "-failure.png")))
                                raise
                            finally:
                                (args.output / "RECEIPT.json").write_text(json.dumps(receipt, indent=2) + "\n")

                        def home():
                            page.goto(base, wait_until="domcontentloaded")
                            page.locator('#narrative-stories[data-status="ready"]').wait_for()
                            assert not page.locator("main").get_attribute("data-catalog-error")
                            return dict(cases=page.locator("main").get_attribute("data-current-cases"))

                        def workbench():
                            page.goto(base + "workbench-v6.html?case=" + args.case, wait_until="domcontentloaded")
                            page.locator('#case-view[aria-busy=false] [data-testid=standard-summary]').wait_for()
                            assert not page.locator('#page-error').inner_text().strip()
                            return dict(candidate_count=page.get_by_test_id("standard-candidate").count())

                        def graph_ready():
                            value = page.evaluate(F.REPLAY, dict(entry=entry, refs=inventory["refs"]))
                            selected.update(value)
                            return dict(matched_sources=len(value["matched"]),
                                graph_path_holds=page.locator('[data-testid=evidence-map][data-map-method=RECORDED_SOURCE_ACCOUNTS]').get_attribute('data-graph-path-holds'))

                        def evidence():
                            own = selected["matched"][0]
                            page.locator('#stage-04 [data-testid=used-source-quote]:not(.sw-related-context [data-testid=used-source-quote])').nth(own["index"]).get_by_test_id("quotation-preview").click()
                            F._source(page, own["proof"], own["page_text"])
                            pdfs = F._pdfs(page, entry["case"]["corpus"], own.get("pdfs", []))
                            page.locator('#detail-close').click()
                            return dict(verified_pdf_views=pdfs)

                        def kg():
                            own = selected["matched"][0]
                            page.locator('#stage-04 [data-testid=standard-view-on-kg]:not(.sw-related-context [data-testid=standard-view-on-kg])').nth(own["index"]).click()
                            page.wait_for_function("()=>document.querySelector('#detail-drawer [data-testid=source-inspection-guide][aria-busy=false]')||document.querySelector('#detail-drawer [data-testid=source-document]')||document.querySelector('#detail-drawer .error-card')")
                            assert not page.locator('#detail-drawer .error-card').count()
                            guide = page.get_by_test_id('source-inspection-guide')
                            hops = 0
                            if guide.count():
                                steps = guide.locator('[data-inspection-step]').count()
                                assert 0 < steps <= 128
                                button = guide.get_by_role('button', name='Next', exact=True)
                                for _ in range(steps):
                                    if button.is_disabled():
                                        break
                                    button.click()
                                    page.wait_for_function("()=>document.querySelector('[data-testid=source-inspection-guide]')?.getAttribute('aria-busy')==='false'")
                                page.evaluate(F.ENDPOINT_VERIFY, dict(proof=own["proof"], corpus=entry["case"]["corpus"]))
                                host = page.get_by_test_id('workbench-kg-inspection')
                                hops = int(host.get_attribute('data-graph-hops') or '0')
                                host.get_by_role('button', name='Inspect source', exact=True).click()
                            F._source(page, own["proof"], own["page_text"])
                            page.locator('#detail-close').click()
                            return dict(graph_hops=hops)

                        selected = {}
                        measure("home-cold", home)
                        measure("home-warm", home)
                        measure("workbench-cold", workbench)
                        measure("graph-paths-ready-cold", graph_ready)
                        measure("evidence-cold", evidence)
                        measure("kg-cold", kg)
                        measure("workbench-warm", workbench)
                        measure("graph-paths-ready-warm", graph_ready)
                        measure("evidence-warm", evidence)
                        measure("kg-warm", kg)
                        context.close()
                finally:
                    browser.close()
        finally:
            http.shutdown()
            http.server_close()
            thread.join(timeout=5)
            (args.output / "RECEIPT.json").write_text(json.dumps(receipt, indent=2) + "\n")
    assert not receipt["external_requests"] and not receipt["errors"]


if __name__ == "__main__":
    main()
