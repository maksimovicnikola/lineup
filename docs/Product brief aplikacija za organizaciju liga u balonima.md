# Product brief: aplikacija za organizaciju liga u balonima

Nov 30, 2026 · @Nikola Maksimovic

## Sažetak

Aplikacija za menadžere balona koja sama pravi raspored ligaških mečeva prema dostupnosti ekipa i vodi dogovor sa kapitenima. Kapiteni ne instaliraju ništa: odgovaraju preko ličnog linka, a obaveštenja stižu kanalom koji već koriste. U pilotu je to Viber, ali je kanal zamenljiv (WhatsApp, SMS, web push, AI asistent) bez promene logike rasporeda i stranice za kapitene.

Pilot je jedan balon u Novom Sadu: 3 terena, 60–80 ekipa, oko 4 lige po 15–20 ekipa. Cilj pilota je manje propalih termina i manje sati ručnog dogovaranja. MVP se pravi za najviše 3 meseca, samostalno, uz oko 20 sati nedeljno.

Dokument je pisan pre detaljnog razgovora sa menadžerom, pa su pretpostavke označene i sabrane u sekciji Pretpostavke i otvorena pitanja.

## Problem

Svaki propali termin balon košta do 9.400 RSD, a organizacija lige danas zavisi od jednog čoveka i jedne Viber grupe. Menadžer ručno uparuje ekipe, ručno usklađuje termine sa dva kapitena po meču i prati ko je s kim već igrao.

- **Komunikacija:** sve ide kroz Viber grupu, gde se važne poruke gube među ostalim.
- **Raspored:** uparivanje i termini se rade ručno, meč po meč.
- **Propali termini:** kada ekipa otkaže u poslednjem trenutku, teren ostaje prazan.

| Podatak | Vrednost | Status |
| --- | --- | --- |
| Cena meča po ekipi | 4.700 RSD | Poznato |
| Prihod balona po meču | 9.400 RSD | Izračunato (2 ekipe) |
| Depozit na početku lige | 1 termin, uzima se kod otkazivanja u poslednjem trenutku | Poznato |
| Obim: 4 lige po \~18 ekipa, kolo nedeljno | \~36 mečeva nedeljno | Pretpostavka |
| Propali termini mesečno | ? | Pitati menadžera |
| Sati menadžera nedeljno na dogovaranje | ? | Pitati menadžera |

Depozit pokriva deo štete, ali ne i prazan teren ni vreme menadžera. Da li pokriva i udeo protivničke ekipe, još treba proveriti.

## Korisnici

Plaća i koristi aplikaciju samo menadžer balona; kapiteni i slobodni igrači dolaze preko linka, bez naloga i instalacije.

| Korisnik | Šta mu je posao | Šta mu treba od nas | Kako koristi |
| --- | --- | --- | --- |
| Menadžer balona | Popuni terene, organizuje lige, naplati | Raspored bez ručnog rada, uvid ko kasni sa odgovorom, manje propalih termina | Web aplikacija, desktop i telefon |
| Kapiten ekipe | Okupi ekipu i dogovori termin | Jasan termin i protivnik, potvrda jednim klikom, brza zamena kad fali igrač | Lični link, koji u pilotu stiže preko Vibera |
| Slobodni igrač (npr. golman) | Igra kad god neko traži | Da ga pozovu kada je potreban | Prijava preko forme ili ga unosi menadžer |

Kupac je menadžer, pa se sve odluke o proizvodu mere njegovom uštedom vremena i novca. Doživljaj kapitena je ipak presudan: ako kapiteni ne odgovaraju preko linka, menadžer nema koristi.

## Vrednosna ponuda

**Liga koja se organizuje sama:** raspored po dostupnosti ekipa, potvrda jednim klikom, zamena kada fali igrač.

| Alternativa | Šta radi | Zašto nije dovoljno |
| --- | --- | --- |
| Viber grupa + ručno (danas) | Sve, ali ručno | Gubi se vreme, poruke se gube, termini propadaju |
| Globalni softver za lige ([TeamSnap](https://info.teamsnap.com/scheduling-software-youth-sports.html), [TeamSideline](https://go.teamsideline.com/game-scheduling)) | Automatski raspored, konflikti, rezultati | Na engleskom, oslanja se na email i sopstvene aplikacije, nema Viber, ne vodi pregovore oko termina |
| Lokalne aplikacije za rezervacije ([MojTermin](https://apps.apple.com/mk/app/mojtermin/id6749034926), [PlayOff](https://apps.apple.com/hr/app/playoff/id6449152333)) | Rezervacija slobodnog termina | Rešavaju rezervacije, ne organizaciju lige |
| [Playtomic](https://help.playtomic.com/en/articles/5713889-a-general-overview-the-match-model) | Otvoreni mečevi, popunjavanje terena | Padel i tenis; uzor za kasniju fazu, ne konkurent u MVP-u |

Diferencijacija u MVP-u: lokalni jezik i navike (kanal koji kapiteni već koriste, danas Viber), nula instalacije za kapitene i automatsko usklađivanje termina, a ne samo prikaz rasporeda. Rešenje za organizaciju liga u balonima u regionu nije pronađeno, ali to treba potvrditi sa menadžerom.

## MVP scope

MVP pokriva jednu sezonu jednog balona od postavke lige do potvrđenih mečeva; sve ostalo čeka dok pilot ne pokaže da kapiteni zaista odgovaraju preko linka.

| Funkcija | Prioritet | Napomena |
| --- | --- | --- |
| Postavka: tereni, termini, lige, ekipe, kapiteni (ime, telefon) | Mora | Uvoz iz Excela štedi menadžeru prvi sat rada |
| Dostupnost ekipa preko ličnog linka | Mora | Kapiten jednom unese kada može da igra, menja po potrebi |
| Automatski raspored kola | Mora | Menadžer pregleda i odobri pre slanja |
| Potvrda termina od oba kapitena | Mora | Jedan klik na stranici linka |
| Otkazivanje i predlog alternative | Mora | Drugi termin ili drugi protivnik koji još nije odigran |
| Menadžerski pregled i podsetnici | Mora | Ko nije odgovorio, podsetnik preko aktivnog kanala (u pilotu Viber link sa gotovim tekstom) |
| Apstrakcija kanala komunikacije | Mora | Sva obaveštenja i odgovori idu kroz jedan sloj kanala; Viber je prvi adapter (vidi Komunikacija) |
| Lista slobodnih igrača po balonu | Treba | Prijava preko forme ili unos menadžera, kontakt za kapitena i menadžera; lični link igrača i ocene posle meča |
| Unos rezultata i tabela | Proveriti | Zavisi od toga kako menadžer to danas radi |
| Viber bot | Kasnije | Zahtev se šalje odmah, uvodi se posle odobrenja kao novi adapter kanala |
| Drugi kanali: WhatsApp, SMS, email, web push, AI asistent | Kasnije | Svaki je novi adapter; ne menja raspored ni stranicu za kapitene |
| Online plaćanje, marketplace termina, aplikacija za kapitene, više sportova | Ne ulazi | Posebne faze posle uspešnog pilota |

Arhitektura treba od početka da podrži više balona, iako MVP ima samo jedan. Samostalna registracija novih balona ne ulazi u MVP.

## Ključni tokovi i logika rasporeda

Raspored se pravi unapred iz dostupnosti ekipa, pa se pregovara samo kada neko otkaže ili par nema zajednički termin.

**Pregovara se samo kada kapiten otkaže termin** ([original](diagrams/tok-jednog-kola.png))

```mermaid
flowchart LR
  A[Kapiteni unesu dostupnost] --> B[Algoritam pravi kolo]
  B --> C[Menadžer odobrava kolo]
  C --> D[Kapiteni potvrđuju termin]
  D --> E{Oba potvrdila?}
  E -- da --> F[Meč zakazan]
  E -- ne --> G[Predlog alternative: termin ili protivnik]
  G -- ponovo na potvrdu --> D
```

Kapiten koji ne odgovori do roka dobija podsetnik; posle drugog roka meč ide menadžeru na ručnu odluku.

**Pravila rasporeda:**

- **Obavezna:** obe ekipe dostupne u terminu, najviše 3 meča istovremeno (3 terena), ekipa igra najviše jedan meč po kolu, par se ne ponavlja dok se krug ne završi.
- **Poželjna:** ravnomerna raspodela ranih i kasnih termina po ekipi i što više poštovanja željenih termina.
- **Tehnički pristup:** parovi po kolu metodom kruga (round robin), a dodela termina kao problem sa ograničenjima, npr. OR-Tools CP-SAT. Kada par nema zajednički termin, algoritam menja protivnike unutar kola među parovima koji još nisu odigrani.

## Komunikacija

Pilot koristi lični link uz Viber kao kanal za najave; Viber bot se traži paralelno i uvodi kada bude odobren. Viber je prvi kanal, a ne temelj proizvoda: sutra se komunikacija prebacuje na WhatsApp, web aplikaciju ili AI asistenta bez prepravljanja ostatka sistema.

**Pilot (opcija B):**

- Svaki kapiten ima trajni lični link sa tokenom, bez naloga i lozinke. Na njemu vidi sledeći meč, dostupnost, potvrdu i otkazivanje.
- Kada se otvori kolo, menadžer šalje jednu poruku u postojeću Viber grupu sa rokom za odgovor.
- Za kapitene bez odgovora menadžer jednim dugmetom otvara Viber chat sa gotovim tekstom podsetnika.
- Odgovori su isključivo strukturirani (dugmad i izbori), bez tumačenja slobodnog teksta.

**Paralelno (opcija A):** zahtev Viberu za jednog bota za celu platformu. Prema [Viberovom komercijalnom modelu](https://help.viber.com/hc/articles/15247629658525-Bot-commercial-model), bot košta oko 100 € mesečno plus poruke koje bot sam započne, a odobrenje nije zagarantovano.

**Rezerva:** ako Viber odbije bota ili cena poruka bude previsoka, isti tokovi rade preko WhatsApp Business API-ja, SMS-a ili web push obaveštenja sa stranice linka.

### Apstrakcija kanala

Logika lige ne zna kojim kanalom poruka putuje. Ona samo kaže šta treba da se desi („podseti kapitena Detelinare da potvrdi meč do ponedeljka u 20:00“), a sloj kanala odlučuje kako.

- **Događaji umesto poruka:** raspored i tokovi emituju događaje nezavisne od kanala, npr. kolo otvoreno, potvrda potrebna, podsetnik, alternativa predložena, meč otkazan, kasno otkazivanje, traži se igrač.
- **Neutralna poruka:** svaki događaj se pretvara u strukturiranu poruku (primalac, naslov, tekst, rok, lični link, ponuđene akcije). Adapter je prevodi u format kanala: Viber dugmad, WhatsApp šablon, SMS sa linkom, push notifikaciju ili ulaz za AI.
- **Adapteri kanala:** svaki kanal je zaseban adapter sa istim interfejsom (pošalji, status isporuke, primi odgovor). Pilot ima dva ručna adaptera: tekst za Viber grupu i „otvori chat sa gotovim tekstom“. Bot, WhatsApp, SMS, email, web push i AI asistent dolaze kasnije, bez izmene jezgra.
- **Kontakt nije Viber broj:** kapiten i slobodni igrač imaju telefon i listu kanala sa redosledom prioriteta. Ako jedan kanal ne uspe, šalje se sledećim. Balon (tenant) bira koje kanale koristi.
- **Jedan ulaz za odgovore:** potvrda, otkazivanje i izbor alternative uvek idu istim komandama kao na stranici linka, bez obzira da li je kapiten kliknuo na link, dugme u botu ili napisao poruku AI asistentu. Kanal samo prevodi odgovor u komandu, a pravila (rokovi, depozit, dodatna potvrda za kasno otkazivanje) proverava jezgro.
- **AI kao kanal, ne kao odluka:** AI asistent kasnije tumači slobodan tekst („ne možemo u utorak, može četvrtak?“) i pretvara ga u istu strukturiranu komandu, uz potvrdu korisnika pre izvršenja. U MVP-u nema tumačenja slobodnog teksta.
- **Evidencija po kanalu:** istorija beleži i kanal kojim je poruka poslata i kojim je stigao odgovor, uz status isporuke. Tako se meri koji kanal kapiteni zaista koriste.
- **Tekstovi bez naziva kanala u jezgru:** naziv kanala („Viber“, „WhatsApp“) dolazi iz adaptera, pa i dugmad u interfejsu („Javi na Viber“) prate aktivni kanal.

Prelazak na bota ili drugi kanal tada znači novi adapter i podešavanje balona, a ne izmenu logike rasporeda ni stranice za kapitene.

## Poslovni model i cena

Radna hipoteza je 500 RSD po ekipi mesečno, što je za pilot balon od 70 ekipa oko 35.000 RSD (približno 300 €). Cena raste sa veličinom balona, pa je mali balon ne doživljava kao preskupu.

- **Za ekipu:** uz pretpostavku od 4 meča mesečno, ekipa plaća 18.800 RSD za terene. 500 RSD je oko 2,7% toga i može se uračunati u kotizaciju.
- **Za menadžera:** 35.000 RSD je oko 3,7 termina od 9.400 RSD. Ako aplikacija spasi 4 propala termina mesečno, isplati se sama, bez računanja njegovog vremena.
- **Pilot:** 2 meseca besplatno u zamenu za redovan feedback i preporuku. Cena posle pilota se dogovara pre početka, uz popust za prvog korisnika.

**Kasnije:** marketplace slobodnih termina, sa plaćenim isticanjem i provizijom po rezervaciji.

Broj mečeva mesečno je pretpostavka; ako se kolo ne igra nedeljno, računica se menja.

## Metrike uspeha pilota

Pilot je uspešan ako menadžer posle 2 meseca pristane da plaća dogovorenu cenu; ostale metrike pokazuju zašto jeste ili nije. Polazne vrednosti treba izmeriti pre starta, a ciljevi su predlog za dogovor sa menadžerom.

| Metrika | Kako se meri | Predlog cilja |
| --- | --- | --- |
| Propali termini mesečno | Evidencija menadžera pre i tokom pilota | Upola manje nego pre pilota |
| Sati menadžera nedeljno na dogovaranje | Procena menadžera pre i tokom pilota | Bar dve trećine manje |
| Kapiteni koji odgovore preko linka do roka | Podaci iz aplikacije | 80% ili više |
| Vreme od otvaranja kola do kompletnog rasporeda | Podaci iz aplikacije | Najviše 48 sati |
| Spremnost na plaćanje | Odluka menadžera na kraju pilota | Pristaje na cenu |

## Pretpostavke i otvorena pitanja

Najrizičnija pretpostavka je da će kapiteni odgovarati preko linka umesto da pišu u grupu; nju pilot proverava prvu.

**Za menadžera:**

- [ ] Koliko termina mesečno propada i iz kojih razloga?
- [ ] Koliko sati nedeljno troši na dogovaranje i kada je najveća gužva?
- [ ] Kako danas pravi raspored (Excel, papir, napamet)? Može li da pokaže?
- [ ] Da li se kolo igra nedeljno, koliko traje sezona i da li se igra jedan ili dva kruga?
- [ ] Koji su slotovi po terenu (dani, sati) i koliko traje meč?
- [ ] Depozit: da li je 4.700 RSD po ekipi, šta biva sa udelom protivnika kada jedna ekipa otkaže i da li se depozit dopunjava?
- [ ] Da li mu u MVP-u trebaju rezultati i tabela?
- [ ] Da li je probao neku aplikaciju i zašto je odustao?
- [ ] Šta mora da vidi posle mesec dana da bi plaćao?
- [ ] Da li bi aplikaciju koristio uglavnom na računaru ili na telefonu, i u kojim situacijama?

**Za tebe:**

- [ ] Poslati zahtev Viberu za bota i saznati cenu poruke za Srbiju.
- [ ] Proveriti uslove i cenu WhatsApp Business API-ja i SMS-a kao rezervne kanale.
- [ ] Pitati menadžera i nekoliko kapitena koji kanal stvarno koriste (Viber, WhatsApp, nešto drugo).
- [ ] Odlučiti kako ćeš fakturisati (preduzetnik ili DOO).

## Plan do pilota

Predlog: pilot počinje u 11. nedelji sa jednom ligom i širi se na sve četiri tek kada kapiteni prihvate link.

**Pilot kreće u 11. nedelji, posle testa na pravim podacima** ([original](diagrams/plan-do-pilota.png))

| Nedelja | Faza | Sadržaj | Kapija posle faze |
| --- | --- | --- | --- |
| 1 | Istraživanje | Razgovor sa menadžerom, finalni brief i MVP scope | Brief potvrđen |
| 2–3 | Dizajn | UX tokovi, wireframe, brending, design system; zahtev Viberu za bota | |
| 4–9 | Razvoj MVP-a | Postavka lige, dostupnost, algoritam, potvrde, menadžerski panel | |
| 10 | Test | Raspored na podacima prošle sezone, zajedno sa menadžerom | Menadžer prihvata raspored |
| 11 | Pilot: jedna liga | Prvo kolo uživo, merenje odgovora kapitena | 80% kapitena odgovara preko linka |
| 12+ | Pilot: sve lige | Sve četiri lige, dva meseca do odluke o plaćanju | |

Plan računa sa oko 20 sati nedeljno. Razvoj je najrizičniji deo; ako kasni, prvo se odlože stavke sa prioritetom Treba i Proveriti iz MVP scope-a.
