import { z } from 'zod';
import { TOPIC_QUESTIONS, TopicFollowUpSchema } from './follow-ups';
import { TopicKeysSchema, TopicModeSchema, TopicShapeSchema } from './setup';

/** Hvor langt et emne i interviewet er (designet "Din historie"). */
export const TopicStatusSchema = z.enum(['todo', 'active', 'done']);
export type TopicStatus = z.infer<typeof TopicStatusSchema>;

/**
 * Oversigten over bogens historie: bogens emner og hvor langt interviewet er.
 * Et emne er `done`, når det har mindst ét svar; `active` bruges, når
 * interview-agenten afgør dækningen (#14). `question` er emnets
 * hovedspørgsmål; null i bøger fra før det fandtes, så viser appen "Fortæl om
 * <titel>". `prompts` er ledetrådene, hvis man går i stå.
 */
export const BookStorySchema = z.object({
  topics: z.array(
    z.object({
      key: z.string(),
      title: z.string(),
      question: z.string().nullable(),
      prompts: z.array(z.string()),
      status: TopicStatusSchema,
      // Emnet kan springes over: emnerne kan rettes, det har intet svar, og
      // bogen har flere end det mindste antal emner.
      skippable: z.boolean(),
      // Hovedspørgsmålet kan byttes til en anden formulering, så længe emnet
      // ikke har svar.
      swappable: z.boolean(),
      // Formuleringerne, der kan vælges imellem, i rækkefølge og med hver
      // deres ledetråde, så appen kan vise den valgte med det samme. `key`
      // sendes med, når en bestemt vælges; den mangler fra en ældre api. Tom,
      // når spørgsmålet ikke kan byttes. Default, så en ny app tåler en ældre api.
      questions: z
        .array(
          z.object({
            key: z.string().optional(),
            question: z.string(),
            prompts: z.array(z.string()),
          }),
        )
        .default([]),
      // Emnets åbne opfølgende spørgsmål, uddybende først. Tom, før emnet har
      // svar, og når bogen er forbi interviewet. Default, så en ny app tåler
      // en ældre api.
      followUps: z.array(TopicFollowUpSchema).default([]),
      // Minutter, der skal være fortalt under emnet, før der kommer
      // opfølgende spørgsmål (OWN_PERIOD_MINUTES for brugerens egen periode).
      // Null: ingen grænse. Default, så en ny app tåler en ældre api.
      followUpMinutes: z.number().min(0).nullable().default(null),
      // Hovedspørgsmålenes ledetråde er korte (stikord eller korte
      // hjælpespørgsmål), så appen viser dem som mærkater under "Til
      // inspiration". Default, så en ny app tåler en ældre api.
      ideas: z.boolean().default(false),
      // Måden, emnet fortælles på (TopicShape), når bogen har begge
      // emnekataloger; ellers null. En måde, appen ikke kender, bliver null.
      shape: TopicShapeSchema.nullable().catch(null).default(null),
      // Emnets hovedspørgsmål i den rækkefølge, de stilles: i kataloget tre,
      // der fylder emnets trin (TOPIC_QUESTIONS). `text` er null i bøger fra
      // før hovedspørgsmålene, så viser appen "Fortæl om <titel>". `options`
      // er formuleringerne, der kan byttes imellem, så længe spørgsmålet ikke
      // har svar; ellers tom. `question`, `prompts`, `questions` og
      // `swappable` ovenfor er det første, til ældre apps. Default, så en ny
      // app tåler en ældre api.
      mainQuestions: z
        .array(
          z.object({
            text: z.string().nullable(),
            // Trinnets korte navn i den hjælpende måde ("Dine allerførste
            // år"), der står over spørgsmålet; ellers null. Default, så en ny
            // app tåler en ældre api.
            subtopic: z.string().nullable().default(null),
            prompts: z.array(z.string()),
            options: z.array(
              z.object({ key: z.string(), question: z.string(), prompts: z.array(z.string()) }),
            ),
            // Reservespørgsmål fra banken, man kan svare på i stedet, hvis man
            // går i stå. Et svar på et af dem tæller som svar på
            // hovedspørgsmålet. Tom, når spørgsmålet har svar, og når bogen er
            // forbi interviewet. Default, så en ny app tåler en ældre api.
            // `prompts` er reservens egne ledetråde; tom, når den ingen har.
            reserves: z
              .array(
                z.object({ id: z.uuid(), text: z.string(), prompts: z.array(z.string()).default([]) }),
              )
              .default([]),
          }),
        )
        .default([]),
    }),
  ),
  answerCount: z.number().int().min(0),
  // Der er fortalt nok til at samle bogen (enoughForBook i memories.ts).
  enough: z.boolean(),
  // Bogens emner kan rettes: skabelonen har et katalog, og bogen er i interviewet.
  editable: z.boolean(),
  // Bogen har skabelonens højeste antal emner, så der kan ikke tilføjes flere.
  full: z.boolean(),
  // Bogens måde at fortælle på, når den kan skiftes: bogen har begge
  // emnekataloger og er i interviewet. Ellers null. Den gælder emner uden
  // svar; et emne med svar beholder sin egen (`topics[].shape`). Default, så
  // en ny app tåler en ældre api.
  shape: TopicShapeSchema.nullable().catch(null).default(null),
});
export type BookStory = z.infer<typeof BookStorySchema>;

/**
 * Den del af livet, et emne i kataloget hører til. Appen samler emnerne under
 * den, når man selv vælger: opvæksten, voksenlivet og det, der går på tværs.
 */
export const TopicGroupSchema = z.enum(['youth', 'adult', 'life']);
export type TopicGroup = z.infer<typeof TopicGroupSchema>;

/**
 * Hvordan bogens emner vælges: `topics` er flere emner fra kataloget,
 * `period` er én periode (eller brugerens egen, OWN_PERIOD), som bogens faste
 * kapitler så handler om.
 */
export const TopicChoiceKindSchema = z.enum(['topics', 'period']);
export type TopicChoiceKind = z.infer<typeof TopicChoiceKindSchema>;

/**
 * Emnekataloget for en bog, til opsætningen og "Ret emner". `question` er en
 * smagsprøve på emnets hovedspørgsmål. Et emne med svar (`answered`) kan ikke
 * fravælges, så intet svar forsvinder. `mode` er null, før emnerne er valgt.
 * Ved `kind: 'period'` er `topics` perioderne, og `fixed` er de kapitler,
 * der følger efter den valgte.
 */
export const BookTopicsSchema = z.object({
  // Default, så en ny app tåler en ældre api.
  kind: TopicChoiceKindSchema.default('topics'),
  fixed: z
    .array(
      z.object({
        key: z.string(),
        title: z.string(),
        // Kapitlets titel for hver periode, der giver det en egen (fx
        // childhood → "Hverdagen som barn"). Ellers gælder `title`. Default,
        // så en ny app tåler en ældre api.
        periods: z.record(z.string(), z.string()).default({}),
      }),
    )
    .default([]),
  // Navnet på brugerens egen periode, når den er valgt.
  ownTitle: z.string().nullable().default(null),
  mode: TopicModeSchema.nullable(),
  min: z.number().int().min(1),
  max: z.number().int().min(1),
  editable: z.boolean(),
  // De valgte emner i bogens rækkefølge. `topics` står i katalogets.
  // Default, så en ny app tåler en ældre api.
  order: z.array(z.string()).default([]),
  topics: z.array(
    z.object({
      key: z.string(),
      title: z.string(),
      question: z.string(),
      // Default, så et svar fra en api uden grupper stadig kan læses.
      group: TopicGroupSchema.nullable().default(null),
      selected: z.boolean(),
      suggested: z.boolean(),
      answered: z.boolean(),
    }),
  ),
});
export type BookTopics = z.infer<typeof BookTopicsSchema>;

/** Bogens emner efter opsætningen, fra "Ret emner" eller "Spring emnet over". */
export const UpdateTopicsSchema = z.object({ topics: TopicKeysSchema });
export type UpdateTopics = z.infer<typeof UpdateTopicsSchema>;

/** Bogen skifter måde at fortælle på. Det gælder emnerne uden svar. */
export const SetTopicShapeSchema = z.object({ shape: TopicShapeSchema });
export type SetTopicShape = z.infer<typeof SetTopicShapeSchema>;

/**
 * Formuleringen af et hovedspørgsmål, fortælleren vælger på listen ("Et
 * andet spørgsmål").
 * Uden optionKey (en ældre app) byttes til den næste i rækken.
 */
export const ChooseQuestionSchema = z.object({
  optionKey: z.string().min(1).optional(),
  // Hvilket af emnets hovedspørgsmål der byttes (0 er det første). Udeladt
  // (en ældre app): det første.
  question: z.number().int().min(0).max(TOPIC_QUESTIONS - 1).optional(),
});
export type ChooseQuestion = z.infer<typeof ChooseQuestionSchema>;

/**
 * Næste formulering, når en ældre app bytter spørgsmål uden at vælge: den
 * efter den nuværende, og forfra efter den sidste.
 */
export function nextInCycle<T>(items: readonly T[], current: number): T {
  return items[(current + 1) % items.length]!;
}
