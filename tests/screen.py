# "This is the big screen" on the name page: a computer or television that is nobody. No game is opened here; tests/valley.py and tests/legends.py do that.
# Run two servers first: in home-mahjong `npx wrangler dev --port 8787`, here `npx wrangler dev --port 8790`.
import os, re, sys
from playwright.sync_api import sync_playwright
LIB, MJ = 'http://127.0.0.1:8790', 'http://127.0.0.1:8787'
OUT = os.environ.get('OUT', '/tmp'); NAMES = ['阿何', '芳姨', '阿傑', '波叔']; errs = []; ok = lambda what, cond: (print(('ok   ' if cond else 'FAIL ') + what, flush=True), errs.append(what) if not cond else None)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    def page(w, h, touch=False):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); pg.set_default_timeout(20000); pg.on('pageerror', lambda e: errs.append(str(e)) or print('PAGE ERROR', e)); return pg
    shown = lambda pg: pg.evaluate("[...document.querySelectorAll('#games > li')].filter(l => l.offsetHeight).map(l => [l.querySelector('h2 a').textContent, l.querySelector('h2 a').href, l.querySelector('.play').textContent])")
    names = lambda pg: pg.evaluate("[...document.querySelectorAll('#people button')].map(b => b.textContent)")
    q = page(1280, 800); q.goto(LIB); q.wait_for_timeout(500); ok('the public page says nothing about it', q.is_hidden('#isScreen') and q.is_hidden('#how') and len(shown(q)) == 7)
    q.goto(MJ); key = q.evaluate("n => fetch('/api/family', { method: 'POST', body: JSON.stringify({ names: n }) }).then(r => r.json())", NAMES)['key']; link = f'{LIB}/#g.{key}'; q.context.close()

    for what, size, offered in [('a phone', (390, 760, True), False), ('a large phone on its side', (956, 440, True), False), ('a small tablet upright', (768, 1024, True), False), ('a tablet on its side', (1180, 820, True), True), ('a television', (960, 540, False), True), ('a computer', (1280, 800, False), True)]:
        t = page(*size); t.goto(link); t.wait_for_selector('#people button'); ok(f'{what} is {"offered" if offered else "not offered"} it', t.is_visible('#isScreen') == offered)
        if offered: t.context.close() if what != 'a computer' else None
        else: t.context.close()
    t.wait_for_timeout(300); t.screenshot(path=OUT + '/s1_who.png'); t.click('#isScreen'); t.wait_for_selector('#how:not([hidden])'); t.wait_for_function("document.querySelector('#games li:nth-child(5) h2 a').href.includes('#r.')"); s = shown(t)
    ok('one click: only the games with a big screen', [x[0] for x in s] == ['Happy Valley', 'Island Resort', 'Legends Abroad'] and all(x[2] == 'Open' for x in s))
    ok('each card opens the group’s big screen, with nobody’s name', s[0][1] == f'https://happy-valley.jjjsg999.workers.dev/#g.{key}.tv' and bool(re.fullmatch(r'https://legends-abroad\.jjjsg999\.workers\.dev/screen#r\.[0-9a-f]{24}', s[2][1])))
    ok('nothing to share, and the key is off the address bar', t.is_hidden('#toScreen') and t.is_hidden('#share') and t.url == LIB + '/' and key not in t.inner_text('body'))
    t.wait_for_timeout(300); t.screenshot(path=OUT + '/s2_screen.png')
    everyone = [{'m': i + 1, 'name': n} for i, n in enumerate(NAMES)]; crowd = lambda r: r.fulfill(json={'tables': {'valley': {'phase': 'lobby', 'people': everyone, 'seated': []}, 'legends': {'phase': 'lobby', 'people': everyone, 'seated': [], 'screen': False}}})
    for who in ('nobody', 'four people'):
        if who != 'nobody': t.route('**/api/tables', crowd); t.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); t.wait_for_function("document.querySelectorAll('.there:not([hidden])').length === 3")
        for w, h in [(1920, 1080), (1920, 940), (1366, 650), (1280, 800), (1180, 820), (960, 540)]: t.set_viewport_size({'width': w, 'height': h}); t.wait_for_timeout(200); t.screenshot(path=f'{OUT}/s3_{w}x{h}_{who[:4]}.png'); ok(f'everything fits on {w} x {h}, in line, with {who} there', t.evaluate("(d => d.scrollWidth <= innerWidth && d.scrollHeight <= innerHeight)(document.documentElement) && Math.abs(document.querySelector('h1').getBoundingClientRect().left - document.querySelector('#games > li:not([hidden])').getBoundingClientRect().left) < 1"))
    t.unroute('**/api/tables')
    t.set_viewport_size({'width': 1280, 'height': 800}); t.reload(); t.wait_for_selector('#how:not([hidden])'); t.wait_for_timeout(900); ok('it remembers after a reload, and its server agrees', len(shown(t)) == 3 and t.is_hidden('#who') and 'Big screen' in t.inner_text('#me'))
    t.goto('about:blank'); t.goto(link); t.wait_for_selector('#how:not([hidden])'); t.wait_for_timeout(600); ok('and when the family link is opened again', t.url == LIB + '/' and len(shown(t)) == 3)
    t.click('#me'); t.wait_for_selector('#people button'); ok('nobody was added to the names', names(t) == NAMES); t.click('#people button:text-is("波叔")'); t.wait_for_selector('#share:not([hidden])'); s = shown(t)
    ok('it can become a person’s computer: all six games and the e-cards', len(s) == 7 and s[2][1].endswith('.4.' + '%E6%B3%A2%E5%8F%94') and '/screen#r.' in s[4][1] and t.is_hidden('#how'))
    beside = lambda: t.evaluate("(([a, b, c]) => Math.abs(a.top + a.height / 2 - b.top - b.height / 2) < 2 && b.left > a.right && c.right < a.left && c.bottom > a.top)(['me', 'toScreen'].map(i => document.getElementById(i)).concat(document.querySelector('h1')).map(e => e.getBoundingClientRect()))")
    for w in (1920, 1280, 1024): t.set_viewport_size({'width': w, 'height': 800}); t.wait_for_timeout(150); ok(f'the big screen button is beside the name, right of the title, {w} wide', t.is_visible('#toScreen') and beside())
    t.set_viewport_size({'width': 390, 'height': 760}); ok('but not at the width of a phone', t.is_hidden('#toScreen') and t.is_visible('#me')); t.set_viewport_size({'width': 1280, 'height': 800})
    t.wait_for_timeout(300); t.screenshot(path=OUT + '/s4_person.png'); t.reload(); t.wait_for_selector('#share:not([hidden])'); ok('and stays that person', '波叔' in t.inner_text('#me'))
    t.click('#toScreen'); t.wait_for_selector('#how:not([hidden])'); ok('one click on it: this is the big screen now', len(shown(t)) == 3 and t.is_hidden('#toScreen')); t.click('#me'); t.wait_for_selector('#isScreen'); t.click('#leave'); t.reload(); t.wait_for_timeout(500); ok('leaving the group gives the public page', len(shown(t)) == 7 and t.is_hidden('#me') and t.is_hidden('#how'))
    print('problems:', errs or 'none'); sys.exit(bool(errs))
