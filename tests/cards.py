# E-cards: the owner switches them on for one group, and only that group sees the card, first on its page. No game is needed or opened.
# Run one server first: `npx wrangler dev --port 8790 --var ADMIN:<the SHA-256 of OWNER below>` (another port: LIB=http://127.0.0.1:<port>).
import os, sys
from playwright.sync_api import sync_playwright
LIB, OWNER, OUT = os.environ.get('LIB', 'http://127.0.0.1:8790'), 'only4tests' + 'x' * 16, os.environ.get('OUT', '/tmp')
MAKE = 'https://virtual-e-cards.jjjsg999.workers.dev/create/'; errs = []
def ok(what, cond): print(('ok   ' if cond else 'FAIL ') + what, flush=True); cond or errs.append(what)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    def page(w=390, h=780, touch=True):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); c.route(lambda u: not u.startswith(LIB), lambda r: r.abort()); pg = c.new_page(); pg.set_default_timeout(15000); pg.on('pageerror', lambda e: ok('page error ' + str(e), False)); return pg
    shown = lambda pg: pg.evaluate("[...document.querySelectorAll('#games > li')].filter(l => l.offsetHeight).map(l => [l.querySelector('h2 a').textContent, l.querySelector('h2 a').href, l.querySelector('.play').textContent])"); titles = lambda pg: [t[0] for t in shown(pg)]
    fits = lambda pg: pg.evaluate('document.documentElement.scrollWidth <= innerWidth')

    x = page(); asked = []; x.on('request', lambda r: ('/api/' in r.url or 'e-cards' in r.url) and asked.append(r.url)); x.goto(LIB); x.wait_for_selector('#games li'); everyone = titles(x); ok('the public page has the games and no E-cards', 'E-cards' not in everyone and everyone[0] == '何家雀王大賽' and len(everyone) == 6); x.wait_for_timeout(500); ok('and asks the server nothing, not even for its picture', not asked)

    o = page(); o.goto(LIB + '/groups#my.' + OWNER); o.wait_for_selector('#all:not([hidden])')
    def new(name, names=None):
        o.fill('#newName', name)
        if names: o.locator('#newWho .opt').nth(1).tap(); o.fill('#names', names)
        else: o.locator('#newWho .opt').nth(0).tap()
        n = o.locator('#list > section').count(); o.tap('#create .go'); o.wait_for_function('n => document.querySelectorAll("#list > section").length > n', arg=n)
        return o.evaluate("async a => (await (await fetch('/api/groups', { headers: { 'X-Admin': a } })).json()).groups.at(-1).key", OWNER)
    family, friends = new('Home', '阿何, 芳姨, 阿傑, 波叔'), new('Friends')
    box = o.locator('#list > section').filter(has=o.locator('h2:text-is("Home")')).last

    def enter(pg, key, name):
        pg.goto('about:blank'); pg.goto(f'{LIB}/#g.{key}'); pg.wait_for_selector('#who:not([hidden])')
        if pg.locator(f'#people button:text-is("{name}")').count(): pg.click(f'#people button:text-is("{name}")')
        else: pg.fill('#name', name); pg.click('#typed button')
        pg.wait_for_selector('#me:not([hidden])'); pg.wait_for_timeout(300)
    a = page(); enter(a, family, '阿何'); ok('a new group does not have it', titles(a) == everyone)
    box.locator('.row .plain').tap(); tick = box.locator('[type=checkbox]'); ok('the switch is off', not tick.is_checked()); box.locator('.opt:has([type=checkbox])').tap(); o.wait_for_function("[...document.querySelectorAll('.mode')].some(m => m.textContent.includes('E-cards shown'))"); ok('the owner switches it on for the family', box.locator('[type=checkbox]').is_checked()); box.screenshot(path=OUT + '/switch.png'); ok('My groups still fits the phone', fits(o))
    a.reload(); a.wait_for_function("document.querySelector('#games > li').offsetHeight > 0"); s = shown(a); ok('now it is first, above mahjong, and the games stay in their order', [t[0] for t in s] == ['E-cards'] + everyone); ok('it opens the card page, and sends no name and no key', s[0] == ['E-cards', MAKE, 'Make']); ok('the page fits', fits(a)); a.screenshot(path=OUT + '/library.png', full_page=True)
    ok('the names in the library are the same as before', a.inner_text('#me span:nth-child(2)') == '阿何')
    a.route('**/api/**', lambda r: r.abort()); a.reload(); a.wait_for_timeout(400); ok('the card stands there at once on the next visit, even when the server is silent', titles(a)[0] == 'E-cards'); a.unroute('**/api/**')
    f = page(); enter(f, friends, 'Ann'); ok('the friends do not have it', titles(f) == everyone); enter(f, family, '芳姨'); ok('a phone in both groups sees it in the family', titles(f)[0] == 'E-cards'); f.tap('#groups button:text-is("Friends")'); f.wait_for_timeout(500); ok('and not among the friends', titles(f) == everyone)
    n = page(); n.goto(f'{LIB}/#g.{family}'); n.wait_for_selector('#who:not([hidden])'); ok('before choosing a name there are no cards at all', titles(n) == [])
    d = page(1280, 800, False); enter(d, family, '波叔'); ok('a computer has it too', titles(d)[0] == 'E-cards'); d.screenshot(path=OUT + '/library-wide.png', full_page=True); d.click('#toScreen'); d.wait_for_timeout(300); ok('the big screen shows only its games', 'E-cards' not in titles(d) and len(titles(d)) > 0)
    a.reload(); a.wait_for_selector('#me:not([hidden])'); a.tap('#me'); a.wait_for_selector('#leave:not([hidden])'); a.tap('#leave'); a.wait_for_timeout(300); ok('after leaving the group it is gone', titles(a) == everyone)
    box.locator('.opt:has([type=checkbox])').tap(); o.wait_for_function("![...document.querySelectorAll('.mode')].some(m => m.textContent.includes('E-cards shown'))"); f.goto('about:blank'); f.goto(f'{LIB}/#g.{family}'); f.wait_for_selector('#me:not([hidden])'); f.wait_for_timeout(700); ok('switched off, it is gone for the family', titles(f) == everyone)
    b.close()
print('all good' if not errs else f'{len(errs)} failed'); sys.exit(bool(errs))
