# LineUp

Aplikacija za menadžere fudbalskih balona koja sama pravi raspored ligaških mečeva prema dostupnosti ekipa i vodi dogovor sa kapitenima. Kapiteni i slobodni igrači odgovaraju preko ličnog linka, bez naloga i instalacije; obaveštenja idu kanalom koji već koriste (u pilotu Viber).

## Stanje repoa

Kod aplikacije još ne postoji. Repo trenutno sadrži proizvodna dokumenta, dizajn sistem i konfiguraciju za Cursor.

## Stack

TypeScript, Next.js 16 (App Router), React 19, običan CSS preko Reflektor tokena, Lucide ikone, Supabase (Auth + RLS), Vitest, pnpm. Jedna aplikacija.

## Sadržaj

| Putanja                       | Šta je                                                     |
| ----------------------------- | ---------------------------------------------------------- |
| `docs/`                       | Product brief i UX mapa sa korisničkim tokovima            |
| `design/reflektor/`           | Reflektor dizajn sistem: tokeni, komponente, specifikacije |
| `design/wireframes/`          | Wireframe-ovi svih ekrana kao PNG i TXT, sa indeksom       |
| `AGENTS.md`, `.cursor/rules/` | Uputstva i pravila za AI agente (Cursor)                   |
