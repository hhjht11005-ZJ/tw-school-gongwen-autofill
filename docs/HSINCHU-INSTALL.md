# 新竹市學校公文小幫手安裝與安全啟用指南

本分支（`feat/hsinchu-city`）針對**新竹市公文整合資訊系統**與 **NSS（New SiteServer）校網**進行適配，並加入純本機「**不重要公文紅綠燈快篩 ＋ 紅旗強制鎖定**」。

> 🔒 **資安與隱私保證**
> - 100% 本機瀏覽器運行，公文內容、附件與設定絕不上傳任何外部伺服器或 AI 服務。
> - 絕不讀取、不儲存、不自動填入自然人憑證 PIN 碼。
> - **預設採 Level 2 安全模式**：填好便簽後停在「傳送」之前，由您確認並親自送出與憑證簽章。
> - 校網公告自動填表後**絕不自動按發布**；批次歸檔核對視窗開啟時**預設全部不勾選**。

---

## 一、首次安裝（建議固定資料夾，日後 5 秒更新不丟設定）

### 1. 下載到行政電腦固定資料夾

#### 方式 A：免安裝 Git（最推薦，Windows 內建 PowerShell 一行搞定）
開啟命令提示字元（CMD），執行：

```bat
mkdir D:\Tools
cd /d D:\Tools
powershell -NoProfile -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $z='D:\Tools\hccg.zip'; $t='D:\Tools\_hccg_tmp'; Invoke-WebRequest 'https://github.com/hhjht11005-ZJ/tw-school-gongwen-autofill/archive/refs/heads/feat/hsinchu-city.zip' -OutFile $z -UseBasicParsing; if(Test-Path $t){Remove-Item $t -Recurse -Force}; Expand-Archive $z $t -Force; $src=(Get-ChildItem $t -Directory | Select-Object -First 1).FullName; if(Test-Path 'D:\Tools\hccg-gongwen-autofill'){Remove-Item 'D:\Tools\hccg-gongwen-autofill' -Recurse -Force}; Move-Item $src 'D:\Tools\hccg-gongwen-autofill'; Remove-Item $z,$t -Recurse -Force; Write-Host 'OK! Ready: D:\Tools\hccg-gongwen-autofill'"
```

#### 方式 B：瀏覽器直接下載 ZIP
下載 `https://github.com/hhjht11005-ZJ/tw-school-gongwen-autofill/archive/refs/heads/feat/hsinchu-city.zip`，解壓縮並將資料夾改名放到 `D:\Tools\hccg-gongwen-autofill`。

#### 方式 C：若電腦已安裝 Git
```bat
mkdir D:\Tools
cd /d D:\Tools
git clone -b feat/hsinchu-city https://github.com/hhjht11005-ZJ/tw-school-gongwen-autofill.git hccg-gongwen-autofill
```

### 2. 在 Chrome 載入未封裝擴充功能
1. 開啟 Chrome 網址列輸入：`chrome://extensions`
2. 開啟右上角「**開發人員模式**」
3. 點左上角「**載入未封裝項目**」
4. 選擇：`D:\Tools\hccg-gongwen-autofill\extension`
5. 點右上角「🧩 拼圖」圖示，將「**公文自動填入**」釘選到工具列。

### 3. 首次個人設定（設定只存本機 Chrome）
1. 首次載入會自動打開「⚙ 我的設定」。
2. 點「**⚡ 新竹市資訊組長一鍵範例（4 組固定擬辦）**」一鍵載入：
   - `擬：來文知悉，文存備查`
   - `擬：來文知悉，推廣參與`
   - `擬：來文知悉，公告校網，鼓勵參與`
   - `擬：來文知悉，轉知校內教師，公告校網`
3. 在「**貴校校網網址**」貼上貴校登入後看得到「新增公告」的 NSS 網址：
   - 部分新竹市學校登入後在首頁（例如：`https://www.demo.hc.edu.tw/nss/s/main/p/index`）即可直接新增公告（網址不變，全校各處室可共用同一個網址）。
   - 若貴校須先點進處室公告頁才看得到「新增公告」，請改貼該處室公告頁的整串網址（例如：`https://www.demo.hc.edu.tw/nss/s/main/p/staff1`）。
4. 在「**我的檔號**」填入貴校今年度**已立案**的分類號與案次號（可參考自己過去已辦過公文右上角的 `檔號：年/分類號/案次號`）。
5. 按「**💾 儲存並套用**」即可開工！

---

## 二、5 秒無痛更新（免 Git 也支援，保留全部設定與統計）

只要不要移動 `D:\Tools\hccg-gongwen-autofill` 資料夾：
1. 雙擊執行 `D:\Tools\hccg-gongwen-autofill\scripts\update-hccg.bat`（有裝 Git 會跑 `git pull`，沒裝 Git 會自動呼叫 PowerShell 下載覆蓋更新）
2. 到 `chrome://extensions` 找到「公文自動填入」點一下「**🔄 重新載入**」

所有檔號、擬辦範本、轉寄群組與統計資料皆存在本機 Chrome `chrome.storage.local`，更新不會遺失。

---

## 三、建議的三階段安全啟用節奏

| 階段 | 做法 | 安全機制 |
|---|---|---|
| **Level 1｜觀察期** | 先在 `odis.hccg.gov.tw` 觀察每列「🟢 低風險 / 🟡 一般 / 🔴 紅旗・請詳閱」標記是否符合判斷，同時可安心使用「📤 送校網」「📥 存檔」「✉ 轉寄」。 | 不動編輯器、零風險 |
| **Level 2｜主力預填模式（預設）** | 點「✍ 簽辦」選範本，自動打開 `edms.hccg.gov.tw` 填好檔號、決行層級、擬辦內容。**預設不勾「填好後自動傳送」**。 | 掃 3 秒親自按傳送與憑證簽章 |
| **Level 3｜熟練後選配** | 確認規則與系統互動完全穩定後，可依需要勾選「填好後自動傳送」（僅低風險／一般公文可用），並在決行分頁使用「🗄 批次歸檔」。 | **紅旗公文永久鎖定禁用自動傳送**；批次歸檔預設全不勾 |

### 紅旗強制鎖定關鍵字類別（並檢查速別／密等、缺主旨鎖定與受會／會核警示）
只要主旨、速別／密等欄或該列非機關文字含下列任一類別，系統會自動標示 **🔴 紅旗・請詳閱** 並**強制停用自動傳送**（受會／會核清單遇紅旗亦會顯示紅旗警示並鎖定；在公文編輯頁若**尚未讀到主旨**，也會先行鎖定禁止自動傳送避免漏判）：
- 經費／預算／補助／核銷／採購／招標／契約／驗收／財產盤點／報廢／退費
- 資安事件／資安稽核／資安健檢／弱點掃描／個資外洩／資通安全／通報應變／防火牆／系統移轉／主機移轉／配合測試／DNS・IP・帳號異動
- 不適任／留職停薪／性別事件／性平／霸凌／體罰／校安通報／獎懲／敘獎／考核／申訴／陳情／議會／政風／查明／查處／調查／稽催／逾期／退文／列管
- 疫情群聚／通報／傳染病／衛生單位／停課停班／流感／腸病毒／登革熱／食安／緊急應變
- 填報／回報／彙整／繳交／清冊／名冊／線上填寫／上傳／函復／見復／限期／依限／補正／請修正／派員／薦派／指派／務必參加／提供場地／擔任講師／監試／推薦人選／文到日內／評鑑／訪視／視導（已排除「…前報名」「…前完成報名」）
- 最速件／特別件／密件／機密／極機密／絕對機密

綠燈（`🟢 低風險`）採雙層保守原則：
- 除零紅旗外，若含 `修正案`、`規則修正`、`辦法修正`、`執行情形`、`落實辦理`、`請依規定辦理`、`依計畫執行`、`錄取人員`、`惟…請／應／仍／須` 等須確認語句，會自動降為 **🟡 一般**（不亮綠燈、不額外製造紅燈噪音）。
- 僅在明確低風險詞（如 `研習`、`工作坊`、`競賽`、`徵選`、`宣導海報`、`停機維護`、`同意備查` 等）且無須確認語句時才亮綠燈。

---

## 四、給校內行政同事安裝（資訊組長推廣 SOP）

> 建議資訊組長自己先實測 2～3 件不重要公文（確認簽辦預填與送 NSS 校網運作順暢），再一次推給全校組長與主任！

### 資訊組長只需要準備 2 個檔案
1. **一鍵安裝檔**：`scripts\install-hccg.bat`（免 Git、不挑 D 槽，單一檔案；請放**學校 NAS 共用資料夾**、**Google 雲端硬碟分享連結**或內網檔案傳輸提供給同事。**勿用 Gmail 夾帶 `.bat` 附件**，Gmail 會封鎖 `.bat` 檔）
2. **貴校基底設定檔 `.json`**：在你的「⚙ 我的設定」填好貴校 NSS 處室公告頁網址 → **取消勾選**「匯出含我的轉寄群組信箱」→ 按「**⬇ 匯出設定檔**」

同時按下設定頁的「**📋 複製校內同事安裝步驟**」，就能把圖文步驟連同這 2 個檔案的連結一起貼給同事！

### 同事端只要 3 步
1. 從學校 NAS 或雲端硬碟下載並雙擊 `install-hccg.bat`（自動裝至 `%LOCALAPPDATA%\hccg-gongwen-autofill`、複製 `extension` 路徑到剪貼簿、並在桌面建立 `Update-HCCG-Gongwen` 更新捷徑；若 Windows 跳藍色提醒視窗，點「其他資訊 → 仍要執行」）。
2. Chrome 開 `chrome://extensions` → 開啟右上角「開發人員模式」→ 點「載入未封裝項目」→ 路徑列按 `Ctrl+V` 貼上並選取 `extension`。
3. 設定頁開啟後按「**⬆ 匯入設定檔**」選資訊組長給的 `.json` → 點選自己職稱範例、修改「我的檔號」→ 按「**💾 儲存並套用**」即可開工！

---

## 五、疑難排解
- **出現「狀態碼 306 分類號未立案」**：請在「我的設定」確認該分類號今年度是否已在貴校立案，以及案次號位數是 `01` 或 `1`。
- **決行層級沒自動選到**：新竹市系統若與桃園版選項文字略有不同，可將該下拉選單的去識別化選項文字回報至本 Fork 調整。
- **回報問題時**：請勿附上任何真實公文 PDF、文號、姓名或憑證截圖。
