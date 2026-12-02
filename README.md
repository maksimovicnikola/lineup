# LineUp

Aplikacija za menadžere fudbalskih balona koja sama pravi raspored ligaških mečeva prema dostupnosti ekipa i vodi dogovor sa kapitenima. Kapiteni i slobodni igrači odgovaraju preko ličnog linka, bez naloga i instalacije; obaveštenja idu kanalom koji već koriste (u pilotu Viber).

## Stack

TypeScript, Next.js 16 (App Router), React 19, običan CSS preko Reflektor tokena, Lucide ikone, Supabase (Auth + RLS), Vitest, pnpm. Jedna aplikacija.

## Pokretanje lokalno

Potrebni su Node 24 (`.nvmrc`), pnpm 10 i Docker.

```bash
pnpm install
pnpm db:start            # lokalni Supabase; ključeve ispisuje `pnpm exec supabase status`
cp .env.example .env.local   # upiši ključeve i LINK_SECRET (bar 32 nasumična znaka)
pnpm db:reset            # migracije
pnpm db:seed             # demo balon „Balon Liman“ sa 4 lige i tekućim kolom
pnpm dev                 # http://localhost:3000
```

Kad je to jednom podešeno, projekat se diže i gasi dvema komandama. `pnpm local:start` pokrene Docker Desktop ako ne radi, lokalni Supabase ovog projekta i dev server u pozadini, pa ispiše adresu. `pnpm local:stop` ugasi dev server i Supabase ovog projekta. Docker Desktop ugasi samo ako posle toga nema drugih kontejnera, da ne bi stao neki drugi lokalni projekat. Log dev servera je `.lineup/dev.log`.

```bash
pnpm local:start
pnpm local:stop
```

Demo menadžer posle `pnpm db:seed`: `menadzer@lineup.test` / `lineup-demo-2026`. Seed ispisuje i primer linkova za kapitena i slobodnog igrača, i adresu javne strane slobodnih termina.

Novi balon sa praznom postavkom: `pnpm manager:create <email> <lozinka> "<naziv balona>" <slug>`, ili registracijom na `/registracija`. Lokalno link za potvrdu e-pošte stiže u Mailpit (http://127.0.0.1:55324).

## Registracija balona na hostovanom Supabase-u

Lokalni Supabase je podešen u `supabase/config.jsonc`. Na hostovanom projektu, pre nego što se registracija otvori balonima:

- **Authentication → Sign In / Providers:** uključiti „Allow new users to sign up“, e-poštu kao način prijave i „Confirm email“; minimalna dužina lozinke 8.
- **Authentication → URL Configuration:** Site URL je `APP_URL`, a u Redirect URLs ide `APP_URL/auth/potvrda`.
- **Authentication → Emails:** šablon „Confirm signup“ zameniti sadržajem `supabase/templates/potvrda.html` (naslov „Potvrdite e-poštu za LineUp“). Link iz tog šablona radi na svakom uređaju; podrazumevani Supabase link prijavljuje menadžera samo u pregledaču u kom je poslao formu.
- **SMTP:** ugrađeni Supabase pošiljalac šalje samo na adrese članova tima projekta i malo poruka na sat, pa za prave balone treba podesiti svoj SMTP (Authentication → Emails → SMTP Settings).

## Provere

| Komanda                 | Šta radi                                               |
| ----------------------- | ------------------------------------------------------ |
| `pnpm lint`             | ESLint, uključujući pravila o smeru zavisnosti slojeva |
| `pnpm typecheck`        | TypeScript strict                                      |
| `pnpm test`             | Unit i komponentni testovi (Vitest)                    |
| `pnpm test:integration` | Repozitorijumi i RLS nad lokalnim Supabase-om          |
| `pnpm knip`             | Neiskorišćeni fajlovi, exporti i zavisnosti            |
| `pnpm format:check`     | Prettier                                               |
| `pnpm build`            | Produkcijski build                                     |

CI (GitHub Actions) pokreće sve navedeno na svaki PR.

## Struktura

| Putanja                       | Šta je                                                                                                                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/domain/`                 | Čist domen: parovi, dodela termina, pravila meča, poruke                                                                                                                              |
| `src/application/`            | Use case-ovi i portovi (repozitorijumi, kanal, linkovi, sat)                                                                                                                          |
| `src/infrastructure/`         | Supabase, Excel, Viber, HMAC linkovi                                                                                                                                                  |
| `src/server/`                 | Composition root, sesija menadžera i pomoćnici za server akcije (samo server)                                                                                                         |
| `src/ui/`                     | Reflektor React komponente                                                                                                                                                            |
| `src/app/`                    | Rute: menadžer (akcije u `_actions/`, deljene komponente u `_components/`), `/registracija` novi balon, `/k/` kapiten, `/i/` i `/prijava/` igrač, `/slobodni/` javni slobodni termini |
| `supabase/`                   | Konfiguracija i migracije                                                                                                                                                             |
| `scripts/`                    | Seed, otvaranje novog menadžera i `local.sh` (pokretanje i gašenje lokalnog projekta)                                                                                                 |
| `docs/`                       | Product brief, UX mapa, opis svih funkcionalnosti (`docs/funkcionalnosti.md`) i dnevnik odluka (`docs/decisions.md`)                                                                  |
| `design/`                     | Reflektor dizajn sistem i wireframe-ovi                                                                                                                                               |
| `AGENTS.md`, `.cursor/rules/` | Uputstva i pravila za AI agente (Cursor)                                                                                                                                              |
