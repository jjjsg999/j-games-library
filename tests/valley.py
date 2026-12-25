# One group link, one Happy Valley race. Run three servers first: in home-mahjong `npx wrangler dev --port 8787`, in happy-valley `npm run build` and
# `npx wrangler dev --port 8788 --var HV_TEST:1`, here `npx wrangler dev --port 8790`. What happens inside the race is tested in Happy Valley's own repository.
import os, sys
from playwright.sync_api import sync_playwright
LIB, MJ, HV, LIVE = 'http://127.0.0.1:8790', 'http://127.0.0.1:8787', 'http://127.0.0.1:8788', 'https://happy-valley.jjjsg999.workers.dev'
OUT = os.environ.get('OUT', '/tmp'); NAMES = ['阿何', '芳姨', '阿傑', '波叔']; errs = []; ok = lambda what, cond: (print(('ok   ' if cond else 'FAIL ') + what, flush=True), errs.append(what) if not cond else None)
CARD = '#games li:nth-child(2) '
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    def phone(w=390, h=760, touch=True):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); c.add_init_script("try { localStorage.setItem('hv-lang', 'en') } catch {}"); pg = c.new_page(); pg.set_default_timeout(90000); pg.on('pageerror', lambda e: errs.append(str(e)) or print('PAGE ERROR', e)); return pg
    def into(pg, which='h2 a', small=True): # tap the card, but on the local server
        href = pg.get_attribute(CARD + which, 'href'); assert href.startswith(LIVE + '/#g.'), href; pg.goto('about:blank'); pg.set_viewport_size({'width': 240, 'height': 420}) if small else None; pg.goto(HV + '/?test=1' + href[len(LIVE) + 1:]); return href
    st = lambda pg: pg.evaluate('__hv.state()'); lobby = lambda pg, n: pg.wait_for_function(f"window.__hv && __hv.state().screen === 'lobby' && __hv.state().riders.length === {n}")
    said = lambda pg, text: pg.wait_for_function(f"document.querySelector('{CARD}.there').textContent.includes('{text}')"); card = lambda pg: pg.text_content(CARD + '.there'); play = lambda pg: pg.inner_text(CARD + '.play')

    q = phone(1280, 800, False); q.goto(LIB); q.wait_for_timeout(700); ok('public page: the ordinary link, and no big screen', q.get_attribute(CARD + 'h2 a', 'href') == LIVE and q.is_hidden(CARD + '.tv'))
    q.goto(MJ); key = q.evaluate("n => fetch('/api/family', { method: 'POST', body: JSON.stringify({ names: n }) }).then(r => r.json())", NAMES)['key']; link = f'{LIB}/#g.{key}'; q.context.close()
    a = phone(); a.goto(link); a.tap('#people button:text-is("阿何")'); a.wait_for_selector('#me:not([hidden])'); ok('on a phone the card has no big-screen button', a.is_hidden(CARD + '.tv') and play(a) == 'Play'); href = into(a); lobby(a, 1); ok('one tap: straight into the race with the right name', [r['name'] for r in st(a)['riders']] == ['阿何'] and '.1.' in href)
    c = phone(); c.goto(link); c.tap('#people button:text-is("芳姨")'); said(c, 'Waiting to race'); ok('the next person sees: ' + card(c), card(c) == 'Waiting to race: 阿何' and play(c) == 'Join'); c.wait_for_timeout(300); c.locator(CARD).screenshot(path=OUT + '/v1_card.png'); into(c); lobby(c, 2); ok('and joins the same race', st(c)['code'] == st(a)['code'])
    d = phone(); d.goto(link); d.wait_for_selector('#people button'); d.fill('#name', '表哥 & Co'); d.tap('#typed button'); d.wait_for_selector('#me:not([hidden])'); into(d); lobby(d, 3); ok('someone new types a name, odd letters included: ' + st(d)['riders'][2]['name'], st(d)['riders'][2]['name'] == '表哥 & Co'); d.tap('#back'); d.wait_for_function("__hv.state().screen === 'home'"); ok('and finds the way back to the library on the front page', d.get_attribute('#library', 'href').endswith('#g.' + key)); d.context.close()
    t = phone(1280, 800, False); t.goto(link); t.click('#people button:text-is("波叔")'); t.wait_for_selector(CARD + '.tv:not([hidden])'); t.wait_for_timeout(400); t.screenshot(path=OUT + '/v2_computer.png'); ok('a person’s computer is offered the big screen', t.is_visible(CARD + '.tv')); same = t.get_attribute(CARD + '.tv', 'href')
    t.click('#me'); t.click('#isScreen'); said(t, 'Waiting to race'); ok('marked as the big screen, it sees: ' + card(t), card(t) == 'Waiting to race: 阿何, 芳姨' and play(t) == 'Open' and t.get_attribute(CARD + 'h2 a', 'href') == same)
    for w, h in [(1366, 650), (960, 540), (1280, 800)]: t.set_viewport_size({'width': w, 'height': h}); t.wait_for_timeout(200); t.screenshot(path=f'{OUT}/v4_{w}.png'); ok(f'and everything still fits on {w} x {h}', t.evaluate('document.documentElement.scrollHeight <= innerHeight'))
    into(t, small=False); t.wait_for_function("window.__hv && __hv.screen()?.at === 'wait' && __hv.screen().lobby.riders.length === 2"); ok('which shows the same race and takes no place in it', len(st(a)['riders']) == 2); t.context.close()
    f = phone(); f.goto(link); f.tap('#people button:text-is("阿傑")'); f.wait_for_selector('#me:not([hidden])')
    for z in (a, c): z.wait_for_selector('#ready'); z.evaluate("document.querySelector('#ready').click()")
    host = a if next(r for r in st(a)['riders'] if r['host'])['name'] == '阿何' else c; host.wait_for_function("(b => b && !b.disabled)(document.querySelector('#start'))"); host.evaluate("document.querySelector('#start').click()")
    said(f, 'Racing now'); ok('others see: ' + card(f), play(f) == 'Join'); c.goto('about:blank'); c.set_viewport_size({'width': 390, 'height': 760}); c.goto(link); c.wait_for_function(f"document.querySelector('{CARD}.play').textContent === 'Return'"); ok('leaving in mid-race: ' + card(c), 'Your horse is still in it' in card(c)); c.wait_for_timeout(300); c.locator(CARD).screenshot(path=OUT + '/v3_return.png')
    into(c); c.wait_for_function("window.__hv && ['race', 'replay', 'photo', 'result'].includes(__hv.state().screen)"); ok('and back on the same horse', st(c)['roster'][st(c)['index']]['name'] == '芳姨'); f.context.close()
    print('problems:', errs or 'none'); sys.exit(bool(errs))
