# Security+ SY0-801 中文教學

CompTIA Security+ V8（SY0-801）的繁體中文自學網站。說明用中文，專有名詞保留英文，測驗題為英文並附中文詳解。

網站：https://colinnewmann.github.io/comptia-security/

## 內容

- 依 5 個 Domain、27 個 objective 查找的教學
- 全站搜尋（按 `/` 直接輸入）與縮寫表
- Flashcards，可依 Domain 或 objective 選範圍
- 每個 objective 的小測驗

標示「PDF 未收錄」的主題，表示在 Professor Messer SY0-701 Course Notes v107 找不到。

## 修改內容

教學、flashcards 與題目都在 `content/`，每個 objective 一個檔案。修改後重新產生 `data.js`：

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

## 部署

GitHub Pages 設為從 `main` 分支的根目錄部署，不需要其他建置步驟。

## 來源與聲明

主題範圍依 [CompTIA SY0-801 Exam Objectives](https://www.comptia.org/en/certifications/security/v8/) Document Version 2.0。說明文字與題目為原創，不含教材或考古題原文。本站與 CompTIA、Professor Messer 無關。
