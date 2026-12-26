/*
 * 新竹市公文系統與校網（*.hccg.gov.tw / *.hc.edu.tw）設定與資訊組長範例
 * 僅供新竹市版擴充功能載入，不含特定學校網址、真實人名、檔號或憑證資訊。
 */
(function (root) {
  'use strict';

  const HCCG_TEMPLATES = [
    { label: '來文知悉，文存備查', text: '擬：來文知悉，文存備查', level: '第二層決行' },
    { label: '來文知悉，推廣參與', text: '擬：來文知悉，推廣參與', level: '第二層決行' },
    { label: '來文知悉，公告校網，鼓勵參與', text: '擬：來文知悉，公告校網，鼓勵參與', level: '第二層決行' },
    { label: '來文知悉，轉知校內教師，公告校網', text: '擬：來文知悉，轉知校內教師，公告校網', level: '第二層決行' },
  ];

  const REPO_URL = 'https://github.com/hhjht11005-ZJ/tw-school-gongwen-autofill/tree/feat/hsinchu-city';
  const ZIP_URL = 'https://github.com/hhjht11005-ZJ/tw-school-gongwen-autofill/archive/refs/heads/feat/hsinchu-city.zip';
  const INSTALL_BAT_URL = 'https://raw.githubusercontent.com/hhjht11005-ZJ/tw-school-gongwen-autofill/feat/hsinchu-city/scripts/install-hccg.bat';

  const config = {
    county: 'hccg',
    name: '新竹市',
    odisUrl: 'https://odis.hccg.gov.tw/',
    edmsOrigin: 'https://edms.hccg.gov.tw',
    repoUrl: REPO_URL,
    zipUrl: ZIP_URL,
    installBatUrl: INSTALL_BAT_URL,
    // Level 2 安全預設：填入便簽後先停在「傳送」之前，由本人核對後再送出與簽章
    defaultAutoSend: false,
    isHccgHost(host) {
      return /(?:^|\.)(?:hccg\.gov\.tw|hc\.edu\.tw)$/i.test(String(host || ''));
    },
    buildShareGuide({ createUrl = '', version = '' } = {}) {
      return [
        '公文自動填入小幫手（新竹市版）安裝與設定步驟：',
        '⚡ 支援新竹市公文系統一鍵預填簽辦、紅綠燈快篩與紅旗鎖定、決行批次歸檔、免下載送 NSS 校網！',
        '',
        '1️⃣ 雙擊剛剛傳給您的 install-hccg.bat' + (version ? `（目前 ${version}）` : ''),
        '   （免安裝 Git，會自動下載到本機並複製擴充功能路徑；若 Windows 跳藍色提醒視窗，點「其他資訊 → 仍要執行」即可）',
        '   （⚠ 傳給同事時請放學校 NAS、Google 雲端硬碟連結或 LINE 傳送，勿用 Gmail 夾帶 .bat 附件，Gmail 會封鎖 .bat）',
        `   若沒收到檔案，也可下載 ZIP：${ZIP_URL}`,
        '2️⃣ 打開 Chrome 網址列輸入 chrome://extensions → 開啟右上角「開發人員模式」→ 點「載入未封裝項目」→ 直接按 Ctrl+V 貼上路徑選取 extension 資料夾，並點右上角「🧩 拼圖」釘選到工具列',
        '3️⃣ 點進外掛「⚙ 我的設定」→ 按「⬆ 匯入設定檔」選剛剛傳給您的 .json 檔 → 點選自己職稱的一鍵範例（組長或六處室主任）並修改「我的檔號」為自己業務的分類號／案次號 → 按「💾 儲存並套用」即可開工！',
        '   （NSS 校網請貼登入後看得到「新增公告」的那一頁網址：部分新竹市學校在 /nss/s/main/p/index 即可直接新增，若貴校須進處室頁請改貼如 /nss/s/main/p/staff1）',
        '',
        '🔒 安全提醒：100% 本機運行、絕不碰自然人憑證 PIN 碼；新竹市版預設停在「傳送」前由本人確認送出，遇到經費／採購／人事／不適任／性平／通報／限期填報／密件最速件等紅旗公文（或尚未讀到主旨時）會自動鎖定禁止自動傳送。',
        createUrl ? `（已預先幫大家填好貴校校網：${createUrl}）` : '（提醒：檔號與案次號請依自己負責的業務確認，遇到 306 未立案可先核對貴校案名表）',
        '日後更新只要雙擊桌面「Update-HCCG-Gongwen」捷徑，再到 chrome://extensions 點一下「🔄 重新載入」即可，設定不會遺失。',
      ].join('\n');
    },
    preset: {
      office: '教務處',
      title: '資訊組長',
      templates: HCCG_TEMPLATES,
    },
  };

  root.GW_HCCG = config;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = config;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
