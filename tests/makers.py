# E-cards from a group: whoever has a card name opens the e-cards as that person, in any browser, with no private link. No game is needed or opened.
# Run two servers first. In virtual-e-cards: `npm run dev` (port 8790). Here: `npx wrangler dev --port 8792 --var ADMIN:<the SHA-256 of OWNER below>`.
import os, sys
from playwright.sync_api import sync_playwright
LIB, CARDS, OWNER, CARDOWNER, OUT = os.environ.get('LIB', 'http://127.0.0.1:8792'), os.environ.get('CARDS', 'http://127.0.0.1:8790'), 'only4tests' + 'x' * 16, 'a' * 26, os.environ.get('OUT', '/tmp')
LIVE = 'https://virtual-e-cards.jjjsg999.workers.dev'; errs = []
def ok(what, cond): print(('ok   ' if cond else 'FAIL ') + what, flush=True); cond or errs.append(what)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None), args=['--no-sandbox', '--no-proxy-server'])
    def phone(): # a new phone, or a Home Screen icon: both start with an empty memory. The live card address leads to the local one; what stands after the # goes along
        c = b.new_context(viewport={'width': 390, 'height': 780}, has_touch=True, is_mobile=True, locale='zh-HK'); c.route(LIVE + '/**', lambda r: r.fulfill(status=302, headers={'Location': CARDS + r.request.url[len(LIVE):].split('#')[0]})); g = c.new_page(); g.set_default_timeout(15000); g.on('pageerror', lambda e: ok('page error ' + str(e), False)); return g
    api = lambda g, **m: g.request.post(LIB + '/api/groups', headers={'X-Admin': OWNER, 'Origin': LIB}, data=m)
    def enter(g, key, name):
        g.goto('about:blank'); g.goto(f'{LIB}/#g.{key}'); g.wait_for_selector('#who:not([hidden]), #me:not([hidden])')
        if g.is_visible('#me'): g.tap('#me'); g.wait_for_selector('#who:not([hidden])')
        g.tap(f'#people button:text-is("{name}")'); g.wait_for_selector('#me:not([hidden])'); g.wait_for_timeout(500)
    def tap(g): q = g.locator('#games li:first-child .play').bounding_box(); g.touchscreen.tap(q['x'] + q['width'] / 2, q['y'] + q['height'] / 2); g.wait_for_url(CARDS + '/**'); g.wait_for_load_state(); g.wait_for_timeout(1200); return g.inner_text('h1')
    me = lambda g: g.evaluate("fetch('/api/me').then(r => r.json())")

    # the card site has two people already, one with a sentence of their own
    o = phone(); o.goto(CARDS + '/create#key.' + CARDOWNER); o.wait_for_selector('#cards a'); people = lambda **m: o.evaluate("m => fetch('/api/people', m ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(m) } : undefined).then(r => r.json())", m or None)
    for q in people()['people']: people(do='remove', id=q['id'])
    people(do='rename', id=0, name='Boss'); people(do='add', name='陳阿何'); had = people(do='add', name='Fong')['people']; people(do='extra', id=had[0]['id'], extra='Made by my robot!'); keys = {q['name']: q['key'] for q in had}

    key = api(o, do='create', name='Home', open=False, names=['阿何', '芳姨', '阿傑', '小明']).json()['key']
    a = phone(); enter(a, key, '阿何'); ok('without a card name, the card is as on the public page', 'private link' in a.inner_text('#games li:first-child .players')); ok('and a tap leads to the notice with the sample', tap(a) == 'This page is private' and a.is_visible('#try'))

    # the owner gives card names, on My groups
    w = phone(); w.goto(LIB + '/groups#my.' + OWNER); w.wait_for_selector('#all:not([hidden])'); box = w.locator('#list > section').filter(has=w.locator('h2:text-is("Home")')).last; box.locator('.row .plain').tap()
    def give(who, name): f = box.locator('.cardnames form').filter(has=w.locator(f'label:text-is("{who}")')); f.locator('input').fill(name); f.locator('button').tap(); w.wait_for_timeout(700); return box.locator('.cardnames form').filter(has=w.locator(f'label:text-is("{who}")')).locator('.says').inner_text()
    ok('a name that is on the list is recognised', give('阿何', '陳阿何') == 'Saved. 陳阿何 was already on your card makers list.'); ok('also with small letters', 'Fong was already' in give('芳姨', 'fong')); ok('a new one is added, and the owner is told', 'is new on your card makers list' in give('阿傑', '阿傑'))
    ok('My groups fits the phone', w.evaluate('document.documentElement.scrollWidth <= innerWidth')); box.screenshot(path=OUT + '/names.png')
    now = people()['people']; ok('nobody was doubled, and the private links are the same', [q['name'] for q in now] == ['陳阿何', 'Fong', '阿傑'] and all(keys[q['name']] == q['key'] for q in now[:2])); ok('the card list says who comes from the library', all(q['library'] for q in now)); o.goto(CARDS + '/create/people'); o.wait_for_selector('#list .from'); o.screenshot(path=OUT + '/makers.png', full_page=True)

    # each person, on a phone that has never opened a private link
    for who, name, extra in (('阿何', '陳阿何', 'Made by my robot!'), ('芳姨', 'Fong', ''), ('阿傑', '阿傑', '')):
        g = phone(); enter(g, key, who); ok(who + ': the card says so', 'name filled in' in g.inner_text('#games li:first-child .players')); who == '阿何' and g.screenshot(path=OUT + '/ready.png')
        h = tap(g); m = me(g); ok(f'{who} opens the card app as {name}', h == '製作一張賀卡' and m == {'who': 'maker', 'name': name, 'extra': extra}); ok('the pass is gone from the address', g.url == CARDS + '/create/'); ok('and there is no way to the list of card makers', not g.is_visible('#t-who') and g.request.get(CARDS + '/api/people').status == 403)
        g.tap('#cards a >> nth=0'); g.wait_for_selector('#from'); g.wait_for_timeout(400); ok('their name is filled in', g.input_value('#from') == name)
    g.goto(CARDS + '/create/'); ok('the phone remembers the person', g.inner_text('h1') == '製作一張賀卡')

    # one phone, two people after each other
    enter(g, key, '芳姨'); tap(g); ok('"Not you?" in the library changes the person in the card app too', me(g)['name'] == 'Fong'); g.tap('#cards a >> nth=0'); g.wait_for_selector('#from'); g.wait_for_timeout(400); ok('and the name that is filled in', g.input_value('#from') == 'Fong')
    d = phone(); enter(d, key, '小明'); ok('somebody without a card name still gets the sample', tap(d) == 'This page is private')

    # the owner's own phone
    enter(o, key, '阿傑'); tap(o); m = me(o); ok('the owner opens it under the chosen name', m['name'] == '阿傑'); ok('and can still open the list on that phone', m['who'] == 'owner' and o.is_visible('#t-who') and len(people()['people']) == 3); o.goto(CARDS + '/create#key.' + CARDOWNER); o.wait_for_timeout(900); ok('the private link makes it their own again', me(o)['name'] == 'Boss')

    # a pass: one phone, once, for a name of this group only
    ask = lambda id, k=key, **h: d.request.post(LIB + '/api/card', headers={'X-Group': k, 'Origin': LIB, **h}, data={'id': id}); r = ask(1); ps = r.json()['pass']
    one, two = phone(), phone(); one.goto(f'{CARDS}/create/#pass.{ps}'); one.wait_for_timeout(1000); two.goto(f'{CARDS}/create/#pass.{ps}'); two.wait_for_timeout(1000); ok('a pass works once', one.inner_text('h1') == '製作一張賀卡' and two.inner_text('h1') == 'That did not open' and two.is_visible('#try'))
    ok('no pass without a card name, for nobody, or with a wrong group', [ask(i).status for i in (4, 9, 0, 'x')] == [404] * 4 and ask(1, 'zzzzzzzzzzzz').status == 404 and ask(1, Origin='https://elsewhere.example').status == 403); ok('the group link does not show the card names', 'Fong' not in d.request.get(LIB + '/api/group', headers={'X-Group': key}).text() and '陳阿何' not in d.request.get(LIB + '/api/group', headers={'X-Group': key}).text())

    # taking it away
    gid = {q['name']: q['id'] for q in people()['people']}; people(do='remove', id=gid['Fong']); ok('removed on the card site, the library cannot bring them back', ask(2).status == 404 and len(people()['people']) == 2); ok('and their phone is out', g.goto(CARDS + '/create/').status == 403)
    ok('the owner can, on My groups', 'already' not in give('芳姨', '') and 'is new' in give('芳姨', 'Fong') and ask(2).status == 200)
    ok('an emptied name ends it, and keeps the private link', 'Taken away' in give('阿何', '') and ask(1).status == 404 and any(q['name'] == '陳阿何' and q['key'] == keys['陳阿何'] and not q['library'] for q in people()['people']))
    api(o, do='remove', key=key, id=3); ok('a person removed from the group gets no pass', ask(3).status == 404); api(o, do='change', key=key, closed=True); ok('nor does anybody in a closed group', ask(2).status == 404); api(o, do='change', key=key, closed=False)
    x = phone(); asked = []; x.on('request', lambda r: '/api/' in r.url and asked.append(r.url)); x.goto(LIB); x.wait_for_timeout(600); ok('the public page asks the server nothing, and its card leads to the sample', not asked and tap(x) == 'This page is private')
    s = phone(); enter(s, key, '芳姨'); s.route('**/api/card', lambda r: r.abort()); ok('if the line is down, the card still opens the plain page', tap(s) == 'This page is private')
    b.close()
print('all good' if not errs else f'{len(errs)} failed'); sys.exit(bool(errs))
