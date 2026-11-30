# Odluke

Kratak dnevnik odluka. Novi unos ide na vrh: datum, odluka, zašto, odbačene alternative.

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
- **Novi menadžer** se otvara skriptom `pnpm manager:create` (samostalna registracija je isključena). Alternativa: admin ekran (nije u MVP opsegu).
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
- **Supabase CLI kao dev zavisnost** (`pnpm exec supabase`), lokalni stack preko Docker-a; samostalna registracija isključena (`enable_signup: false`), jer novi balon otvara administrator.
- **Fontovi:** učitava ih Reflektor `bundle.css` (Google Fonts), da porodice imaju tačna imena iz tokena. Alternativa: `next/font` (menja ime porodice, pa tokeni ne bi radili bez izmene).
- **CI:** GitHub Actions — lint, typecheck, format, test, build na svaki PR i push na `master`.
- **Node 24** (`.nvmrc`), pnpm 10.

## 2026-11-30 · Ime, ikone, ton, kanal

- **Ime proizvoda:** LineUp. Logo još ne postoji; privremeno tekst `LINEUP` u Barlow Condensed 800.
- **Ikone:** Lucide (`lucide-react`), jer odgovara Reflektor stilu (linijske, potez 2px, mreža 24 × 24). Alternative: Heroicons, Phosphor.
- **Ton:** svima „vi“ (menadžer, kapiteni, slobodni igrači); oblici po rodu su dozvoljeni.
- **Kanal:** pilot samo Viber, bez izbora kanala u formama i uvozu; jezgro ide kroz apstrakciju kanala da bi se kasnije dodali drugi.
- **Stack:** TypeScript strict, Next.js 16 App Router, React 19, običan CSS preko Reflektor tokena, Supabase (Auth + RLS), Vitest, pnpm, jedna aplikacija.
