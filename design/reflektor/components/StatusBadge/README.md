# StatusBadge

Oznaka statusa meča ili ekipe, uvek sa tekstom, nikad samo bojom.

- **Potvrđeno** (`rf-badge--ok`): limeta tačka sa obrubom u boji teksta, da bude vidljiva i na svetloj podlozi.
- **Čeka** (`rf-badge--wait`): obris, bez boje; čekanje je normalno stanje.
- **Traži odluku** (`rf-badge--decide`): `accent` pozadina; koristi se kada je to glavna stvar na ekranu.
- **Kasno otkazivanje** (`rf-badge--late`): `signal` pozadina sa belim tekstom (`on-signal`).
- Tekst oznake je kratak, jedna-dve reči. Detalji idu u red ili karticu pored.
