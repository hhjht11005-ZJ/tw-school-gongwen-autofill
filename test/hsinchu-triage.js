// 新竹市版適配測試：設定預設、紅綠燈快篩、紅旗鎖定、ODIS/EDMS/NSS 網域整合（全虛構假資料）
// 用法：node test/hsinchu-triage.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require(process.cwd() + '/node_modules/jsdom');

const ROOT = path.resolve(__dirname, '..');
const readExt = (f) => fs.readFileSync(path.join(ROOT, 'extension', f), 'utf8');
const HCCG = require(path.join(ROOT, 'extension', 'hccg-config.js'));
const TRIAGE = require(path.join(ROOT, 'extension', 'hccg-triage.js'));
const manifest = JSON.parse(readExt('manifest.json'));
const bgSrc = readExt('background.js');
const optSrc = readExt('options.js');

const results = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function test(name, fn) {
  try {
    await fn();
    results.push(`通過：${name}`);
  } catch (e) {
    results.push(`失敗：${name}（${(e && e.message) || e}）`);
  }
}

async function main() {
  const tpls = HCCG.preset.templates;

  await test('新竹市設定預設值正確且 Level 2 預設不自動傳送', () => {
    assert.strictEqual(HCCG.county, 'hccg');
    assert.strictEqual(HCCG.odisUrl, 'https://odis.hccg.gov.tw/');
    assert.strictEqual(HCCG.edmsOrigin, 'https://edms.hccg.gov.tw');
    assert.strictEqual(HCCG.defaultAutoSend, false);
    assert.strictEqual(HCCG.preset.office, '教務處');
    assert.strictEqual(HCCG.preset.title, '資訊組長');
    assert.deepStrictEqual(tpls.map((t) => t.text), [
      '擬：來文知悉，文存備查',
      '擬：來文知悉，推廣參與',
      '擬：來文知悉，公告校網，鼓勵參與',
      '擬：來文知悉，轉知校內教師，公告校網',
    ]);
    assert.strictEqual(HCCG.isHccgHost('odis.hccg.gov.tw'), true);
    assert.strictEqual(HCCG.isHccgHost('www.demo.hc.edu.tw'), true);
    assert.strictEqual(HCCG.isHccgHost('odis.tycg.gov.tw'), false);
    assert.strictEqual(HCCG.isHccgHost('evil-hc.edu.tw'), false);
  });

  await test('綠燈規則能正確對應 4 組固定擬辦', () => {
    const cases = [
      ['檢送本市網路系統停機維護通知，請查照', '來文知悉，文存備查'],
      ['轉知反毒與防災宣導海報，歡迎推廣', '來文知悉，推廣參與'],
      ['轉知本市學生創客競賽報名簡章，請協助公告', '來文知悉，公告校網，鼓勵參與'],
      ['辦理教師AI增能研習工作坊，請轉知報名', '來文知悉，轉知校內教師，公告校網'],
    ];
    for (const [subj, want] of cases) {
      const r = TRIAGE.evaluate({ subject: subj, templates: tpls });
      assert.strictEqual(r.level, 'green', `${subj} 應為綠燈，實際 ${r.level}`);
      assert.strictEqual(r.blockAutoSend, false);
      assert.ok(r.rec && r.rec.label === want, `${subj} 應推薦「${want}」，實際 ${r.rec && r.rec.label}`);
    }
  });

  await test('紅旗詞優先於綠燈詞，強制標紅並鎖定自動傳送', () => {
    const redCases = [
      '轉知教師研習暨補助經費核銷事宜',
      '辦理本年度資安稽核與弱點掃描作業',
      '檢送智慧教室設備採購招標文件',
      '轉知學生比賽並請限期填報名冊',
      '【最速件】轉知校園活動公告',
      '密件：請查照本案公文',
      '函復貴校洽詢事項如說明',
    ];
    for (const subj of redCases) {
      const r = TRIAGE.evaluate({ subject: subj, templates: tpls });
      assert.strictEqual(r.level, 'red', `${subj} 應為紅燈，實際 ${r.level}`);
      assert.strictEqual(r.blockAutoSend, true, `${subj} 應鎖定自動傳送`);
      assert.strictEqual(r.rec, null);
    }
  });

  await test('非紅非綠的一般公文判為黃燈', () => {
    const r = TRIAGE.evaluate({ subject: '檢送本市教育網路中心業務會議紀錄，請查照', templates: tpls });
    assert.strictEqual(r.level, 'yellow');
    assert.strictEqual(r.blockAutoSend, false);
    assert.strictEqual(r.rec, null);
  });

  await test('manifest 已掛載新竹市 ODIS / EDMS / NSS 且權限數維持 4 項', () => {
    assert.deepStrictEqual(manifest.permissions, ['storage', 'downloads', 'debugger', 'nativeMessaging']);
    for (const h of ['https://*.hc.edu.tw/*', 'https://odis.hccg.gov.tw/*', 'https://edms.hccg.gov.tw/*']) {
      assert.ok(manifest.host_permissions.includes(h), `缺少 host_permissions: ${h}`);
    }
    const odisCs = manifest.content_scripts.find((c) => (c.matches || []).includes('https://odis.hccg.gov.tw/USER/*'));
    assert.ok(odisCs && odisCs.js.includes('hccg-config.js') && odisCs.js.includes('hccg-triage.js'));
    assert.ok(odisCs.matches.every((m) => m.includes('hccg.gov.tw')));
    const edmsCs = manifest.content_scripts.find((c) => !c.world && (c.matches || []).includes('https://edms.hccg.gov.tw/DocEditorHome*'));
    assert.ok(edmsCs && edmsCs.js.includes('hccg-config.js') && edmsCs.js.includes('hccg-triage.js'));
    const edmsMainCs = manifest.content_scripts.find((c) => c.world === 'MAIN' && (c.matches || []).includes('https://edms.hccg.gov.tw/DocEditorHome*'));
    assert.ok(edmsMainCs && edmsMainCs.js.includes('edms-main.js'));
    const nssIso = manifest.content_scripts.find((c) => !c.world && (c.matches || []).includes('https://*.hc.edu.tw/nss/*'));
    const nssMain = manifest.content_scripts.find((c) => c.world === 'MAIN' && (c.matches || []).includes('https://*.hc.edu.tw/nss/*'));
    assert.ok(nssIso && nssIso.js.includes('nss.js') && nssIso.js.includes('panel.js'));
    assert.ok(nssMain && nssMain.js.includes('nss.js') && nssMain.js.includes('bridge-main.js'));
  });

  await test('background.js 與 options.js 放行新竹市 NSS 校網與 EDMS 視窗', () => {
    const nssUrl = 'https://www.demo.hc.edu.tw/nss/s/main/p/index';
    const fnCode = bgSrc.match(/function normalizeCreateUrl[\s\S]*?function resolveCreateUrl[\s\S]*?\n\}/)[0];
    const evalBg = new Function(fnCode + '\nreturn { normalizeCreateUrl, hasFullNewsParams };')();
    assert.strictEqual(evalBg.normalizeCreateUrl(nssUrl), nssUrl);
    assert.strictEqual(evalBg.hasFullNewsParams(nssUrl), true);
    assert.strictEqual(evalBg.normalizeCreateUrl('https://www.demo.evil.edu.tw/nss/s/main/p/index'), '');
    assert.ok(/edms\\\.\(\?:tycg\|hccg\)\\\.gov\\\.tw/.test(bgSrc), 'background.js 應同時允許 tycg 與 hccg EDMS');
    assert.ok(/\\\.\(\?:tyc\|hc\)\\\.edu\\\.tw\$/.test(optSrc), 'options.js 應同時允許 tyc 與 hc 校網');
  });

  await test('odis.hccg.gov.tw 模擬清單：紅綠燈標籤渲染、預設不勾自動傳送、紅旗強制鎖定', async () => {
    const html = `
      <table><tr>
        <td id="UltraWebTab1td0" class="UltraWebTab1_20">主辦公文(3)</td>
        <td id="UltraWebTab1td1" class="UltraWebTab1_0">受會公文(0)</td>
        <td id="UltraWebTab1td2" class="UltraWebTab1_0">決行公文(0)</td>
        <td id="UltraWebTab1td3" class="UltraWebTab1_0">會核公文(0)</td>
      </tr></table>
      <input type="submit" value="查  詢">
      <table id="UltraWebTab1__ctl0_FKI_GRID1">
        <tr><th></th><th>公文文號</th><th>來文機關</th><th>主旨</th><th>收創日期</th><th>限辦日期</th><th>處理狀態</th></tr>
        <tr id="row-green">
          <td><input type="image" id="UltraWebTab1__ctl0_FKI_GRID1_ctl03_ibtnSIGN" onclick="javascript:EDMS_Open_File('g')"></td>
          <td><a id="UltraWebTab1__ctl0_FKI_GRID1_ctl03_FKI_GDOC_SHOW1" onclick="javascript:js_clsGDOC.EDOCWinOpen('1159900001','999999999U');">1159900001</a><a id="UltraWebTab1__ctl0_FKI_GRID1_ctl03_hlGDOC_PK"></a></td>
          <td>範例教育局</td>
          <td>辦理教師AI增能研習工作坊，請轉知報名</td>
          <td>115/12/20</td><td>115/12/31</td><td>待辦</td>
        </tr>
        <tr id="row-red">
          <td><input type="image" id="UltraWebTab1__ctl0_FKI_GRID1_ctl04_ibtnSIGN" onclick="javascript:EDMS_Open_File('r')"></td>
          <td><a id="UltraWebTab1__ctl0_FKI_GRID1_ctl04_FKI_GDOC_SHOW1" onclick="javascript:js_clsGDOC.EDOCWinOpen('1159900002','999999999U');">1159900002</a><a id="UltraWebTab1__ctl0_FKI_GRID1_ctl04_hlGDOC_PK"></a></td>
          <td>範例教育局</td>
          <td>轉知資訊設備採購招標與補助經費核銷</td>
          <td>115/12/20</td><td>115/12/25</td><td>待辦</td>
        </tr>
        <tr id="row-yellow">
          <td><input type="image" id="UltraWebTab1__ctl0_FKI_GRID1_ctl05_ibtnSIGN" onclick="javascript:EDMS_Open_File('y')"></td>
          <td><a id="UltraWebTab1__ctl0_FKI_GRID1_ctl05_FKI_GDOC_SHOW1" onclick="javascript:js_clsGDOC.EDOCWinOpen('1159900003','999999999U');">1159900003</a><a id="UltraWebTab1__ctl0_FKI_GRID1_ctl05_hlGDOC_PK"></a></td>
          <td>範例學校</td>
          <td>檢送本市教育網路中心業務會議紀錄，請查照</td>
          <td>115/12/20</td><td>115/12/31</td><td>待辦</td>
        </tr>
      </table>`;

    // 情境 A：全新使用者尚未存過 signAutoSend → 新竹市預設不勾
    const dom1 = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://odis.hccg.gov.tw/USER/USER_LIST_WORK.aspx' });
    const W1 = dom1.window;
    Object.defineProperty(W1.HTMLElement.prototype, 'innerText', { get() { return this.textContent; }, configurable: true });
    const store1 = {};
    W1.chrome = {
      storage: {
        local: {
          get: (k, cb) => {
            const o = {};
            for (const x of [].concat(k)) if (x in store1) o[x] = store1[x];
            if (cb) cb(o);
            return Promise.resolve(o);
          },
          set: (v) => { Object.assign(store1, v); return Promise.resolve(); },
          remove: () => Promise.resolve(),
        },
        onChanged: { addListener() {} },
      },
      runtime: { sendMessage() {}, getManifest: () => ({ version: '1.9.97' }) },
    };
    W1.eval(readExt('edition.js'));
    W1.eval(readExt('hccg-config.js'));
    W1.eval(readExt('hccg-triage.js'));
    W1.eval(readExt('sign-templates.js'));
    W1.GW_APPLY_CONFIG({ ...HCCG.preset, classes: [{ cls: '019', name: '綜合業務', caseNo: '01' }] });
    W1.eval(readExt('odis.js'));
    await sleep(150);

    const d1 = W1.document;
    assert.ok(d1.querySelector('#row-green .gw-triage-pill.green'), '綠燈列應渲染 .gw-triage-pill.green');
    assert.ok(d1.querySelector('#row-red .gw-triage-pill.red'), '紅旗列應渲染 .gw-triage-pill.red');
    assert.ok(d1.querySelector('#row-yellow .gw-triage-pill.yellow'), '一般列應渲染 .gw-triage-pill.yellow');
    assert.strictEqual(d1.querySelector('#row-green .gw-triage-pill').textContent.includes('來文知悉'), true);

    d1.querySelector('#row-green .gw-btn.sign').click();
    await sleep(50);
    const greenCb = d1.querySelector('.gw-signmenu input[name="gw-auto"]');
    assert.ok(greenCb, '綠燈簽辦選單應有自動傳送勾選框');
    assert.strictEqual(greenCb.checked, false, '新竹市預設應為不勾選自動傳送（Level 2）');
    assert.strictEqual(greenCb.disabled, false);

    // 情境 B：即使先前存過 signAutoSend: true，紅旗列仍必須強制鎖定並輸出 autoSend: false
    store1.signAutoSend = true;
    d1.querySelector('#row-red .gw-btn.sign').click();
    await sleep(50);
    const redMenu = d1.querySelector('.gw-signmenu');
    assert.ok(redMenu.querySelector('.gw-red-warn'), '紅旗選單應顯示紅色警示框');
    const redCb = redMenu.querySelector('input[name="gw-auto"]');
    assert.strictEqual(redCb.checked, false, '紅旗列自動傳送必須為 false');
    assert.strictEqual(redCb.disabled, true, '紅旗列自動傳送必須停用');
    redMenu.querySelector('.gw-sm-tpl[data-i="0"]').click();
    await sleep(50);
    assert.ok(store1.pendingSign, '應寫入 pendingSign');
    assert.strictEqual(store1.pendingSign.docNo, '1159900002');
    assert.strictEqual(store1.pendingSign.autoSend, false, '紅旗列寫入的 autoSend 必須強制為 false');
    assert.strictEqual(store1.signAutoSend, true, '紅旗列不可覆寫使用者原本的 signAutoSend 偏好');
  });

  await test('新竹市版名稱、同事分享文案與 install-hccg.bat 均正確無桃園殘留', () => {
    assert.ok(manifest.name.includes('新竹市公文系統'), `manifest.name 應含「新竹市公文系統」，實際：${manifest.name}`);
    const guide = HCCG.buildShareGuide({ createUrl: 'https://www.demo.hc.edu.tw', version: 'v1.9.72' });
    assert.ok(guide.includes('install-hccg.bat'), '分享文案應含 install-hccg.bat');
    assert.ok(guide.includes('chrome://extensions'), '分享文案應含 chrome://extensions');
    assert.ok(guide.includes('https://www.demo.hc.edu.tw'), '分享文案應帶入預填校網網址');
    assert.ok(!guide.includes('mgngigfchifffeiajgekeeadcoglcfbe'), '新竹市分享文案不可含桃園商店 ID');
    const batPath = path.join(ROOT, 'scripts', 'install-hccg.bat');
    assert.ok(fs.existsSync(batPath), 'scripts/install-hccg.bat 應存在');
    const batRaw = fs.readFileSync(batPath);
    assert.strictEqual(batRaw.slice(0, 11).toString('binary'), '@echo off\r\n', 'install-hccg.bat 應無 BOM 且以 CRLF 開頭');
    const bat = batRaw.toString('utf8');
    assert.ok(!/(?<!\r)\n/.test(bat), 'install-hccg.bat 不可含單獨 LF 換行');
    assert.ok(!/chcp\s+65001/i.test(bat), 'install-hccg.bat 不可使用 chcp 65001');
    const markerIdx = bat.indexOf('###POWERSHELL###');
    assert.ok(markerIdx > 0, 'install-hccg.bat 應含 ###POWERSHELL### 分隔標記');
    assert.ok(/^[\x00-\x7F]*$/.test(bat.slice(0, markerIdx)), 'install-hccg.bat 標頭區段必須為純 ASCII');
    assert.ok(bat.includes('WriteAllText'), 'install-hccg.bat 應透過 WriteAllText 寫出 UTF-8 BOM ps1');
    assert.ok(bat.includes('LOCALAPPDATA'), 'install-hccg.bat 應安裝至 LOCALAPPDATA');
    assert.ok(bat.includes('Tls12'), 'install-hccg.bat 應啟用 TLS 1.2');
    assert.ok(bat.includes('-UseBasicParsing'), 'install-hccg.bat 應使用 -UseBasicParsing');
    assert.ok(bat.includes('Set-Clipboard'), 'install-hccg.bat 應自動複製路徑至剪貼簿');
    assert.ok(bat.includes('clip.exe'), 'install-hccg.bat 應保留 clip.exe 剪貼簿備援');
    assert.ok(bat.includes('Update-HCCG-Gongwen.lnk'), 'install-hccg.bat 應建立桌面更新捷徑');
    assert.ok(bat.includes('-Recurse -File'), 'install-hccg.bat 應逐檔複製避免 PowerShell 5.1 巢狀嵌套');
    assert.ok(!bat.includes("Copy-Item -Path (Join-Path $src '*')"), 'install-hccg.bat 不可使用會造成嵌套的資料夾 Copy-Item');

    const updBatRaw = fs.readFileSync(path.join(ROOT, 'scripts', 'update-hccg.bat'));
    assert.strictEqual(updBatRaw.slice(0, 11).toString('binary'), '@echo off\r\n', 'update-hccg.bat 應無 BOM 且以 CRLF 開頭');
    const updBat = updBatRaw.toString('utf8');
    assert.ok(!/(?<!\r)\n/.test(updBat), 'update-hccg.bat 不可含單獨 LF 換行');
    assert.ok(/^[\x00-\x7F]*$/.test(updBat), 'update-hccg.bat 必須為 100% 純 ASCII');
    assert.ok(!/chcp\s+65001/i.test(updBat), 'update-hccg.bat 不可使用 chcp 65001');

    const ps1Raw = fs.readFileSync(path.join(ROOT, 'scripts', 'update-hccg.ps1'));
    assert.strictEqual(ps1Raw.slice(0, 3).toString('hex'), 'efbbbf', 'update-hccg.ps1 應含 UTF-8 BOM');
    const ps1 = ps1Raw.toString('utf8');
    assert.ok(!/(?<!\r)\n/.test(ps1), 'update-hccg.ps1 不可含單獨 LF 換行');
    assert.ok(ps1.includes('-Recurse -File'), 'update-hccg.ps1 應逐檔複製避免 PowerShell 5.1 巢狀嵌套');
    assert.ok(!ps1.includes("Copy-Item -Path (Join-Path $src '*')"), 'update-hccg.ps1 不可使用會造成嵌套的資料夾 Copy-Item');
  });

  await test('阿凱老師回饋的誤亮綠燈案例與高風險實務主旨均不可亮綠燈', () => {
    const mustBeRed = [
      '有關貴校教師疑似不適任情事，請依規定辦理',
      '流感群聚案件，請落實健康監測並立即通報衛生單位',
      '請各校於12月30日前完成線上填寫，逕上傳成果',
      '有關貴校教師申請育嬰留職停薪一案',
      '有關校園疑似性別事件處理程序，請查明見復',
      '請於115年12月20日前查明並函復辦理情形',
      '有關貴校疑似校園霸凌事件，請依規定啟動調查',
      '有關學生校安通報後續追蹤，請於3日內回報',
      '請各校盤點資訊財產並於月底前繳交報廢清冊',
      '檢送本市資通安全維護計畫稽核缺失改善表，請限期改善',
      '有關家長陳情課後照顧班退費爭議，請查處見復',
    ];
    for (const subj of mustBeRed) {
      const r = TRIAGE.evaluate({ subject: subj, templates: tpls });
      assert.notStrictEqual(r.level, 'green', `${subj} 絕不可亮綠燈`);
      assert.strictEqual(r.level, 'red', `${subj} 應為紅燈，實際 ${r.level}`);
      assert.strictEqual(r.blockAutoSend, true, `${subj} 應鎖定自動傳送`);
      assert.strictEqual(r.rec, null);
    }
    const mustBeYellow = [
      '函轉教育部修正○○辦法，請轉知所屬知悉',
      '檢送115年度校務發展計畫核定本，請查照辦理',
      '檢送本市國民中小學學區異動公告',
      '有關貴校教師課務安排疑義，請卓處',
    ];
    for (const subj of mustBeYellow) {
      const r = TRIAGE.evaluate({ subject: subj, templates: tpls });
      assert.strictEqual(r.level, 'yellow', `${subj} 應為黃燈（不可誤亮綠燈），實際 ${r.level}`);
      assert.strictEqual(r.blockAutoSend, false);
      assert.strictEqual(r.rec, null);
    }
    const missing = TRIAGE.evaluateText('', tpls, { requireSubject: true });
    assert.strictEqual(missing.blockAutoSend, true, '缺主旨且 requireSubject=true 應鎖定自動傳送');
    assert.strictEqual(missing.missingSubject, true);
    const missingUrgent = TRIAGE.evaluateText('', tpls, { metaText: '最速件', requireSubject: true });
    assert.strictEqual(missingUrgent.level, 'red', '缺主旨但速別欄有最速件仍應直接判紅');
    assert.strictEqual(missingUrgent.blockAutoSend, true);
    assert.strictEqual(missingUrgent.missingSubject, false);
  });

  await test('edms.hccg.gov.tw 模擬編輯器：速別最速件／密等密／未選取 option 不誤鎖／讀不到主旨鎖定', async () => {
    const runEdmsScenario = async (bodyHtml) => {
      const dom = new JSDOM(`<!doctype html><body>${bodyHtml}</body>`, {
        runScripts: 'outside-only',
        pretendToBeVisual: true,
        url: 'https://edms.hccg.gov.tw/DocEditorHome',
      });
      const W = dom.window;
      let root = null;
      const origAttach = W.Element.prototype.attachShadow;
      W.Element.prototype.attachShadow = function (o) { root = origAttach.call(this, o); return root; };
      const posted = [];
      const store = {
        signAutoSend: true,
        gwConfig: { ...HCCG.preset, classes: [{ cls: '019', name: '綜合業務', caseNo: '01' }] },
      };
      W.addEventListener('message', (ev) => {
        if (ev.data && ev.data.type === 'GW_SIGN_FILL') posted.push(ev.data.job);
      });
      W.chrome = {
        storage: {
          local: {
            get: (k, cb) => {
              const o = {};
              for (const x of [].concat(k)) if (x in store) o[x] = store[x];
              if (cb) cb(o);
              return Promise.resolve(o);
            },
            set: (v) => { Object.assign(store, v); return Promise.resolve(); },
            remove: () => Promise.resolve(),
          },
          onChanged: { addListener() {} },
        },
        runtime: { sendMessage() {}, getManifest: () => ({ version: '1.9.97' }) },
      };
      W.eval(readExt('edition.js'));
      W.eval(readExt('hccg-config.js'));
      W.eval(readExt('hccg-triage.js'));
      W.eval(readExt('sign-templates.js'));
      W.GW_APPLY_CONFIG({ ...HCCG.preset, classes: [{ cls: '019', name: '綜合業務', caseNo: '01' }] });
      W.eval(readExt('edms.js'));
      await sleep(120);
      const autoCb = root.querySelector('.auto');
      const listHtml = root.querySelector('.list').innerHTML;
      const stateBeforeClick = { checked: autoCb.checked, disabled: autoCb.disabled, listHtml };
      const tplBtn = root.querySelector('.tpl[data-i="0"]');
      if (tplBtn) tplBtn.click();
      await sleep(40);
      return { stateBeforeClick, job: posted[0], store };
    };

    // (1) 速別欄為最速件、主旨不含最速件
    const s1 = await runEdmsScenario('<div>速別：最速件</div><div>主旨：辦理教師AI增能研習工作坊</div>');
    assert.strictEqual(s1.stateBeforeClick.checked, false, '速別最速件應強制不勾自動傳送');
    assert.strictEqual(s1.stateBeforeClick.disabled, true, '速別最速件應停用自動傳送框');
    assert.ok(s1.stateBeforeClick.listHtml.includes('紅旗公文'), '速別最速件應顯示紅旗警示');
    assert.strictEqual(s1.job.autoSend, false, '速別最速件送出的 autoSend 必為 false');
    assert.strictEqual(s1.store.signAutoSend, true, '速別最速件不可覆寫使用者 signAutoSend');

    // (2) 密等欄為「密」、主旨不含密件
    const s2 = await runEdmsScenario('<div>密等及解密條件或保密期限：密</div><div>主旨：辦理教師AI增能研習工作坊</div>');
    assert.strictEqual(s2.stateBeforeClick.checked, false, '密等為密應強制不勾自動傳送');
    assert.strictEqual(s2.stateBeforeClick.disabled, true, '密等為密應停用自動傳送框');
    assert.strictEqual(s2.job.autoSend, false, '密等為密送出的 autoSend 必為 false');
    assert.strictEqual(s2.store.signAutoSend, true, '密等為密不可覆寫使用者 signAutoSend');

    // (3) <select> 選中普通件，未選中 option 含最速件 → 不可誤鎖
    const s3 = await runEdmsScenario('<div><select id="ddlSpeed"><option selected>普通件</option><option>最速件</option></select></div><div>主旨：辦理教師AI增能研習工作坊</div>');
    assert.strictEqual(s3.stateBeforeClick.disabled, false, '未選取的最速件 option 不可誤鎖');
    assert.strictEqual(s3.stateBeforeClick.checked, true, '未誤鎖時應恢復使用者已存偏好 true');
    assert.strictEqual(s3.job.autoSend, true);

    // (4) 完全讀不到主旨 → 先鎖定自動傳送
    const s4 = await runEdmsScenario('<div>公文編輯器載入中，尚無主旨內容</div>');
    assert.strictEqual(s4.stateBeforeClick.checked, false, '讀不到主旨應強制不勾自動傳送');
    assert.strictEqual(s4.stateBeforeClick.disabled, true, '讀不到主旨應停用自動傳送框');
    assert.ok(s4.stateBeforeClick.listHtml.includes('尚未讀到公文主旨'), '應提示尚未讀到公文主旨');
    assert.strictEqual(s4.job.autoSend, false, '讀不到主旨送出的 autoSend 必為 false');
    assert.strictEqual(s4.store.signAutoSend, true, '讀不到主旨不可覆寫使用者 signAutoSend');
  });

  await test('background.js isEdmsSender、options.js isNssHome 與分享文案 Gmail 提醒均正確', () => {
    assert.ok(/function isEdmsSender[\s\S]{0,200}edms\\\.\(\?:tycg\|hccg\)\\\.gov\\\.tw/.test(bgSrc), 'isEdmsSender 應同時放行 tycg 與 hccg EDMS');
    const isNssHomeCode = optSrc.match(/function isNssHome\(u\)[\s\S]*?\n  \}/)[0];
    const isNssHome = new Function(`${isNssHomeCode}; return isNssHome;`)();
    assert.strictEqual(isNssHome('https://www.demo.hc.edu.tw/nss/s/main/p/index'), true, '應辨識 NSS 首頁');
    assert.strictEqual(isNssHome('https://www.demo.hc.edu.tw/nss/s/main/p/staff1'), false, '處室公告頁不應誤判為首頁');
    const guide = HCCG.buildShareGuide({ createUrl: 'https://www.demo.hc.edu.tw/nss/s/main/p/staff1', version: 'v1.9.84' });
    assert.ok(guide.includes('Gmail') && guide.includes('.bat'), 'buildShareGuide 應提醒勿用 Gmail 夾帶 .bat');
    assert.ok(guide.includes('/nss/s/main/p/staff1'), 'buildShareGuide 應建議處室公告頁網址');
    const docMd = fs.readFileSync(path.join(ROOT, 'docs', 'HSINCHU-INSTALL.md'), 'utf8');
    assert.ok(docMd.includes('Gmail') && docMd.includes('封鎖 `.bat`'), 'HSINCHU-INSTALL.md 應提醒 Gmail 會封鎖 .bat');
    assert.ok(docMd.includes('/nss/s/main/p/staff1'), 'HSINCHU-INSTALL.md 應示範處室公告頁網址');
  });

  await test('extension/ 內所有介面與說明檔（不含 vendor/）皆無「桃園」殘留', () => {
    const hits = [];
    const walk = (dir) => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (ent.name === 'vendor') continue;
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) walk(full);
        else if (/\.(js|html|json)$/i.test(ent.name)) {
          const text = fs.readFileSync(full, 'utf8');
          if (text.includes('桃園')) hits.push(path.relative(ROOT, full));
        }
      }
    };
    walk(path.join(ROOT, 'extension'));
    assert.deepStrictEqual(hits, [], `仍含「桃園」的檔案：${hits.join(', ')}`);
  });

  await test('edms.hccg.gov.tw 從清單帶入 pendingSign（tryPending）會再檢查紅旗與缺主旨', async () => {
    const runPendingScenario = async (docNo, bodyHtml) => {
      const dom = new JSDOM(`<!doctype html><body>${bodyHtml}</body>`, {
        runScripts: 'outside-only',
        pretendToBeVisual: true,
        url: 'https://edms.hccg.gov.tw/DocEditorHome',
      });
      const W = dom.window;
      let root = null;
      const origAttach = W.Element.prototype.attachShadow;
      W.Element.prototype.attachShadow = function (o) { root = origAttach.call(this, o); return root; };
      const posted = [];
      const store = {
        signAutoSend: true,
        gwConfig: { ...HCCG.preset, classes: [{ cls: '019', name: '綜合業務', caseNo: '01' }] },
        pendingSign: {
          docNo,
          ts: Date.now(),
          label: '來文知悉，轉知校內教師，公告校網',
          text: '擬：來文知悉，轉知校內教師，公告校網',
          level: '第二層決行',
          fileClass: '019',
          caseNo: '01',
          autoSend: true,
        },
      };
      W.addEventListener('message', (ev) => {
        if (ev.data && ev.data.type === 'GW_SIGN_FILL') posted.push(ev.data.job);
      });
      W.chrome = {
        storage: {
          local: {
            get: (k, cb) => {
              const o = {};
              for (const x of [].concat(k)) if (x in store) o[x] = store[x];
              if (cb) cb(o);
              return Promise.resolve(o);
            },
            set: (v) => { Object.assign(store, v); return Promise.resolve(); },
            remove: (k) => { for (const x of [].concat(k)) delete store[x]; return Promise.resolve(); },
          },
          onChanged: { addListener() {} },
        },
        runtime: { sendMessage() {}, getManifest: () => ({ version: '1.9.97' }) },
      };
      W.eval(readExt('edition.js'));
      W.eval(readExt('hccg-config.js'));
      W.eval(readExt('hccg-triage.js'));
      W.eval(readExt('sign-templates.js'));
      W.GW_APPLY_CONFIG({ ...HCCG.preset, classes: [{ cls: '019', name: '綜合業務', caseNo: '01' }] });
      W.eval(readExt('edms.js'));
      await sleep(160);
      const toastText = root.querySelector('.toast-msg').textContent;
      const autoCb = root.querySelector('.auto');
      return { job: posted[0], toastText, autoChecked: autoCb.checked, autoDisabled: autoCb.disabled, store };
    };

    const p1 = await runPendingScenario('1159900010', '<div>文號1159900010</div><div>速別：最速件</div><div>主旨：辦理教師AI增能研習工作坊</div>');
    assert.ok(p1.job, '應送出 GW_SIGN_FILL');
    assert.strictEqual(p1.job.autoSend, false, '清單帶入但編輯頁為最速件時應降級 autoSend=false');
    assert.ok(p1.toastText.includes('已強制取消自動傳送'), `應提示已強制取消自動傳送，實際：${p1.toastText}`);
    assert.strictEqual(p1.autoDisabled, true);
    assert.strictEqual(p1.store.signAutoSend, true, '不可覆寫使用者原本的 signAutoSend');

    const p2 = await runPendingScenario('1159900011', '<div>文號1159900011</div><div>密等及解密條件或保密期限：密</div><div>主旨：辦理教師AI增能研習工作坊</div>');
    assert.ok(p2.job, '應送出 GW_SIGN_FILL');
    assert.strictEqual(p2.job.autoSend, false, '清單帶入但編輯頁密等為密時應降級 autoSend=false');
    assert.ok(p2.toastText.includes('已強制取消自動傳送'));

    const p3 = await runPendingScenario('1159900012', '<div>文號1159900012</div><div>編輯器內容載入中</div>');
    assert.ok(p3.job, '應送出 GW_SIGN_FILL');
    assert.strictEqual(p3.job.autoSend, false, '清單帶入但編輯頁讀不到主旨時應降級 autoSend=false');
    assert.ok(p3.toastText.includes('尚未讀到公文主旨'), `應提示尚未讀到公文主旨，實際：${p3.toastText}`);

    const p4 = await runPendingScenario('1159900013', '<div>文號1159900013</div><div>速別：普通件</div><div>主旨：辦理教師AI增能研習工作坊</div>');
    assert.ok(p4.job, '應送出 GW_SIGN_FILL');
    assert.strictEqual(p4.job.autoSend, true, '普通件且綠燈主旨應保留使用者勾選的 autoSend=true');
  });

  await test('「…前報名」與「…前完成報名」不誤亮紅燈，真報府／提報名冊／回報仍為紅燈', () => {
    const shouldBeGreen = [
      '檢送「AI教學應用增能研習」實施計畫，請轉知教師於1月5日前報名',
      '辦理115年度教師數位學習工作坊，請於12月20日前至全國教師在職進修網線上報名',
      '轉知本市學生創客競賽報名簡章，請鼓勵學生於1月10日前完成報名',
      '轉知全國學生美術比賽，請於3月15日前完成線上報名',
    ];
    for (const subj of shouldBeGreen) {
      const r = TRIAGE.evaluate({ subject: subj, templates: tpls });
      assert.strictEqual(r.level, 'green', `${subj} 應為綠燈，實際 ${r.level}（${r.reasons.join('、')}）`);
      assert.strictEqual(r.blockAutoSend, false);
    }

    const shouldBeRed = [
      '請各校於1月5日前報府備查',
      '請各校於1月5日前提報名冊',
      '轉知教師AI研習，請於1月5日前報名並回報參加人數',
    ];
    for (const subj of shouldBeRed) {
      const r = TRIAGE.evaluate({ subject: subj, templates: tpls });
      assert.strictEqual(r.level, 'red', `${subj} 應為紅燈，實際 ${r.level}`);
      assert.strictEqual(r.blockAutoSend, true);
    }
  });

  await test('evaluateRow 排除來文機關欄不誤亮紅燈，但主旨紅旗與處理狀態最速件仍判紅', () => {
    const makeRow = (agency, subject, status = '待辦') => {
      const dom = new JSDOM(`<!doctype html><body><table>
        <tr><th></th><th>公文文號</th><th>來文機關</th><th>主旨</th><th>處理狀態</th></tr>
        <tr id="target"><td></td><td>1159900099</td><td>${agency}</td><td>${subject}</td><td>${status}</td></tr>
      </table></body>`);
      return dom.window.document.getElementById('target');
    };

    const g1 = TRIAGE.evaluateRow(makeRow('新竹市衛生局', '檢送反毒宣導海報，歡迎推廣'), { agency: '新竹市衛生局', subject: '檢送反毒宣導海報，歡迎推廣' }, tpls);
    assert.strictEqual(g1.level, 'green', `衛生局宣導應為綠燈，實際 ${g1.level}（${g1.reasons.join('、')}）`);

    const g2 = TRIAGE.evaluateRow(makeRow('新竹市政府主計處', '檢送本府網路系統停機維護通知，請查照'), { agency: '新竹市政府主計處', subject: '檢送本府網路系統停機維護通知，請查照' }, tpls);
    assert.strictEqual(g2.level, 'green', `主計處停機維護應為綠燈，實際 ${g2.level}（${g2.reasons.join('、')}）`);

    const g3 = TRIAGE.evaluateRow(makeRow('新竹市政府政風處', '轉知廉潔宣導短片，歡迎推廣'), { agency: '新竹市政府政風處', subject: '轉知廉潔宣導短片，歡迎推廣' }, tpls);
    assert.strictEqual(g3.level, 'green', `政風處宣導短片應為綠燈，實際 ${g3.level}（${g3.reasons.join('、')}）`);

    const r1 = TRIAGE.evaluateRow(makeRow('新竹市衛生局', '流感群聚案件，請落實健康監測並立即通報衛生單位'), { agency: '新竹市衛生局', subject: '流感群聚案件，請落實健康監測並立即通報衛生單位' }, tpls);
    assert.strictEqual(r1.level, 'red', '主旨含群聚／通報仍應為紅燈');
    assert.strictEqual(r1.blockAutoSend, true);

    const r2 = TRIAGE.evaluateRow(makeRow('範例教育局', '辦理教師AI增能研習工作坊', '最速件 待辦'), { agency: '範例教育局', subject: '辦理教師AI增能研習工作坊' }, tpls);
    assert.strictEqual(r2.level, 'red', '非機關欄位（處理狀態）含最速件仍應為紅燈');
    assert.strictEqual(r2.blockAutoSend, true);

    const makeDueRow = (subject) => {
      const dom = new JSDOM(`<!doctype html><body><table>
        <tr><th></th><th>公文文號</th><th>來文機關</th><th>主旨</th><th>限辦日期</th><th>處理狀態</th></tr>
        <tr id="target"><td></td><td>1159900098</td><td>範例教育局</td><td>${subject}</td><td>115/12/20 <span class="gw-due-pill">逾期3天</span></td><td>待辦</td></tr>
      </table></body>`);
      return dom.window.document.getElementById('target');
    };
    const dueGreen = TRIAGE.evaluateRow(makeDueRow('辦理教師AI增能研習工作坊，請轉知報名'), { agency: '範例教育局', subject: '辦理教師AI增能研習工作坊，請轉知報名' }, tpls);
    assert.strictEqual(dueGreen.level, 'green', `.gw-due-pill 的「逾期3天」不可誤觸人事紅旗，實際 ${dueGreen.level}（${dueGreen.reasons.join('、')}）`);
    assert.strictEqual(dueGreen.blockAutoSend, false);
  });

  await test('高優先漏網防線：派員／選派／回傳／網安／敘獎／期限／補正／特別件判紅，修正案／落實／錄取通知降黃燈，衛生局宣導與主計處維護維持綠燈', () => {
    const mustBeRed = [
      '辦理115年度「資安暨個資管理」增能研習，請各校務必派員參加',
      '辦理115年度「雙語教學」工作坊，請各校選派教師參加',
      '轉知本市學生創客競賽報名簡章，請各校於賽後回傳成果照片',
      '疑似流感病例請立即通報衛生局配合疫調作業',
      '召開115年度校舍耐震補強工程工作坊，請派員出席',
      '檢送115年度國中教育會考監試人員講習研習，請派員參加',
      '函請貴校協助提供場地辦理115年學生創客競賽',
      '請貴校派員出席115年度「AI科技增能工作坊」並擔任講師',
      '請貴校推薦教師參加115年度數位學習種子教師培訓課程',
      '有關貴校學生參加全國科展獲獎敘獎事宜，請依規定辦理',
      '檢送「115年度校園網路安全維護通知」，請檢視貴校防火牆規則',
      '檢送本市校網主機例行維護通知暨系統移轉作業，請配合測試',
      '有關貴校「學年度行事曆」同意備查，惟部分日期請修正',
      '請貴校依限於文到3日內補正資料',
      '請各校於1月15日前完成環境檢核',
      '【特別件】轉知本市學生創客競賽簡章',
    ];
    for (const subj of mustBeRed) {
      const r = TRIAGE.evaluate({ subject: subj, templates: tpls });
      assert.strictEqual(r.level, 'red', `${subj} 應為紅燈，實際 ${r.level}（${r.reasons.join('、')}）`);
      assert.strictEqual(r.blockAutoSend, true, `${subj} 應鎖定自動傳送`);
      assert.strictEqual(r.rec, null);
    }

    const mustBeYellow = [
      '轉知115年全中運競賽規則修正案，請依規定辦理',
      '轉知「校園反霸凌宣導」執行情形，請各校落實辦理',
      '辦理115年度「新進代理教師」職前研習，請貴校通知錄取人員參加',
      '有關貴校提報之「資訊設備更新計畫」同意備查，請依計畫執行',
      '有關貴校「課程計畫」同意備查，惟仍請注意授課時數',
    ];
    for (const subj of mustBeYellow) {
      const r = TRIAGE.evaluate({ subject: subj, templates: tpls });
      assert.strictEqual(r.level, 'yellow', `${subj} 應降為黃燈，實際 ${r.level}（${r.reasons.join('、')}）`);
      assert.strictEqual(r.blockAutoSend, false);
      assert.strictEqual(r.rec, null);
    }

    const mustBeGreen = [
      '轉知「閱讀推廣」推薦書單宣導海報，歡迎推廣',
      '函轉新竹市衛生局「口腔保健宣導海報」，歡迎推廣',
      '轉知本府主計處「系統停機維護通知」，請查照',
    ];
    for (const subj of mustBeGreen) {
      const r = TRIAGE.evaluate({ subject: subj, templates: tpls });
      assert.strictEqual(r.level, 'green', `${subj} 應維持綠燈，實際 ${r.level}（${r.reasons.join('、')}）`);
      assert.strictEqual(r.blockAutoSend, false);
    }
  });

  await test('edms.hccg.gov.tw 速別「特別件」會強制鎖定並降級 pendingSign autoSend', async () => {
    const dom = new JSDOM('<!doctype html><body><div>文號1159900014</div><div>速別：特別件</div><div>主旨：辦理教師AI增能研習工作坊</div></body>', {
      runScripts: 'outside-only',
      pretendToBeVisual: true,
      url: 'https://edms.hccg.gov.tw/DocEditorHome',
    });
    const W = dom.window;
    let root = null;
    const origAttach = W.Element.prototype.attachShadow;
    W.Element.prototype.attachShadow = function (o) { root = origAttach.call(this, o); return root; };
    const posted = [];
    const store = {
      signAutoSend: true,
      gwConfig: { ...HCCG.preset, classes: [{ cls: '019', name: '綜合業務', caseNo: '01' }] },
      pendingSign: {
        docNo: '1159900014',
        ts: Date.now(),
        label: '來文知悉，轉知校內教師，公告校網',
        text: '擬：來文知悉，轉知校內教師，公告校網',
        level: '第二層決行',
        fileClass: '019',
        caseNo: '01',
        autoSend: true,
      },
    };
    W.addEventListener('message', (ev) => {
      if (ev.data && ev.data.type === 'GW_SIGN_FILL') posted.push(ev.data.job);
    });
    W.chrome = {
      storage: {
        local: {
          get: (k, cb) => {
            const o = {};
            for (const x of [].concat(k)) if (x in store) o[x] = store[x];
            if (cb) cb(o);
            return Promise.resolve(o);
          },
          set: (v) => { Object.assign(store, v); return Promise.resolve(); },
          remove: (k) => { for (const x of [].concat(k)) delete store[x]; return Promise.resolve(); },
        },
        onChanged: { addListener() {} },
      },
      runtime: { sendMessage() {}, getManifest: () => ({ version: '1.9.97' }) },
    };
    W.eval(readExt('edition.js'));
    W.eval(readExt('hccg-config.js'));
    W.eval(readExt('hccg-triage.js'));
    W.eval(readExt('sign-templates.js'));
    W.GW_APPLY_CONFIG({ ...HCCG.preset, classes: [{ cls: '019', name: '綜合業務', caseNo: '01' }] });
    W.eval(readExt('edms.js'));
    await sleep(160);
    assert.ok(posted[0], '應送出 GW_SIGN_FILL');
    assert.strictEqual(posted[0].autoSend, false, '特別件應降級 autoSend=false');
    assert.strictEqual(root.querySelector('.auto').checked, false);
    assert.strictEqual(root.querySelector('.auto').disabled, true);
    assert.strictEqual(store.signAutoSend, true, '特別件不可覆寫使用者 signAutoSend');
  });

  await test('odis.hccg.gov.tw 受會公文（reviewTab）：紅旗列顯示警示並鎖定紫色選單，綠燈列維持乾淨', async () => {
    const html = `
      <table><tr>
        <td id="UltraWebTab1td0" class="UltraWebTab1_0">主辦公文(0)</td>
        <td id="UltraWebTab1td1" class="UltraWebTab1_20">受會公文(2)</td>
        <td id="UltraWebTab1td2" class="UltraWebTab1_0">決行公文(0)</td>
        <td id="UltraWebTab1td3" class="UltraWebTab1_0">會核公文(0)</td>
      </tr></table>
      <input type="submit" value="查  詢">
      <table id="UltraWebTab1__ctl1_FKI_GRID1">
        <tr><th></th><th>公文文號</th><th>來文機關</th><th>主旨</th><th>收創日期</th><th>限辦日期</th><th>處理狀態</th></tr>
        <tr id="rev-red">
          <td><input type="image" id="UltraWebTab1__ctl1_FKI_GRID1_ctl03_ibtnSIGN" onclick="javascript:EDMS_Open_File('rr')"></td>
          <td><a id="UltraWebTab1__ctl1_FKI_GRID1_ctl03_FKI_GDOC_SHOW1" onclick="javascript:js_clsGDOC.EDOCWinOpen('1159900021','999999999U');">1159900021</a><a id="UltraWebTab1__ctl1_FKI_GRID1_ctl03_hlGDOC_PK"></a></td>
          <td>範例教育局</td>
          <td>辦理資訊設備採購與補助經費核銷</td>
          <td>115/12/20</td><td>115/12/25</td><td>受會中</td>
        </tr>
        <tr id="rev-green">
          <td><input type="image" id="UltraWebTab1__ctl1_FKI_GRID1_ctl04_ibtnSIGN" onclick="javascript:EDMS_Open_File('rg')"></td>
          <td><a id="UltraWebTab1__ctl1_FKI_GRID1_ctl04_FKI_GDOC_SHOW1" onclick="javascript:js_clsGDOC.EDOCWinOpen('1159900022','999999999U');">1159900022</a><a id="UltraWebTab1__ctl1_FKI_GRID1_ctl04_hlGDOC_PK"></a></td>
          <td>範例教育局</td>
          <td>辦理教師AI增能研習工作坊</td>
          <td>115/12/20</td><td>115/12/31</td><td>受會中</td>
        </tr>
      </table>`;
    const dom = new JSDOM(html, {
      runScripts: 'outside-only',
      pretendToBeVisual: true,
      url: 'https://odis.hccg.gov.tw/USER/USER_LIST_WORK_Support.aspx',
    });
    const W = dom.window;
    Object.defineProperty(W.HTMLElement.prototype, 'innerText', { get() { return this.textContent; }, configurable: true });
    const store = { signAutoSend: true };
    W.chrome = {
      storage: {
        local: {
          get: (k, cb) => {
            const o = {};
            for (const x of [].concat(k)) if (x in store) o[x] = store[x];
            if (cb) cb(o);
            return Promise.resolve(o);
          },
          set: (v) => { Object.assign(store, v); return Promise.resolve(); },
          remove: () => Promise.resolve(),
        },
        onChanged: { addListener() {} },
      },
      runtime: { sendMessage() {}, getManifest: () => ({ version: '1.9.97' }) },
    };
    W.eval(readExt('edition.js'));
    W.eval(readExt('hccg-config.js'));
    W.eval(readExt('hccg-triage.js'));
    W.eval(readExt('sign-templates.js'));
    W.GW_APPLY_CONFIG({ ...HCCG.preset, classes: [{ cls: '019', name: '綜合業務', caseNo: '01' }] });
    W.eval(readExt('odis.js'));
    await sleep(150);

    const d = W.document;
    assert.ok(d.querySelector('#rev-red .gw-triage-pill.red'), '受會紅旗列應顯示 .gw-triage-pill.red');
    assert.strictEqual(d.querySelector('#rev-green .gw-triage-pill'), null, '受會非紅旗列應保持乾淨不加標籤');

    d.querySelector('#rev-red .gw-btn.sign').click();
    await sleep(50);
    const menu = d.querySelector('.gw-signmenu');
    assert.ok(menu && menu.querySelector('.gw-red-warn'), '受會紅旗紫色選單應顯示 .gw-red-warn');
    const cb = menu.querySelector('input[name="gw-auto"]');
    assert.strictEqual(cb.checked, false, '受會紅旗選單自動傳送必為 false');
    assert.strictEqual(cb.disabled, true, '受會紅旗選單自動傳送必停用');
    menu.querySelector('.gw-sm-tpl[data-i="0"]').click();
    await sleep(50);
    assert.ok(store.pendingSign, '應寫入 pendingSign');
    assert.strictEqual(store.pendingSign.docNo, '1159900021');
    assert.strictEqual(store.pendingSign.autoSend, false, '受會紅旗列寫入的 autoSend 必為 false');
    assert.strictEqual(store.signAutoSend, true, '不可覆寫使用者原本的 signAutoSend');
  });

  await test('NSS.pickCategory、CATEGORY_ALIASES 與 categoryNote 正確對應且絕不選榮譽事項／榮譽榜', () => {
    const NSS = require(path.join(ROOT, 'extension', 'nss.js'));
    const available = ['一般公告', '榮譽事項', '國中升學資訊', '高中升學資訊', '研習訊息', '學生事務', '獎學金訊息'];
    assert.ok(NSS.CATEGORY_ALIASES && Array.isArray(NSS.CATEGORY_ALIASES['研習公告']), '應匯出 CATEGORY_ALIASES');
    assert.strictEqual(NSS.CATEGORY_SYNONYMS, undefined, '已改用上游 CATEGORY_ALIASES');
    assert.strictEqual(NSS.pickCategory(['研習公告', '最新消息'], available), '研習訊息');
    assert.strictEqual(NSS.pickCategory(['轉知訊息', '最新消息'], available), '一般公告');
    assert.strictEqual(NSS.pickCategory(['最新消息'], available), '一般公告');
    assert.strictEqual(NSS.pickCategory(['榮譽事項'], available), '');
    assert.strictEqual(NSS.pickCategory(['榮譽榜'], ['榮譽榜', '一般公告']), '');
    assert.ok(NSS.expandCategoryTargets('研習公告').includes('研習訊息'));
    assert.ok(!NSS.expandCategoryTargets('研習公告').some((x) => NSS.isHonorCategory(x)));
    const note = NSS.categoryNote('研習公告', '整合性公告-研習訊息');
    assert.ok(note.includes('整合性公告-研習訊息') && note.includes('校網沒有「研習公告」'), `categoryNote 應提示實際選到的名稱，實際：${note}`);
  });

  await test('NSS.fillCategory 與 fillPublisher 模擬新竹市表單：回傳實際名稱、不猜轉知訊息、並防誤點背景首頁連結', async () => {
    const NSS = require(path.join(ROOT, 'extension', 'nss.js'));
    const dom = new JSDOM(`<!doctype html><body>
      <ul id="bg-tabs">
        <li id="bg-tab">研習訊息</li>
        <li id="bg-honor">榮譽事項</li>
      </ul>
      <a id="bg-link" href="https://school.invalid/office">資訊組</a>
      <div class="pub-wrap">
        <label for="pub-input">發布者</label>
        <input id="pub-input" type="text">
      </div>
      <div class="cat-wrap">
        <button id="cat-btn" type="button" class="ct-btn btn-sm btn-Muted">分類</button>
        <ul id="cat-menu" class="dropdown-menu" style="display:none">
          <li id="opt-general" class="dropdown-item-m ct-ripple">整合性公告-一般公告</li>
          <li id="opt-honor" class="dropdown-item-m ct-ripple">整合性公告-榮譽事項</li>
          <li id="opt-study" class="dropdown-item-m ct-ripple">整合性公告-研習訊息</li>
        </ul>
      </div>
      <table id="sync-tbl"></table>
    </body>`, { pretendToBeVisual: true });
    const W = dom.window;
    const d = W.document;
    // JSDOM 無排版引擎，依 inline display 模擬 getBoundingClientRect()
    W.HTMLElement.prototype.getBoundingClientRect = function () {
      let cur = this;
      while (cur && cur.nodeType === 1) {
        if (cur.style && cur.style.display === 'none') return { width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 };
        cur = cur.parentElement;
      }
      return { width: 120, height: 28, top: 10, left: 10, right: 130, bottom: 38 };
    };
    let bgClicks = 0;
    let bgLinkClicks = 0;
    let honorClicks = 0;
    d.getElementById('bg-tab').addEventListener('click', () => { bgClicks++; });
    d.getElementById('bg-link').addEventListener('click', (e) => { e.preventDefault(); bgLinkClicks++; });
    d.getElementById('bg-honor').addEventListener('click', () => { honorClicks++; });
    const menu = d.getElementById('cat-menu');
    const syncTbl = d.getElementById('sync-tbl');
    d.getElementById('cat-btn').addEventListener('click', () => {
      menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
    });
    for (const li of menu.querySelectorAll('li')) {
      li.addEventListener('click', () => {
        if (li.id === 'opt-honor') honorClicks++;
        const tr = d.createElement('tr');
        const td = d.createElement('td');
        td.textContent = li.textContent;
        tr.appendChild(td);
        syncTbl.appendChild(tr);
        menu.style.display = 'none';
      });
    }

    const diagPub = [];
    const pubOk = await NSS.fillPublisher(d, '資訊組', diagPub);
    assert.strictEqual(pubOk, true, '發布者應成功填入：' + diagPub.join(' | '));
    assert.strictEqual(bgLinkClicks, 0, '絕不可誤點背景首頁的 #bg-link 資訊組連結');
    assert.strictEqual(d.getElementById('pub-input').value, '資訊組', '發布者輸入框應填入資訊組');

    const diag1 = [];
    const res1 = await NSS.fillCategory(d, '研習公告', diag1);
    assert.strictEqual(res1, '整合性公告-研習訊息', '研習公告應回傳實際選到的「整合性公告-研習訊息」：' + diag1.join(' | '));
    assert.strictEqual(bgClicks, 0, '絕不可誤點背景首頁的 #bg-tab');
    assert.strictEqual(honorClicks, 0, '絕不可誤點榮譽事項');
    assert.ok(syncTbl.textContent.includes('整合性公告-研習訊息'));
    const note1 = NSS.categoryNote('研習公告', res1);
    assert.ok(note1.includes('整合性公告-研習訊息') && note1.includes('校網沒有「研習公告」'), 'categoryNote 應正確顯示實際選到的名稱：' + note1);

    const diag2 = [];
    const res2 = await NSS.fillCategory(d, '轉知訊息', diag2);
    assert.strictEqual(res2, false, '上游 v1.9.94 不把轉知訊息硬猜成一般公告：' + diag2.join(' | '));

    const diag3 = [];
    const res3 = await NSS.fillCategory(d, '最新消息', diag3);
    assert.strictEqual(res3, '整合性公告-一般公告', '最新消息應回傳實際選到的「整合性公告-一般公告」：' + diag3.join(' | '));
    assert.strictEqual(syncTbl.querySelectorAll('tr').length, 2, '研習公告與最新消息應各新增一列同步紀錄');
    assert.strictEqual(honorClicks, 0, '全程皆不可點到榮譽事項');
    assert.strictEqual(bgClicks, 0, '全程皆不可誤點背景首頁分頁');
    assert.strictEqual(bgLinkClicks, 0, '全程皆不可誤點背景首頁連結');
  });

  console.log(results.join('\n'));
  process.exit(results.every((r) => r.startsWith('通過')) ? 0 : 1);
}

main();
