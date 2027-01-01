# E-cards: the same plain link for everybody, first on the page. No game is needed or opened.
# Run one server first: `npx wrangler dev --port 8790 --var ADMIN:<the SHA-256 of OWNER below>` (another port: LIB=http://127.0.0.1:<port>).
import os, sys
from playwright.sync_api import sync_playwright
LIB, OWNER, OUT = os.environ.get('LIB', 'http://127.0.0.1:8790'), 'only4tests' + 'x' * 16, os.environ.get('OUT', '/tmp')
GAMES = ['何家雀王大賽', 'Happy Valley', 'Island Resort', 'Legends Abroad', 'Tanks at Teatime', 'Pit Lane']; MAKE = ['E-cards', 'https://virtual-e-cards.jjjsg999.workers.dev/create/', 'Open']; errs = []
def ok(what, cond): print(('ok   ' if cond else 'FAIL ') + what, flush=True); cond or errs.append(what)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    def page(w=390, h=780, touch=True):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); c.route(lambda u: not u.startswith(LIB), lambda r: r.abort()); pg = c.new_page(); pg.set_default_timeout(15000); pg.on('pageerror', lambda e: ok('page error ' + str(e), False)); return pg
    shown = lambda pg: pg.evaluate("[...document.querySelectorAll('#games > li')].filter(l => l.offsetHeight).map(l => [l.querySelector('h2 a').textContent, l.querySelector('h2 a').href, l.querySelector('.play').textContent])")
    def right(pg): s = shown(pg); return s and s[0] == MAKE and [t[0] for t in s[1:]] == GAMES and pg.evaluate("document.documentElement.scrollWidth <= innerWidth && document.querySelector('#games img').naturalWidth === 1200")

    def press(pg): q = pg.locator('#games li:first-child .play').bounding_box(); pg.touchscreen.tap(q['x'] + q['width'] / 2, q['y'] + q['height'] / 2) # where a thumb goes: the whole card is the link

    x = page(); asked = []; x.on('request', lambda r: '/api/' in r.url and asked.append(r.url)); x.goto(LIB); x.wait_for_timeout(700); ok('the public page has E-cards first, then the games', right(x)); ok('and still asks the server nothing', not asked); x.screenshot(path=OUT + '/public.png', full_page=True)
    gone = []; x.route('https://virtual-e-cards.jjjsg999.workers.dev/**', lambda r: (gone.append((r.request.url, r.request.headers.get('referer', ''))), r.fulfill(body='card page'))[1]); press(x); x.wait_for_timeout(500); ok('a tap anywhere on it opens the card page', [g[0] for g in gone] == [MAKE[1]])
    key = x.request.post(LIB + '/api/groups', headers={'X-Admin': OWNER, 'Origin': LIB}, data={'do': 'create', 'name': 'Home', 'open': False, 'names': ['阿何', '芳姨']}).json()['key']
    a = page(); a.goto(f'{LIB}/#g.{key}'); a.wait_for_selector('#who:not([hidden])'); ok('a group is asked for a name first', shown(a) == []); a.tap('#people button:text-is("阿何")'); a.wait_for_selector('#me:not([hidden])'); a.wait_for_timeout(500); ok('a group has the same card, with no name and no key in it', right(a)); ok('the names there are as they were', a.inner_text('#me span:nth-child(2)') == '阿何')
    a.route('https://virtual-e-cards.jjjsg999.workers.dev/**', lambda r: (gone.append((r.request.url, r.request.headers.get('referer', ''))), r.fulfill(body='card page'))[1]); press(a); a.wait_for_timeout(500); ok('the card page is told nothing about the group', len(gone) == 2 and not any(key in u + f for u, f in gone))
    d = page(1280, 800, False); d.goto(f'{LIB}/#g.{key}'); d.wait_for_selector('#who:not([hidden])'); d.click('#people button:text-is("芳姨")'); d.wait_for_selector('#me:not([hidden])'); d.wait_for_timeout(500); ok('a computer has it too', right(d)); d.screenshot(path=OUT + '/library-wide.png', full_page=True); d.click('#toScreen'); d.wait_for_timeout(300); ok('the big screen shows only its own games', [s[0] for s in shown(d)] == ['Happy Valley', 'Island Resort', 'Legends Abroad'])
    b.close()
print('all good' if not errs else f'{len(errs)} failed'); sys.exit(bool(errs))
