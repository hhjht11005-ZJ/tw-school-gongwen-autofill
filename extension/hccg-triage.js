/*
 * 新竹市公文清單「不重要公文紅綠燈快篩」與「紅旗鎖定」模組（純本機規則引擎）
 * 零外部網路連線、零外部 AI、絕不觸碰自然人憑證 PIN 碼。
 * 紅旗規則優先於綠燈規則：只要命中任何紅旗詞，強制關閉自動傳送並提示人工詳閱。
 */
(function (root) {
  'use strict';

  const RED_FLAG_RULES = [
    { id: 'finance', label: '含經費／採購／核銷', re: /經費|預算|補助|核銷|請款|撥款|採購|招標|決標|驗收|契約|合約|動支|發票|領據|概算|決算|結報|標案|議價|估價|財產|報廢|盤點|出納|會計|主計(?!處)|收支|退費|代收代辦/ },
    { id: 'infosec', label: '含資安稽核／個資／網安異動', re: /資安事件|資安稽核|資安健檢|弱點掃描|滲透測試|個資外洩|個人資料保護|個資法|資通安全|資安演練|通報應變|演練缺失|社交工程演練|帳密外洩|駭客|勒索|防火牆|系統移轉|主機移轉|配合測試|DNS異動|IP異動|帳號異動|密碼重設/ },
    { id: 'hr_legal', label: '含人事／不適任／性平／法規爭議', re: /不適任|留職停薪|解聘|停聘|不續聘|資遣|退休|敘薪|敘獎|兼職|兼課|借調|代理教師甄選|教評會|性平|性別事件|性別平等教育法|性侵害|性騷擾|性霸凌|兒少保護|家暴|體罰|不當管教|霸凌事件|疑似霸凌|校安事件|校安通報|獎懲|考核|考績|申誡|記過|嘉獎|記功|懲處|議處|處分|申訴|訴願|陳情|訴訟|國賠|監察|議會|質詢|政風|廉政|查核|查明|查復|查處|調查|稽催|逾期|退文|展期|糾正|缺失|列管|切結|具結/ },
    { id: 'health_safety', label: '含疫情／通報／安全應變', re: /群聚|通報|傳染病|法定傳染病|衛生單位|通報衛生局|疫調|停課|停班|流感|腸病毒|登革熱|確診|食安|食物中毒|疑似中毒|校安|緊急應變|災損|災害通報|溺水|交通事故|事故調查/ },
    { id: 'report_deadline', label: '含強制填報／限期／派員／交辦／補正／評鑑', re: /填報|回報|回傳|彙整|繳交|清冊|名冊|核報|查填|調查表|檢核表|線上填|填寫|上傳|逕傳|送交|報府|報局|函報|函復|見復|限期|依限|補正|請修正|請更正|退請修正|派員|選派|薦派|指派|遴薦|務必參加|務必出席|務必配合|提供場地|借用場地|擔任講師|擔任評審|擔任監試|監試人員|推薦.{0,6}(?:參加|參與|人選|名單|教師|學生|人員|代表)|文到.{0,6}日內|(?:日)?前完成(?!(?:線上|上網)?報名)|前報(?!名)|前送|前填|請(?:貴校|各校|各單位|所屬)?於.{0,14}(?:前|內)(?![^，。；]{0,20}(?<!提|填|回|核|函|通)報名)|訪視|評鑑|視導|督學|考評|抽查/ },
    { id: 'urgent_secret', label: '密件或最速件／特別件', re: /最速件|特別件|絕對機密|極機密|機密|密件/ },
  ];

  // 非紅旗但含「修正案／落實／依規辦理／錄取通知／附帶條件」等須確認語句時，降為黃燈不亮綠燈
  const GREEN_GUARD_RE = /修正案|規則修正|辦法修正|要點修正|執行情形|落實辦理|請依規定辦理|請依規辦理|依計畫執行|請依計畫|錄取人員|通知錄取|惟.{0,12}(?:請|應|仍|須)/;

  const GREEN_RULES = [
    { id: 'teacher_news', subj: /研習|工作坊|增能|講座|座談會|研討會|觀議課|公開授課|共備|教師培訓|在職進修|進修課程/, tplMatch: /轉知.*教師.*校網|轉知.*教師/, reason: '低風險教師研習／工作坊' },
    { id: 'announce_encourage', subj: /比賽|競賽|作品徵選|徵文|徵件|徵圖|營隊|夏令營|冬令營|展覽|美展|科展|創客|黑客松|影展|音樂會|藝文展演|報名簡章/, tplMatch: /公告校網.*鼓勵參與|鼓勵.*參與/, reason: '低風險競賽／營隊／展覽公告' },
    { id: 'promote', subj: /宣導海報|宣導短片|宣導影片|宣導單張|宣導摺頁|宣導素材|宣導資料|宣導品|宣導文宣|宣導圖卡|宣導活動|反毒宣導|反霸凌宣導|交通安全宣導|防災宣導|衛教宣導|節能宣導|菸害防制宣導|閱讀推廣|推廣活動|廣為宣導|廣為周知|歡迎推廣/, tplMatch: /推廣參與|推廣/, reason: '低風險宣導／推廣參與' },
    { id: 'archive_note', subj: /停機維護|系統維護|例行維護|維護通知|暫停服務|恢復服務|同意備查|准予備查|准予核備|公報|電子報/, tplMatch: /文存備查|存參|備查/, reason: '低風險系統維護／准予備查' },
  ];

  const compact = (s) => String(s || '').replace(/\s+/g, '');

  function findAgencyColIndex(tr) {
    if (!tr || !tr.closest) return -1;
    const tbl = tr.closest('table');
    if (!tbl || !tbl.rows) return -1;
    const re = /來文機關|發文機關|目前單位|主辦單位/;
    for (let r = 0; r < tbl.rows.length; r++) {
      const row = tbl.rows[r];
      if (!row || row === tr || !row.cells) continue;
      const isHeader = row.querySelector && !!row.querySelector('th');
      let matchIdx = -1;
      for (let c = 0; c < row.cells.length; c++) {
        const txt = compact(row.cells[c].textContent || '');
        if (re.test(txt)) { matchIdx = c; break; }
      }
      if (matchIdx >= 0) return matchIdx;
      if (isHeader) return -1;
    }
    return -1;
  }

  function cleanRowText(tr, agency = '', subject = '') {
    if (!tr || !tr.cloneNode) return '';
    try {
      const clone = tr.cloneNode(true);
      clone.querySelectorAll('.gw-btns, .gw-msg, .gw-triage-pill, .gw-due-pill').forEach((n) => n.remove());
      const ai = findAgencyColIndex(tr);
      if (ai >= 0 && clone.cells && clone.cells[ai]) {
        clone.cells[ai].remove();
      } else if (agency && clone.cells) {
        const targetAgency = compact(agency);
        const subjCompact = compact(subject);
        if (targetAgency) {
          for (const cell of [...clone.cells]) {
            const cellTxt = compact(cell.textContent || '');
            if (cellTxt === targetAgency && (!subjCompact || cellTxt !== subjCompact)) {
              cell.remove();
              break;
            }
          }
        }
      }
      return String(clone.textContent || '').replace(/\s+/g, ' ').trim();
    } catch (e) {
      return '';
    }
  }

  function evaluate({ subject = '', agency = '', rowText = '', metaText = '', templates = [], requireSubject = false } = {}) {
    const subj = compact(subject);
    const hay = compact(`${subject} ${metaText} ${rowText}`);
    const list = Array.isArray(templates) ? templates : [];

    // 1. 紅旗規則永遠優先（即使主旨為空，只要速別／密等或列文字命中仍立即判紅鎖定）
    const redReasons = [];
    for (const rule of RED_FLAG_RULES) {
      if (rule.re.test(hay)) redReasons.push(rule.label);
    }
    if (redReasons.length) {
      return {
        level: 'red',
        badge: '🔴 紅旗・請詳閱',
        reasons: redReasons,
        rec: null,
        blockAutoSend: true,
        missingSubject: false,
      };
    }

    // 2. 讀不到主旨且要求主旨確認時，先鎖定自動傳送避免漏判紅旗／最速件／密件
    if (requireSubject && !subj) {
      return {
        level: 'yellow',
        badge: '🔒 尚未讀到主旨',
        reasons: ['尚未讀到公文主旨（無法確認是否為紅旗／最速件／密件）'],
        rec: null,
        blockAutoSend: true,
        missingSubject: true,
      };
    }

    // 3. 反綠燈守門：非紅旗但含須確認語句時，降為黃燈不亮綠燈
    if (GREEN_GUARD_RE.test(subj)) {
      return {
        level: 'yellow',
        badge: '🟡 一般・請確認',
        reasons: ['含須確認事項（修正／落實／依規辦理等）'],
        rec: null,
        blockAutoSend: false,
        missingSubject: false,
      };
    }

    // 4. 無紅旗、有讀到主旨且未觸發反綠燈守門時，才評估明確低風險綠燈規則
    for (const rule of GREEN_RULES) {
      if (!rule.subj.test(subj)) continue;
      let rec = null;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (!t || !t.label) continue;
        const tHay = `${t.label} ${t.text || ''}`;
        if (rule.tplMatch.test(tHay)) {
          rec = { index: i, label: t.label, reason: rule.reason };
          break;
        }
      }
      return {
        level: 'green',
        badge: '🟢 低風險',
        reasons: [rule.reason],
        rec,
        blockAutoSend: false,
        missingSubject: false,
      };
    }

    // 5. 其餘為黃燈一般案件
    return {
      level: 'yellow',
      badge: '🟡 一般・請確認',
      reasons: ['非預設低風險類型'],
      rec: null,
      blockAutoSend: false,
      missingSubject: false,
    };
  }

  function evaluateRow(tr, meta, templates) {
    const m = meta || {};
    const rowText = cleanRowText(tr, m.agency || '', m.subject || '');
    return evaluate({
      subject: m.subject || '',
      agency: m.agency || '',
      rowText,
      templates: templates || [],
      requireSubject: true,
    });
  }

  function evaluateText(subject, templates, opts = {}) {
    return evaluate({
      subject: subject || '',
      metaText: (opts && opts.metaText) || '',
      rowText: (opts && opts.rowText) || '',
      templates: templates || [],
      requireSubject: !!(opts && opts.requireSubject),
    });
  }

  function injectStyle(doc) {
    if (!doc || !doc.head || doc.getElementById('gw-hccg-triage-style')) return;
    const st = doc.createElement('style');
    st.id = 'gw-hccg-triage-style';
    st.textContent = `
      .gw-triage-pill {
        font: 700 11.5px/1.35 "Microsoft JhengHei", sans-serif;
        border-radius: 999px;
        padding: 1px 7px;
        cursor: pointer;
        white-space: nowrap;
        border: 1px solid transparent;
      }
      .gw-triage-pill.green { background: #dcfce7; color: #166534; border-color: #86efac; }
      .gw-triage-pill.red { background: #fee2e2; color: #991b1b; border-color: #fca5a5; }
      .gw-triage-pill.yellow { background: #fef9c3; color: #854d0e; border-color: #fde047; }
      .gw-triage-pill:hover { filter: brightness(0.96); }
      .gw-triage-pill:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 1px; }
      .gw-red-warn {
        font: 700 12.5px/1.45 "Microsoft JhengHei", sans-serif;
        color: #991b1b;
        background: #fee2e2;
        border: 1px solid #f87171;
        border-radius: 6px;
        padding: 5px 8px;
        margin: 0 0 6px;
      }
    `;
    doc.head.appendChild(st);
  }

  function decorateRow(doc, wrap, tr, meta, openMenuFn, opts = {}) {
    if (!doc || !wrap || !tr) return null;
    injectStyle(doc);
    if (wrap.querySelector('.gw-triage-pill')) return null;

    const isReview = !!(opts && opts.isReview);
    const redOnly = !!(opts && opts.redOnly);
    const templates = root.GW_SIGN_TEMPLATES || [];
    const res = evaluateRow(tr, meta, isReview ? [] : templates);
    if (redOnly && res.level !== 'red') return res;

    const pill = doc.createElement('button');
    pill.type = 'button';
    pill.className = `gw-triage-pill ${res.level}`;

    if (res.level === 'red') {
      pill.textContent = '🔴 紅旗・請詳閱';
      pill.title = `🛑 紅旗公文（${res.reasons.join('、')}）：已強制關閉自動傳送，請人工詳閱後再處理`;
    } else if (res.missingSubject) {
      pill.textContent = '🟡 尚未讀到主旨';
      pill.title = '🔒 尚未讀到公文主旨：已先鎖定不自動傳送，點此開啟選單或詳閱公文後手動送出';
    } else if (res.level === 'green') {
      const shortLbl = res.rec && res.rec.label ? `・${res.rec.label.slice(0, 10)}` : '';
      pill.textContent = `🟢 低風險${shortLbl}`;
      pill.title = `${res.reasons.join('、')}；點此開啟簽辦選單確認後填入`;
    } else {
      pill.textContent = '🟡 一般';
      pill.title = '非預設低風險類型，建議先確認公文內容再簽辦';
    }

    pill.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof openMenuFn === 'function') {
        openMenuFn(doc, wrap.querySelector('.gw-btn.sign') || pill, tr, isReview);
      }
    });

    wrap.insertBefore(pill, wrap.querySelector('.gw-msg'));
    return res;
  }

  const api = {
    RED_FLAG_RULES,
    GREEN_GUARD_RE,
    GREEN_RULES,
    cleanRowText,
    evaluate,
    evaluateRow,
    evaluateText,
    injectStyle,
    decorateRow,
  };

  root.GW_HCCG_TRIAGE = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
