# 記帳簿: a card that only certain groups see. No game is needed or opened.
# Run one server first: `npx wrangler dev --port 8790 --var ADMIN:<the SHA-256 of OWNER below>` (another port: LIB=http://127.0.0.1:<port>).
import hashlib, os, re, sys
from playwright.sync_api import sync_playwright
LIB, OWNER, OUT = os.environ.get('LIB', 'http://127.0.0.1:8790'), 'only4tests' + 'x' * 16, os.environ.get('OUT', '/tmp'); SITE = 'https://home-mahjong.jjjsg999.workers.dev/ledger/'; errs = []
PLAIN = ['E-cards', '何家雀王大賽', 'Happy Valley', 'Island Resort', 'Legends Abroad', 'Tanks at Teatime', 'Pit Lane']; WITH = PLAIN[:2] + ['記帳簿'] + PLAIN[2:]
def ok(what, cond): print(('ok   ' if cond else 'FAIL ') + what, flush=True); cond or errs.append(what)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox']); marks = []
    # the real list names a real group; here it names the test's own
    def page(w=390, h=780, touch=True):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); c.route(lambda u: not u.startswith(LIB), lambda r: r.abort()); pg = c.new_page(); pg.set_default_timeout(15000); pg.on('pageerror', lambda e: ok('page error ' + str(e), False))
        def games(r): a = r.fetch(); r.fulfill(response=a, body=re.sub(r'onlyFor: \[[^\]]*\]', 'onlyFor: ' + str(marks), a.text()))
        pg.route('**/games.js', games); return pg
    shown = lambda pg: pg.evaluate("[...document.querySelectorAll('#games > li')].map(l => l.querySelector('h2 a').textContent)"); card = lambda pg, what: pg.evaluate("what => { const l = [...document.querySelectorAll('#games > li')].find(l => l.querySelector('h2 a').textContent === '記帳簿'); return what === 'href' ? l.querySelector('h2 a').href : what === 'play' ? l.querySelector('.play').textContent : l.innerText; }", what)
    x = page(); make = lambda name: x.request.post(LIB + '/api/groups', headers={'X-Admin': OWNER, 'Origin': LIB}, data={'do': 'create', 'name': name, 'open': False, 'names': ['阿何', '芳姨']}).json()['key']
    home, other = make('Home'), make('Others'); marks.append(hashlib.sha256(f'j-games-library card room {home}'.encode()).hexdigest()[:3])
    asked = []; x.on('request', lambda r: '/api/' in r.url and asked.append(r.url)); x.goto(LIB); x.wait_for_timeout(600); ok('the public page does not have it', shown(x) == PLAIN and not asked); ok('nor its words', '記帳簿' not in x.inner_text('body'))
    def enter(pg, key, who='阿何'): pg.goto('about:blank'); pg.goto(f'{LIB}/#g.{key}'); pg.wait_for_selector('#who:not([hidden])'); pg.click(f'#people button:text-is("{who}")'); pg.wait_for_selector('#me:not([hidden])'); pg.wait_for_timeout(500)
    a = page(); enter(a, other); ok('nor does another group', shown(a) == PLAIN); enter(a, home); ok('its own group has it, after mahjong', shown(a) == WITH); ok('it opens the group\'s own ledger', card(a, 'href') == f'{SITE}#g.{home}' and card(a, 'play') == 'Open')
    ok('the picture is there and the page fits', a.evaluate("document.querySelectorAll('#games img')[2].naturalWidth === 1200 && document.documentElement.scrollWidth <= innerWidth")); ok('its title is in the brush letters', a.evaluate("document.fonts.load('700 33px Kai', '記帳簿').then(l => l.length > 0)")); a.locator('#games li:nth-child(3)').scroll_into_view_if_needed(); a.wait_for_timeout(400); a.screenshot(path=OUT + '/ledger-card.png')
    a.locator('#groups button:text-is("Others")').click(); a.wait_for_timeout(500); ok('a phone that is in both: it goes with the other group', shown(a) == PLAIN); a.locator('#groups button:text-is("Home")').click(); a.wait_for_timeout(500); ok('and comes back with this one', shown(a) == WITH and card(a, 'href').endswith(home)); a.reload(); a.wait_for_timeout(700); ok('also after a reload, with nobody asked again', shown(a) == WITH and a.is_visible('#games'))
    gone = []; a.context.route(SITE + '**', lambda r: (gone.append((r.request.url, r.request.headers.get('referer', ''))), r.fulfill(body='ledger'))[1]); a.locator('#games li:nth-child(3) .play').scroll_into_view_if_needed(); a.wait_for_timeout(300); q = a.locator('#games li:nth-child(3) .play').bounding_box(); a.touchscreen.tap(q['x'] + q['width'] / 2, q['y'] + q['height'] / 2); a.wait_for_timeout(500); ok('a tap opens it, and the key is only behind the #, which a browser sends to nobody', a.url == f'{SITE}#g.{home}' and [u.split('#')[0] for u, _ in gone] == [SITE] and not any(home in f for _, f in gone))
    d = page(1280, 800, False); enter(d, home, '芳姨'); ok('a computer or an iPad on its side has it too', shown(d) == WITH); d.screenshot(path=OUT + '/ledger-wide.png', full_page=True); d.click('#toScreen'); d.wait_for_timeout(300); ok('a big screen does not show it', not d.locator('#games li:nth-child(3)').is_visible()); b.close()
print('all good' if not errs else f'{len(errs)} failed'); sys.exit(bool(errs))
