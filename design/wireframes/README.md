# Wireframe-ovi

Izvor je spakovan HTML iz Claude Design-a; nije u gitu (u `.gitignore`), čuva se samo lokalno. Za rad sa agentima koristi `screens/`: za svaki ekran postoji PNG (izgled) i TXT (tačni tekstovi sa ekrana). PNG i TXT su izvučeni iz HTML-a headless Chrome-om; ako se HTML promeni, treba ih ponovo izvući.

Menadžerski ekrani su 1440 px (svetla tema, bočni meni), ekrani kapitena i igrača 390 × 844 (tamna tema).

| # | Ekran | Fajlovi | Tok u UX mapi | Reflektor komponente |
| --- | --- | --- | --- | --- |
| 01 | Kolo · menadžer | `screens/01-kolo-menadzer.png`, `.txt` | Tok 2: otvaranje kola | SideNav, Button, StatusBadge |
| 02 | Pregled · menadžer | `screens/02-pregled-menadzer.png`, `.txt` | Tok 2 (korak 6), Tok 3 | SideNav, ListItem, Button, StatusBadge |
| 03 | Kapiten · početna | `screens/03-kapiten-pocetna.png`, `.txt` | Tok 3 | MatchCard, Button |
| 04 | Kapiten · dostupnost | `screens/04-kapiten-dostupnost.png`, `.txt` | Tok 3, pravila rokova | Button |
| 05 | Kapiten · novi termin | `screens/05-kapiten-novi-termin.png`, `.txt` | Tok 3 („Ne možemo“) | Button |
| 06 | Kapiten · fali igrač | `screens/06-kapiten-fali-igrac.png`, `.txt` | Tok 4 | ListItem, Button |
| 07 | Slobodni igrač · prijava | `screens/07-slobodni-igrac-prijava.png`, `.txt` | Tok 4 (prijava) | TextField, Button |
| 08 | Kapiten · raspored ekipe | `screens/08-kapiten-raspored-ekipe.png`, `.txt` | Tok 3, Tok 4 (posle meča) | ListItem, StatusBadge |
| 09 | Kapiten · ocena igrača | `screens/09-kapiten-ocena-igraca.png`, `.txt` | Tok 4 (korak 5) | TextField, Button |
| 10 | Slobodni igrač · moje ocene | `screens/10-slobodni-igrac-moje-ocene.png`, `.txt` | Tok 4 (lični link igrača) | ListItem, Button |
| 11 | Postavka balona · menadžer | `screens/11-postavka-balona-menadzer.png`, `.txt` | Tok 1 (korak 5: Ekipe) | SideNav, Button, StatusBadge |
| 12 | Lige · menadžer | `screens/12-lige-menadzer.png`, `.txt` | Tok 2 (ulaz) | SideNav, Button, StatusBadge |
| 13 | Ekipe i kapiteni · menadžer | `screens/13-ekipe-i-kapiteni-menadzer.png`, `.txt` | Tok 1 (lični linkovi) | SideNav, Button, StatusBadge, TextField |
| 14 | Slobodni igrači · menadžer | `screens/14-slobodni-igraci-menadzer.png`, `.txt` | Tok 4 (menadžer) | SideNav, Button |
| 15 | Podešavanja · menadžer | `screens/15-podesavanja-menadzer.png`, `.txt` | Tok 1 (koraci 2–3), pravila rokova | SideNav, TextField, Button |

Elementi bez Reflektor komponente (grade se samo od tokena, po uzoru na PNG): KPI kartice, mreža teren × termin, kartice tabova liga, koraci vodiča, tabele, čipovi termina dostupnosti, izbor ocene 1–5, avatari sa inicijalima, QR blok.

## Kako se koristi

- Raspored, hijerarhija i tekstovi idu po wireframe-u; boje, fontovi, razmaci i zaobljenja isključivo iz Reflektor tokena, nikad očitani sa slike.
- Imena ekipa, brojevi i datumi na wireframe-ovima su primer podataka, ne konstante.
- `[NAZIV]` na wireframe-ovima je logo: piše se `LINEUP` (vidi Reflektor, Logo). `[NAZIV BALONA]` je naziv balona iz podešavanja.
- Ikone su iz Lucide-a (`lucide-react`).
- Kanal je u pilotu samo Viber, kao na wireframe-ovima; naziv kanala u kodu dolazi iz jednog mesta da bi se kasnije dodali drugi kanali.
- Kada se wireframe razlikuje od UX mape ili Reflektora, prednost imaju UX mapa i Reflektor; razliku prijavi korisniku.

## Poznata odstupanja od UX mape i Reflektora

- Svima se obraćamo sa „vi“, a pojedini ekrani koriste „ti“: „Potvrdi do ponedeljka…“ (03), „Čeka se tvoja potvrda“ (08), „Piši onako kako bi mu rekao uživo“ (09), „Prijavi se“, „Kapiteni ti se javljaju“, „Kada možeš“ (07), „Odjavi se sa liste“ (10). Pri implementaciji prevedi u „vi“.
- UX mapa ima 14 ekrana, wireframe-ova je 15: „Kapiten · ocena igrača“ (09) nije u mapi ekrana, ali je opisan u Toku 4 (korak 5). Ekran „Otkazivanje“ iz mape je wireframe „Kapiten · novi termin“ (05). Odluka o mapi ostavljena za kasnije.
