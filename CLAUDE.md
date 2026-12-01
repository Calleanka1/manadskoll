# Månadskoll

PWA på GitHub Pages (index.html, app.js, style.css, sw.js) mot Google Sheets.

Vid varje ändring som användaren märker:
- Lägg en ny post överst i `NEWS` i app.js (nästa nummer `n`, dagens datum, korta punkter på svenska). Den visas en gång när appen öppnas.
- Höj `?v=` i index.html och `CACHE` i sw.js så att telefonen hämtar nya filer.

Löneperiod: perioden heter som månaden då lönen kommer (lönedag 26: 26 dec–25 jan = december), se `pkP`.
