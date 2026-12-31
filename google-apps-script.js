/**
 * 自然會考概念搶答題庫母表 — Google Apps Script 只讀 API
 *
 * 使用方式（若不想將試算表設為公開連結，可改用此 GAS 同步）：
 * 1. 開啟《自然會考概念搶答題庫母表（111-115實證版）》Google 試算表
 * 2. 點選上方「擴充功能」→「Apps Script」，將本檔內容貼上並儲存
 * 3. 點選「部署」→「新增部署作業」→ 類型選「網頁應用程式」
 *    - 執行身分：我
 *    - 誰可以存取：所有人
 * 4. 複製部署網址，貼入 ScienceQuizMixer 網頁「☁️ 母表同步」分頁即可一鍵同步最新題庫！
 */

function doGet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var payload = {
    updatedAt: new Date().toISOString(),
    units: readTabAsObjects_(ss, '單元與主題索引'),
    matrices: readTabAsObjects_(ss, '對比概念矩陣'),
    core_mc: readTabAsObjects_(ss, '核心快選題庫'),
    tf_myths: readTabAsObjects_(ss, '是非迷思題庫'),
  };

  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function readTabAsObjects_(ss, tabName) {
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) return [];
  var values = sheet.getDataRange().getDisplayValues();
  if (values.length < 2) return [];
  var headers = values[0].map(function (h) { return String(h).trim(); });
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var obj = {};
    var nonEmpty = false;
    for (var j = 0; j < headers.length; j++) {
      var val = String(row[j] || '').trim();
      obj[headers[j]] = val;
      if (val !== '') nonEmpty = true;
    }
    if (nonEmpty) rows.push(obj);
  }
  return rows;
}
