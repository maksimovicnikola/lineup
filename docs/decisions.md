# Odluke

Kratak dnevnik odluka. Novi unos ide na vrh: datum, odluka, zašto, odbačene alternative.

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
