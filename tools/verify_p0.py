"""Automated Playwright WebGL visual capture & performance profiling for Wok Around the World P0.

Serves dist/ locally, launches Chromium with WebGL, verifies zero runtime errors,
captures all P0 acceptance screenshots, tests touch/mobile viewport, and writes metrics JSON.
"""
import json
import os
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DIST = os.path.join(ROOT, 'dist')
SHOTS = os.path.join(ROOT, 'screenshots')
os.makedirs(SHOTS, exist_ok=True)


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = partial(QuietHandler, directory=DIST)
    srv = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    port = srv.server_address[1]
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv, port


def run():
    srv, port = start_server()
    url = f'http://127.0.0.1:{port}/'
    errors = []
    failed_reqs = []

    with sync_playwright() as p:
        print('Launching Chromium...', flush=True)
        browser = p.chromium.launch(
            headless=True,
            executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None,
            args=[
                '--use-gl=angle',
                '--use-angle=swiftshader',
                '--enable-webgl',
                '--ignore-gpu-blocklist',
                '--no-sandbox',
            ],
        )
        context = browser.new_context(viewport={'width': 1440, 'height': 840}, device_scale_factor=1)
        page = context.new_page()

        # Prevent offline font CDN hangs in headless test runs
        page.route('**/*fonts.googleapis.com/**', lambda route: route.abort())
        page.route('**/*fonts.gstatic.com/**', lambda route: route.abort())

        def on_err(e):
            print(f'[PAGEERROR] {e}', flush=True)
            errors.append(f'pageerror: {e}')

        def on_console(m):
            if m.type in ('error', 'warning'):
                print(f'[CONSOLE.{m.type}] {m.text}', flush=True)
            if m.type == 'error':
                errors.append(f'console.{m.type}: {m.text}')

        page.on('pageerror', on_err)
        page.on('console', on_console)
        page.on('requestfailed', lambda r: failed_reqs.append(f'{r.url} ({r.failure})'))

        print(f'Navigating to {url}?manual=1...', flush=True)
        page.goto(f'{url}?manual=1', wait_until='domcontentloaded')
        page.wait_for_function(
            "() => window.__WOK_P0__ && document.getElementById('loading-overlay').classList.contains('done')",
            timeout=25000,
        )
        print('Scene ready! Benchmarking SwiftShader frame time...', flush=True)
        page.wait_for_timeout(400)
        # Benchmark 2 clean async frames with rAF sync so SwiftShader GPU queue flushes accurately!
        metrics_day_high = page.evaluate("""async () => {
            const times = [];
            for (let i = 0; i < 2; i++) {
                const t0 = performance.now();
                window.__WOK_P0__.renderOnce(0.033);
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
                times.push(performance.now() - t0);
            }
            const m = window.__WOK_P0__.getMetrics();
            const avgMs = Math.round((times.reduce((a,b)=>a+b,0)/times.length) * 10) / 10;
            return { ...m, avgFrameMs: avgMs, fps: Math.round((1000 / Math.max(1, avgMs)) * 10) / 10 };
        }""")
        print(f'Day High metrics: {metrics_day_high}', flush=True)

        def snap(filename, step_dt=0.05):
            page.evaluate(f'async () => {{ window.__WOK_P0__.renderOnce({step_dt}); await new Promise(r => requestAnimationFrame(r)); }}')
            out = os.path.join(SHOTS, filename)
            page.screenshot(path=out, type='jpeg', quality=90, animations='disabled', timeout=60000)
            print(f'Captured {filename}', flush=True)

        # 1. Day Overview (Live playable shift with clickable order / wok timing badges!)
        page.evaluate("() => { window.__WOK_P0__.setTimeMode('day'); window.__WOK_P0__.setPreset('overview'); window.__WOK_P0__.openDrawer(null); }")
        snap('01-day-overview.jpg')

        # Interactive Gameplay Loop Verification: take order -> hit golden wok-hei -> serve -> checkout!
        gameplay_check = page.evaluate("""() => {
            const before = window.__WOK_P0__.getHudState();
            // 1) Take order from Table 2 (David)
            const tookOrder = window.__WOK_P0__.handleAction({ kind: 'take_order', tableIndex: 2 });
            // 2) Step wok 0 into golden sweet spot (~0.70) and nail Wok-Hei!
            window.__WOK_P0__.stepSim(34, 0.05);
            const wokHit = window.__WOK_P0__.handleAction({ kind: 'wok_interact', wokIndex: 0 });
            // 3) Step Table 0 (Chloe) to finish eating -> checkout & collect cash!
            window.__WOK_P0__.stepSim(130, 0.05);
            const checkedOut = window.__WOK_P0__.handleAction({ kind: 'checkout', tableIndex: 0 });
            const after = window.__WOK_P0__.getHudState();
            return { tookOrder, wokHit, checkedOut, cashBefore: before.cash, cashAfter: after.cash, servedAfter: after.servedToday, passCount: after.passCount };
        }""")
        print(f'Gameplay verification: {gameplay_check}', flush=True)

        # 2. Night Overview (mid-shift with live pass badge & earned cash!)
        page.evaluate("() => { window.__WOK_P0__.setTimeMode('night'); window.__WOK_P0__.setPreset('overview'); }")
        snap('02-night-overview.jpg')

        # 3. Kitchen Close-up (Day — showing sculpted Chef Zhang + live wok timing bar!)
        page.evaluate("() => { window.__WOK_P0__.setTimeMode('day'); window.__WOK_P0__.setPreset('kitchen'); }")
        snap('03-kitchen-closeup.jpg')

        # 4. Dining Area Close-up — Diversified cast (Chloe skirt/beret, David blazer, Mei twin space-buns, Auntie Lin jade bun/Tang vest, Waiter Ming burgundy vest!)
        page.evaluate("() => { window.__WOK_P0__.setPreset('dining'); window.__WOK_P0__.triggerTaste('pineapple_mapo_tofu'); window.__WOK_P0__.stepSim(8, 0.05); }")
        snap('04-dining-closeup.jpg')

        # 4b. Dining Area Close-up — Starry-Eye Yum reaction!
        page.evaluate("() => { window.__WOK_P0__.stepSim(52, 0.05); }")
        snap('04b-dining-yum-reaction.jpg')

        # 5. Storefront Exterior (Day) — NYC Fusion Specials chalkboard + Marcus backward cap courier!
        page.evaluate("() => { window.__WOK_P0__.setPreset('storefront'); window.__WOK_P0__.setFunnyMenu(true); window.__WOK_P0__.stepSim(8, 0.05); }")
        snap('05-storefront-exterior.jpg')

        # 6. Upgraded Gourmet 3D Dishes in Recipe Lab (Cheese Fried Jiaozi + Pineapple Mapo + Ice-Cream Mantou!)
        page.evaluate("() => { window.__WOK_P0__.setPreset('overview'); window.__WOK_P0__.openDrawer('dishes'); window.__WOK_P0__.selectDish('cheese_fried_dumplings'); }")
        snap('06-dishes-cheese-jiaozi.jpg')

        page.evaluate("() => { window.__WOK_P0__.selectDish('pineapple_mapo_tofu'); }")
        snap('06b-dishes-pineapple-mapo.jpg')

        page.evaluate("() => { window.__WOK_P0__.selectDish('custom_bao_choco_steam'); }")
        snap('06c-dishes-icecream-mantou.jpg')

        # 7. Real Upgrade Shop Showcase (enable sandbox toggle & click upgrade buttons!)
        page.evaluate("() => { window.__WOK_P0__.openDrawer('customize'); window.__WOK_P0__.setPreset('overview'); }")
        page.click('#chk-sandbox')
        page.evaluate("() => { window.__WOK_P0__.applyUpgradeShowcase(); }")
        snap('07-expansion-upgraded.jpg')

        # 8. Active Menu & Night Shift View
        page.evaluate("() => { window.__WOK_P0__.setTimeMode('night'); window.__WOK_P0__.openDrawer('biz'); window.__WOK_P0__.setPreset('overview'); }")
        snap('08-biz-ui-night.jpg')
        metrics_upgraded = page.evaluate('() => window.__WOK_P0__.getMetrics()')

        # 9. Test Mobile Landscape viewport (844x390, ?q=low&manual=1)
        m_ctx = browser.new_context(
            viewport={'width': 844, 'height': 390},
            device_scale_factor=2,
            has_touch=True,
            is_mobile=True,
        )
        m_page = m_ctx.new_page()
        m_page.goto(f'{url}?q=low&manual=1', wait_until='domcontentloaded')
        m_page.wait_for_function(
            "() => window.__WOK_P0__ && document.getElementById('loading-overlay').classList.contains('done')",
            timeout=25000,
        )
        m_page.wait_for_timeout(300)
        metrics_mobile = m_page.evaluate("""async () => {
            const t0 = performance.now();
            window.__WOK_P0__.renderOnce(0.033);
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            const avgMs = Math.round((performance.now() - t0) * 10) / 10;
            const m = window.__WOK_P0__.getMetrics();
            return { ...m, avgFrameMs: avgMs, fps: Math.round((1000 / Math.max(1, avgMs)) * 10) / 10 };
        }""")
        m_page.screenshot(path=os.path.join(SHOTS, '09-mobile-landscape.jpg'), type='jpeg', quality=88, animations='disabled', timeout=60000)
        print('Captured 09-mobile-landscape.jpg', flush=True)
        m_ctx.close()

        browser.close()

    srv.shutdown()

    # Ignore font CDN failure if offline
    real_failed = [r for r in failed_reqs if 'fonts.googleapis.com' not in r and 'fonts.gstatic.com' not in r]
    report = {
        'errors': errors,
        'failedRequests': real_failed,
        'metricsDayHigh': metrics_day_high,
        'metricsUpgraded': metrics_upgraded,
        'metricsMobileLow': metrics_mobile,
    }
    with open(os.path.join(SHOTS, 'metrics.json'), 'w') as f:
        json.dump(report, f, indent=2)
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    run()
