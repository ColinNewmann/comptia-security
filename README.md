# Security+ SY0-801 中文教學

CompTIA Security+ V8（SY0-801）的繁體中文自學網站。說明用中文，專有名詞保留英文，測驗題為英文並附中文詳解。

網站：https://colinnewmann.github.io/comptia-security/

## 內容

- 依 5 個 Domain、27 個 objective 查找的教學
- 全站搜尋（按 `/` 直接輸入）與縮寫表
- Flashcards，可依 Domain 或 objective 選範圍
- 每個 objective 的小測驗
- 模擬考：輸入題庫密碼後（任何裝置皆可），計時作答 3 份 90 題的考卷，交卷後看中文詳解與 domain 錯題分析

標示「PDF 未收錄」的主題，表示在 Professor Messer SY0-701 Course Notes v107 找不到。

## 修改內容

教學、flashcards 與題目都在 `content/`，每個 objective 一個檔案。修改後重新產生 `data.js` 與 `exam-data.js`：

```
npm install
npm run build
```

格式：

- `## 標題 {new}`：`{new}` 會顯示「PDF 未收錄」標籤
- `> [!考點]`、`> [!混淆]`、`> [!例子]`：提示框
- `$...$`、`$$...$$`：數學式
- `===cards` 之後：`正面 :: 背面`
- `===quiz` 之後：`Q:` 題目，`+` 正確選項，`-` 錯誤選項，`::` 後面是詳解

## 模擬考怎麼運作

書中的題目不得重製，所以 PDF、詳解、PBQ 欄位與答案都打包加密（AES-256-GCM）成 `bank.enc`，repo 裡沒有這些內容的明文。僅供書的持有者本人使用，**密碼不要分享，也不要 commit**。網頁輸入密碼後在瀏覽器內解密，用 `exam-import.js` 與 pdf.js 讀出題目，存在該瀏覽器的 IndexedDB；作答紀錄存在 localStorage，不會跨裝置同步。

修改詳解、更換密碼或 PDF：

```
node encrypt.mjs --restore <密碼檔>   # 本機沒有原始檔時
npm run build
node encrypt.mjs <PDF> <密碼檔>       # 再 commit bank.enc 與 bank-ver.js
```

- `exam.js`：作答、批改與分析畫面
- `encrypt.mjs`：產生 `bank.enc`
- `vendor/`：pdf.js legacy build（Apache-2.0），支援較舊的瀏覽器

只支援 v1.8 版的 PDF。需要透過網址開啟，直接雙擊 `index.html` 無法解鎖。

## 部署

GitHub Pages 設為從 `main` 分支的根目錄部署，不需要其他建置步驟。

## 來源與聲明

主題範圍依 [CompTIA SY0-801 Exam Objectives](https://www.comptia.org/en/certifications/security/v8/) Document Version 2.0。說明文字、小測驗與詳解為原創，不含教材或考古題原文。本站與 CompTIA、Professor Messer 無關。
