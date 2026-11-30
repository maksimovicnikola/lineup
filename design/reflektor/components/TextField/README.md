# TextField

Polje forme sa oznakom iznad, pomoćnim tekstom ispod i stanjem greške.

- Oznaka je uvek vidljiva (`<label>`), placeholder je samo primer, nikad zamena za oznaku.
- Visina 48px, ivica `border-strong`, fokus prsten `focus`.
- Greška: deblja ivica i poruka u `danger`, koja kaže kako da se ispravi („Unesi broj u obliku 06x xxx xxxx“).
- Za telefon koristiti `type="tel"`, za ime `autocomplete="name"`.
