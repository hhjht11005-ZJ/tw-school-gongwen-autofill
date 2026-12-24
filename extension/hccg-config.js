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

  const config = {
    county: 'hccg',
    name: '新竹市',
    odisUrl: 'https://odis.hccg.gov.tw/',
    edmsOrigin: 'https://edms.hccg.gov.tw',
    // Level 2 安全預設：填入便簽後先停在「傳送」之前，由本人核對後再送出與簽章
    defaultAutoSend: false,
    isHccgHost(host) {
      return /(?:^|\.)(?:hccg\.gov\.tw|hc\.edu\.tw)$/i.test(String(host || ''));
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
