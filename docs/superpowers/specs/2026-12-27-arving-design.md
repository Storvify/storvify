# Hvem skal passe på bogen efter dig

**Godkendt af Marc 27. dec. 2026.** Første halvdel af del 2 i
`2026-12-26-giv-bogen-videre-design.md` (#129). Følger `HANDOVER_ENABLED`.

## Mål

Fortælleren vælger i ro og mag, hvem der skal overtage bogen, dér hvor den
deles, og ikke først midt i sletningen af kontoen.

## Sådan virker det

- **Valget står i "Del bog"**, under dem, der har adgang: "Hvem skal passe på
  bogen efter dig?". Det vises først, når mindst én har adgang. En invitation,
  der venter, kan ikke vælges.
- **Højst én person pr. bog**, for en bog har én ejer.
- **Samtykket gives, når personen vælges**, med sit eget flueben, der ikke er sat
  på forhånd. Det dækker både en slettet konto og et dødsfald. Tidspunkt og
  tekstversion gemmes (`HEIR_CONSENT_VERSION`).
- **Valget kan skiftes eller fjernes når som helst.** Mister personen adgangen,
  forsvinder valget også.
- **Personen får ingen ekstra rettigheder** og ingen besked. Kun ejeren ser valget.
- **Slettes kontoen**, er personen valgt på forhånd i det spørgsmål, der allerede
  findes. Ejeren kan ændre det og sætter fluebenet dér igen, for det er dér, bogen
  faktisk gives væk. Personen skal stadig selv sige ja inden 30 dage.
- **Mobilappen** har ikke "Del bog". Den bruger valget, når kontoen slettes.

## Data

Tabellen `book_heirs`: `book_id` (primærnøgle, så der kun er én), `user_id`,
`consent_version`, `created_at`. En samlet fremmednøgle til `book_access`
(`book_id`, `user_id`) med cascade fjerner valget sammen med adgangen. En egen
tabel og ikke en kolonne i `book_access`, for modtageren kan selv læse sin række
dér. RLS uden policies. Den slettes ved en overdragelse: samtykket var
fortællerens.

## Ikke med

- **Dødsfald.** Familien skriver til os, og bogen kan i dag ikke gives videre fra
  admin. Det skal findes, før funktionen tændes, for teksten lover det. Det
  kræver også juristens svar om dokumentation.
- Mail til den valgte.
