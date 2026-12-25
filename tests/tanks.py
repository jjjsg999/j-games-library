# One group link, one Tanks at Teatime room. Run three servers first: in home-mahjong `npx wrangler dev --port 8787`, in tanks-at-teatime
# `npx wrangler dev --port 8786`, here `npx wrangler dev --port 8790`.
import os, re, sys
from playwright.sync_api import sync_playwright
LIB, MJ, TK, LIVE = 'http://127.0.0.1:8790', 'http://127.0.0.1:8787', 'http://127.0.0.1:8786', 'https://tanks-at-teatime.jjjsg999.workers.dev'
OUT = os.environ.get('OUT', '/tmp'); NAMES = ['阿何', '芳姨', '阿傑', '波叔']; errs = []; ok = lambda what, cond: (print(('ok   ' if cond else 'FAIL ') + what, flush=True), errs.append(what) if not cond else None)
CARD = '#games li:nth-child(4) '
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    def phone(): c = b.new_context(viewport={'width': 390, 'height': 760}, has_touch=True, is_mobile=True); pg = c.new_page(); pg.set_default_timeout(30000); pg.on('pageerror', lambda e: errs.append(str(e)) or print('PAGE ERROR', e)); return pg
    href = lambda pg: pg.get_attribute(CARD + 'h2 a', 'href')
    def enter(pg, name): pg.goto(link); pg.wait_for_selector('#people button'); pg.click(f'#people button:text-is("{name}")'); pg.wait_for_function(f"document.querySelector('{CARD}h2 a').href.includes('#r.')")
    def into(pg): h = href(pg); assert h.startswith(LIVE + '/#r.'), h; pg.goto('about:blank'); pg.goto(TK + h[len(LIVE):]); return h
    says = lambda pg, text, play: pg.wait_for_function(f"([t, q]) => document.querySelector('{CARD}.there').textContent === t && document.querySelector('{CARD}.play').textContent === q", arg=[text, play])
    people = lambda pg: pg.locator('#room .people li b').all_inner_texts(); inside = lambda pg, n: pg.wait_for_function(f"[...document.querySelectorAll('#room .people li b')].filter(e => e.textContent && !/^(CPU|Empty)/.test(e.textContent)).length >= {n}")

    q = phone(); q.goto(LIB); q.wait_for_timeout(500); ok('public page: the ordinary link', href(q) == LIVE)
    q.goto(MJ); key = q.evaluate("n => fetch('/api/family', { method: 'POST', body: JSON.stringify({ names: n }) }).then(r => r.json())", NAMES)['key']; link = f'{LIB}/#g.{key}'; q.context.close()
    a = phone(); enter(a, '阿何'); says(a, '', 'Play'); h = href(a); room = re.fullmatch(re.escape(LIVE) + r'/#r\.([0-9a-f]{24})\.1\.(.+)', h); ok('the card leads to the group’s room, with the name but never the key', bool(room) and key not in h); into(a); inside(a, 1); ok('one tap: in the room, with no code and no name to type', '阿何' in people(a) and a.locator('#codeNow').count() == 0)
    c = phone(); enter(c, '芳姨'); says(c, 'In the room: 阿何', 'Join'); ok('the next person sees: ' + c.text_content(CARD + '.there'), True); c.wait_for_timeout(200); c.locator(CARD).screenshot(path=OUT + '/t1_card.png'); into(c); inside(c, 2); inside(a, 2); ok('and joins the same room', set(people(a)[:2]) == {'阿何', '芳姨'}); a.wait_for_timeout(300); a.screenshot(path=OUT + '/t2_room.png')
    g = phone(); g.goto(f'{TK}/#r.{room[1]}'); g.wait_for_selector('#name'); g.fill('#name', 'Guest'); g.press('#name', 'Enter'); inside(g, 3); kept = g.evaluate("JSON.stringify([location.href, { ...localStorage }, { ...sessionStorage }])"); ok('a guest types a name and joins, and never has the key', key not in kept)
    [z.tap('#ready') for z in (c, g)]; a.tap('#start'); d = phone(); enter(d, '阿傑'); d.wait_for_function(f"document.querySelector('{CARD}.there').textContent.startsWith('Battling now')"); ok('others see: ' + d.text_content(CARD + '.there'), d.text_content(CARD + '.there') == 'Battling now: 阿何, 芳姨, Guest')
    c.goto('about:blank'); c.goto(link); c.wait_for_function(f"document.querySelector('{CARD}.play').textContent === 'Return'"); ok('leaving mid-battle: ' + c.text_content(CARD + '.there'), 'Your tank is still in it' in c.text_content(CARD + '.there')); into(c); c.wait_for_function("document.querySelector('#room')?.hidden !== false"); d.wait_for_function(f"document.querySelector('{CARD}.there').textContent.includes('芳姨')"); ok('and back in the same battle', True)
    [z.context.close() for z in (a, c, g)]; d.wait_for_function(f"document.querySelector('{CARD}.there').hidden", timeout=60000); ok('everyone gone: the card is empty again', d.inner_text(CARD + '.play') == 'Play')
    print('problems:', errs or 'none'); sys.exit(bool(errs))
