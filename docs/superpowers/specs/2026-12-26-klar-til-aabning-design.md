# Klar til åbning: design

Bygger på `docs/storvify-analyse.md` og Marcs svar 26. dec. 2026. Afventer Marcs
godkendelse. Byggeplan: `docs/superpowers/plans/2026-12-26-klar-til-aabning.md`.

## Mål

Storvify åbner for betalende kunder om 2-4 uger. Inden da skal tre ting holde:
kunden får altid sin lydbog, vi lover kun det, der findes, og en gave dækker den
bog, køberen tror, de giver.

## Besluttet af Marc

| Emne | Valg |
|---|---|
| Åbning | Inden for 2-4 uger |
| Afvist afsnit | Resten læses op med det samme. Kunden retter kun det afviste afsnit ud fra et færdigt forslag, eller springer det over i lyden. Afvises det igen, får vi besked og hjælper |
| Lydeksempel | En fra teamets familie |
| Tryk | Først PDF, tryk senere |
| Betalte ordrer i databasen | Alle 7 er test |
| Gavebeviser | To. 249 kr. til "Det, jeg vil give videre" eller en periode af livet, og et, der dækker hele livshistorien |

## 1. Oplæsning, der ikke går i stå

**Hvad kunden oplever**

1. Et afvist afsnit stopper ikke bogen. Alle andre afsnit og kapitler læses op.
2. AI'en laver et mildere forslag til det afviste afsnit. Når det er klar, får
   kunden en mail.
3. På bogens side står: "Ét afsnit kunne ikke læses op". Forslaget ligger i et
   felt, der kan rettes. Knapperne er **Godkend og læs op** og **Spring over i
   lyden**.
4. Spring over er gratis og sker med det samme. Teksten bliver i bogen.
5. Afvises den nye tekst også, får support en mail. Kunden ser: "Vi kigger på det
   og skriver til dig." De kan stadig rette eller springe over.
6. Bogen er først klar, når alle kapitler er læst op eller afsnittet er valgt fra.

**Regler**

- Kun ElevenLabs' svar 403 med `content_against_policy` er en afvisning. Andre
  fejl prøves igen som i dag, og en fejl i ét kapitel stopper ikke de næste.
- Et afsnit sendes med teksten før og efter. Afvises det, prøves det én gang uden
  de to, for det kan være naboen, der er problemet.
- Afvises alle afsnit i et kapitel, er det næppe teksten. Så er det en almindelig
  fejl, og kunden bliver ikke bedt om at rette noget.
- Afvises en kapiteltitel, læses kapitlet op uden den, og support får besked.
- Kun de afviste afsnit kan ændres. Resten af bogen er stadig låst.
- Et rettet afsnit giver ny lyd til hele kapitlet. Det koster ca. 5-10 kr. (skøn
  ud fra de to færdige bøger), så lydens loft hæves med kapitlets længde, hver
  gang det er blevet afvist.
- Admin får **Prøv igen** på kundens side, så en bog, der hænger, kan startes.

**Data:** `chapter_audio` får `blocked_paragraph_ids` og `block_count`, og
`chapter_requests` får `audio_blocked`. Status bliver `failed`, som gamle apps
kender og viser som "Det tager længere end ventet". Forslaget følger kapitlet og
slettes med bogen. Ingen ny tredjepart.

## 2. Løfter, der passer

- "Download bogen" fjernes fra købet og menuen, til PDF'en findes.
- Prissiden siger, at man betaler, når man har læst og hørt begyndelsen.
- "Hør et eksempel" vises først i menuen, når lyden ligger der.
- Fortrydelse og ubrugt gave får svar, der følger vilkårene og `docs/DOMAIN.md`.
- "Godkend før tryk" bliver "Godkend først", og "Kapitel 3 af 12" bliver "3 af 5".
- Abonnementet bliver på prissiden, fordi det skal sættes i gang snart. Teksten om,
  hvad der er med, mangler og skal være der før åbning.

## 3. Mail, når smagsprøven er klar

Når kapitel 1 er skrevet, og bogen ikke er betalt, får kunden "Dit første kapitel er
klar". Kun den kørsel, der skrev kapitlet, sender. Et nyt forsøg sender ikke igen.

## 4. To gavebeviser

| | Kort bog | Hele livet |
|---|---|---|
| Pris i dag | 249 kr. | 298 kr. |
| Dækker | "Ét kapitel af livet" eller "Det, jeg vil give videre" | Alle bogtyper, også "Hele mit liv" |
| Sider | 10 | 20 |
| Gemmes som | `extra_pages = 0` | `extra_pages = 10` |

- Køberen vælger i trin 1 og ser begge priser. Valget afløser "+5" og "+10 sider".
- Der skal ikke bruges en migration eller en ny pris i Stripe. API'en kan det
  allerede.
- Mailen, det printede gavebevis og landingen siger, hvad gaven dækker.
- Gaven er stadig kredit i kroner. Vælger modtageren af den korte gave "Hele mit
  liv", betaler de selv de 49 kr. Kortet låser dem ikke til en bogtype.
- "Fortæl frit" koster det samme som en kort bog og kan også betales med den. Det
  skrives ikke ved købet, fordi Marc kun nævnte de to andre.

## 5. Et ægte lydeksempel

60-90 sekunder fra en i familien, helst på 60+. Samtykket er skriftligt, gælder
stemme, tekst og navn på landingen og kan trækkes tilbage. Samtykket gemmes ikke i
repoet. Lyden er en rigtig oplæsning fra Storvify, så den viser produktet.

## 6. PDF af bogen (egen plan)

PDF'en er sit eget arbejde og får sin egen spec, når del 1-5 er bygget. Den skal
kunne hentes på web og mobil og være pæn nok til at give væk. Indtil da loves den
ikke. Når den findes, måles interessen for tryk med tre prøvetryk.

## Ikke med

Abonnementet (skal bygges snart, i sin egen spec), tryk, ny redigering af låste bøger, valg af ny stemme efter købet og
påmindelser.

## Klar til åbning, når

- Et afvist afsnit i en bog på seks kapitler giver fem færdige kapitler, ét forslag
  og én mail til kunden.
- Der står ingen kantede parenteser på landingen.
- Et køb af hver gave i Stripes testmiljø giver 249 og 298 kr. i kredit.
- Lydeksemplet kan afspilles på en telefon.
- Én hel bog er lavet fra konto til lydbog uden hjælp fra os.
