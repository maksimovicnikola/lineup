# Odluke

Kratak dnevnik odluka. Novi unos ide na vrh: datum, odluka, zašto, odbačene alternative.

## 2026-12-02 · Jedna komanda za lokalno pokretanje i gašenje

- **`pnpm local:start` i `pnpm local:stop` (`scripts/local.sh`) dižu i gase ceo lokalni projekat.** Start pokrene Docker Desktop ako daemon ne radi, zatim Supabase ovog projekta i `pnpm dev` u pozadini (`nohup`, pid i log u `.lineup/`, koji nije u gitu). Stop ugasi taj dev server i Supabase samo ovog projekta (`supabase stop`). Alternativa: ostaviti tri ručne komande iz README-a; ostaju za prvo podešavanje (env, migracije, seed).
- **Docker Desktop se gasi samo kada posle Supabase-a nema nijednog drugog kontejnera.** Gašenje Dockera gasi i tuđe lokalne projekte koji su se podigli s njim. Ako drugi kontejneri rade, komanda ih ispiše i Docker ostavi uključen.

## 2026-12-01 · Lični link kapitena na početnom ekranu

- **„Aplikacija za kapitene“ iz briefa urađena je kao web aplikacija (PWA), bez prodavnice i bez push obaveštenja.** Lični link kapitena ima svoj manifest (`/k/[token]/manifest.webmanifest`), pa se dodaje na početni ekran i otvara bez trake pregledača, pravo na stranu ekipe. Push obaveštenja nisu rađena jer je jedini kanal za sada Viber. Alternativa: nativna aplikacija (prodavnice, dve platforme, održavanje), koju brief stavlja van MVP-a.
- **Manifest je vezan za link:** `start_url` i `scope` su lični link, a ime je „LineUp · ekipa“. Kada menadžer zameni kapitena i link, stara ikonica otvara stranu „Link ne važi“, a manifest starog linka vraća 404. Odgovor se ne kešira (`private, no-store`), jer sadrži lični link.
- **Link ka manifestu u `<head>` dodaje mala klijentska komponenta,** a ne `generateMetadata`: na dinamičkim stranama Next metadata zavisnu od tokena šalje naknadno u `<body>`, a Chrome manifest čita samo iz `<head>` (provereno na produkcijskom buildu; u dev režimu razlika se ne vidi). Oznake za iPhone ne zavise od tokena, pa su obična statička metadata.
- **Početna strana kapitena objašnjava kako se link dodaje** (iPhone: Podeli, pa „Dodaj na početni ekran“; Android: meni, pa „Instaliraj aplikaciju“). Gde Chrome sam nudi instalaciju, to je jedno dugme. Objašnjenje se ne prikazuje kada je strana otvorena sa početnog ekrana.
- **Ikone** (`icon.tsx` 192 i 512 px, `apple-icon.tsx` 180 px) nastaju pri buildu: „LU“ u limeti na tamnoj podlozi, nacrtano okvirima, bez fonta, unutar dela koji Android ne odseca. Pravi logo još ne postoji.
- **Slobodni igrač (`/i/`) nije dobio manifest:** njegov link služi za retka podešavanja dana, a poruke mu stižu na Viber.

## 2026-12-01 · Slobodni termini

- **Marketplace termina iz briefa („kasnije“) urađen je bez rezervacije i plaćanja.** Balon objavljuje stranu `/slobodni/[slug]` bez prijave, sa slobodnim terminima za narednih 7 dana, a dogovor ide preko Vibera. Online plaćanje, plaćeno isticanje i provizija nisu rađeni, jer je plaćanje vlasnik proizvoda za sada isključio. Alternativa: rezervacija na samoj strani, koja traži naplatu ili kaparu i potvrdu balona u realnom vremenu.
- **Slobodan termin je ligaški dan i sat iz Podešavanja koji ne drži nijedan meč (ni nacrt kola) i nije iznajmljen.** Sati van lige se ne objavljuju, jer LineUp ne zna kada balon radi van lige. Kasno otkazan meč oslobađa svoj termin, pa se on pojavljuje na strani.
- **Strana se vidi tek kada je postavka završena i kada je menadžer uključi i upiše Viber broj balona** (`/termini`, deo „Javna strana“). Nepoznat balon i isključena strana izgledaju isto („Strana nije pronađena“), da se po linku ne vidi koji baloni postoje.
- **„Piši na Viber“ kopira gotovu poruku sa danom i satom i otvara Viber chat sa brojem balona,** isto kao ostale poruke dok Viber bot ne bude odobren. Upit se ne beleži: posetilac nije prijavljen i ne zna se da li je poruku zaista poslao.
- **Menadžer označava termin kao iznajmljen** (napomena do 80 znakova, npr. kome) i može da ga oslobodi. Iznajmljen termin nestaje sa javne strane, planer kola ga preskače, premeštanje meča u njega se odbija, a kapitenima se ne nudi kao novi termin. Na tabli kola piše „Iznajmljen“. Termin u kom je ligaški meč ne može da se iznajmi.
- **Čuvanje:** dve kolone na `venues` (`public_slots`, `contact_phone`; uključena strana mora imati broj) i tabela `slot_rentals` (jedan zakup po terenu i terminu). RLS tabelu daje samo menadžerima balona, anonimni posetilac je ne čita, a javnu stranu sastavlja server.
- **Demo:** lige iz seed-a popunjavaju celu nedelju, pa su slobodni samo termini koje je oslobodilo kasno otkazivanje; jedan od njih je iznajmljen.

## 2026-12-01 · Samostalna registracija balona

- **Registraciju je tražio vlasnik proizvoda, iako je brief stavlja van MVP-a.** Strana `/registracija` traži naziv balona, grad, e-poštu i lozinku (bar 8 znakova) i pravi nalog menadžera i balon, koji kreće od postavke (tereni, termini, lige, ekipe). Plaćanje, pretplata i odobravanje balona od strane LineUp tima nisu rađeni.
- **Potvrda e-pošte je uključena** (lokalno u `supabase/config.jsonc`, na hostovanom Supabase-u podrazumevano): posle forme stiže link, koji vodi na `/auth/potvrda`, pa u postavku. Šablon `supabase/templates/potvrda.html` šalje `token_hash`, pa link radi na svakom uređaju. Sa podrazumevanim šablonom hostovanog Supabase-a link radi samo u pregledaču u kom je forma poslata (PKCE), a na drugom uređaju samo potvrđuje e-poštu i vodi na prijavu. Sa isključenom potvrdom menadžer odmah ulazi u postavku; kod radi u oba slučaja. Alternativa: bez potvrde (bilo ko bi mogao da otvori nalog na tuđu e-poštu).
- **Balon nastaje pri registraciji, ne pri potvrdi:** podaci forme ne moraju da čekaju u metapodacima naloga, a postavka je odmah tu kada se link otvori. Ponovna registracija istom e-poštom pre potvrde šalje novi link i zadržava isti balon i njegovu javnu adresu, uz poslednji upisan naziv i grad. Nepotvrđeni nalozi i njihovi baloni se ne brišu sami; to je posao za kasnije, kada ih bude.
- **Javna adresa balona (slug)** nastaje iz naziva (ćirilica i latinica bez kvačica, `balon-liman`), a zauzeta adresa dobija broj (`balon-liman-2`). Ne menja se kada se balon preimenuje, jer je već poslata slobodnim igračima.
- **Ako balon ne može da se napravi, briše se i upravo napravljen nalog,** da menadžer može odmah ponovo da pokuša istom e-poštom. Balon i menadžer upisuju se servisnim ključem, jer novi nalog još nije član nijednog balona, pa ga RLS ne pušta da upiše balon.
- **Zaštita od botova:** skriveno polje koje popunjavaju samo botovi (bot dobija isti odgovor kao čovek, ali se ništa ne pravi) i ograničenja broja zahteva Supabase Auth-a. Captcha nije dodata. Postojeća e-pošta dobija poruku „Nalog sa ovom e-poštom već postoji. Prijavite se.“: za B2B nalog je jasna poruka važnija od skrivanja koje adrese imaju nalog. Prijava nepotvrđenog naloga kaže da prvo treba potvrditi e-poštu; Supabase tu grešku vraća tek kada je lozinka tačna.

## 2026-12-01 · Rezultati i tabela

- **Rezultat upisuje kapiten domaćina ili gosta, a druga ekipa ga potvrđuje** sa svog linka („Tačno“ / „Nije tačno“). Upis je moguć tek posle početka meča; početna strana linka nudi ga kada se meč završi, najviše sedam dana. Dok druga ekipa ne odgovori, ekipa koja je upisala može da ga ispravi. Alternativa: rezultat upisuje samo menadžer (još jedan posao baš za osobu koju rasterećujemo).
- **Rezultat koji niko ne ospori važi posle 48 h** (`RESULT_STANDS_AFTER_HOURS`). Računa se pri čitanju, kao i rokovi za potvrdu, bez zakazanih poslova i bez promene u bazi. Alternativa: rezultat važi tek uz obe potvrde (jedna ekipa koja ne odgovara blokirala bi tabelu).
- **Spor rešava menadžer:** „Nije tačno“ šalje meč na Pregled u „Traži vašu akciju“ (kartica „Sporan rezultat“ sa formom za konačan rezultat) i povećava broj u kartici „traži vašu akciju“. Sporovi se gledaju za poslednje dve nedelje, jer se spor često javi tek kada Pregled već pređe na novu nedelju. Rezultat koji upiše menadžer odmah važi i konačan je; menadžer može da ispravi i svaki drugi rezultat na strani „Tabela i rezultati“.
- **Kasno otkazan meč se u tabeli računa 3:0 za drugu ekipu** (službeni rezultat), dok menadžer ne upiše drugačiji. Meč prebačen u sledeće kolo ili otkazan na vreme nema rezultat.
- **Tabela:** pobeda 3 boda, nerešeno 1, poraz 0; pri istom broju bodova odlučuje gol-razlika, pa broj datih golova, pa ime ekipe. Međusobni susret nije uzet, jer u jednokružnoj ligi često ne postoji ili ga ima samo deo ekipa. Golovi od 0 do 99.
- **Čuvanje:** rezultat je pet kolona na `matches` (golovi domaćina i gosta, stanje, ko je upisao, vreme), sa ograničenjem da su ili sve popunjene ili nijedna. Svaka promena upisuje i događaj meča (`result_reported`, `result_confirmed`, `result_disputed`, `result_set`), pa se vidi u istoriji meča. Alternativa: posebna tabela rezultata (još jedan upit i spoj za svaki prikaz, a meč ima tačno jedan rezultat).
- **Kapiten vidi tabelu svoje lige** (`/k/[token]/tabela`, njegova ekipa je označena) i rezultate u rasporedu iz ugla svoje ekipe („Pobeda 3:1“, „Poraz 0:3 · službeni rezultat“). Na telefonu tabela skriva kolone pobeda, nerešenih i poraza, da bodovi ostanu na ekranu bez bočnog pomeranja.

## 2026-12-01 · Tokovi koji su falili: drugi rok, podsetnici, istorija, sve lige, metrike

- **Kanal ostaje samo ručni Viber** (lični link, tekst za Viber grupu, „otvori chat sa gotovim tekstom“), po odluci vlasnika proizvoda dok Viber ne odobri bota. WhatsApp, SMS, email, web push, AI asistent i izbor kanala po kontaktu nisu rađeni.
- **Prvi ulazak kapitena vodi na unos dostupnosti:** dok kapiten nijednom nije sačuvao dostupnost (`availabilityUpdatedAt`), početna strana linka preusmerava na „Kada možete da igrate?“, sa pozdravom i dugmetom „Sačuvaj i nastavi“ koje vraća na početnu. Alternativa: baner na početnoj (lako se preskoči, a bez dostupnosti ekipa ne dobija termin).
- **Kontakt sa slobodnim igračem se beleži bez čekanja:** „Piši na Viber“ odmah kopira tekst i otvara chat, a server akcija u pozadini upisuje poruku (`message_log`) i događaj `free_player_contacted`; „Našli smo igrača“ upisuje `free_player_found`. iOS dozvoljava kopiranje samo dok traje dodir, pa server ne sme da stoji ispred kopiranja. Menadžer na Pregledu vidi „Traži se igrač“ (ko traži, za koji meč i kome je pisao) dok kapiten ne označi igrača.
- **Drugi rok iz brief-a je `escalationHours` posle roka za potvrdu** (podrazumevano 12 h: ponedeljak 20:00 → utorak 08:00), jedno polje u Podešavanjima koje mora da padne pre prvog meča u kolu. Između dva roka meč ostaje u „Čeka potvrdu“, a podsetnici (pojedinačni i grupni) kažu „rok je prošao, potvrdite što pre“. Posle drugog roka meč postaje akcija „Rok je prošao“: potvrdi u ime ekipe (domenska funkcija `confirmOnBehalf`, događaj sa akterom „manager“), postavi drugi termin ili prebaci u sledeće kolo. Stanje se računa iz vremena pri čitanju, bez zakazanih poslova i bez novog statusa meča. Alternative: dan i sat drugog roka (još dva polja), automatski prelaz u `needs_decision` (traži cron).
- **Ekipe bez dostupnosti** (prazna lista termina) vide se na Kolu dok je kolo predlog, sa podsetnikom jednom kapitenu (lični link i rok zaključavanja) ili jednom porukom u grupi. Posle zaključavanja tekst kaže „što pre“.
- **Istorija meča** se gradi iz `match_events` u rečenice („Detelinara je potvrdila termin · lični link“) i prikazuje na tabli kola kada se izabere meč poslatog kola; prvi red je slanje kola. Naziv kanala dolazi iz adaptera, ne iz jezgra.
- **Kolo za sve lige** (`/kolo/sve`): otvaranje strane pravi predloge za sve lige, jednu za drugom, pa kasnija liga planira oko termina ranijih. „Odobri i pošalji sve“ šalje sva spremna kola najranije nedelje i priprema jednu poruku za grupu kapitena (šablon dobija spisak liga i brojeve kola). Liga sa mečom bez termina se preskače i ostaje na listi. Alternativa: poruka po ligi (brief pominje jednu postojeću Viber grupu).
- **Metrike pilota** (`/metrike`) iz istorije mečeva: odgovor kapitena preko linka do roka (potvrda, predlog drugog termina, „ne odgovara nijedan“ ili otkazivanje, gde je akter ekipa, a ne menadžer), sati od slanja kola do poslednje potvrde (medijana i broj kola kompletnih za 48 h), kasna otkazivanja i odluke menadžera umesto kapitena. Propale termine i sate menadžera aplikacija ne može da izmeri, pa strana to i kaže.
- **Čitanje po stranicama:** PostgREST vraća najviše 1000 redova, pa `matches.list`, `events.list` i `ratings.list` čitaju sve strane (`allPages`, uz jedinstven redosled), a `events.list` deli duge liste ID-jeva na upite od po 100, jer idu u URL. Integracioni test čita 1050 događaja i 151 ID.
- **Supabase klijenti na serveru ne koriste memoizaciju `fetch`-a:** Next.js u jednom renderovanju vraća isti odgovor za isti GET, pa je strana koja upiše pa ponovo čita (otvaranje kola pravi predlog, pa ga prikazuje) dobijala stanje od pre upisa. Tabla novog kola je zato prvi put bila prazna, a „Sve lige“ je planirala drugu ligu preko termina prve („Termin je zauzet.“). Oba klijenta dobijaju `fetch` sa `AbortSignal`, čime se memoizacija isključuje (preporuka iz dokumentacije Next.js-a). Sesija menadžera je i dalje jedna po renderovanju, kroz React `cache`.
- **Novo kolo nastaje zajedno sa predlogom:** ako planiranje padne, `ensureRound` briše upravo napravljeno kolo, da ne ostane prazan predlog koji bi se kasnije prikazivao kao gotov.
- **Vreme događaja meča daje sat aplikacije** (`at` u `events.append`), isti sat po kome se računaju rokovi. Ranije je baza upisivala svoje `now()`, pa demo podaci i metrike nisu imali smisla.
- **Par prebačen u sledeće kolo više puta prenosi se jednom.** Ranije je svaki njegov odloženi meč ponovo ulazio u kolo, pa je u demo ligi sa malo termina broj mečeva u kolu rastao (23 meča u kolu za 16 ekipa).
- **„Odluke menadžera umesto kapitena“ broje samo odluke posle slanja kola;** prebacivanje meča tokom planiranja je deo pravljenja rasporeda.

## 2026-11-30 · Refaktor: kvalitet koda i responsive

- **Neiskorišćen kod hvata `knip` u CI-u** (fajlovi, exporti, zavisnosti). Duplikate smo merili `jscpd`-om: pre refaktora 11 klonova (89 linija), posle 5 (38 linija), od kojih su 4 priprema podataka u testovima, a jedan generisani tipovi baze. `jscpd` nije u CI-u, jer bi pucao na namerno slične testove. Alternativa: samo ESLint (ne vidi neiskorišćene exporte ni zavisnosti).
- **Pravila meča i sezone su u domenu, na jednom mestu:** koji status drži termin i koji meč se računa kao odigran par (`holdsSlot`, `countsAsPlayed`; lista statusa je ranije bila ponovljena u `rounds.ts` i dva puta u `captain.ts`), strane meča (`sideOf`, `teamOn`, `opponentId`), odlaganje (`postpone`), sezona (`season.ts`: broj kola, krug, nedelja kola), tereni (`courts.ts`) i ključ imena za traženje duplikata (`nameKey`). Alternativa: pomoćne funkcije po use case-ovima (pravila bi se opet razišla).
- **Use case-ovi po korisničkom cilju:** `setup.ts` vodi samo korake postavke; podešavanja balona, ekipe i lige su u `venue.ts`, `teams.ts` i `leagues.ts`. Zajedničko je izdvojeno u `lookups.ts` (učitavanje uz grešku „nije pronađen“), `links.ts` (lični linkovi), `messaging.ts` (poruka kapitenu ili grupi kroz kanal) i `match-changes.ts` (čuvanje izmene meča zajedno sa događajima). Alternativa: jedan modul po ekranu (mešao bi odgovornosti i ponavljao učitavanje).
- **Granica sa Supabase-om:** `results.ts` pretvara grešku upita u poruku za korisnika (jedinstvena ograničenja) ili u internu grešku, `client.ts` drži tip klijenta i članstvo menadžera, a `mappers.ts` prevodi redove u domen. Mapper proverava vrednosti umesto `as` kasta: statusi, strane, akteri, pozicije i dani prolaze kroz `oneOf`, a podešavanja balona kroz zod šemu (polje koje nedostaje dobija podrazumevanu vrednost, pogrešan tip se odbija). Nepoznata vrednost baca grešku sa imenom kolone, jer znači da su se migracija i domen razišli. Alternativa: kast (pokvaren red bi tiho stigao do ekrana).
- **Događaji mečeva se čitaju jednim upitom** (`events.list(venueId, matchIds)`), a ne upitom po meču.
- **In-memory repozitorijumi vraćaju kopije** (`structuredClone`), pa test pada ako use case izmeni objekat, a ne sačuva ga. Alternativa: deljene reference (takav propust bi prošao test).
- **Server sloj:** `server/auth.ts` (sesija menadžera, prijava, odjava), `server/form.ts` (polja forme; `numberOr` da prazno ili pokvareno polje ne postane 0) i `server/action.ts` (`asManager`, `viaLink`, `toFormState`, `redirectOnSuccess`), pa je svaka server akcija nekoliko redova koji zovu use case. Alternativa: provera sesije, `try/catch` i `refresh()` u svakoj akciji.
- **Menadžerske akcije i deljene komponente:** `(menadzer)/_actions/` po celini (balon, ekipe, lige, igrači, kolo, pregled) umesto jednog `actions.ts` od 248 linija, i `(menadzer)/_components/` za ono što koriste i postavka i ostale stranice (`NewLeagueDialog`, `NewTeamDialog`, `TeamImport`, `SettingsFields`). Folder sa `_` nije ruta.
- **Deljene UI komponente:** `FeedbackButton` (rad u toku, pa greška ili potvrda pored dugmeta; na njemu su dugmad za kanal, kopiranje i novi link), `PhoneScreen` (uska kolona za kapitena, igrača, prijavu i ulaz), `WeekdayChips` (dani u formama i filterima) i varijante `buttonClass` (`item`, `item-secondary`). Alternativa: kopija stanja i markup-a po komponenti (bila je na tri, odnosno četiri mesta).
- **`loading.tsx` u folderu svake stranice** (re-export `Skeleton`), umesto ručnog `<Suspense>` sa kopijom skeleta u svakoj stranici. Mora biti baš u folderu stranice: sa `cacheComponents`, `loading.tsx` roditelja ne pokriva navigaciju unutar istog segmenta (npr. promena `?liga=`), pa čitanje sesije ostaje van `<Suspense>` i Next prijavljuje „uncached data during prerendering or a navigation“. Alternativa: jedan `loading.tsx` za celu grupu ruta (iz tog razloga ne radi).
- **Tabla kola:** `openRoundBoard` vraća stanje (`no_leagues`, `no_teams` ili tablu), pa stranica samo bira prikaz; broj kola van sezone se preusmerava na stvarno kolo, da adresa i sadržaj budu isti.
- **Responsive:**
  - Ispod 60rem navigacija menadžera je traka sa dugmetom „Meni“; meni se zatvara posle izbora i označava tekuću stranicu.
  - Tabla kola se na uskom ekranu pomera bočno unutar sebe, a ne cela stranica; kolona vremena i naslovi dana ostaju zalepljeni. Razmak ispod zalepljene kolone prekriva `box-shadow` pune boje pozadine, bez zamućenja, pa sistem ostaje ravan.
  - Tabele ekipa i igrača na uskom prostoru postaju kartice (red je blok, a naziv kolone dolazi iz `data-label`). Meri se širina omotača tabele (`@container`), a ne ekrana, jer pored tabele igrača stoji bočni panel. Alternative: `@media` (tabela igrača je na 1280 px bila zbijena pored panela) ili bočni skrol (ime ekipe ne bi stajalo uz ostale kolone).
  - Na ekranima na dodir (`pointer: coarse`) kompaktne akcije u redu rastu na `--touch-min` (44 px); mišem ostaju 36 px, kao u Reflektoru.
  - „Novi link“ i „Preuzmi QR“ su kompaktna akcija sa okvirom (`item-secondary`), kao na wireframe-ovima 13 i 14.
  - Provereno u Chromium-u na 390, 768 i 1280 px (tabele i na 1024, 1440 i 1920 px): stranica se nigde ne preliva bočno, na telefonu nema dodirnih površina manjih od 44 px, a u konzoli nema grešaka.
- **Alati:** `vite-tsconfig-paths` je uklonjen, jer Vitest 5 sam čita `paths` (`resolve.tsconfigPaths`); `@types/node` 22 prati najnižu verziju iz `engines` (`>=22`). Testovi traže Node iz `.nvmrc` (24), jer jsdom 31 ne radi na Node 22 starijem od 22.22.2.

## 2026-11-30 · MVP: ekrani i tokovi

- **Forme preko `useFormAction`** (`onSubmit` + `startTransition`), a ne goli `<form action>`: React posle akcije resetuje nekontrolisane forme, pa bi korisnik posle greške izgubio unos. Alternativa: kontrolisana polja svuda (mnogo više koda).
- **Server akcije vraćaju `ActionResult`** preko `run()`: poznate greške (`AppError`, pravila meča) idu korisniku kao tekst, sve ostalo kao opšta poruka, da interne poruke ne cure. Menadžerske akcije posle uspeha zovu `refresh()`.
- **Postavka balona kao čarobnjak** (`/postavka?korak=`) u 6 koraka, svaki korak sam čuva podatke. `/pregled` vodi na postavku dok nije završena. Alternativa: jedna duga forma (gubi se unos i teško se popravlja greška).
- **Uvoz ekipa iz Excela u dva koraka:** pregled sa brojem reda iz Excela i greškom po redu, pa uvoz samo ispravnih redova. Limit fajla 2 MB. Šablon se preuzima sa `/ekipe/sablon`. Biblioteke `read-excel-file`/`write-excel-file` (bez ranjivosti poznatih u `xlsx` sa npm-a).
- **Tabla kola:** meč se premešta izborom pa klikom na „Premesti ovde“ ili prevlačenjem; zauzet termin se odbija, a termin za koji ekipa nije prijavila dostupnost samo daje upozorenje, jer odluka ostaje menadžeru. „Odobri i pošalji“ je onemogućen dok svaki meč nema termin.
- **Imena ekipa u nominativu** („Ekipa X je potvrdila“), a termin posle dvotačke („predlaže novi termin: sreda, 2. dec u 22:00“), da ne bismo deklinirali imena i datume.
- **Ekrani kapitena i igrača su u tamnoj temi** (`data-theme="dark"`), sa `noindex` i `no-referrer`, jer je token u URL-u.
- **Javne rute na srpskom:** `/k/<token>` kapiten, `/i/<token>` igrač, `/prijava/<slug>` prijava slobodnog igrača, `/ulaz` menadžer.
- **Prijava slobodnog igrača** traži saglasnost da su broj, ocene i komentari vidljivi menadžeru i kapitenima; posle prijave igrač dobija svoj link. Odjava ga skida sa liste, a ne briše ocene.
- **Novi menadžer** se otvara skriptom `pnpm manager:create` (samostalna registracija je isključena). Alternativa: admin ekran (nije u MVP opsegu). Registracija je kasnije dodata, vidi unos 2026-12-01.
- **Demo podaci** (`pnpm db:seed`): balon sa 4 lige, 4 odigrana kola i tekućim kolom sa mešanim statusima, da se svaki ekran vidi sa realnim stanjem.
- **CI pokreće i integracione testove** nad lokalnim Supabase stack-om (bez servisa koji nam ne trebaju), da RLS i repozitorijumi budu provereni na svakom PR-u.

## 2026-11-30 · Domen i raspored

- **Parovi po „circle“ metodi** (`round-robin.ts`): svaki par se sreće tačno jednom po krugu; sa neparnim brojem ekipa jedna ekipa pauzira. Alternativa: nasumično mešanje (ne garantuje ravnomernost).
- **Dodela termina pretragom sa vraćanjem** (`slot-assignment.ts`): samo zajednički dostupni termini, prvo mečevi sa najmanje opcija, cilj je najviše zakazanih mečeva pa najmanja neravnoteža ranih i kasnih termina po ekipi. Pretraga ima gornju granicu koraka (50 000), da uvek završi brzo. Alternative: pohlepno dodeljivanje (ostavlja nezakazane mečeve koji imaju rešenje), ILP rešavač (teška zavisnost za ovu veličinu).
- **Termini drugih liga** se izbacuju pre dodele, pa jedan teren nikad nema dva meča.
- **Domen je čist TypeScript** bez I/O; vreme dolazi kroz `Clock` port, pa su testovi deterministični.
- **Kanal kao port** (`ChannelAdapter`): poruke se prave neutralno, a pilot adapter `ManualViberChannel` kopira tekst i otvara Viber chat jer Viber deep link ne može da popuni tekst. Drugi kanal je novi adapter, bez izmene jezgra.
- **Lični linkovi su HMAC tokeni** `vrsta.id.verzija.potpis` (`LINK_SECRET`), bez tabele tokena. „Novi link“ podiže verziju na ekipi ili igraču, pa svi stari linkovi prestaju da važe. Alternativa: nasumični tokeni u bazi (dodatna tabela i upit na svakom zahtevu).
- **Pristup podacima:** menadžer radi kroz sesiju i RLS (članstvo u balonu); stranice sa linkom rade na serveru sa tajnim ključem tek pošto se token proveri, i vide samo podatke te ekipe ili igrača.

## 2026-11-30 · Scaffold i alati

- **Next.js 16.4 sa `cacheComponents` i `partialPrefetching`:** podrazumevano iz `create-next-app`; podaci koji zavise od sesije ili tokena čitaju se iza `<Suspense>`. Alternativa: isključiti Cache Components (jednostavnije, ali protiv preporuke framework-a).
- **Slojevi u `src/`:** `domain` (čist TS), `application` (use case-ovi i portovi), `infrastructure` (Supabase, in-memory, Viber, Excel), `server` (composition root, server-only), `ui` (Reflektor React komponente), `app` (rute). ESLint `no-restricted-imports` čuva smer zavisnosti.
- **Testovi:** Vitest; domen i use case-ovi sa in-memory repozitorijumima (TDD), komponente sa Testing Library u jsdom-u. Alternativa: Jest (sporiji, više konfiguracije).
- **Prettier + `eslint-config-prettier`:** jedan format bez rasprave. Alternativa: samo ESLint stilska pravila.
- **TypeScript:** `strict` plus `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`.
- **Supabase CLI kao dev zavisnost** (`pnpm exec supabase`), lokalni stack preko Docker-a; samostalna registracija isključena (`enable_signup: false`), jer novi balon otvara administrator. Uključena je 2026-12-01 (samostalna registracija balona).
- **Fontovi:** učitava ih Reflektor `bundle.css` (Google Fonts), da porodice imaju tačna imena iz tokena. Alternativa: `next/font` (menja ime porodice, pa tokeni ne bi radili bez izmene).
- **CI:** GitHub Actions — lint, typecheck, format, test, build na svaki PR i push na `master`.
- **Node 24** (`.nvmrc`), pnpm 10.

## 2026-11-30 · Ime, ikone, ton, kanal

- **Ime proizvoda:** LineUp. Logo još ne postoji; privremeno tekst `LINEUP` u Barlow Condensed 800.
- **Ikone:** Lucide (`lucide-react`), jer odgovara Reflektor stilu (linijske, potez 2px, mreža 24 × 24). Alternative: Heroicons, Phosphor.
- **Ton:** svima „vi“ (menadžer, kapiteni, slobodni igrači); oblici po rodu su dozvoljeni.
- **Kanal:** pilot samo Viber, bez izbora kanala u formama i uvozu; jezgro ide kroz apstrakciju kanala da bi se kasnije dodali drugi.
- **Stack:** TypeScript strict, Next.js 16 App Router, React 19, običan CSS preko Reflektor tokena, Supabase (Auth + RLS), Vitest, pnpm, jedna aplikacija.
