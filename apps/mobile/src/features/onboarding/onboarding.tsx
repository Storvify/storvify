import { useCompleteOnboarding } from '@storvify/api-client';
import { newBookPath, type AppTextKey } from '@storvify/shared';
import { router, useIsFocused, useNavigation, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Icon, type IconName } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { tourTarget, type TourName } from './tour-target';

// Onboardingen i biblioteket for en ny bruger, som på web (#119,
// docs/STORY_FLOW.md): først en velkomst med "Sådan bliver din bog til" (#128).
// "Opret min bog" går til "Hvilken bog vil du skabe?", og turen venter, til man
// kommer tilbage. "Ikke nu" viser turen med det samme, og krydset lukker det
// hele. Har brugeren allerede en bog, springes velkomsten over. Profilen
// markeres som onboardet, når velkomsten lukkes, eller turen er slut eller
// springes over. Webbens video er ikke med, fordi den kræver et nyt native build.

// away: væk fra biblioteket. back: tilbage, men turen er ikke begyndt.
type Phase = 'welcome' | 'away' | 'back' | 'tour' | 'done';

export function Onboarding({
  userId,
  hasBook,
  loading,
  scrollBy,
}: {
  userId: string;
  hasBook: boolean;
  // Bøgerne hentes. Turen venter, så målene ikke flytter sig under den.
  loading: boolean;
  scrollBy: (dy: number, animated: boolean) => void;
}) {
  const navigation = useNavigation();
  const focused = useIsFocused();
  const [phase, setPhase] = useState<Phase>(() => (!hasBook ? 'welcome' : focused ? 'back' : 'away'));
  // iOS kan ikke vise turens Modal, mens skærmen glider ind.
  useEffect(
    () => navigation.addListener('transitionEnd' as never, () => setPhase((now) => (now === 'away' ? 'back' : now))),
    [navigation],
  );
  // I næste billede, så bøgerne står på skærmen, før turen leder efter sine mål.
  useEffect(() => {
    if (phase !== 'back' || !focused || loading) return;
    const frame = requestAnimationFrame(() => setPhase('tour'));
    return () => cancelAnimationFrame(frame);
  }, [phase, focused, loading]);
  const complete = useCompleteOnboarding(userId);
  // Lukker med det samme i stedet for at vente på, at profilen er gemt.
  const finish = useCallback(() => {
    setPhase('done');
    complete.mutate();
  }, [complete]);

  if (phase === 'welcome') {
    return (
      <Welcome
        onCreate={() => {
          setPhase('away');
          router.push(newBookPath() as Href);
        }}
        onLater={() => setPhase('tour')}
        onClose={finish}
      />
    );
  }
  if (phase === 'tour') return <Tour scrollBy={scrollBy} onDone={finish} />;
  return null;
}

// ---------------------------------------------------------------- Velkomst

const how: AppTextKey[] = [
  'onboarding.welcome.how.interview',
  'onboarding.welcome.how.facts',
  'onboarding.welcome.how.write',
  'onboarding.welcome.how.read',
];

type Choice = 'create' | 'later';

// Et bundark. Det lukker ikke ved tryk udenfor, så et uheld ikke springer det
// hele over; krydset og træk ned lukker hele onboardingen.
function Welcome({ onCreate, onLater, onClose }: { onCreate: () => void; onLater: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const choice = useRef<Choice | null>(null);
  return (
    <Sheet
      outsideCloses={false}
      onClose={() => {
        if (choice.current === 'create') onCreate();
        else if (choice.current === 'later') onLater();
        else onClose();
      }}
      header={
        <View className="gap-1">
          <Text variant="label" muted>
            {t('onboarding.welcome.eyebrow')}
          </Text>
          <Text variant="h1" accessibilityRole="header" className="text-[26px] leading-[32px]">
            {t('onboarding.welcome.title')}
          </Text>
        </View>
      }
    >
      {(close) => {
        const choose = (next: Choice) => {
          choice.current = next;
          close();
        };
        return (
          <ScrollView contentContainerClassName="gap-6 px-6 pb-6 pt-4">
            <View className="gap-4 rounded-box bg-base-200 p-5">
              <Text accessibilityRole="header" className="font-sans-bold text-[17px] leading-[23px]">
                {t('onboarding.welcome.how')}
              </Text>
              {how.map((key, i) => (
                <View key={key} className="flex-row items-start gap-3.5">
                  <View className="h-7 w-7 items-center justify-center rounded-full bg-primary">
                    <Text className="font-sans-bold text-[14px] leading-[18px] text-primary-content">{i + 1}</Text>
                  </View>
                  <Text variant="bodySm" className="flex-1 pt-0.5">
                    {t(key)}
                  </Text>
                </View>
              ))}
            </View>
            <View className="gap-2">
              <Button label={t('onboarding.welcome.create')} className="min-h-[56px]" onPress={() => choose('create')} />
              <Button variant="ghost" label={t('onboarding.welcome.later')} className="min-h-[56px]" onPress={() => choose('later')} />
            </View>
          </ScrollView>
        );
      }}
    </Sheet>
  );
}

// ---------------------------------------------------------------- Turen

// Hvert trin peger på et TourTarget i biblioteket. Et trin uden mål springes
// over. Er målet et eksempel (en bruger uden bøger), vises example-teksten.
const steps: { target: TourName; icon: IconName; title: AppTextKey; text: AppTextKey; example?: AppTextKey }[] = [
  { target: 'new-book', icon: 'plus', title: 'onboarding.tour.newBook.title', text: 'onboarding.tour.newBook' },
  {
    target: 'continue',
    icon: 'book',
    title: 'onboarding.tour.continue.title',
    text: 'onboarding.tour.continue',
    example: 'onboarding.tour.continueExample',
  },
  {
    target: 'book',
    icon: 'library',
    title: 'onboarding.tour.book.title',
    text: 'onboarding.tour.book',
    example: 'onboarding.tour.bookExample',
  },
  { target: 'profile', icon: 'user', title: 'onboarding.tour.profile.title', text: 'onboarding.tour.profile' },
];

type Rect = { x: number; y: number; width: number; height: number };

// Afstand mellem målet og fremhævningen, og mellem fremhævningen og kortet.
const PAD = 6;
const GAP = 14;
const ARROW = 14;
// Så meget fri plads skal der være over og under målet, før siden ikke ruller.
const MARGIN = 120;
// Webbens --sv-shadow-menu, så kortet og fremhævningen løfter sig fra mørket.
const SHADOW = {
  light: '0 16px 40px rgba(69, 6, 42, 0.14), 0 2px 6px rgba(69, 6, 42, 0.06)',
  dark: '0 16px 40px rgba(0, 0, 0, 0.5), 0 2px 6px rgba(0, 0, 0, 0.3)',
};

function measure(name: TourName): Promise<Rect | null> {
  const target = tourTarget(name);
  return new Promise((resolve) => {
    if (!target?.ref.current) return resolve(null);
    target.ref.current.measureInWindow((x, y, width, height) => resolve(width > 0 ? { x, y, width, height } : null));
  });
}

// Mørket over biblioteket med et afrundet hul om målet (lige linjer, buer i hjørnerne).
function hole({ x, y, width: w, height: h }: Rect, r: number) {
  return `M${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${x + r}A${r},${r} 0 0 1 ${x},${y + h - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`;
}

function Tour({ scrollBy, onDone }: { scrollBy: (dy: number, animated: boolean) => void; onDone: () => void }) {
  const { t } = useI18n();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: vw, height: vh } = useWindowDimensions();
  const still = useReducedMotion();
  const [visible] = useState(() => steps.filter((step) => tourTarget(step.target)));
  const [index, setIndex] = useState(0);
  // Målingen hører til et trin, så et nyt trin ikke viser det forriges hul.
  const [measured, setMeasured] = useState<{ step: TourName; rect: Rect | null } | null>(null);
  const [cardHeight, setCardHeight] = useState(0);
  const step = visible[index];
  const last = index === visible.length - 1;
  const rect = step && measured?.step === step.target ? measured.rect : null;

  // Uden et eneste mål er der intet at vise; så går turen direkte videre.
  useEffect(() => {
    if (visible.length === 0) onDone();
  }, [visible, onDone]);

  // Rul målet frem, hvis det ikke står frit på skærmen, og mål det bagefter.
  useEffect(() => {
    if (!step) return;
    let alive = true;
    const name = step.target;
    void measure(name).then((first) => {
      if (!alive || !first) return;
      const top = insets.top + MARGIN;
      const bottom = vh - insets.bottom - MARGIN;
      if (first.y >= top && first.y + first.height <= bottom) return setMeasured({ step: name, rect: first });
      scrollBy(first.y + first.height / 2 - vh / 2, !still);
      setTimeout(
        () => void measure(name).then((moved) => alive && setMeasured({ step: name, rect: moved })),
        still ? 50 : 400,
      );
    });
    return () => {
      alive = false;
    };
  }, [step, scrollBy, still, vh, insets.top, insets.bottom]);

  if (!step) return null;
  const target = tourTarget(step.target);
  const text = step.example && target?.example ? step.example : step.text;

  // Fremhævningen er målet med PAD rundt om og målets egen runding.
  const spot = rect && {
    x: rect.x - PAD,
    y: rect.y - PAD,
    width: rect.width + PAD * 2,
    height: rect.height + PAD * 2,
  };
  const radius = spot ? Math.min((target?.radius ?? 0) + PAD, spot.width / 2, spot.height / 2) : 0;
  // Kortet står under målet, hvis der er plads, ellers over det, 16 fra kanten.
  const width = Math.min(380, vw - 32);
  const below = spot ? spot.y + spot.height + GAP + cardHeight < vh - insets.bottom - 16 : true;
  const top = spot
    ? Math.max(insets.top + 16, below ? spot.y + spot.height + GAP : spot.y - GAP - cardHeight)
    : 0;
  const left = rect ? Math.min(Math.max(16, rect.x + rect.width / 2 - width / 2), vw - width - 16) : 16;
  const arrowLeft = rect ? Math.min(Math.max(24, rect.x + rect.width / 2 - left - ARROW / 2), width - 24 - ARROW) : 24;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onDone}>
      {/* Tryk på biblioteket bag gør intet. */}
      <View className="flex-1" accessibilityViewIsModal accessibilityLabel={t('onboarding.tour.label')}>
        <Svg width={vw} height={vh} style={{ position: 'absolute' }}>
          <Path
            d={`M0,0H${vw}V${vh}H0Z${spot ? hole(spot, radius) : ''}`}
            fill={colors.overlay}
            fillRule="evenodd"
          />
        </Svg>
        {spot ? (
          <View
            pointerEvents="none"
            className="absolute border-2 border-base-100"
            style={{
              left: spot.x,
              top: spot.y,
              width: spot.width,
              height: spot.height,
              borderRadius: radius,
              boxShadow: SHADOW[scheme],
            }}
          />
        ) : null}
        {spot ? (
          <View
            onLayout={(event) => setCardHeight(event.nativeEvent.layout.height)}
            className="absolute gap-5 rounded-box bg-base-100 p-5"
            style={{ top, left, width, opacity: cardHeight ? 1 : 0, boxShadow: SHADOW[scheme] }}
          >
            <View
              className="absolute rounded-[3px] bg-base-100"
              style={{
                width: ARROW,
                height: ARROW,
                left: arrowLeft,
                transform: [{ rotate: '45deg' }],
                ...(below ? { top: -ARROW / 2 } : { bottom: -ARROW / 2 }),
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('onboarding.skip')}
              onPress={onDone}
              hitSlop={8}
              className="absolute right-3 top-3 h-10 w-10 items-center justify-center rounded-full active:bg-base-200"
            >
              <Icon name="close" size={20} />
            </Pressable>
            <View accessibilityLiveRegion="polite" className="flex-row items-start gap-4 pr-10">
              <View className="h-11 w-11 items-center justify-center rounded-full bg-primary">
                <Icon name={step.icon} size={20} color={colors.primaryContent} />
              </View>
              <View className="min-w-0 flex-1 gap-1">
                <Text accessibilityRole="header" className="font-sans-bold text-[18px] leading-[24px]">
                  {t(step.title)}
                </Text>
                <Text variant="bodySm" muted>
                  {t(text)}
                </Text>
              </View>
            </View>
            <View className="flex-row items-center gap-2">
              <View
                accessible
                accessibilityLabel={t('onboarding.step', { current: index + 1, total: visible.length })}
                className="mr-auto flex-row gap-1.5"
              >
                {visible.map((item, i) => (
                  <View
                    key={item.target}
                    className={`h-1.5 rounded-full ${i === index ? 'w-5 bg-primary' : 'w-1.5 bg-base-300'}`}
                  />
                ))}
              </View>
              {index > 0 ? <Button variant="ghost" label={t('onboarding.back')} onPress={() => setIndex(index - 1)} /> : null}
              <Button label={t(last ? 'onboarding.done' : 'onboarding.next')} onPress={() => (last ? onDone() : setIndex(index + 1))} />
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
