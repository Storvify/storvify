# Slet konto: design

Godkendt af Marc 22. dec. 2026. Løser en del af Storvify/storvify#23, #35 og
#152. Arving og overdragelse er del 2 (#129, #130) og får sit eget design.

## Mål

En bruger kan selv slette sin konto i mobilappen og på web. Kontoen kan åbnes
igen i 30 dage. Derefter er alt slettet permanent, undtagen købene, som
bevares uden navn.

## Beslutninger

| Emne | Valg |
|---|---|
| Frist | 30 dage, samme tal som for en slettet bog (`DELETED_BOOK_PURGE_DAYS`) |
| Genåbning | Brugeren logger ind og trykker "Genåbn konto". Login alene genåbner ikke |
| Bøger, brugeren har lavet | Skjules straks for alle og slettes efter 30 dage |
| Bøger, andre har delt | Røres ikke. Kun brugerens egen adgang forsvinder |
| Familien | Får én mail med datoen, men kun om bøger, de kunne se (trinnet `ready`) |
| Ordrer | **Slettes aldrig.** Kunden vises som "Slettet bruger" i admin |
| Vores egne konti (staff) | Kan ikke lukkes fra appen |

## Brugerens vej

1. Indstillinger → Konto → **Slet konto**.
2. Et ark viser, hvad der forsvinder: bøgerne, stemmen, familiens adgang og
   ubrugt kredit med beløb. Et flueben "Jeg forstår, at alt slettes efter 30
   dage" åbner den røde knap.
3. Kontoen lukkes, alle enheder logges ud, og brugeren får en mail med datoen.
4. Logger brugeren ind inden 30 dage, ses kun "Din konto er lukket" med datoen,
   **Genåbn konto** og Log ud.
5. 7 dage før sletningen kommer en påmindelse.
6. Efter 30 dage slettes kontoen. Samme mail kan derefter oprette en ny, tom
   konto.

Der bedes ikke om adgangskode, for mange logger ind med Apple eller Google.
Mailen og de 30 dage beskytter mod en fejl eller en telefon i forkerte hænder.

## Ordrer bevares

I dag slettes `orders` og `refunds` sammen med bogen og kontoen. Det sker
allerede, når en bog har været slettet i 30 dage, så det rettes først og kan
udrulles for sig.

- `orders.book_id` og `orders.user_id` kan være null og sættes til null ved
  sletning. `refunds` følger ordren og bevares derfor også.
- `orders.template` gemmer bogtypen, så købet stadig kan beskrives. Titlen
  gemmes ikke; den er brugerens egne ord.
- Bevares: ordrenummer, beløb, valuta, dato, betalingsmetode, Stripes id'er og
  kvittering, butikkens kvittering, afkaldet på fortrydelsesretten.
- Ordrer, der aldrig blev betalt, slettes sammen med bogen. Kredit, der var
  reserveret til dem, gives tilbage.
- Købte gavekort bevares allerede; køberen sættes til null.
- Admin får en ny fane **Ordrer** under Brugere med alle betalte køb. I dag kan
  et køb kun ses på kundens side, og den forsvinder med kontoen.
- Kunden kan stadig se et køb i "Ordrer og gaver", efter bogen er slettet helt.
- Overskuddet i admin regnes pr. bog, så en slettet bog indgår ikke dér.
  Omsætningen tæller stadig købet med.

Bogføringslovens 5 år er dermed dækket i vores egen database. Rækkerne slettes
ikke automatisk bagefter.

## Teknik

- `profiles.closed_at` siger, at kontoen er lukket. `profiles.close_reminder_at`
  siger, at påmindelsen er sendt.
- Når kontoen lukkes, får brugerens bøger `deleted_at` med **præcis samme
  tidspunkt**. De følger derfor de regler, der findes for slettede bøger.
  Genåbning fjerner kun `deleted_at` fra bøger med det tidspunkt, så en bog,
  brugeren selv havde slettet før, forbliver slettet.
- `AuthGuard` afviser en lukket konto med 403 `account_closed`. Kun `GET /me`
  og `POST /me/reopen` er åbne.
- Workerens daglige oprydning sletter bøger og lyd først, derefter kontoen med
  `auth.admin.deleteUser`. Resten følger med via cascade, og filerne tages af
  oprydningen af forældreløse filer inden for et par timer. `books.creator_id`
  er stadig `restrict`, så en konto aldrig kan slettes før sine bøger.
- Fejler noget, fortsætter jobbet med den næste konto og prøver igen dagen efter.

## Tredjeparter

| Hvem | Hvad der sker |
|---|---|
| ElevenLabs | Klonen lever kun i lydjobbet. Intet at slette |
| Stripe | Betalingerne bliver liggende (regnskab) |
| PostHog | Personen og hændelserne slettes. Kræver en ny nøgle med `person:write` |
| Apple | Er der logget ind med Apple på iPhone, trækkes adgangen tilbage, når kontoen lukkes. Kræver en nøgle fra Apple Developer |
| Google | Kræver en offentlig side om sletning: `/slet-konto` og `/delete-account` |

## Ikke med

- Arving, overdragelse og fortællerens navn på bogen (#129). Navnet hentes i dag
  fra ejerens profil og skal gemmes på bogen, før en bog kan skifte ejer.
- Eksport af egne data (#23).
- Navn, mail og hilsen på gavekort, brugeren har købt, ryddes ikke. Det står
  allerede som en plan i `docs/RETENTION.md`.
- Backups hos Supabase roterer ud af sig selv.
