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

        # 1. Day Overview (Live playable shift with Kitchen Assembly Bar, Sink, Table 3 order & Market chip!)
        page.evaluate("() => { window.__WOK_P0__.setTimeMode('day'); window.__WOK_P0__.setPreset('overview'); window.__WOK_P0__.openDrawer(null); }")
        snap('01-day-overview.jpg')

        # Deep Interactive Gameplay Loop Verification:
        # Twist toggle-on & toggle-off (2-item vs 3-item recipes!) + pour_tea -> take_order -> cookAssembledDish -> golden wok_interact -> serve_pass -> checkout -> wash_sink!
        page.click('#kb-twist button[data-val="pineapple"]')
        twist_after_add = page.evaluate("() => window.__WOK_P0__.getAssemblyState().twist")
        page.click('#kb-twist button[data-val="pineapple"]')
        twist_after_cancel = page.evaluate("() => window.__WOK_P0__.getAssemblyState().twist")
        page.click('#kb-twist button[data-val="cheese"]')
        page.click('#kb-preview .kb-twist-clear')
        twist_after_chip_clear = page.evaluate("() => window.__WOK_P0__.getAssemblyState().twist")

        gameplay_check = page.evaluate("""() => {
            const before = window.__WOK_P0__.getHudState();
            const proteinBefore = before.stock.protein;
            // 1) Pour hot Oolong tea for Table 3 (Mei) -> places 3D celadon teapot + tea steam!
            const pouredTea = window.__WOK_P0__.handleAction({ kind: 'pour_tea', tableIndex: 3 });
            // 2) Take order from Table 3 (Mei) -> adds 2nd pending ticket
            const tookOrder = window.__WOK_P0__.handleAction({ kind: 'take_order', tableIndex: 3 });
            const afterOrder = window.__WOK_P0__.getHudState();
            // 3) Assemble & fire matching 2-item dish [kung_pao + wok] for Table 2's starter ticket!
            const tkt0 = before.pendingTickets[0];
            const cookRes = window.__WOK_P0__.cookAssembledDish(tkt0 ? tkt0.id : null, 'kung_pao', 'classic', 'wok');
            // 4) Step wok 0 into golden sweet spot (~0.72) and nail Wok-Hei!
            window.__WOK_P0__.stepSim(60, 0.05);
            const wokHit = window.__WOK_P0__.handleAction({ kind: 'wok_interact', wokIndex: 0 });
            const afterWok = window.__WOK_P0__.getHudState();
            // 5) Serve dish from pass!
            const bubbles = window.__WOK_P0__.getBubbleSnapshot();
            const passBubble = bubbles.find(b => b.action && b.action.kind === 'serve_pass');
            const servedPass = passBubble ? window.__WOK_P0__.handleAction(passBubble.action) : false;
            // 6) Step Table 0 (Chloe) to finish eating -> checkout & collect cash + dirty plate!
            window.__WOK_P0__.stepSim(110, 0.05);
            const checkedOut = window.__WOK_P0__.handleAction({ kind: 'checkout', tableIndex: 0 });
            const beforeWash = window.__WOK_P0__.getHudState();
            // 7) Wash dirty plates at 3D Double-Basin Sink (Chef Zhang physically runs to Sink + faucet stream!)
            const chefBeforeWash = window.__WOK_P0__.getChefDebug();
            const washed = window.__WOK_P0__.handleAction({ kind: 'wash_sink' });
            window.__WOK_P0__.stepSim(18, 0.05);
            const chefDuringWash = window.__WOK_P0__.getChefDebug();
            const afterWash = window.__WOK_P0__.getHudState();
            const finalState = window.__WOK_P0__.getHudState();
            return {
                pouredTea,
                tookOrder,
                ticketsAfterTake: afterOrder.pendingTickets.length,
                cookRes,
                proteinBefore,
                proteinAfterCook: afterWok.stock.protein,
                wokHit,
                wokHeiToday: finalState.wokHeiToday,
                servedPass,
                checkedOut,
                dirtyBeforeWash: beforeWash.dirtyPlates,
                washed,
                chefBeforeWash,
                chefDuringWash,
                cleanBeforeWash: beforeWash.cleanPlates,
                cleanAfterWash: afterWash.cleanPlates,
                cashBefore: before.cash,
                cashAfter: finalState.cash,
                servedToday: finalState.servedToday,
            };
        }""")
        gameplay_check['twistToggleCheck'] = {
            'afterAdd': twist_after_add,
            'afterSecondClick': twist_after_cancel,
            'afterPreviewClearChip': twist_after_chip_clear,
        }
        print(f'Gameplay verification: {json.dumps(gameplay_check, ensure_ascii=False)}', flush=True)

        # 2. Night Overview (mid-shift with live Kitchen Assembly Bar, 3D teapot & earned cash!)
        page.evaluate("() => { window.__WOK_P0__.setTimeMode('night'); window.__WOK_P0__.setPreset('overview'); }")
        snap('02-night-overview.jpg')

        # 3. Kitchen Close-up (Day — live wok food tossing + Chef Zhang + running faucet suds!)
        page.evaluate("""() => {
            window.__WOK_P0__.setTimeMode('day');
            window.__WOK_P0__.setPreset('kitchen');
            const st = window.__WOK_P0__.getHudState();
            if (st.pendingTickets.length > 0) {
                const t = st.pendingTickets[0];
                window.__WOK_P0__.cookAssembledDish(t.id, t.recipe.base, t.recipe.twist, t.recipe.method);
                window.__WOK_P0__.stepSim(22, 0.05);
            }
        }""")
        snap('03-kitchen-closeup.jpg')

        # 4. Dining Area Close-up — Refined 1:5.5 figurines + Shock reaction!
        page.evaluate("() => { window.__WOK_P0__.setPreset('dining'); window.__WOK_P0__.triggerTaste('pineapple_mapo_tofu'); window.__WOK_P0__.stepSim(8, 0.05); }")
        snap('04-dining-closeup.jpg')

        # 4b. Dining Area Close-up — Yum reaction!
        page.evaluate("() => { window.__WOK_P0__.stepSim(52, 0.05); }")
        snap('04b-dining-yum-reaction.jpg')

        # 5. Storefront Exterior (Day) — NYC Fusion Specials chalkboard + Marcus courier!
        page.evaluate("() => { window.__WOK_P0__.setPreset('storefront'); window.__WOK_P0__.setFunnyMenu(true); window.__WOK_P0__.stepSim(8, 0.05); }")
        snap('05-storefront-exterior.jpg')

        # 6. Upgraded Gourmet 3D Dishes in Recipe Lab
        page.evaluate("() => { window.__WOK_P0__.setPreset('overview'); window.__WOK_P0__.openDrawer('dishes'); window.__WOK_P0__.selectDish('cheese_fried_dumplings'); }")
        snap('06-dishes-cheese-jiaozi.jpg')

        page.evaluate("() => { window.__WOK_P0__.selectDish('pineapple_mapo_tofu'); }")
        snap('06b-dishes-pineapple-mapo.jpg')

        page.evaluate("() => { window.__WOK_P0__.selectDish('custom_bao_choco_steam'); }")
        snap('06c-dishes-icecream-mantou.jpg')

        # 7. Real Upgrade Shop Showcase (Linen table runners & candles, 3D Dishwasher, 3D Tea Station, live Sous-Chef Xiao-Bao!)
        page.evaluate("() => { window.__WOK_P0__.openDrawer('customize'); window.__WOK_P0__.setPreset('overview'); }")
        page.click('#chk-sandbox')
        page.evaluate("() => { window.__WOK_P0__.applyUpgradeShowcase(); window.__WOK_P0__.stepSim(14, 0.05); }")
        chef_after_upgrade = page.evaluate("() => window.__WOK_P0__.getChefDebug()")
        print(f'Upgrade showcase chef/sous check: {chef_after_upgrade}', flush=True)
        snap('07-expansion-upgraded.jpg')

        # 8. Active Menu & Night Shift View
        page.evaluate("() => { window.__WOK_P0__.setTimeMode('night'); window.__WOK_P0__.openDrawer('biz'); window.__WOK_P0__.setPreset('overview'); }")
        snap('08-biz-ui-night.jpg')
        metrics_upgraded = page.evaluate('() => window.__WOK_P0__.getMetrics()')

        # 8b. Pre-Shift NYC Market Brief & Fresh Stocking Modal
        page.evaluate("() => { window.__WOK_P0__.openDrawer(null); window.__WOK_P0__.setTimeMode('day'); window.__WOK_P0__.openPrepModal(); }")
        snap('08b-prep-modal.jpg')
        page.evaluate("() => { window.__WOK_P0__.closePrepModal(); }")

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
        'gameplayCheck': gameplay_check,
        'metricsDayHigh': metrics_day_high,
        'metricsUpgraded': metrics_upgraded,
        'metricsMobileLow': metrics_mobile,
    }
    with open(os.path.join(SHOTS, 'metrics.json'), 'w') as f:
        json.dump(report, f, indent=2)
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    run()
