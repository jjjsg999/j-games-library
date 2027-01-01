# Four phones, one group link, one mahjong table. Run both servers first: in home-mahjong `npx wrangler dev --port 8787`, here `npx wrangler dev --port 8790`.
import os, sys
from playwright.sync_api import sync_playwright
LIB, MJ, LIVE = 'http://127.0.0.1:8790', 'http://127.0.0.1:8787', 'https://home-mahjong.jjjsg999.workers.dev'
OUT = os.environ.get('OUT', '/tmp'); NAMES = ['阿何', '芳姨', '阿傑', '波叔']; errs = []; ok = lambda what, cond: (print(('ok   ' if cond else 'FAIL ') + what), errs.append(what) if not cond else None)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    def phone(w=390, h=760):
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, is_mobile=True); pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)) or print('PAGE ERROR', e)); return pg
    def into(pg): # tap the mahjong card, but on the local server
        href = pg.get_attribute('#games li:nth-child(2) h2 a', 'href'); assert href.startswith(LIVE + '/#g.'), href; pg.goto('about:blank'); pg.goto(MJ + '/?test=1' + href[len(LIVE) + 1:]); return href
    card = lambda pg: pg.text_content('#games li:nth-child(2) .there'); play = lambda pg: pg.inner_text('#games li:nth-child(2) .play')

    # the public page is as before, and stays away from the server
    q = phone(); calls = []; q.on('request', lambda r: '/api/' in r.url and calls.append(r.url)); q.goto(LIB); q.wait_for_timeout(700)
    ok('public page: six games and the e-cards, no question, no server calls', q.locator('#games li').count() == 7 and q.is_visible('#games') and q.is_hidden('#who') and not calls and q.get_attribute('#games li:nth-child(2) h2 a', 'href') == LIVE)
    q.goto('about:blank'); q.goto(LIB + '/#g.zzzzzzzzzzzz'); q.wait_for_selector('#says:not([hidden])'); q.wait_for_function("document.querySelector('#says').textContent.includes('no longer works')"); ok('a wrong link says so and still shows the games', q.is_visible('#games') and '#' not in q.url)

    # the family list mahjong already has
    q.goto(MJ); key = q.evaluate("n => fetch('/api/family', { method: 'POST', body: JSON.stringify({ names: n }) }).then(r => r.json())", NAMES)['key']; link = f'{LIB}/#g.{key}'
    a = phone(); a.goto(link); a.wait_for_selector('#people button'); ok('the link asks who you are, with the four names', a.locator('#people button').all_inner_texts() == NAMES and a.is_hidden('#games')); a.screenshot(path=OUT + '/1_who.png')
    a.tap('#people button:text-is("阿何")'); a.wait_for_selector('#me:not([hidden])'); ok('then shows the games', a.is_visible('#games') and play(a) == 'Play' and card(a) == '' and a.is_hidden('#games li:nth-child(2) .there')); a.wait_for_timeout(300); a.screenshot(path=OUT + '/2_games.png', full_page=True)
    href = into(a); a.wait_for_selector('.lob'); ok('one tap opens the group table: no code, no name to type', a.evaluate('__t.R.seats.filter(Boolean).length') == 1 and a.evaluate('__t.R.seats[__t.R.me].name') == '阿何' and href.endswith('.1')); a.wait_for_timeout(300); a.screenshot(path=OUT + '/3_table.png')

    c = phone(); c.goto(link); c.tap('#people button:text-is("芳姨")'); c.wait_for_function("document.querySelector('#games li:nth-child(2) .there').textContent.includes('At the table')"); ok('the next person sees who is there: ' + card(c), card(c) == 'At the table: 阿何' and play(c) == 'Join'); c.wait_for_timeout(300); c.screenshot(path=OUT + '/4_join.png')
    into(c); c.wait_for_selector('.lob'); a.wait_for_function('__t.R.seats.filter(Boolean).length === 2'); ok('and joins the same table', True)
    d = phone(); d.goto(link); d.wait_for_selector('#people button'); d.fill('#name', '表哥'); d.tap('#typed button'); d.wait_for_selector('#me:not([hidden])'); href = into(d); d.wait_for_selector('.lob'); a.wait_for_function('__t.R.seats.filter(Boolean).length === 3'); ok('someone new types a name and is in: ' + d.evaluate('__t.R.seats[__t.R.me].name'), href.endswith('.5') and d.evaluate('__t.R.seats[__t.R.me].name') == '表哥')
    e = phone(); e.goto(link); e.wait_for_selector('#people button'); ok('the new name is on the list for everyone', e.locator('#people button').all_inner_texts() == NAMES + ['表哥']); e.tap('#people button:text-is("波叔")'); e.wait_for_selector('#me:not([hidden])'); e.wait_for_timeout(600); print('     card:', card(e)); e.screenshot(path=OUT + '/5_three.png'); into(e); e.wait_for_selector('.lob')
    four = [a, c, d, e]; a.wait_for_function('__t.R.seats.every(s => s && s.here)'); a.tap('.big'); [z.wait_for_function("__t.R.phase === 'play'") for z in four]; ok('four phones from one link start a match', len({z.evaluate('__t.R.v.left') for z in four}) == 1)

    f = phone(); f.goto(link); f.tap('#people button:text-is("阿傑")'); f.wait_for_function("document.querySelector('#games li:nth-child(2) .there').textContent.includes('Playing')"); ok('a fifth person sees: ' + card(f), play(f) == 'Open'); f.screenshot(path=OUT + '/6_full.png'); into(f); f.wait_for_function("document.querySelector('#said').textContent.includes('坐滿')"); ok('and is told the table is full', f.is_visible('#joinLink') and f.is_visible('#openB')); f.wait_for_timeout(200); f.screenshot(path=OUT + '/7_full_mj.png')
    hand = c.evaluate('JSON.stringify(__t.R.v.seats[__t.R.me].hand)'); c.reload(); c.wait_for_function("window.__t && __t.R && __t.R.phase === 'play'"); ok('a reload returns to the same tiles', c.evaluate('JSON.stringify(__t.R.v.seats[__t.R.me].hand)') == hand)
    c.goto('about:blank'); a.wait_for_function('__t.R.paused', timeout=12000); c.goto(link); c.wait_for_function("document.querySelector('#games li:nth-child(2) .play').textContent === 'Return'"); ok('leaving mid-match: the library offers the way back: ' + card(c), True); c.wait_for_timeout(300); c.screenshot(path=OUT + '/8_return.png'); into(c); c.wait_for_function("window.__t && __t.R && __t.R.phase === 'play'"); ok('and the same tiles are waiting', c.evaluate('JSON.stringify(__t.R.v.seats[__t.R.me].hand)') == hand)
    g = phone(); g.goto('about:blank'); g.goto(MJ + '/?test=1' + href[len(LIVE) + 1:].replace('.5', '.2')); g.wait_for_selector('#said [data-a=moveHere]'); ok('the same name on a second device is asked before moving', True); g.tap('[data-a=moveHere]'); g.wait_for_function("window.__t.R && __t.R.phase === 'play'"); c.wait_for_function('!__t.R'); ok('moving takes the seat along', g.evaluate('JSON.stringify(__t.R.v.seats[__t.R.me].hand)') == hand)
    a.evaluate("document.querySelector('#gear').click()"); a.evaluate("document.querySelector('[data-a=endGame]').click()"); a.wait_for_timeout(150); a.evaluate("document.querySelector('[data-a=endGame]').click()"); a.wait_for_selector('.fin')
    [z.context.close() for z in (a, d, e, g)]; f.wait_for_timeout(2500); f.tap('#joinLink'); f.wait_for_selector('.lob', timeout=9000); ok('after the scores, the next person finds a fresh table', f.evaluate('__t.R.seats.filter(Boolean).length') == 1)

    # the ordinary way still works
    x = phone(); x.goto(MJ + '/?test=1'); x.fill('#name', '客人'); x.tap('[data-a=open]'); x.wait_for_selector('.lob'); code = x.evaluate('__t.R.code'); y = phone(); y.goto(MJ + '/?test=1#' + code); y.fill('#name', '客二'); y.tap('#joinLink'); y.wait_for_selector('.lob'); ok('tables with a four-letter code work as before', len(code) == 4 and y.evaluate('__t.R.code') == code and not x.evaluate('__t.R.rec'))
    m = f.evaluate("k => fetch('/api/family/matches', { headers: { 'X-Family': k } }).then(r => r.json())", key)['matches']; ok('the match is in the family record, under the right people', len(m) == 1 and sorted(s['m'] for s in m[0]['seats']) == [1, 2, 4, 5])
    print('problems:', errs or 'none'); sys.exit(bool(errs))
