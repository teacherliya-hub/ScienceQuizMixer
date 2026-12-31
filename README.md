# 自然會考概念搶答組題器（ScienceQuizMixer）

國中自然會考（**111–115 年實證版**，全科：生物、理化、地科）高頻核心概念**排列組合搶答組題器**，所有題目與 `cap_refs` 會考題號皆逐筆核對自真實 111–115 會考 250 題庫，絕無推測或憑空編造之出處；未來新增 103–110 原始題庫後可持續擴充。

## 核心特色
- **100% 實證來源・千題級閃電搶答組合池**：
  - 涵蓋 **19 個核心單元**（對齊國中六冊與《116 自然會考達B講義》），同時附「跨冊大主題」雙標籤篩選。
  - 每一筆對比概念矩陣、核心快選與是非迷思均通過 [scripts/build_and_validate.py](./scripts/build_and_validate.py) 與 `verified_111_115_refs.json` 自動化交叉核對真實原題編號。
  - 支援四大變形模式：四選一快選、對比矩陣正反互換、會考經典 2×2 雙條件配對、是非迷思打假。
- **三大品質與教學防呆**：
  1. **同語意槽誘答池＋互斥驗證**：保證每題答案 100% 唯一、零模糊。
  2. **單場防爆雷去重**：限制同場中單一概念矩陣最多出 1–2 題，避免前後題互相給提示。
  3. **科學嚴謹與閃電字數檢核**：零反科學迷思、禁用目的論／高等低等論、保留必要限定詞、化學式全轉 Unicode（`CO₂`、`H₂SO₄`、`Ca²⁺`），題幹 ≤ 40 字、選項 ≤ 15 字、零圖片依賴。
- **多平台一鍵匯出**：
  - **Kahoot! 官方 `.xlsx` 匯入檔**：嚴格符合 Kahoot 試算表結構與秒數白名單（5/10/20/30s），上傳即玩。
  - **Wordwall 四大遊戲模板**：分類遊戲（Group sort）、配對遊戲（Match up）、選擇題搶答（Quiz / Gameshow）、轉盤／翻牌（Random wheel），一鍵複製貼上或下載 UTF-8 CSV。
- **Google Sheet 母表混合同步**：
  - 雲端母表：《[自然會考概念搶答題庫母表（111-115實證版）](https://docs.google.com/spreadsheets/d/1iZGRbeyKj2fBD2WpjInf8KTaf0cpnn4c9iGm7JUmbdE/edit)》
  - 支援直接貼上試算表網址（公開檢視 GViz CSV）或部署 [`google-apps-script.js`](./google-apps-script.js) 以私人試算表 GAS API 同步。

## 本機開發與部署
```bash
npm install
npm run dev       # 本機預覽
npm run build     # 產出 dist/（可直接部署 Vercel 或 GitHub Pages）
```

## 題庫自動驗證與重建快照
```bash
python3 scripts/build_and_validate.py
```
執行後會自動驗證全題庫的字數上限、禁詞、Unicode 化學式與矩陣互斥性，並重新產生 `src/data/bank.json` 與 `sheets_export/*.csv`。
