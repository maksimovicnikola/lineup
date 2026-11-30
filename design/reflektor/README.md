# Reflektor

Reflektor je vizuelni sistem aplikacije za organizaciju liga u fudbalskim balonima. Slika je večernji meč pod svetlima balona: mirna tamna ili kredasta osnova i jedna jarka limeta koja pokazuje šta je sledeći korak. Isti sistem služi menadžeru balona (računar, uglavnom svetla tema) i kapitenima i slobodnim igračima (telefon, uglavnom tamna tema).

Ime proizvoda je **LineUp**. Logo još ne postoji, pa se na njegovom mestu koristi tekst `LINEUP` u fontu Barlow Condensed (vidi Logo).

## Principi

1. **Jedna glavna akcija po ekranu.** Samo ona dobija `accent`. Sve ostalo je `strong`, obris ili tekst.
2. **Krupno ono što je važno.** Vreme meča, broj kola i brojke na pregledu idu u Barlow Condensed (`display-*`). Sve ostalo je Inter.
3. **Kapitenu jedan tap, menadžeru pregled.** Telefonski ekrani su kratki i fokusirani; ekrani menadžera su gusti, ali čitki.
4. **Status se čita i bez boje.** Boja uvek ide uz tekst ili ikonu („Potvrđeno“, „Čeka“, „Kasno otkazivanje“).

## Sadržaj i ton

- Svima se obraćamo sa **vi**: menadžeru, kapitenima i slobodnim igračima.
- Oblici po rodu su dozvoljeni: „Telep FC je potvrdio“.
- Kratko i konkretno, sa datumom, satom i terenom: „Utorak, 8. dec · 21:00 · Teren 2“.
- Dugme kaže šta se dešava: „Potvrđujem“, „Ne možemo“, „Javi Rotkvariji na Viber“. Nikad „OK“ ili „Pošalji“ bez objekta.
- Naziv kanala je promenljiv: „Javi Rotkvariji na {kanal}“, gde je kanal Viber, WhatsApp, SMS ili drugi. Viber u primerima je samo pilot kanal. Komponente ne crtaju logo ni boje kanala, pa promena kanala ne menja izgled.
- Rokovi uvek sa danom i satom: „Potvrdite do ponedeljka, 7. dec u 20:00“.
- Bez emodžija u interfejsu.
- Jezik: srpski, latinica.

## Boje

Tokeni postoje za svetlu i tamnu temu. Aplikacija podrazumevano prati podešavanje uređaja.

| Uloga | Token | Pravilo |
| --- | --- | --- |
| Podloga | `bg` | Kreda u svetloj, Noć u tamnoj temi |
| Kartice | `surface`, `surface-muted` | Kartice i liste na `bg`; `surface-muted` za zauzete termine i segmente |
| Tekst | `ink`, `ink-muted` | `ink-muted` samo za sporedni tekst |
| Glavna akcija | `accent` + `on-accent` | Limeta samo kao pozadina, uvek sa tamnim tekstom |
| Jaka neutralna akcija | `strong` + `on-strong` | Kada glavna akcija nije na ekranu |
| Meni menadžera | `nav` + `on-nav` | Tamni u obe teme; aktivna stavka je `accent` tekst na `nav-active` |
| Upozorenje | `signal` + `on-signal` | Kasno otkazivanje, ugrožen termin, „traži odluku“ |
| Greška | `danger` | Greške u formama, kao tekst |
| Fokus | `focus` | Prsten od 2px za navigaciju tastaturom |

Pravila koja ne smeju da se prekrše:

- **`accent` nikad kao tekst na svetloj podlozi**: kontrast je ispod 1.5:1. Na svetloj temi logo `LINEUP` dobija `nav` podlogu.
- `signal` i `danger` nisu isto: `signal` je stanje meča koje traži akciju menadžera, `danger` je greška korisnika.
- Svi parovi teksta i podloge prolaze WCAG AA (4.5:1), ivice kontrola i ikone bar 3:1.

## Tipografija

- **Barlow Condensed** (Google Fonts, 700 i 800): vremena, brojevi, naslovi mečeva. Naslovi mečeva i ekrana kapitena idu VELIKIM SLOVIMA.
- **Inter** (Google Fonts, 400–700): sav ostali tekst i interfejs menadžera.
- Stilovi: `display-xl` (56), `display-l` (40), `display-m` (28), `title` (18), `body` i `body-strong` (15), `button` (16), `label` (13), `caption` (12).
- Najmanja veličina teksta je 12px, i to samo za pomoćne podatke.

## Razmaci, oblici, veličine

- Mreža od 4/8 px: `space-1` do `space-14`.
- Ivica ekrana na telefonu je `space-5` (20px), na računaru `space-8` (32px).
- Zaobljenja: `radius-m` za dugmad na računaru, `radius-l` na telefonu, `radius-xl` za kartice, `radius-full` za čipove i tačke.
- Dodirne površine najmanje `touch-min` (44px); glavno dugme na telefonu je `button-l` (56px).
- Sistem je ravan: bez senki i gradijenata. Dubinu daju površine (`bg` → `surface`).

## Ikonografija

Set ikona je [Lucide](https://lucide.dev) (`lucide-react`), sa podrazumevanim podešavanjima: linijske ikone, potez 2px, zaobljeni krajevi, mreža 24 × 24. Ne mešati sa drugim setovima; ako ikona ne postoji u Lucide-u, pitati pre crtanja sopstvene. Boja ikone prati tekst pored nje (`ink`, `ink-muted` ili `on-accent`). Ikona bez teksta ima `aria-label`. Bez emodžija i ilustrovanih ikona.

## Logo

Logo još ne postoji. Do tada se koristi tekst `LINEUP` u Barlow Condensed 800, sa blago proširenim razmakom slova: u tamnoj temi limeta na `bg`, u svetloj temi limeta na `nav` pločici. Ne crtati privremene znakove.

## Komponente

- **Button**: glavna (`accent`), jaka (`strong`) i sporedna (obris).
- **MatchCard**: kartica sledećeg meča sa vremenom, terenom, statusom protivnika i rokom.
- **StatusBadge**: Potvrđeno, Čeka, Traži odluku, Kasno otkazivanje.
- **TextField**: polje forme sa oznakom, pomoći i greškom.
- **ListItem**: red liste sa naslovom, opisom i akcijom.
- **SideNav**: bočni meni menadžera.

Svaka komponenta ima pregled u obe teme i uputstvo za upotrebu.
