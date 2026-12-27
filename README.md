# Security+ SY0-801 中文教學

CompTIA Security+ V8（SY0-801）的繁體中文自學網站。說明用中文，專有名詞保留英文，測驗題為英文並附中文詳解。

**網站：https://colinnewmann.github.io/comptia-security/**

## 功能

- **教學**：依 5 個 Domain、27 個 objective 查找
- **搜尋與縮寫**：按 `/` 搜尋全站；教學中的縮寫點一下就顯示全名與中文
- **Flashcards 與小測驗**：依 Domain 或 objective 練習，字卡會依記憶情況間隔 1 到 30 天再出現
- **複習**：自動收集錯題與到期字卡，看各 Domain 進度，並以連結或備份檔把紀錄同步到另一台裝置
- **模擬考**：輸入題庫密碼後作答 3 份 90 題的考卷，交卷後看中文詳解與 domain 錯題分析

標示「PDF 未收錄」的主題，表示在 Professor Messer SY0-701 Course Notes v107 找不到。

## 資料夾

| 位置 | 內容 |
|---|---|
| `content/` | 教學、flashcards、小測驗的原始檔，每個 objective 一個檔案，以及縮寫表 |
| `site/` | 網站本身，也就是 GitHub Pages 上看到的檔案 |
| `tools/` | 產生網站資料與加密題庫的程式 |

`main` 分支放全部原始檔；`gh-pages` 分支只有 `site/` 的內容，由指令產生，不要直接修改。

## 修改與發布

```
npm install
npm run build      # content/ → site/data.js
git commit -am "說明這次的修改"
git push
npm run deploy     # site/ → gh-pages 分支，網站隨後更新
```

`content/*.md` 的格式：

- `## 標題 {new}`：`{new}` 會顯示「PDF 未收錄」標籤
- `> [!考點]`、`> [!混淆]`、`> [!例子]`：提示框
- `$...$`、`$$...$$`：數學式
- `===cards` 之後：`正面 :: 背面`
- `===quiz` 之後：`Q:` 題目，`+` 正確選項，`-` 錯誤選項，`::` 後面是詳解

## 模擬考題庫

書中的題目不得重製，所以題目 PDF、詳解與答案都加密（AES-256-GCM）成 `site/bank.enc`，repo 裡沒有明文。題庫僅供書的持有者本人使用，**密碼不要分享，也不要 commit**。

網頁輸入密碼後在瀏覽器內解密，題目與作答紀錄都存在該瀏覽器。作答紀錄可在「複習」頁產生連結，手動同步到另一台裝置。

修改詳解、更換密碼或 PDF（只支援 Practice Exams v1.8）：

```
npm run encrypt -- --restore <密碼檔>   # 還原詳解到 private/（不進 repo）
npm run build
npm run encrypt -- <PDF> <密碼檔>       # 更新 site/bank.enc
```

## 來源與聲明

主題範圍依 [CompTIA SY0-801 Exam Objectives](https://www.comptia.org/en/certifications/security/v8/) Document Version 2.0。說明文字、小測驗與詳解為自行撰寫。PDF 讀取使用 [pdf.js](https://mozilla.github.io/pdf.js/)（Apache-2.0）。本站與 CompTIA、Professor Messer 無關。
