# One group link, one Legends Abroad room: the PC opens the big screen, the phones become controllers. Run three servers first: in home-mahjong
# `npx wrangler dev --port 8787`, in legends-abroad `npx wrangler dev --port 8789`, here `npx wrangler dev --port 8790`.
import os, re, sys
from playwright.sync_api import sync_playwright
LIB, MJ, LA, LIVE = 'http://127.0.0.1:8790', 'http://127.0.0.1:8787', 'http://127.0.0.1:8789', 'https://legends-abroad.jjjsg999.workers.dev'
OUT = os.environ.get('OUT', '/tmp'); NAMES = ['阿何', '芳姨', '阿傑', '波叔']; errs = []; ok = lambda what, cond: (print(('ok   ' if cond else 'FAIL ') + what, flush=True), errs.append(what) if not cond else None)
CARD = '#games li:nth-child(3) '
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    def page(w, h, touch):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); pg.set_default_timeout(30000); pg.on('pageerror', lambda e: errs.append(str(e)) or print('PAGE ERROR', e)); return pg
    phone, pc = (lambda: page(390, 760, True)), (lambda: page(1280, 800, False))
    def enter(pg, name): pg.goto(link); pg.wait_for_selector('#people button'); pg.click(f'#people button:text-is("{name}")'); pg.wait_for_selector('#me:not([hidden])'); pg.wait_for_function(f"document.querySelector('{CARD}h2 a').href.includes('#r.')")
    href = lambda pg: pg.get_attribute(CARD + 'h2 a', 'href')
    def into(pg): h = href(pg); assert h.startswith(LIVE + '/'), h; pg.goto('about:blank'); pg.goto(LA + h[len(LIVE):]); return h
    says = lambda pg, text, play: pg.wait_for_function(f"([t, q]) => document.querySelector('{CARD}.there').textContent === t && document.querySelector('{CARD}.play').textContent === q", arg=[text, play])

    q = pc(); calls = []; q.on('request', lambda r: '/api/' in r.url and calls.append(r.url)); q.goto(LIB); q.wait_for_timeout(700); ok('public page: the ordinary link, no server calls', href(q) == LIVE and not calls)
    q.goto(MJ); key = q.evaluate("n => fetch('/api/family', { method: 'POST', body: JSON.stringify({ names: n }) }).then(r => r.json())", NAMES)['key']; link = f'{LIB}/#g.{key}'; q.context.close()
    a = phone(); enter(a, '阿何'); says(a, '', 'Play'); h = href(a); room = re.fullmatch(re.escape(LIVE) + r'/pad#r\.([0-9a-f]{24})\.1\.(.+)', h); ok('on a phone the card leads to the controller, with the room and the name but never the key', bool(room) and key not in h); into(a)
    a.wait_for_function("document.querySelector('#s-title').textContent === 'Waiting for the big screen'"); ok('no big screen yet: the phone says what to do', a.is_visible('#s-other'))
    t = pc(); enter(t, '波叔'); says(t, 'Waiting for the big screen: 阿何', 'Play'); same = href(t); t.click('#me'); t.click('#isScreen'); says(t, 'Waiting for the big screen: 阿何', 'Open'); ok('marked as the big screen, a computer opens the same page', href(t) == same); ok('a computer sees who is waiting: ' + t.text_content(CARD + '.there'), True); t.wait_for_timeout(300); t.screenshot(path=OUT + '/l1_pc.png')
    h = into(t); ok('and opens the big screen of the same room', h == f'{LIVE}/screen#r.{room[1]}'); a.wait_for_function('__pad.st && __pad.st.seat === 0'); ok('the waiting phone has a place by itself', True)
    c = phone(); enter(c, '芳姨'); says(c, 'The big screen is on. Here now: 阿何', 'Join'); ok('the next person sees: ' + c.text_content(CARD + '.there'), True); c.wait_for_timeout(300); c.locator(CARD).screenshot(path=OUT + '/l2_phone.png'); into(c); c.wait_for_function('__pad.st && __pad.st.seat === 1'); ok('one tap, and has a place', True)
    c.wait_for_timeout(500); t.screenshot(path=OUT + '/l3_screen.png')
    g = phone(); g.goto(f'{LA}/pad#r.{room[1]}'); g.wait_for_function("__pad.st && document.querySelector('#s-go').textContent === 'Join'"); g.tap('#s-go'); g.wait_for_function('__pad.st.seat === 2'); ok('a guest with the QR code taps Join', True); d = pc(); enter(d, '阿傑'); says(d, 'The big screen is on. Here now: 阿何, 芳姨, Guest', 'Open'); ok('a second computer sees: ' + d.text_content(CARD + '.there'), True)
    kept = g.evaluate("JSON.stringify([location.href, { ...localStorage }, { ...sessionStorage }])"); ok('nothing on the guest’s phone holds the group’s key or names', key not in kept and not any(n in kept for n in NAMES))
    [z.context.close() for z in (a, c, g, t)]; says(d, '', 'Play'); ok('everyone gone: the card is empty again', True)
    print('problems:', errs or 'none'); sys.exit(bool(errs))
