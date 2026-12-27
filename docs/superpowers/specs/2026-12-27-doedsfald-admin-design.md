# Dødsfald i admin

Del 2 af [Giv bogen videre](2026-12-26-giv-bogen-videre-design.md): familien har
skrevet til os, vi har set dokumentation, og bogen skal gives til den, fortælleren
valgte i "Del bog".

## Sådan virker det

1. En superadmin åbner brugeren i admin og trykker "Dødsfald".
2. Vinduet viser de færdige bøger og hvem der er valgt, og hvilke ufærdige bøger
   der slettes med kontoen.
3. Superadmin skriver, hvilken dokumentation vi har set, sætter et flueben og
   bekræfter.
4. Kontoen lukkes som ved "Slet konto". Den valgte får 30 dage til at sige ja, og
   først derefter skifter bogen ejer.

## Regler

- **Kun superadmin**, og kun når `HANDOVER_ENABLED` er slået til.
- **Hver færdig bog skal have en valgt person med en åben konto.** Mangler én,
  kan kontoen ikke lukkes herfra. Juristen har ikke svaret på, hvem der så må
  bestemme, og en færdig bog må ikke blive slettet på vores beslutning.
- **Personen selv får en mail** og kan åbne kontoen igen i de 30 dage. Det er
  værnet mod en forkert eller falsk melding.
- **Mailene siger ikke, at den afdøde "har lukket sin konto".** Worker ser i
  loggen, at kontoen er lukket efter et dødsfald, og bruger teksterne `death`.
- **Loggen** (`account_closed_death`) har noten om dokumentationen. Selve
  dokumentet gemmes ikke i Storvify.

## Ikke med

- At give en bog videre, når ingen er valgt.
- At stoppe sletningen, når kontoen allerede var lukket før dødsfaldet.
- At slette en overdraget bog fra admin, når fortælleren beder om det. Bygget
  bagefter, se `docs/DOMAIN.md`, "Giv bogen videre".
