/*
 * 新竹市公文清單「不重要公文紅綠燈快篩」與「紅旗鎖定」模組（純本機規則引擎）
 * 零外部網路連線、零外部 AI、絕不觸碰自然人憑證 PIN 碼。
 * 紅旗規則優先於綠燈規則：只要命中任何紅旗詞，強制關閉自動傳送並提示人工詳閱。
 */
(function (root) {
  'use strict';

  const RED_FLAG_RULES = [
    { id: 'finance', label: '含經費／採購／核銷', re: /經費|預算|補助|核銷|請款|撥款|採購|招標|決標|驗收|契約|合約|動支|發票|領據|概算|決算|結報/ },
    { id: 'infosec', label: '含資安稽核／個資事件', re: /資安事件|資安稽核|資安健檢|弱點掃描|滲透測試|個資外洩|個人資料保護|資通安全稽核|通報應變|演練缺失/ },
    { id: 'hr_legal', label: '含人事／考核／法規爭議', re: /獎懲|考核|考績|申誡|記過|嘉獎|記功|懲處|申訴|訴願|陳情|監察|議會|質詢|政風|廉政|查核|稽催|逾期|退文|展期/ },
    { id: 'report', label: '含強制填報／評鑑訪視', re: /填報|回報|彙整|繳交|清冊|名冊|核報|查填|調查表|檢核表|訪視|評鑑|視導|督學/ },
    { id: 'urgent_secret', label: '密件或最速件', re: /最速件|絕對機密|極機密|機密|密件/ },
  ];

  const GREEN_RULES = [
    { id: 'teacher_news', subj: /教師|教職員|增能|研習|工作坊|講座|座談|研討|觀議課|培訓|共備|進修|認證/, tplMatch: /轉知.*教師.*校網|轉知.*教師/, reason: '低風險教師研習／轉知' },
    { id: 'announce_encourage', subj: /比賽|競賽|徵選|徵文|徵件|營隊|夏令營|冬令營|展覽|表演|體驗|科普|創客|黑客松|簡章|報名|邀請|活動/, tplMatch: /公告校網.*鼓勵參與|鼓勵.*參與/, reason: '低風險競賽／活動公告' },
    { id: 'promote', subj: /推廣|宣導|海報|廣為|鼓勵|響應|公益|閱讀|反毒|反霸凌|交通|防災|節能|衛教|健康|志工/, tplMatch: /推廣參與|推廣/, reason: '低風險宣導／推廣參與' },
    { id: 'archive_note', subj: /核定|備查|知悉|轉知|函轉|周知|週知|公告|異動|更新|停機|維護|檢送|公報|會議紀錄|成果/, tplMatch: /文存備查|存參|備查/, reason: '低風險知悉／備查' },
  ];

  const compact = (s) => String(s || '').replace(/\s+/g, '');

  function cleanRowText(tr) {
    if (!tr || !tr.cloneNode) return '';
    try {
      const clone = tr.cloneNode(true);
      clone.querySelectorAll('.gw-btns, .gw-msg, .gw-triage-pill').forEach((n) => n.remove());
      return String(clone.textContent || '').replace(/\s+/g, ' ').trim();
    } catch (e) {
      return '';
    }
  }

  function evaluate({ subject = '', agency = '', rowText = '', templates = [] } = {}) {
    const subj = compact(subject);
    const hay = compact(`${subject} ${rowText}`);
    const list = Array.isArray(templates) ? templates : [];

    // 1. 紅旗規則永遠優先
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
      };
    }

    // 2. 無紅旗時才評估綠燈低風險規則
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
      };
    }

    // 3. 其餘為黃燈一般案件
    return {
      level: 'yellow',
      badge: '🟡 一般・請確認',
      reasons: ['非預設低風險類型'],
      rec: null,
      blockAutoSend: false,
    };
  }

  function evaluateRow(tr, meta, templates) {
    const m = meta || {};
    const rowText = cleanRowText(tr);
    return evaluate({
      subject: m.subject || '',
      agency: m.agency || '',
      rowText,
      templates: templates || [],
    });
  }

  function evaluateText(subject, templates) {
    return evaluate({
      subject: subject || '',
      rowText: '',
      templates: templates || [],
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

  function decorateRow(doc, wrap, tr, meta, openMenuFn) {
    if (!doc || !wrap || !tr) return null;
    injectStyle(doc);
    if (wrap.querySelector('.gw-triage-pill')) return null;

    const templates = root.GW_SIGN_TEMPLATES || [];
    const res = evaluateRow(tr, meta, templates);
    const pill = doc.createElement('button');
    pill.type = 'button';
    pill.className = `gw-triage-pill ${res.level}`;

    if (res.level === 'red') {
      pill.textContent = '🔴 紅旗・請詳閱';
      pill.title = `🛑 紅旗公文（${res.reasons.join('、')}）：已強制關閉自動傳送，請人工詳閱後再處理`;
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
        openMenuFn(doc, wrap.querySelector('.gw-btn.sign') || pill, tr, false);
      }
    });

    wrap.insertBefore(pill, wrap.querySelector('.gw-msg'));
    return res;
  }

  const api = {
    RED_FLAG_RULES,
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
