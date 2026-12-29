"""NSS 校網：分類與發布者選單不可以點到學校首頁背景的同名項目（2026-12-28 新竹市版實測回饋，桃園版模擬頁也重現）

用真的 Chromium 開模擬的 NSS 新增公告頁：背景有「最新消息」頁籤、「資訊組」連結，表單疊在上面。
學校、分類、處室皆為虛構。用法：python test/nss-category-chromium.py
"""
import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
ROOT = Path(__file__).resolve().parent.parent
JS = (ROOT / 'extension' / 'nss.js').read_text(encoding='utf-8')

PAGE = """<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>模擬 NSS 新增公告</title></head><body><div id="app">
%(bg)s
<form onsubmit="return false"><label>發布者</label><span id="pubbox"><input id="pub" type="text" placeholder="發布者"></span>
<div id="catbox"><button id="cat" type="button">分類</button></div><table id="rows"></table></form></div>
<div id="portal"></div>
<script>
  const S = %(conf)s;
  window.log = { bg: 0, open: 0 };
  for (const el of document.querySelectorAll('.home li, .home a')) el.addEventListener('click', () => { log.bg += 1; });
  const wrap = (items, pick) => {
    const box = document.createElement(S.plain ? 'div' : 'ul');
    if (!S.plain) { box.className = 'dropdown-menu'; box.setAttribute('role', 'menu'); }
    for (const t of items) {
      const it = document.createElement(S.plain ? 'div' : 'li');
      if (!S.plain) it.setAttribute('role', 'menuitem');
      it.textContent = t;
      it.addEventListener('click', (e) => { e.stopPropagation(); pick(t); });
      box.append(it);
    }
    return box;
  };
  const addRow = (t) => { document.getElementById('rows').insertRow().insertCell().textContent = t; };
  let menu = null;
  const close = () => { if (menu) { if (S.fade) menu.parentElement.style.opacity = '0'; else { menu.remove(); menu = null; } } };
  const open = () => {
    if (S.fade) { menu.parentElement.style.opacity = '1'; return; }
    menu = wrap(S.items, (t) => { addRow(t); close(); });
    document.getElementById(S.inline ? 'catbox' : 'portal').append(menu);
  };
  if (S.fade) { menu = wrap(S.items, (t) => { addRow(t); close(); }); document.getElementById('portal').append(menu); close(); }
  const shown = () => !!menu && (!S.fade || menu.parentElement.style.opacity === '1');
  document.getElementById('cat').addEventListener('click', (e) => {
    e.stopPropagation();
    log.open += 1;
    if (shown()) close(); else if (S.delay) setTimeout(open, S.delay); else open();
  });
  document.body.addEventListener('click', () => { if (shown()) close(); });
  if (S.opened) open();
  const pub = document.getElementById('pub');
  pub.addEventListener('click', () => {
    if (!S.pubs || document.getElementById('publist')) return;
    const list = wrap(S.pubs, (t) => { pub.value = t; list.remove(); });
    list.id = 'publist';
    document.getElementById('pubbox').append(list);
  });
</script></body></html>"""

HOME = """<div class="home"><ul class="tabs"><li>最新消息</li><li>研習訊息</li><li>榮譽榜</li></ul>
<ul class="menu-horizontal" role="menu"><li role="menuitem">最新消息</li></ul>
<div><p>本校活動花絮與公告，歡迎點選下方連結查看更多內容，也可以回到首頁查看各處室的</p><div>最新消息</div></div>
<a href="https://school.invalid/office">資訊組</a></div>"""
NEWS = ['訊息公告-最新消息', '訊息公告-研習公告', '訊息公告-榮譽榜']
results = []


def check(name, ok, info=''):
    results.append(bool(ok))
    print(f'{"通過" if ok else "失敗"}：{name}' + ('' if ok else f'（{info}）'))


async def case(browser, category='', publisher='', bg=HOME, **conf):
    page = await browser.new_page()
    left = []
    page.on('request', lambda r: left.append(r.url) if 'school.invalid' in r.url else None)
    await page.set_content(PAGE % {'bg': bg, 'conf': json.dumps({'items': NEWS, **conf}, ensure_ascii=False)})
    await page.add_script_tag(content=JS)
    fn = 'fillCategory' if category else 'fillPublisher'
    try:
        r = await page.evaluate("""async ([fn, v]) => {
      const details = [];
      const ret = await window.GongwenNSS[fn](document, v, details);
      return { ret, log, rows: [...document.querySelectorAll('#rows td')].map((x) => x.textContent), pub: document.getElementById('pub').value, details };
    }""", [fn, category or publisher])
    except Exception as e:  # 點到連結離開表單時，頁面會整個換掉
        r = {'ret': None, 'log': {'bg': 1, 'open': 0}, 'rows': [], 'pub': '', 'details': [str(e)[:120]]}
    r['left'] = left
    await page.close()
    return r


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        jobs = {
            'plainpage': case(browser, '最新消息', bg=''),
            'same': case(browser, '最新消息'),
            'inline': case(browser, '最新消息', inline=True),
            'slow': case(browser, '最新消息', delay=900),
            'noclass': case(browser, '最新消息', plain=True),
            'fade': case(browser, '最新消息', fade=True),
            'opened': case(browser, '最新消息', opened=True, inline=True),
            'alias': case(browser, '研習公告', items=['整合性公告-一般公告', '整合性公告-研習訊息']),
            'exact': case(browser, '研習公告', items=['訊息公告-研習訊息', '訊息公告-研習公告']),
            'suffix': case(browser, '轉知訊息', items=['非轉知公告', '一般公告']),
            'honorauto': case(browser, '最新消息', items=['榮譽榜最新消息', '榮譽榜']),
            'honorpick': case(browser, '榮譽榜'),
            'pub': case(browser, publisher='資訊組', pubs=['教學組', '資訊組']),
            'pubtext': case(browser, publisher='資訊組'),
        }
        r = dict(zip(jobs, await asyncio.gather(*jobs.values())))
        await browser.close()
    good = lambda k, row: r[k]['rows'] == [row] and r[k]['ret'] == row and r[k]['log']['bg'] == 0
    check('首頁沒有同名項目 → 正常選到分類', good('plainpage', '訊息公告-最新消息'), r['plainpage'])
    check('首頁有同名頁籤和選單列 → 會打開分類選單，不點背景', good('same', '訊息公告-最新消息') and r['same']['log']['open'] == 1, r['same'])
    check('選單就放在按鈕旁邊 → 一樣選得到', good('inline', '訊息公告-最新消息'), r['inline'])
    check('選單比較慢才出現 → 會等，不會先點背景', good('slow', '訊息公告-最新消息'), r['slow'])
    check('選單沒有任何選單標記 → 靠「打開後才出現」也認得', good('noclass', '訊息公告-最新消息'), r['noclass'])
    check('選單平常用透明藏起來 → 不會點到看不見的選項', good('fade', '訊息公告-最新消息') and r['fade']['log']['open'] == 1, r['fade'])
    check('選單本來就開著 → 還是選得到', good('opened', '訊息公告-最新消息'), r['opened'])
    check('學校叫「研習訊息」→ 選「研習公告」也對得到，並回報實際名稱', good('alias', '整合性公告-研習訊息'), r['alias'])
    check('兩種名稱都有 → 選老師指定的那一個', good('exact', '訊息公告-研習公告'), r['exact'])
    check('只是字尾剛好一樣，或只有別種分類 → 不亂選，請老師自己補', r['suffix']['ret'] is False and not r['suffix']['rows'] and r['suffix']['log']['bg'] == 0, r['suffix'])
    check('沒有指定榮譽榜 → 絕不會選到榮譽榜', r['honorauto']['ret'] is False and not r['honorauto']['rows'], r['honorauto'])
    check('老師自己選榮譽榜 → 可以選', good('honorpick', '訊息公告-榮譽榜'), r['honorpick'])
    check('發布者：首頁有同名連結 → 從清單選，不會點連結離開表單', r['pub']['ret'] is True and r['pub']['pub'] == '資訊組' and r['pub']['log']['bg'] == 0 and not r['pub']['left'], r['pub'])
    check('發布者：沒有清單 → 直接填文字，也不會點連結離開表單', r['pubtext']['ret'] is True and r['pubtext']['pub'] == '資訊組' and r['pubtext']['log']['bg'] == 0 and not r['pubtext']['left'], r['pubtext'])
    sys.exit(0 if all(results) else 1)


asyncio.run(main())
