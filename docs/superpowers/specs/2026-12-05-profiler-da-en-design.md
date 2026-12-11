# Dansk og engelsk profil på Instagram og Facebook

Spec, 5. dec. 2026. Bygger på opslagene i admin (`apps/admin/src/routes/social*`),
publisheren (`apps/worker/src/social`), AI-udkastene
(`apps/worker/src/social-drafts`) og tallene (`apps/worker/src/social-metrics`).

## Mål

Storvify får en engelsk profil ved siden af den danske, både på Instagram og
Facebook. Et opslag skal kunne laves på én gang til begge profiler, med sin
egen tekst og sit eget billede eller video pr. sprog, eller kun til den ene.

## Sådan er det i dag

- Ét opslag (`posts`) udgives på én Facebook-side (`META_PAGE_ID`) og én
  Instagram-konto (`META_IG_USER_ID`), på de platforme, `platforms` siger.
  De konti er de engelske (internationale). Det ene opslag, der er udgivet
  til nu, ligger dér.
- Teksten og mediet er ét felt hver. Linket er altid den danske landing
  (`WEB_URL_DA`) med UTM (`postLink`).
- AI-udkastene skriver kun dansk, og Remotion laver grafik med dansk tekst.
- Tallene hentes pr. opslag og platform (`post_metrics`). Facebooks tal kræver
  sidens token (`pageAccessToken`).

## Beslutninger

| Spørgsmål | Valg |
|---|---|
| Hvem er den engelske profil til? | UK og Europa. Begge udgaver udgives på samme tidspunkt i de faste tidsrum (`POST_SLOTS`). |
| Hvordan opstår den engelske tekst? | Man skriver dansk og trykker "Oversæt til engelsk" (DeepL via api'en), og retter bagefter. AI-udkastene laver begge sprog. |
| Hvordan får den engelske udgave sit medie? | Aktivt valg. Den starter uden medie og kan ikke gemmes uden (som den danske i dag). Man uploader et andet eller trykker "Brug samme som dansk". AI-udkastene laver egen grafik pr. sprog. |
| Datamodel | To opslag, der hører sammen (B nedenfor). |

### Hvorfor to opslag, der hører sammen

Tre måder blev vejet:

- **A. Opslag med varianter** (`post_variants`): ren model, men publisheren,
  forsøgene, tallene, UTM og samtykke-tjekket skal bygges om til varianter.
- **B. To opslag med `group_id`** (valgt): hver udgave er en række i `posts`.
  Udgivelse, nye forsøg, tal, UTM, samtykke og kampagne virker uændret pr.
  opslag. Det nye er editoren og visningen.
- **C. Engelske kolonner på `posts`**: hurtigt, men hvert felt findes to
  gange, og publisheren fyldes med "hvis engelsk".

## Data

Én migration, der kun tilføjer (ingen sammentrækning bagefter):

```
posts.profile   text not null default 'da'   check in ('da', 'en')
posts.group_id  uuid null                    -- de to udgaver af samme opslag
index posts_group_id_idx on posts (group_id)

social_campaigns.profiles  text[] not null default '{da,en}'
  check cardinality > 0 and profiles <@ '{da,en}'
```

- Eksisterende opslag er udgivet på de engelske konti, så migrationen sætter
  dem til `profile = 'en'` (ellers hentes deres tal med den danske sides
  token). Nye opslag får `'da'` som standard. Ingen får `group_id`.
- Et opslag til én profil har ingen `group_id`. To udgaver deler et
  `group_id`, som api'en laver, når de gemmes sammen.
- `PostProfileSchema = z.enum(['da', 'en'])` i `@storvify/shared` er kilden til
  værdierne (check-constraint og typer bygger på den, som de andre enums).
- En kampagne gælder for de profiler i `profiles`. Mors dag og fars dag ligger
  ikke samme dag i UK og Danmark, så en kampagne kan være kun dansk.

`post_metrics` ændres ikke: tallene hører til opslaget, og opslaget ved, hvilken
profil det er.

## Meta og nøgler

`META_PAGE_ID` og `META_IG_USER_ID` er den engelske (internationale) profil og
beholder deres navne. To nye nøgler til den danske profil i rodens
`.env.schema` med `=infisical()`, i pick-listen for `apps/worker` og i
Infisical under både Development og Production:

```
META_PAGE_ID_DA      Den danske Facebook-sides id
META_IG_USER_ID_DA   Den danske Instagram-kontos id (Instagram-erhvervskonto koblet til siden)
```

`WEB_URL_EN` kommer også i workerens pick-liste (linket i engelske opslag).

En nøgle i schemaet er påkrævet, så de tilføjes i samme ændring som koden, der
bruger dem, og først når værdierne ligger i Infisical.

Det samme System User-token (`META_SYSTEM_USER_TOKEN`) bruges til begge
profiler. Det kræver, at System User'en i Business Manager har fået adgang til
den danske side og Instagram-konto med samme rettigheder som de engelske
(indhold, indsigt). Det gøres af os i Business Manager, før første danske
opslag.

I `apps/worker/src/social/meta.ts` slår én funktion profilens id'er op:

```ts
function metaAccount(profile: PostProfile): { pageId: string; igUserId: string }
```

`publishInstagram`, `publishFacebook`, `pageAccessToken` og `facebookInsights`
får profilen med og bruger dens side og konto. Side-tokenet hentes pr. side.

## Udgivelse (`apps/worker/src/social`)

Publisheren er den samme. For hvert forfaldent opslag:

- side og Instagram-konto fra `metaAccount(post.profile)`;
- linket på Facebook: `WEB_URL_DA` for `da` og `WEB_URL_EN` for `en`, begge med
  UTM via `postLink`. `utm_source` bliver `facebook`, og profilen sættes på som
  `utm_term=da|en`, så besøg kan deles pr. profil;
- fejler den ene udgave, påvirker det ikke den anden (de er to rækker med hver
  sine forsøg).

Samtykke-tjekket gælder begge udgaver, fordi bogen står på begge rækker.

## Editoren (`apps/admin/src/components/post-editor.tsx`)

```
Profiler:  [✓ Dansk] [✓ Engelsk]          (mindst én)

[ Dansk | Engelsk ]                        (fane pr. valgt profil)
  Tekst                                     Forhåndsvisning
  Medie (upload / carousel)                 (Instagram / Facebook)

Fælles: dato og tid · platforme · bog · kampagne
[Gem som kladde]  [Godkend]
```

- Profilvalget står øverst. En fane pr. valgt profil med tekst, medie og
  forhåndsvisning, som i dag.
- Fanen Engelsk har to knapper:
  - **Oversæt til engelsk**: sender den danske tekst til api'en
    (`POST /admin/social/translate`, `TranslationService.translate` fra `da`
    til `en`) og lægger svaret i den engelske tekst. Står der allerede noget,
    spørges der først. Knappen er slået fra, når opslaget har en bog: teksten
    kan citere bogen, og DeepL må gemme det, der sendes
    (`TranslationService`), så brugernes indhold må aldrig derhen. Så skrives
    den engelske tekst i hånden.
  - **Brug samme som dansk**: kopierer de danske medie-URL'er over. Det er det
    eneste, der kopierer medier; den engelske udgave starter altid tom.
- Tidspunkt, platforme, bog og kampagne er fælles og gemmes på begge rækker.
- **Gem som kladde** og **Godkend** kræver tekst og medie i hver valgt profil,
  som i dag for et opslag. `posts.media_url` må ikke være tom, så en udgave
  uden medie kan ikke gemmes. Mangler en udgave noget, står det ved fanen, og
  knapperne er slået fra. Vil man gemme uden den engelske udgave, fravælger
  man Engelsk.
- At åbne et opslag med `group_id` åbner begge udgaver. Er den ene udgivet,
  er dens fane kun til at læse.
- Fravælges en profil på et gemt opslag, slettes den udgave, hvis den ikke er
  udgivet (ellers kan den ikke fravælges).

## API (`apps/api/src/social`)

- `SavePostSchema` får `variants`:

  ```ts
  variants: z.array(z.object({
    profile: PostProfileSchema,
    caption, mediaUrl, mediaType, carouselUrls, // som i dag
  })).min(1).max(2)  // højst én pr. profil
  ```

  De fælles felter (tidspunkt, platforme, bog, kampagne, status) ligger uden
  for. Hver udgave kræver tekst og medie (`mediaUrl: z.url()` som i dag). `create` og `update` gemmer alle udgaver i én transaktion og sætter
  `group_id`, når der er to. `update` sletter en fravalgt, ikke-udgivet udgave.
- `AdminPost` får `profile` og `groupId`. Listen er stadig én række pr.
  udgave; admin samler dem på `groupId`.
- `POST /admin/social/translate` `{ text }` → `{ text }`, StaffGuard. Bruger
  den eksisterende `TranslationService`.
- `results` får et filter `profile` (valgfrit). Kampagnernes tal er for begge
  profiler samlet.
- Kampagner får `profiles` i `CreateCampaignSchema` og `AdminCampaign`.

Kalenderens "flyt" og ugens "godkend" sender i dag ét opslag. De flytter og
godkender hele gruppen, så de to udgaver altid har samme tidspunkt og status.

## AI-udkast (`apps/worker/src/social-drafts`)

- Prompten får version 4: hvert udkast har både dansk og engelsk tekst og
  grafiktekst (`caption`, `headline`, `body`, `lines`, `slides` pr. sprog).
  Claude skriver det engelske ud fra det danske i samme kald, så tonen følger
  brand-hjernen; DeepL bruges ikke her, og workeren får ingen DeepL-nøgle.
- Et udkast til en kampagne, der kun gælder én profil, laves kun i den
  profil. Ellers laves begge udgaver med samme `group_id`.
- Remotion renderer grafikken én gang pr. sprog.
- `WEEKLY_DRAFTS` og tidsrummene tæller grupper, ikke rækker.
- Brand-hjernen får et engelsk afsnit om tone og regler (samme regler, ingen
  "70+", ingen tankestreger, fortælleren taler).

## Admin i øvrigt

- **Kalenderen:** ét kort pr. gruppe med mærkerne DA og EN og den danske
  udgaves billede.
- **Denne uge:** målet vises pr. profil, fx "DA 3 af 4 · EN 2 af 4".
- **Resultater:** filter Alle, Dansk, Engelsk. De bedste opslag har mærket
  DA eller EN.
- **Kampagner:** valg af profiler (Dansk, Engelsk, begge). Listen viser dem.
- UI-tekst i `da.json` og `en.json`.

## Data og levetid

Ingen nye brugerdata: et engelsk opslag er vores egen tekst og medie som det
danske. `docs/RETENTION.md` får i rækken "Vores opslag om en bog" og under Meta,
at opslaget kan ligge på den danske eller den engelske profil.
`docs/DEPLOYMENT.md` får de to nye nøgler.

## Faser

1. **Data og publisher:** migrationen, `PostProfileSchema`, `metaAccount`,
   nøglerne, linket pr. profil og tallene pr. side. Kan deployes, før editoren
   er klar; alt er stadig dansk.
2. **Editor og API:** udgaver, oversæt, "Brug samme som dansk", gruppen i
   kalender og uge.
3. **AI-udkast:** prompt v4, grafik pr. sprog, kampagnernes profiler.
4. **Resultater og mål pr. profil.**

Fase 1 kræver, at id'erne ligger i Infisical, og at System User'en har adgang
til de danske konti.

## Tests

Én pr. regel:

- Linket i et engelsk opslag bygger på `WEB_URL_EN` og har `utm_term=en`
  (`profileLink` i `@storvify/shared`). Workeren har ingen test-opsætning, så
  reglerne ligger som rene funktioner i `@storvify/shared`.
- `update` på en gruppe, hvor en profil fravælges, sletter den udgave, hvis
  den ikke er udgivet, og afviser, hvis den er.
- Udkast til en kampagne med kun `da` laves ikke på engelsk
  (`draftProfiles` i `@storvify/shared`).
- Flyttes eller godkendes den ene udgave, følger den anden med.

## Ikke med

- Forskellige tidspunkter pr. profil (målgruppen er UK og Europa).
- Flere end to profiler eller sprog.
- Automatisk oversættelse ved gem; oversættelse sker kun på knappen.
- Annoncer pr. profil (laves stadig i Ads Manager).
- Sletning hos Meta, når en udgave fravælges efter udgivelse.
