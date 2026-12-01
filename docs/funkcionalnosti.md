# LineUp: sve funkcionalnosti i tokovi

Ovaj dokument opisuje šta aplikacija danas radi, ko šta vidi i kojim redom se stvari dešavaju. Pisan je za čoveka koji želi da razume proizvod, ne za programera; tehnički deo je kratak i stoji na kraju. Odluke i odbačene alternative su detaljnije u [decisions.md](decisions.md).

## Ukratko

LineUp je aplikacija za menadžera balona. Menadžer jednom podesi balon (terene, dane i sate, lige i ekipe), a aplikacija svake nedelje sama predloži raspored kola prema dostupnosti ekipa. Menadžer predlog proveri i pošalje, kapiteni potvrđuju preko svog ličnog linka, a menadžer na jednom ekranu vidi samo ono što traži njegovu odluku. Posle meča kapiteni upisuju rezultat, a tabela se računa sama. Uz to postoje lista slobodnih igrača (kad ekipi fali igrač), javna strana slobodnih termina balona i samostalna registracija novog balona.

Kapiteni i slobodni igrači nemaju nalog ni lozinku: sve rade preko ličnog linka koji im menadžer pošalje na Viber. Jedini kanal komunikacije je ručni Viber: aplikacija pripremi tekst poruke, kopira ga i otvori Viber, a čovek pritisne „pošalji“.

## Ispravka ranijeg odgovora

U ranijem odgovoru o tome šta je implementirano napisao sam da dugme „Našli smo igrača“ ne postoji. To nije bilo tačno: dugme je od početka postojalo na kapitenovoj strani „Fali vam igrač“. Pravi nedostatak je bio drugde. Menadžer nije video da ekipa traži igrača, niti koga je kapiten kontaktirao i koga je našao, a ništa od toga se nije beležilo u istoriji meča. To je sada urađeno (vidi [Fali nam igrač](#fali-nam-igrač) i [Pregled](#pregled-šta-traži-vašu-odluku)).

## Ko koristi aplikaciju i gde ulazi

| Ko                | Kako ulazi                                    | Adresa                                    |
| ----------------- | --------------------------------------------- | ----------------------------------------- |
| Menadžer balona   | E-pošta i lozinka                             | `/ulaz` (prijava), `/registracija` (novi) |
| Kapiten ekipe     | Lični link, bez naloga                        | `/k/<token>`                              |
| Slobodni igrač    | Prijava preko linka ili QR koda balona        | `/prijava/<balon>`, zatim `/i/<token>`    |
| Bilo ko (javnost) | Javni link balona, ako ga menadžer uključi    | `/slobodni/<balon>`                       |

Lični link je dugačka adresa koja u sebi nosi potpisan identitet ekipe ili igrača, pa ko ima link, ima pristup toj ekipi ili igraču. Za ekipu menadžer može jednim dugmetom („Novi link“) da poništi stari link i napravi novi, na primer kada ekipa promeni kapitena ili link dođe do pogrešne osobe. Strane sa ličnim linkom se ne indeksiraju na pretraživačima i ne šalju adresu drugim sajtovima.

## Nedelja u balonu: ceo ciklus jednog kola

Ovo je osnovni tok oko kog je sve ostalo napravljeno. Vremena su podrazumevana; menadžer ih menja u Podešavanjima.

1. **Dostupnost.** Svaki kapiten na svom linku označi u kojim terminima ekipa može da igra (na primer utorak 20:00 i četvrtak 21:00). Unos važi dok ga ne promeni. Dostupnost za kolo se zaključava u ponedeljak u 00:00, nedelju dana pre nedelje kola.
2. **Predlog rasporeda.** Kada menadžer otvori kolo, aplikacija sama upari ekipe i dodeli im termine u kojima obe ekipe mogu. Menadžer predlog pregleda, po potrebi premesti mečeve, pa klikne „Odobri i pošalji“.
3. **Najava u grupi.** Aplikacija pripremi jednu poruku za postojeću Viber grupu kapitena („Kolo 5 (Liga A) je otvoreno. Potvrdite svoj meč preko ličnog linka do ponedeljka, 7. dec u 20:00. Hvala!“), kopira je i otvori Viber, gde menadžer izabere grupu.
4. **Potvrde.** Kapiteni na svom linku vide meč i klikom potvrđuju, ili kažu „Ne možemo“ i predlažu drugi termin. Rok za potvrdu je ponedeljak u 20:00 u nedelji kola. Kada je do roka ostalo 12 sati ili manje, dugme „Podseti sve“ na Pregledu postaje istaknuto.
5. **Podsetnici.** Za svaku ekipu koja nije potvrdila menadžer jednim dugmetom šalje podsetnik sa ličnim linkom, ili jednu poruku celoj grupi.
6. **Drugi rok.** Ako meč ni 12 sati posle roka (utorak u 08:00) nije potvrđen, prelazi menadžeru: on potvrđuje u ime ekipe, postavlja drugi termin ili prebacuje meč u sledeće kolo.
7. **Meč.** Otkazivanje je bez troška do 24 sata pre meča. Kasnije otkazivanje zadržava depozit ekipe, a prazan termin se odmah pojavljuje kao slobodan.
8. **Rezultat i tabela.** Posle meča jedan kapiten upiše rezultat, a drugi ga potvrdi. Ako ga niko ne ospori za 48 sati, rezultat važi, a tabela lige se računa sama.

Aplikacija nema zakazanih poslova koji se pokreću noću. Svi rokovi se proveravaju u trenutku kada neko otvori stranu: ako je rok prošao, strana to već prikazuje.

## Menadžer

### Registracija i prijava

Novi balon se registruje sam, na `/registracija`: naziv balona, grad, e-pošta i lozinka (bar 8 znakova). Aplikacija odmah napravi nalog i balon, a na e-poštu pošalje link za potvrdu. Kada menadžer otvori link, ulazi pravo u postavku balona. Link radi i ako se otvori na drugom uređaju, na primer na telefonu, iako je forma poslata sa računara (na hostovanom Supabase-u za to treba podesiti šablon e-pošte, vidi [README.md](../README.md)).

Detalji koji su važni u praksi:

- Ako ista e-pošta već ima nalog, forma kaže „Nalog sa ovom e-poštom već postoji. Prijavite se.“
- Ako se menadžer ponovo registruje pre nego što je potvrdio e-poštu, dobija novi link, a balon ostaje isti (sa poslednjim upisanim nazivom i gradom).
- Prijava pre potvrde kaže da prvo treba potvrditi e-poštu, a ne da je lozinka pogrešna.
- Javna adresa balona (na primer `balon-liman`) nastaje iz naziva i posle se ne menja; zauzet naziv dobija broj (`balon-liman-2`).
- Formu štiti skriveno polje koje popunjavaju samo botovi: bot dobija isti odgovor kao čovek, ali se ništa ne pravi.

E-pošta se koristi samo za potvrdu naloga menadžera. Nije kanal komunikacije sa kapitenima ni igračima.

Postojeći menadžer se prijavljuje na `/ulaz`. Za demo podatke: `menadzer@lineup.test` / `lineup-demo-2026`.

### Postavka balona

Dok postavka nije završena, menadžer posle prijave uvek dolazi na nju. To je čarobnjak u šest koraka, i svaki korak sam čuva podatke, pa se može stati i nastaviti kasnije:

1. **Balon:** naziv i grad.
2. **Tereni:** nazivi terena; redosled je broj terena u rasporedu.
3. **Termini:** dani u nedelji kada se igraju ligaški mečevi, prvi i poslednji termin i trajanje meča (podrazumevano utorak, sreda i četvrtak, od 19:00 do 22:00, po 60 minuta, dakle četiri termina dnevno po terenu).
4. **Lige:** naziv lige, ponedeljak nedelje prvog kola i broj krugova (svako sa svakim jednom ili dvaput).
5. **Ekipe:** uvoz iz Excela ili ručni unos (naziv ekipe, ime kapitena, telefon kapitena).
6. **Kraj:** balon je spreman, a sledeći korak je slanje ličnih linkova kapitenima sa strane Ekipe.

### Lige

Strana Lige prikazuje svaku ligu kao karticu: broj ekipa, stanje tekućeg kola („Čeka potvrde“, „Traži odluku“, „Kasno otkazivanje“, „Sve potvrđeno“, „Kolo nije poslato“ ili „Sezona nije počela“), traku napretka („5 od 11 kola“) i dugmad „Otvori kolo“ i „Pripremi kolo“. Nova liga se pravi dugmetom na vrhu strane. Broj kola se računa sam iz broja ekipa i broja krugova; sa neparnim brojem ekipa jedna ekipa svako kolo pauzira.

### Ekipe i kapiteni

Tabela svih ekipa sa ligom, kapitenom i telefonom, i oznakom da li je ekipa unela dostupnost. Može se tražiti po imenu i filtrirati po ligi ili po ekipama koje još nisu unele dostupnost.

- **Lični link kapitena:** „Kopiraj link“ kopira link, a menadžer ga pošalje kapitenu na Viber. „Novi link“ odmah gasi stari.
- **Uvoz iz Excela** ide u dva koraka. Prvo se vidi pregled sa brojem reda iz Excela i greškom za svaki loš red (na primer „Neispravan telefon“ ili „Ekipa već postoji u ligi“), pa se uvoze samo ispravni redovi. Šablon se preuzima na istoj strani. Fajl može imati najviše 2 MB.
- **Ručni unos** jedne ekipe ide kroz dijalog „Dodaj ekipu“.

### Kolo: predlog, izmene i slanje

Strana Kolo je tabla nedelje za izabranu ligu: dani i sati u redovima, tereni u kolonama. U svakoj ćeliji je meč ove lige, oznaka druge lige koja drži termin, „Iznajmljen“ (termin izdat van lige) ili „Slobodno“.

**Kako nastaje predlog.** Prvi put kada se kolo otvori, aplikacija:

1. upari ekipe tako da se svaki par sretne tačno jednom po krugu (sa neparnim brojem ekipa jedna pauzira);
2. izbaci termine koje drže druge lige i iznajmljene termine;
3. svakom meču traži termin u kom obe ekipe mogu. Prvo raspoređuje mečeve sa najmanje mogućnosti, a cilj je da što više mečeva dobije termin i da ekipe ravnomerno igraju u ranim i kasnim terminima.

Par koji je ranije prebačen u sledeće kolo ulazi u novo kolo tačno jednom.

**Šta menadžer može dok kolo nije poslato:**

- **Premestiti meč:** izabere meč, pa klikne „Premesti ovde“ na slobodnu ćeliju, ili ga prevuče. Zauzet termin se odbija. Ako jedna ekipa nije prijavila taj termin, pojavljuje se upozorenje, ali izmena prolazi, jer je odluka menadžerova.
- **Rešiti meč bez termina:** ako dve ekipe nemaju nijedan zajednički termin, desno se pojavljuje „Traži odluku“ sa izborima. Prvi je „Zameni protivnike“: aplikacija nađe drugi meč sa kojim se mogu zameniti protivnici tako da oba nova para imaju zajednički termin, i označi najbolju zamenu kao preporuku. Ostali izbori su „Postavi termin ručno“ i „Prebaci u sledeće kolo“.
- **Napraviti predlog ponovo,** na primer kada su ekipe u međuvremenu unele dostupnost.
- **Podsetiti ekipe bez dostupnosti:** iznad table stoje ekipe koje još nisu unele dostupnost, sa podsetnikom svakom kapitenu (lični link i rok zaključavanja) ili jednom porukom u grupi. Posle zaključavanja tekst kaže „što pre“.

Brojevi iznad table pokazuju koliko je mečeva raspoređeno, koliko nema zajednički termin i koliko je ekipa unelo dostupnost. „Odobri i pošalji“ je onemogućeno dok svaki meč nema termin ili nije prebačen.

**Posle slanja** mečevi dobijaju stanje (čeka potvrdu, potvrđen, novi predlog, traži odluku, kasno otkazan). Menadžer i dalje može da premesti meč, ali tada oba kapitena ponovo potvrđuju novi termin. Kada se izabere meč, desno se vidi njegova istorija rečenicama, na primer „Kolo je poslato kapitenima“, „Detelinara je potvrdila termin · lični link“, „Telep FC predlaže novi termin: sreda, 2. dec u 22:00“.

### Kolo za sve lige

Strana „Sve lige“ (`/kolo/sve`) pravi predloge za sve lige odjednom, jednu za drugom, tako da svaka sledeća liga planira oko termina prethodnih. Za svaku ligu se vidi koliko je mečeva raspoređeno i šta fali (mečevi bez termina, ekipe bez dostupnosti). „Odobri i pošalji sve“ šalje sva spremna kola najranije nedelje i priprema jednu poruku za grupu sa spiskom liga i brojeva kola. Liga koja ima meč bez termina se preskače i ostaje na listi dok se ne reši.

### Pregled: šta traži vašu odluku

Pregled je početni ekran menadžera. Na vrhu su četiri broja za tekuću nedelju: potvrđeni mečevi, mečevi koji čekaju potvrdu, mečevi koji traže akciju i ukupan broj mečeva. Ispod su tri dela.

**Traži vašu akciju.** Ovde se pojavljuje samo ono što menadžer mora da reši, svaka stavka kao kartica sa objašnjenjem i dugmadima:

| Kartica               | Kada se pojavi                                                     | Šta menadžer radi                                                                                          |
| --------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Novi predlog termina  | Kapiten je predložio drugi termin, a druga ekipa još ne zna za to | „Javi ekipi X na Viber“: poruka sa predlogom i linkom ide drugom kapitenu                                  |
| Traži odluku          | Kapiten je rekao da mu nijedan termin ne odgovara                  | „Postavi termin ručno“ (otvara tablu) ili „Prebaci u sledeće kolo“                                         |
| Rok je prošao         | Prošao je i drugi rok, a meč nije potvrđen                         | „Potvrdi u ime ekipe X“ (ili obe), „Postavi drugi termin“ ili „Prebaci u sledeće kolo“                     |
| Kasno otkazivanje     | Ekipa je otkazala manje od 24 h pre meča                           | „Popuni termin“ (tabla, gde se termin može dati drugom meču) ili „Označi depozit iskorišćen“               |
| Sporan rezultat       | Druga ekipa je rekla da upisan rezultat nije tačan                 | Upiše konačan rezultat; on odmah važi                                                                      |

Potvrda u ime ekipe se u istoriji meča beleži kao odluka menadžera, ne kao odgovor kapitena. Sporni rezultati se gledaju za poslednje dve nedelje, jer spor često stigne kada Pregled već pređe na novu nedelju.

**Čeka potvrdu.** Spisak ekipa koje još nisu potvrdile meč, sa rokom u naslovu. Pored svake ekipe je „Podseti na Viber“: aplikacija pripremi podsetnik („Detelinara – Telep FC, utorak, 8. dec u 21:00, Teren 2. Potvrdite do ponedeljka, 7. dec u 20:00: <lični link>“), kopira ga i otvori Viber chat sa kapitenom. „Podseti sve“ priprema jednu poruku za grupu. Posle roka tekst kaže „Rok za potvrdu je prošao, potvrdite što pre“.

**Traži se igrač.** Ekipe koje traže slobodnog igrača za svoj meč: ko traži, za koji meč i kome je kapiten već pisao. Stavka nestaje kada kapiten označi da je našao igrača.

### Tabela i rezultati

Strana „Tabela i rezultati“ ima tabelu svake lige i rezultate po kolima. Menadžer može da upiše ili ispravi svaki rezultat, i njegov rezultat je konačan. Pravila tabele:

- pobeda donosi 3 boda, nerešeno 1, poraz 0;
- pri istom broju bodova odlučuje gol-razlika, pa broj datih golova, pa ime ekipe;
- kasno otkazan meč se računa 3:0 za drugu ekipu (službeni rezultat), dok menadžer ne upiše drugačiji;
- meč prebačen u sledeće kolo ili otkazan na vreme nema rezultat.

Na telefonu tabela sakriva kolone pobeda, nerešenih i poraza, da bi bodovi ostali na ekranu bez bočnog pomeranja.

### Slobodni igrači

Lista igrača koji su spremni da uskoče kada nekoj ekipi fali igrač. Za svakog igrača se vide pozicija (golman, igrač u polju ili oba), dani kada može, prosečna ocena i poslednji komentar kapitena.

- **Prijava igrača:** sa strane se kopira link za prijavu ili se preuzme QR kod za oglasnu tablu balona. Menadžer može i sam da doda igrača („Dodaj igrača“).
- **Kontakt:** „Piši na Viber“ otvara Viber chat sa igračem.
- **Komentari:** menadžer može da sakrije neprimeren komentar; ocena ostaje u proseku.

### Slobodni termini i zakup

Strana „Slobodni termini“ pokazuje sve ligaške termine u narednih 7 dana i za svaki da li u njemu igra liga, da li je iznajmljen ili je slobodan.

- **Iznajmi:** menadžer slobodan termin označi kao iznajmljen, uz napomenu do 80 znakova (na primer kome). Iznajmljen termin planer kola preskače, meč se ne može premestiti u njega, kapitenima se ne nudi kao novi termin, a na tabli kola piše „Iznajmljen“. Termin u kom igra liga ne može da se iznajmi.
- **Oslobodi:** vraća termin među slobodne.
- **Javna strana:** menadžer je uključi i upiše Viber broj balona. Dobija link (`/slobodni/<balon>`) koji može da podeli na mrežama ili u grupama rekreativaca. Strana se vidi tek kada je postavka balona završena.

Pošto lige obično popunjavaju sve ligaške termine, slobodni termini najčešće nastaju kada neko kasno otkaže meč.

### Metrike pilota

Strana Metrike meri ono što pilot treba da dokaže:

- **Odgovori do roka:** koliko kapitena je odgovorilo preko linka pre roka za potvrdu (cilj 80%). Odgovor je potvrda, predlog drugog termina, „ne odgovara nijedan“ ili otkazivanje, ali samo kada ga je poslao kapiten, ne menadžer.
- **Vreme do kompletnog rasporeda:** sati od slanja kola do potvrde poslednjeg meča (medijana; cilj do 48 h) i koliko kola je bilo kompletno za 48 h.
- **Kasna otkazivanja** (termin ostao prazan) i **odluke menadžera umesto kapitena** (samo posle slanja kola; premeštanje tokom pravljenja rasporeda se ne broji).
- Tabela po kolima sa istim merama.

Propale termine i vreme koje menadžer potroši na dogovaranje aplikacija ne može da izmeri, pa strana to i kaže: njih menadžer beleži i van aplikacije, pre i tokom pilota.

### Podešavanja

- **Tereni:** nazivi i redosled.
- **Termini:** dani, prvi i poslednji termin, trajanje meča.
- **Rokovi:** zaključavanje dostupnosti (dan i sat), rok za potvrdu (dan i sat), koliko sati pre roka podsetnici postaju istaknuti, drugi rok (sati posle roka za potvrdu) i otkazivanje bez troška (sati pre meča).
- **Poruka za Viber grupu:** šablon u koji se sami upisuju `{kolo}`, `{liga}`, `{rok}` i `{link}`, uz primer kako poruka izgleda.

Aplikacija ne dozvoljava rokove koji nemaju smisla: između zaključavanja dostupnosti i prvog meča moraju da ostanu bar 48 sati, a i rok za potvrdu i drugi rok moraju pasti pre prvog meča u kolu.

## Kapiten (lični link)

Kapiten ne instalira ništa i nema lozinku. Strane su u tamnoj temi i napravljene za telefon.

### Prvi ulazak: dostupnost

Dok kapiten nijednom nije sačuvao dostupnost, link ga vodi pravo na „Kada možete da igrate?“: mreža dana i sati balona u kojoj označi termine kada ekipa može. Bez dostupnosti ekipa ne dobija termin u rasporedu. Posle čuvanja („Sačuvaj i nastavi“) dolazi na početnu stranu. Dostupnost može da promeni kad god hoće („Moja dostupnost“).

### Početna strana: sledeći meč

Na vrhu je kartica sledećeg meča: kolo, protivnik, dan, sat, teren, stanje („Ekipa X je potvrdila“, „Potvrdili ste. Ekipa X još nije potvrdila.“, „Meč je potvrđen“) i rok za potvrdu. Ispod su dugmad:

- **„Potvrđujem“**: jedan klik. Kada potvrde oba kapitena, meč je potvrđen.
- **„Ne možemo“**: vodi na izbor drugog termina (vidi dalje).
- Kada druga ekipa predloži novi termin: **„Prihvatam novi termin“** ili **„Ne odgovara nam“** (tada odlučuje menadžer).

Ispod meča su pločice: „Fali nam igrač“, „Moja dostupnost“, „Raspored ekipe“ i „Tabela lige“. Na dnu piše do koliko sati pre meča je otkazivanje bez troška.

Ako ekipa trenutno nema zakazan meč, strana kaže da raspored sledećeg kola stiže od menadžera; u „Rasporedu ekipe“ piše i kog dana se očekuje.

### „Ne možemo“: drugi termin ili otkazivanje

Šta kapiten vidi zavisi od toga koliko je ostalo do meča:

- **Više od 24 h:** spisak slobodnih budućih termina u kojima obe ekipe mogu. Kapiten izabere jedan i pošalje predlog. Meč tada čeka drugu ekipu, a menadžer na Pregledu dobija karticu „Novi predlog termina“ i jednim dugmetom javlja drugom kapitenu. Ako nijedan termin ne odgovara, kapiten bira „Nijedan ne odgovara“ i odluku donosi menadžer.
- **24 h ili manje:** samo otkazivanje. Da se ne bi desilo slučajno, kapiten upisuje poslednje tri cifre svog telefona. Depozit se zadržava, menadžer dobija karticu „Kasno otkazivanje“, a termin postaje slobodan (vidi se i na javnoj strani slobodnih termina, ako je balon uključio).
- **Meč je počeo:** „Termin se više ne menja“, uz uputstvo da se javi menadžeru.

### Fali nam igrač

Sa početne strane („Fali nam igrač“) kapiten bira poziciju (golman ili igrač u polju) i vidi slobodne igrače koji mogu tog dana i na toj poziciji, sa ocenom i poslednjim komentarom drugih kapitena.

1. **„Piši na Viber“** kopira gotovu poruku („Zdravo, Marko! Ekipi Detelinara fali golman za meč protiv ekipe Telep FC, utorak, 8. dec u 21:00, Teren 2. Da li možete?“) i otvori Viber chat sa igračem. Kontakt se u pozadini beleži, pa ga menadžer vidi na Pregledu u delu „Traži se igrač“.
2. Kada se dogovore, kapiten izabere igrača u „Ko dolazi?“ i klikne **„Našli smo igrača“**. To se beleži u istoriji meča, a stavka nestaje sa Pregleda.
3. Posle meča kapiten u „Rasporedu ekipe“ može da oceni igrača („Kako je igrao Marko?“): ocena od 1 do 5 i komentar koji nije obavezan. Ocena se daje jednom po meču.

### Rezultat

Kada se meč završi, na početnoj strani se pojavi kartica rezultata (najviše sedam dana posle meča):

- prvi kapiten upiše rezultat („Upiši rezultat“);
- drugi kapiten vidi upisani rezultat i bira „Tačno“ ili „Nije tačno“. „Nije tačno“ šalje meč menadžeru kao sporan rezultat;
- dok druga ekipa ne odgovori, ekipa koja je upisala rezultat može da ga ispravi;
- ako ga niko ne ospori za 48 sati, rezultat važi.

### Raspored i tabela

„Raspored ekipe“ prikazuje predstojeće mečeve i odigrane, sa rezultatom iz ugla ekipe („Pobeda 3:1“, „Poraz 0:3 · službeni rezultat“) i linkom za ocenu slobodnog igrača. „Tabela lige“ je tabela kao kod menadžera, sa označenom ekipom kapitena.

### Link kao aplikacija na početnom ekranu

Kapiten može da doda svoj link na početni ekran telefona. Tada se otvara kao aplikacija, bez trake pregledača, pravo na stranu ekipe, i ne mora da traži poruku u Viberu. Na početnoj strani linka je kratko uputstvo:

- **iPhone:** u Safariju Podeli, pa „Dodaj na početni ekran“;
- **Android:** u Chrome-u meni sa tri tačke, pa „Dodaj na početni ekran“ ili „Instaliraj aplikaciju“. Gde Chrome sam nudi instalaciju, uputstvo je jedno dugme „Dodaj na početni ekran“;
- ako se link otvorio u Viberu, prvo ga treba otvoriti u pregledaču.

Uputstvo se ne prikazuje kada je strana već otvorena sa početnog ekrana. Ikonica je „LU“ u limeti na tamnoj podlozi, a ime je „LineUp“. Ako menadžer napravi novi link za ekipu, stara ikonica otvara stranu „Link ne važi“. Push obaveštenja nisu deo ovoga: poruke i dalje idu preko Vibera.

## Slobodni igrač

1. **Prijava:** igrač otvori link za prijavu balona ili skenira QR kod sa oglasne table (`/prijava/<balon>`). Upisuje ime i prvo slovo prezimena, broj telefona (Viber), poziciju (golman, igrač u polju ili oba) i dane kada može, i daje saglasnost da su broj, ocene i komentari vidljivi menadžeru i kapitenima.
2. **Lični link:** posle prijave dobija svoju stranu (`/i/<token>`): „Prijavljeni ste. Sačuvajte ovaj link.“ Tu vidi prosečnu ocenu i komentare kapitena.
3. **Dani:** „Kada mogu“ menja dane; kapiteni ga vide samo za dane koje označi.
4. **Odjava:** „Odjavi se sa liste“ ga skida sa liste, pa ga kapiteni više ne vide. Ocene se ne brišu, a vratiti se može ponovnom prijavom.

Kapiteni mu se javljaju direktno na Viber, sa porukom koju aplikacija pripremi (vidi [Fali nam igrač](#fali-nam-igrač)).

## Javna strana slobodnih termina

Strana `/slobodni/<balon>` je otvorena za sve, bez prijave, ali samo ako ju je menadžer uključio, upisao Viber broj balona i završio postavku. Inače kaže „Strana nije pronađena“, isto kao za nepostojeći balon, da se po adresi ne bi videlo koji baloni postoje.

Na strani su po danima termini u narednih 7 dana koji su slobodni: termin je ligaški dan i sat koji ne drži nijedan meč (ni predlog kola koji još nije poslat) i nije iznajmljen. Uz svaki termin piše koliko je terena slobodno i stoji dugme „Piši na Viber“, koje kopira poruku („Zdravo! Na vašoj strani slobodnih termina vidim termin u četvrtak, 3. dec u 22:00. Da li je još slobodan?“) i otvori Viber chat sa balonom. Termin je zauzet tek kada ga balon potvrdi i menadžer ga označi kao iznajmljen; nema rezervacije ni plaćanja na strani. Upiti se ne beleže, jer posetilac nije prijavljen i ne zna se da li je poruku zaista poslao.

## Komunikacija: samo ručni Viber

Dok Viber ne odobri bota, sve poruke idu ručno preko Vibera, na dva načina:

- **Poruka jednoj osobi** (podsetnik kapitenu, predlog termina drugom kapitenu, poruka slobodnom igraču, upit balonu): dugme kopira gotov tekst i otvori Viber chat sa brojem te osobe. Čovek nalepi tekst i pošalje. Ovako je napravljeno zato što Viber link ne može sam da upiše tekst u chat.
- **Poruka grupi kapitena** (najava kola, podsetnik svima): dugme kopira tekst i otvori Viberov ekran za prosleđivanje, gde je tekst već upisan, a menadžer izabere grupu.

Ako kopiranje ne uspe (neki pregledači to ne dozvoljavaju), pored dugmeta se prikaže ceo tekst da se kopira ručno.

| Poruka                  | Ko je šalje      | Kome                          | Šta sadrži                                         |
| ----------------------- | ---------------- | ----------------------------- | -------------------------------------------------- |
| Najava kola             | Menadžer         | Viber grupa kapitena          | Kolo, liga i rok, po šablonu iz Podešavanja        |
| Podsetnik za potvrdu    | Menadžer         | Kapiten ili grupa             | Meč, termin, rok (ili „što pre“) i lični link      |
| Podsetnik za dostupnost | Menadžer         | Kapiten ili grupa             | Rok zaključavanja i lični link                     |
| Novi predlog termina    | Menadžer         | Kapiten druge ekipe           | Ko predlaže, novi termin i lični link              |
| Traži se igrač          | Kapiten          | Slobodni igrač                | Pozicija, protivnik i termin                       |
| Upit za slobodan termin | Bilo ko          | Balon                         | Dan i sat termina                                  |

Svaka poruka se pravi bez naziva kanala, a reč „Viber“ u dugmadima dolazi iz jednog mesta u kodu (adaptera kanala). Kada se doda drugi kanal (Viber bot, WhatsApp, SMS), menja se samo taj adapter, ne logika rasporeda ni strane za kapitene. Drugi kanali namerno nisu rađeni.

## Šta nije urađeno i zašto

- **Online plaćanje** (pretplata balona, kapara za termin, provizija): vlasnik proizvoda je rekao da za sada ne treba. Zato javna strana slobodnih termina nema rezervaciju ni plaćeno isticanje, a depozit se samo beleži („Označi depozit iskorišćen“), ne naplaćuje.
- **Kanali osim ručnog Vibera** (Viber bot, WhatsApp, SMS, e-pošta kapitenima, web push, AI asistent, izbor kanala po kontaktu): po odluci vlasnika proizvoda, dok Viber ne odobri bota. Jezgro je spremno za njih kroz adapter kanala. E-pošta postoji samo kao potvrda naloga menadžera pri registraciji.
- **Više sportova:** pravila su napravljena za mali fudbal u balonu (golman i igrač u polju, rezultat u golovima, tabela 3–1–0). Drugi sport traži svoja pravila za pozicije, rezultat i tabelu, a pilot je fudbalski, pa je preporuka da se to radi tek kada se pojavi balon sa drugim sportom.
- **Nativna aplikacija za kapitene:** umesto nje lični link može da se doda na početni ekran telefona. Prodavnice aplikacija, nalozi i push nisu potrebni za pilot.
- **Slobodni igrač nema „aplikaciju“ na početnom ekranu:** njegov link služi za retka podešavanja dana, a poruke mu stižu na Viber.
- **Brisanje nepotvrđenih naloga** menadžera se ne radi automatski; to je posao za kasnije, kada ih bude.

## Kako da probate

1. Pokrenite lokalno prema [README.md](../README.md) (`pnpm db:seed` pravi demo balon sa četiri lige, četiri odigrana kola i tekućim kolom sa mešanim stanjima).
2. Prijavite se kao menadžer: `menadzer@lineup.test` / `lineup-demo-2026`.
3. Seed ispisuje primer linka za kapitena i slobodnog igrača, i adresu javne strane slobodnih termina (`/slobodni/balon-liman`).
4. Registraciju novog balona probajte na `/registracija`; lokalno link za potvrdu stiže u Mailpit (http://127.0.0.1:55324).

## Kako je napravljeno (tehnički, ukratko)

- **Stack:** Next.js 16 (App Router, React 19), TypeScript, Supabase (baza Postgres, prijava menadžera, pravila pristupa po redovima), običan CSS na Reflektor dizajn sistemu.
- **Slojevi:** čist domen bez baze i mreže (pravila meča, raspored, rokovi, tabela, tekstovi poruka), use case-ovi (šta korisnik radi), infrastruktura (Supabase, Excel, Viber adapter, potpisani linkovi) i ekrani. Domen i use case-ovi su pokriveni testovima nad podacima u memoriji, a pristup bazi integracionim testovima nad lokalnim Supabase-om.
- **Podaci:** baloni i menadžeri, tereni, lige, ekipe, kola, mečevi, događaji mečeva (iz njih se prave istorija i metrike), dnevnik poslatih poruka, slobodni igrači, ocene i zakupi termina. Menadžer kroz pravila baze vidi samo svoj balon. Strane sa ličnim linkom čitaju podatke na serveru tek pošto se proveri potpis linka.
- **Lični linkovi** su potpisani tokeni (vrsta, id, verzija, potpis), bez tabele tokena; „Novi link“ podiže verziju, pa stari link prestaje da važi.
- **Rokovi bez zakazanih poslova:** drugi rok, važenje rezultata i slobodni termini računaju se iz vremena u trenutku čitanja.
- **Provere na svakom PR-u:** ESLint (uključujući smer zavisnosti između slojeva), TypeScript, unit i integracioni testovi, Knip (neiskorišćen kod), Prettier i produkcijski build.
