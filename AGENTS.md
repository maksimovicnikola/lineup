# AGENTS.md

## Šta je proizvod

LineUp (logo još ne postoji; privremeno tekst `LINEUP`) je aplikacija za menadžere fudbalskih balona koja sama pravi raspored ligaških mečeva prema dostupnosti ekipa i vodi dogovor sa kapitenima. Kapiteni i slobodni igrači ne instaliraju ništa: odgovaraju preko ličnog linka sa tokenom (bez naloga), a obaveštenja idu kanalom koji već koriste. U pilotu je to Viber, ali je kanal zamenljiv (WhatsApp, SMS, web push, AI asistent) preko apstrakcije kanala, bez promene logike rasporeda. Pilot je jedan balon u Novom Sadu (3 terena, 60–80 ekipa, ~4 lige); arhitektura od početka podržava više balona (tenant). Kupac je menadžer (računar), kapiten radi na telefonu (jedan tap).

## Stack

- TypeScript (strict), Next.js 16 App Router, React 19
- Običan CSS preko Reflektor tokena (CSS varijable), bez CSS framework-a
- Ikone: Lucide (`lucide-react`)
- Supabase (Auth + RLS)
- Vitest za testove, pnpm kao package manager
- Jedna aplikacija za sada (bez monorepoa)

Kod aplikacije je u `src/`; pokretanje, provere i struktura su u [README.md](README.md).

## Gde su izvorna dokumenta

| Šta                                                                               | Putanja                                                                                                                                                                                 |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product brief (problem, MVP scope, logika rasporeda, apstrakcija kanala, pravila) | [docs/Product brief aplikacija za organizaciju liga u balonima.md](<docs/Product brief aplikacija za organizaciju liga u balonima.md>)                                                  |
| UX mapa ekrana i 4 korisnička toka (postavka, kolo, kapiten, slobodni igrač)      | [docs/UX mapa ekrana i korisnički tokovi.md](<docs/UX mapa ekrana i korisnički tokovi.md>)                                                                                              |
| Šta je implementirano: sve funkcionalnosti i tokovi, čitljivo čoveku              | [docs/funkcionalnosti.md](docs/funkcionalnosti.md)                                                                                                                                      |
| Reflektor: principi, ton, boje, tipografija                                       | [design/reflektor/README.md](design/reflektor/README.md)                                                                                                                                |
| Reflektor tokeni (izvor istine, CSS varijable)                                    | [design/reflektor/tokens.css](design/reflektor/tokens.css), [design/reflektor/tokens.json](design/reflektor/tokens.json)                                                                |
| Reflektor tokeni, opis i upotreba                                                 | [design/reflektor/api/tokens.md](design/reflektor/api/tokens.md)                                                                                                                        |
| Reflektor komponente: CSS                                                         | [design/reflektor/components/bundle.css](design/reflektor/components/bundle.css)                                                                                                        |
| Reflektor komponente: uputstvo i preview                                          | `design/reflektor/components/<Naziv>/README.md`, `preview.html` (Button, ListItem, MatchCard, SideNav, StatusBadge, TextField; Cover je samo brend-kartica, nije komponenta aplikacije) |
| Reflektor komponente: specifikacije                                               | `design/reflektor/api/components/<Naziv>.md`                                                                                                                                            |
| Reflektor manifest                                                                | [design/reflektor/manifest.json](design/reflektor/manifest.json)                                                                                                                        |
| Wireframe-ovi svih 15 ekrana: indeks, poznata odstupanja                          | [design/wireframes/README.md](design/wireframes/README.md)                                                                                                                              |
| Wireframe-ovi po ekranu (PNG izgled, TXT tekstovi)                                | `design/wireframes/screens/` (izvorni HTML iz Claude Design-a nije u gitu)                                                                                                              |

## Pravila za rad

Detaljna pravila su u `.cursor/rules/`: `product.mdc`, `design-system.mdc`, `architecture.mdc`, `workflow.mdc`.

- Za zadatak koji dira ekran ili tok, prvo pročitaj relevantan deo UX mape i briefa.
- Dokumenta, `design/reflektor/` i `design/wireframes/` su izvor istine; ne menjaj ih bez izričitog zahteva. Fajlovi `design/reflektor/api/**` i `manifest.json` su generisani iz dizajn alata.
- UI tekst je na srpskom (latinica): svima „vi“ (menadžer, kapiteni, slobodni igrači); oblici po rodu su dozvoljeni.
- Kanal je u pilotu samo Viber i UI tekstovi ga tako navode; jezgro ipak ide kroz apstrakciju kanala da bi se kasnije dodali drugi.

## Autonomni rad

Korisnik je unapred odgovorio na sva pitanja: „ispoštuj najbolju praksu i sam donesi odluku“.

- Ne zaustavljaj se da pitaš za tehničke ili UX odluke; izaberi rešenje koje je najbolja praksa i u skladu sa dokumentima, pa nastavi.
- Svaku netrivijalnu odluku upiši u [docs/decisions.md](docs/decisions.md): šta, zašto, odbačene alternative.
- Pitaj samo kada odluka košta novac, briše podatke, menja `master` ili izvorna dokumenta, ili traži tajnu koja ne postoji.
- Zadatak je gotov tek kada `pnpm lint`, `pnpm typecheck` i `pnpm test` prolaze.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
