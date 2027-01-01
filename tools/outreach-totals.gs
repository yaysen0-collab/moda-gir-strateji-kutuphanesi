// Google Apps Script for the outreach tracking sheet: gives the home page the three totals, and nothing else.
// No name, company, address or note ever leaves the sheet.
// Setup: open the sheet > Extensions > Apps Script, add this as a new script file next to what is
// already there (the sheet has an e-mail checking script: never replace it), then Deploy > New deployment > Web app,
// "Execute as: Me", "Who has access: Anyone". The address ending in /exec goes into OUTREACH_URL (assets/js/settings.js).
const TOTALS = { sent: "Mail Atıldı", yes: "İlgileniyor / Onaylandı", no: "Pas Geçilen / Olumsuz" };

function doGet() {
  const cache = CacheService.getScriptCache();
  let body = cache.get("totals");
  if (!body) {
    // The summary at the top of the sheet: each number stands right under its label.
    const top = SpreadsheetApp.getActive().getSheetByName("Lider Takip").getRange("A1:K6").getValues();
    const totals = {};
    for (const key in TOTALS) {
      const row = top.findIndex((cells) => cells.includes(TOTALS[key]));
      if (row < 0 || row + 1 >= top.length) throw new Error("Label not found: " + TOTALS[key]);
      totals[key] = Number(top[row + 1][top[row].indexOf(TOTALS[key])]);
    }
    body = JSON.stringify(totals);
    cache.put("totals", body, 60); // seconds
  }
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}
