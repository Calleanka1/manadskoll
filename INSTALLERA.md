# Månadskoll – installera (engångsjobb, ca 15 min)

## 1. Google Cloud (inloggningen)
1. Gå till console.cloud.google.com med DITT PRIVATA konto (taoufik.lamrabti@gmail.com).
2. Nytt projekt: "Månadskoll".
3. API:er och tjänster > Bibliotek > sök "Google Sheets API" > Aktivera.
4. OAuth-samtyckesskärm: Extern, appnamn "Månadskoll", din mejl. Lägg till scope .../auth/spreadsheets. Under "Testanvändare" lägg till din privata mejl. Låt den stå i "Testing".
5. Autentiseringsuppgifter > Skapa > OAuth-klient-ID > Webbapplikation. Auktoriserad JavaScript-källa: https://DITTANVÄNDARNAMN.github.io  (inget snedstreck på slutet). Kopiera klient-ID.

## 2. GitHub Pages
1. Skapa repo "manadskoll" (Private räcker om du har Pro, annars Public – inga uppgifter ligger i koden).
2. Ladda upp ALLA filer i mappen (Add file > Upload files).
3. Settings > Pages > Branch main / root > Save. Adressen blir https://DITTANVÄNDARNAMN.github.io/manadskoll/

## 3. Första start
Öppna adressen, klistra in klient-ID (kalkylarks-ID är ifyllt), välj "Fortsätt med Google". Telefon: Dela/⋮ > Lägg till på hemskärmen.

## Uppdatera
Ändra fil i repot (eller be mig) – appen hämtar ny version vid nästa start och visar "Ny version finns".
