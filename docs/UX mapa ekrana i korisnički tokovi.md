# UX: mapa ekrana i korisnički tokovi

Nov 30, 2026 · @Nikola Maksimovic

Mapa ekrana i četiri ključna toka koji su ulaz za wireframe-ove u Claude Design-u.

## Mapa ekrana

Proizvod ima tri ulaza, a samo menadžer ima pravu aplikaciju; kapiten i slobodni igrač dolaze preko linka.

**Menadžer upravlja balonom, kapiteni i igrači samo odgovaraju preko linka** ([original](diagrams/mapa-ekrana.png))

| Menadžer (web, računar · 7 ekrana) | Kapiten (link, telefon · 5 ekrana) | Slobodni igrač (link ili QR, telefon · 2 ekrana) |
| --- | --- | --- |
| Postavka balona | Početna: sledeći meč | Prijava |
| Pregled | Dostupnost | Moje ocene i komentari |
| Kolo | Otkazivanje | |
| Lige | Fali igrač | |
| Ekipe i kapiteni | Raspored ekipe | |
| Slobodni igrači | | |
| Podešavanja | | |

Wireframe-ovi kreću od ekrana Kolo i Početna kapitena, jer se na njima dešava najviše posla.

## Principi dizajna za MVP

Menadžer radi za računarom i treba mu pregled; kapiten je na telefonu i treba mu jedan tap.

- **Menadžer, prvo računar:** pregledni tabelarni prikazi, svaka akcija najviše 3 klika od pregleda. Status se prikazuje bojom i tekstom, nikad samo bojom.
- **Kapiten, prvo telefon:** jedna glavna akcija po ekranu, potvrda u jednom tapu, bez naloga i lozinke. Stranica se brzo učitava i na slabom signalu u balonu.
- **Pravi podaci od prvog dana:** wireframe-ovi koriste realna imena ekipa, 18 ekipa u ligi i 3 terena, da odmah vidimo da li stane.
- **Prazna stanja i greške:** svaki ekran kaže šta da se radi kada nema podataka ili kada nešto ne uspe.
- **Pristupačnost:** kontrast po WCAG AA i dodirne površine od najmanje 44 × 44 px.
- **Ekrani ne zavise od kanala:** stranica linka i menadžerska aplikacija rade isto bez obzira na kanal obaveštenja (u pilotu Viber, kasnije WhatsApp, SMS, push ili AI asistent). Naziv kanala u dugmadi i tekstovima („Piši na Viber“) je promenljiv i dolazi iz podešavanja balona i kontakta osobe. Wireframe-ovi koriste Viber kao primer.
- **Jezik:** srpski, latinica. Svima se obraćamo sa „vi“: menadžeru, kapitenima i slobodnim igračima. Oblici po rodu su dozvoljeni, npr. „Telep FC je potvrdio“.

## Tok 1: postavka balona

Menadžer jednom prolazi vodič od šest koraka i na kraju ima linkove za sve kapitene.

1. **Balon:** naziv i grad.
2. **Tereni:** broj i nazivi (npr. Teren 1–3).
3. **Termini:** dani i satnica po terenu, trajanje meča.
4. **Lige:** naziv, jedan ili dva kruga, datum početka.
5. **Ekipe:** uvoz iz Excela (ekipa, liga, kapiten, telefon) ili ručni unos. U pilotu je kanal za sve Viber. Pre čuvanja aplikacija pokazuje greške, npr. ekipu bez kapitena ili isti telefon dva puta.
6. **Kraj:** aplikacija pravi lične linkove i gotov tekst za grupnu poruku (u pilotu Viber grupa), sa uputstvom da svaki kapiten unese dostupnost.

Koraci 3 i 4 zavise od razgovora sa menadžerom, pa ih u wireframe-u držimo jednostavnim.

**Lični linkovi:**

- Svaki link je dugačak nasumičan kod koji ne može da se pogodi.
- Na ekranu Ekipe i kapiteni menadžer ima dugme **Novi link**: stari prestaje da radi odmah. Isto dugme se koristi kada ekipa promeni kapitena.
- Aplikacija beleži ko je i kada potvrdio ili otkazao meč, pa menadžer vidi istoriju ako nešto izgleda čudno.
- Kasno otkazivanje, koje košta depozit, kapiten dodatno potvrđuje unosom poslednje 3 cifre svog telefona.

## Tok 2: otvaranje kola

Ovo je ekran na kome menadžer štedi najviše vremena: od klika do poslatog kola ne bi trebalo da prođe više od par minuta.

1. Menadžer klikne **Novo kolo** za jednu ligu ili za sve odjednom.
2. Aplikacija proveri da li su svi kapiteni uneli dostupnost. Ako nisu, pokaže ko kasni i ponudi podsetnik.
3. Algoritam napravi predlog kao mrežu teren × termin. Parovi bez zajedničkog termina su posebno označeni.
4. Menadžer prihvata predlog ili prevlači mečeve; konflikt se prikazuje odmah, pre čuvanja.
5. **Odobri i pošalji:** aplikacija šalje najavu aktivnim kanalom. U pilotu to znači gotov tekst za Viber grupu, sa rokom za potvrdu; sa botom ili drugim kanalom poruke idu automatski.
6. Pregled prati status svakog meča (potvrđen, čeka, otkazan), sa dugmetom za podsetnik pored onih koji čekaju.

## Tok 3: kapiten potvrđuje ili otkazuje

Kapiten koji je već uneo dostupnost potvrđuje meč jednim tapom; dostupnost se unosi samo prvi put i kada se promeni.

**Kapiten potvrđuje meč jednim tapom** ([original](diagrams/tok-kapitena.png))

```mermaid
flowchart TD
  A[Otvara link] --> B{Prvi put?}
  B -- da --> C[Unos dostupnosti]
  B -- ne --> D[Početna: sledeći meč]
  C --> D
  D -- Potvrđujem --> E[Potvrđeno, čeka protivnika]
  D -- Ne možemo --> F[Izbor alternative]
  F -- izabran termin --> G[Poslato drugoj ekipi na potvrdu]
  F -- nijedna ne odgovara --> H[Ide menadžeru na odluku]
```

Kada kapiten izabere alternativu, menadžer odmah dobija upozorenje na pregledu i jednim tapom šalje drugom kapitenu poruku sa gotovim tekstom i linkom (u pilotu kroz Viber chat). Kapiteni ne komuniciraju međusobno. Alternative se nude samo u terminima u kojima je i druga ekipa prijavila dostupnost, pa bi ovakvih izuzetaka trebalo da bude malo. Kada se uključi automatski kanal (Viber bot, WhatsApp, push), on preuzima ovo obaveštavanje bez promene toka.

**Pravila rokova:**

- **Dostupnost:** kapiten je menja kad god hoće, a promene važe od sledećeg kola. Zaključava se u ponedeljak u 00:00, kada algoritam pravi kolo. Rok je podešavanje menadžera: između zaključavanja i prvog meča kola treba da ostane bar 48 h za potvrde.
- **Otkazivanje do 24 h pre meča:** bez troška, kroz tok „Ne možemo“ sa ponuđenim alternativama.
- **Otkazivanje kasnije od 24 h:** aplikacija jasno upozori da se zadržava depozit i traži dodatnu potvrdu. Menadžer odmah dobija upozorenje da je termin ugrožen.

## Tok 4: kapitenu fali igrač

Kapiten za manje od minuta dolazi do igrača koji može baš u terminu njegovog meča.

**Kapiten:**

1. Na početnoj tapne **Fali nam igrač** i izabere poziciju (golman ili igrač u polju).
2. Vidi samo slobodne igrače koji mogu u terminu meča.
3. Tapne **Piši na Viber** (naziv prati kanal igrača, npr. **Piši na WhatsApp**): otvara se chat sa igračem i gotovom porukom (protivnik, termin, teren).
4. Opciono označi **Našli smo igrača**, da menadžer zna da meč nije ugrožen.
5. **Posle meča:** kapiten ocenjuje igrača od 1 do 5 i ostavlja kratak komentar kako je igrao.

**Menadžer:** i on kontaktira slobodne igrače, sa ekrana Slobodni igrači, gde vidi i njihove ocene i komentare kapitena.

**Slobodni igrač, prijava:**

1. Otvori link ili QR kod okačen u balonu.
2. Unese ime, telefon (u pilotu Viber), poziciju i kada može. Izbor drugog kanala dolazi kada se uvedu novi kanali.
3. Čekira saglasnost da njegov broj vide kapiteni tog balona.

Posle prijave igrač dobija lični link, na kome vidi svoje ocene i komentare kapitena. Pošto igrač čita komentare, menadžer može da sakrije neprimeren komentar.

Saglasnost je obavezna jer se lični broj deli sa trećim licima; tačan tekst treba proveriti sa pravnikom pre pilota.

## Otvorena pitanja

Najveća slabost pilota bez bota je obaveštavanje druge ekipe kada se predloži alternativa.

- [ ] Koji kanal je podrazumevani za balon i da li kapiten sam bira kanal na stranici linka: otvoreno, zavisi od razgovora sa menadžerom.

- [ ] Kako druga ekipa saznaje za predlog alternative pre bota: rešeno, vidi Tok 3.
- [ ] Da li kapiten sme da menja dostupnost tokom sezone: rešeno, vidi Pravila rokova u Toku 3.
- [ ] Ko sme da kontaktira slobodne igrače: rešeno, i kapiten i menadžer (vidi Tok 4).
- [ ] Ko vidi ocene i komentare o slobodnom igraču: rešeno, menadžer, kapiteni tog balona i sam igrač (vidi Tok 4).
- [ ] Šta ako neko dobije tuđi link: rešeno, menadžer pravi novi link (vidi Tok 1).
- [ ] Ton obraćanja (ti ili vi): rešeno, vidi Principi dizajna.
