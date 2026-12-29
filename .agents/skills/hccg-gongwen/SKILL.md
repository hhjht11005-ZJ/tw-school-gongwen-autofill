---
name: hccg-gongwen
description: >-
  Maintains and extends the Hsinchu City (新竹市) adaptation of the
  tw-school-gongwen-autofill Chrome extension. Use this skill when modifying
  Hsinchu City ODIS/EDMS/NSS adapters, low-risk triage or red-flag rules,
  info-chief preset templates, or verifying county isolation and tests in this fork.
---

# Hsinchu City Gongwen Autofill (`hccg`)

## Target Systems & Verified Domains

- **Document list (ODIS)**: `https://odis.hccg.gov.tw/USER/*` and `https://odis.hccg.gov.tw/LIB/*`
  - Main list: `/USER/USER_LIST_WORK.aspx` (`UltraWebTab1`, `FKI_GRID1`, `hlGDOC_PK`, `EDOCWinOpen`, `EDMS_Open_File`)
  - Sibling tabs: `_Support.aspx`, `_Commit.aspx`, `_Flow.aspx`
- **Document editor (EDMS)**: `https://edms.hccg.gov.tw/DocEditorHome*`
  - Uses `ctl00_MainContent_RadToolBar_Editor`, `.contentFormat`, `.RadMenu[id]`
- **School website (NSS / New SiteServer)**: `https://*.hc.edu.tw/nss/*`
  - Uses shared `extension/nss.js` + `extension/panel.js` + `extension/bridge-main.js`
  - Always recommend department announcement pages (e.g. `/nss/s/main/p/staff1`), not the homepage (`/nss/s/main/p/index`).
- **Upstream sync**: Merged up to `cagoooo/tw-school-gongwen-autofill` `v2.0.0` (keeps `isEdmsSender` matching both `tycg` and `hccg`, `v1.9.91` wait-for-save before send / case-style detection / blank editor guard, `v1.9.94` NSS `watchMenu` background-element guard for both category & publisher + `CATEGORY_ALIASES` + `categoryNote`, `v1.9.98` stop when L2/L3 decision defaults to sending to principal + `T13`, `v1.9.99` co-unit title warning & empty-target save block, and `v2.0.0` PDF wrapped code/date & seam-stamp digit fixes).

## Repository & County Isolation Rules

- Register Hsinchu City in `tools/counties.json` under `hccg` (`filePrefix: "hccg-"`, `hosts: ["hc.edu.tw", "hccg.gov.tw"]`).
- Place Hsinchu-specific extension code in `extension/hccg-*.js`:
  - `extension/hccg-config.js`: domains, `defaultAutoSend: false`, 4 fixed routine templates, share guide (warns NOT to attach `.bat` in Gmail — use school NAS, Google Drive link, or LINE).
  - `extension/hccg-triage.js`: pure local red/yellow/green triage engine and row badge UI (two-tier protection: expanded red flags covering `不適任`/`留職停薪`/`性別事件`/`敘獎`/`防火牆`/`系統移轉`/`配合測試`/`派員`/`選派`/`回傳`/`提供場地`/`補正`/`請修正`/`依限`/`文到日內`/`特別件`/`通報衛生局`/`疫調`, excludes plain `主計處` and `衛生局` agency mentions, `GREEN_GUARD_RE` downgrading `修正案`/`落實辦理`/`請依規定辦理`/`依計畫執行`/`錄取人員`/`惟…` to yellow, strips `.gw-due-pill` along with injected badges and excludes the agency column and `…前報名`/`…前完成報名` false positives, supports `requireSubject: true` lock, and `decorateRow(..., { isReview, redOnly })`).
- Place Hsinchu tests in `test/hsinchu-*.js` and docs in `docs/HSINCHU-*.md`.
- Keep Hsinchu `content_scripts` in separate manifest blocks with only `hc.edu.tw` / `hccg.gov.tw` matches so `tools/county_pack.py check` continues to strip them cleanly for the Taoyuan baseline build.
- Keep `extension/` (excluding `vendor/`) free of `桃園` text while keeping truthful MIT author attribution.
- Do **not** add unregistered `new Error(...)` strings in `odis.js`, `edms-main.js`, or `nss.js` without adding a matching error code in `extension/diag.js` (`test/diag-copy.js` checks every error string).

## Non-Negotiable Safety & Privacy Invariants

1. **Pure local execution**: Never send document content, subjects, PDFs, or settings to external servers or AI APIs.
2. **Never touch credentials**: Never read, store, or autofill 自然人憑證 PIN codes or system passwords.
3. **Red-flag & unreadable-subject lock & safe defaults**:
   - `defaultAutoSend` stays `false` for Hsinchu City (Level 2 prefill-then-review).
   - Red-flag documents (`finance`, `infosec`, `hr_legal`, `health_safety`, `report_deadline`, `urgent_secret`) MUST override green rules and lock `autoSend = false` without overwriting `signAutoSend`, including on `reviewTab` (`odis.js` shows red-only badge and locks the purple menu).
   - `extension/edms.js` uses `readDocContext()` to scan subject, `速別` (`最速件` / `特別件`), and `密等` (only selected `<option>` in `<select>` and non-hidden `<input>` values), and locks `autoSend = false` whenever red-flagged OR subject is unreadable (`requireSubject: true`), including a secondary `enforceEdmsAutoSendGuard()` check in `tryPending()` / `run()` before executing `pendingSign` from the list.
   - School news autofill never auto-clicks publish/save; batch archive modal opens with all items unchecked.
4. **Zero real data in git**: Never commit real document numbers, school-specific private URLs, real names, emails, or screenshots. Use fake doc numbers (e.g. `1159900001`) and placeholder names (`王小明`).
5. **Minimal permissions**: Keep `manifest.json` `permissions` strictly at `["storage", "downloads", "debugger", "nativeMessaging"]`.

## Verification Procedure

Run the full automated suite (includes `test/hsinchu-triage.js` and `tools/county_pack.py check`):

```bash
python3 test/run-all.py
```

All checks must pass before committing or pushing to `feat/hsinchu-city`.
