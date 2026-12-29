"""真的 Chromium 載入外掛：
1. 長公文按「開啟 Gmail 寫信」不會組出 Google 不收的超長網址（超過約 8,200 字元會回 400），改請老師貼上已複製的完整內文
2. 沒有電子檔的公文也要標「逾期／今天到期」，並列入「📋 複製清單」

2026-12-28 對照彰化縣學校版時發現桃園版也有同樣問題。Gmail 網址全部攔下來，不會真的連出去；公文內容皆為虛構。
用法：python test/email-list-chromium.py
"""
import datetime
import sys
import tempfile
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
EXT = Path(__file__).resolve().parent.parent / 'extension'
LIST = 'https://odis.tycg.gov.tw/USER/USER_LIST_WORK.aspx'
LIMIT = 7000  # 還沒登入 Google 時要再轉一次登入頁，7,800 就會失敗
LONG = '\n'.join(f'{i}、' + '虛構的說明文字，請各校依規定辦理並回報成果。' * 6 for i in range(1, 13))
results = []


def check(name, ok, info=''):
    results.append(bool(ok))
    print(f'{"通過" if ok else "失敗"}：{name}' + ('' if ok else f'（{str(info)[:300]}）'))


def roc(days):
    d = datetime.date.today() + datetime.timedelta(days=days)
    return f'{d.year - 1911}/{d.month:02d}/{d.day:02d}'


def row(no, subject, due, efile=True, pencil=True):
    pop = f"onclick=\"OpenPopMenuUser(event,'a','{no}')\""
    link = "<a onclick=\"EDOCWinOpen('1','g')\">檢視</a>" if efile else ''
    pen = f"<input type=\"button\" value=\"開\" onclick=\"EDMS_Open_File('{no}')\">" if pencil else ''
    return f'<tr><td {pop}>{no}{link}</td><td {pop}>測試機關甲</td><td {pop}>{subject}</td><td>115/12/01</td><td>{due}</td><td>{pen}</td></tr>'


def worklist(*rows):
    return ('<table id="outer"><tr><td><table><tr><td class="on">主辦公文(3)</td><td class="off">受會公文(0)</td></tr></table>'
            '<table id="inner"><tr><th>公文文號</th><th>來文機關</th><th>主旨</th><th>收創日期</th><th>限辦日期</th><th>功能</th></tr>'
            + ''.join(rows) + '</table></td></tr></table>')


def main():
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile, sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(profile, channel='chromium', headless=True, args=[
            f'--disable-extensions-except={EXT}', f'--load-extension={EXT}'])
        try:
            if not ctx.service_workers:
                ctx.wait_for_event('serviceworker')
            ctx.grant_permissions(['clipboard-read', 'clipboard-write'])
            errors, mails = [], []
            ctx.route('https://mail.google.com/**', lambda r: (mails.append(r.request.url), r.fulfill(body='ok')))

            def open_page(url, body):
                pg = ctx.new_page()
                pg.on('pageerror', lambda e: errors.append(str(e)))
                pg.route(url.split('?')[0] + '**', lambda r: r.fulfill(content_type='text/html; charset=utf-8', body=f'<!doctype html><html><body>{body}</body></html>'))
                pg.goto(url, wait_until='domcontentloaded')
                pg.bring_to_front()
                return pg

            def gmail(pg, button):
                mails.clear()
                with ctx.expect_page() as np:
                    pg.click(button)
                np.value.wait_for_load_state()
                np.value.close()
                pg.bring_to_front()
                q = parse_qs(urlsplit(mails[0]).query)
                return len(mails[0]), {k: v[0] for k, v in q.items()}

            clip = lambda pg: pg.evaluate('navigator.clipboard.readText()').replace('\r\n', '\n')

            # ---------- 公文製作視窗 ----------
            ed = open_page('https://edms.tycg.gov.tw/DocEditorHome', '<div>模擬公文製作</div>')
            ed.wait_for_timeout(500)

            def edms_mail(body):
                if ed.locator('.email-back').count():
                    ed.click('.em-x')
                ed.evaluate("(t) => window.postMessage({ type: 'GW_EMAIL_INFO_RESULT', info: { subject: '測試長公文主旨一則', agency: '測試機關甲', bodyText: t } }, '*')", body)
                ed.wait_for_selector('.em-gmail')

            edms_mail('一、虛構的短公文。')
            n, q = gmail(ed, '.em-gmail')
            check('短公文：主旨和內文照樣直接填好', '虛構的短公文' in q['body'] and '測試長公文主旨' in q['su'], q)
            edms_mail(LONG)
            ed.fill('.em-to', 'a@school.example, b@school.example')
            n, q = gmail(ed, '.em-gmail')
            st = ed.text_content('.email-back')
            check(f'長公文：網址 {n} 字元，沒有超過 {LIMIT}', n <= LIMIT, n)
            check('長公文：收件人和主旨有帶入，內文改成請老師貼上', q.get('to', '').startswith('a@school') and '測試長公文主旨' in q['su'] and 'Ctrl+V' in q['body'] and '虛構的說明文字' not in q['body'], q)
            check('長公文：完整內文已在剪貼簿，畫面也有說明', all(f'\n{i}、' in '\n' + clip(ed) for i in range(1, 13)) and '按 Ctrl+V 貼上' in st, st[-200:])

            # ---------- 公文清單 ----------
            ctx.route('https://odis.tycg.gov.tw/USER/USER_SHOW_EATTFILE.aspx**', lambda r: r.fulfill(content_type='text/html; charset=utf-8', body=(
                '<select id="DL_EattList">' + ''.join(f'<option value="{i}">{"虛構附件名稱很長的實施計畫與報名表" * 3}{i}.odt</option>' for i in range(20))
                + '</select><input type="button" onclick="fEatt_Download(\'g\')">')))
            ctx.route('https://odis.tycg.gov.tw/USER/USER_LIST_EATT_DownLoad.ashx**', lambda r: r.fulfill(body='x'))
            pg = open_page(LIST, worklist(
                row('1150000001', '有電子檔的公文', roc(-2)),
                row('1150000002', '沒有電子檔的公文', roc(-5), efile=False),
                row('1150000003', '沒有電子檔也沒有開啟按鈕', roc(0), efile=False, pencil=False),
                row('1150000004', '還很久才到期', roc(30), efile=False)))
            pg.wait_for_selector('.gw-copy-list-btn')
            pills = pg.evaluate("[...document.querySelectorAll('#inner tr')].slice(1).map((r) => [...r.querySelectorAll('.gw-due-pill')].map((x) => x.textContent).join('+'))")
            check('沒有電子檔的公文也標逾期、今天到期，沒到期的不標', pills == ['逾期2天', '逾期5天', '今天到期', ''], pills)
            check('沒有電子檔的公文不會多出送校網等按鈕', pg.locator('#inner .gw-btns').count() == 1, pg.locator('.gw-btns').count())
            pg.click('.gw-copy-list-btn')
            pg.wait_for_function("document.querySelector('.gw-copy-list-btn').textContent.includes('已複製')")
            lines = clip(pg).split('\n')
            check('複製清單照畫面順序列出全部 4 件', '共 4 件' in lines[0] and [x[3:13] for x in lines[1:]] == [f'115000000{i}' for i in range(1, 5)], lines)
            pg.evaluate("document.getElementById('inner').className = 'x'")  # 觸發重新檢查
            pg.wait_for_timeout(300)
            check('清單重新檢查時不會重複標', pg.locator('.gw-due-pill').count() == 3, pg.locator('.gw-due-pill').count())
            pg.click('.gw-btn.email')
            pg.wait_for_selector('#gw-em-gmail')
            n, q = gmail(pg, '#gw-em-gmail')
            st = pg.text_content('#gw-em-status')
            check(f'清單轉寄附件很多時：網址 {n} 字元，沒有超過 {LIMIT}，並請老師貼上', n <= LIMIT and 'Ctrl+V' in q['body'] and 'Ctrl+V' in st, f'{n} {st}')

            only = open_page(LIST + '?p=2', worklist(row('1150000005', '整頁都沒有電子檔', roc(1), efile=False)))
            only.wait_for_selector('.gw-copy-list-btn', timeout=5000)
            check('整頁都沒有電子檔時，也有工具列和限辦標籤', only.text_content('.gw-due-pill') == '明天到期')
            other = open_page('https://odis.tycg.gov.tw/USER/USER_QUERY.aspx', worklist(row('1150000006', '其他頁面', roc(1), efile=False)))
            other.wait_for_timeout(500)
            check('不是公文清單的頁面不會多出工具列', other.locator('.gw-toggle').count() == 0)
            check('沒有程式錯誤', not errors, errors)
        finally:
            ctx.close()
    sys.exit(0 if results and all(results) else 1)


main()
