import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { latestBirthDate } from '@storvify/shared';
import { useState } from 'react';
import { Keyboard, Platform, Pressable, View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { Button } from '../ui/button';
import { Sheet } from '../ui/sheet';
import { Text } from '../ui/text';

// Fødselsdagen med telefonens eget datovælger: hjulet i et ark på iOS,
// kalenderdialogen på Android. Datoen vælges først med knappen i arket, så et
// lukket ark ikke ændrer noget.
// Hjulet starter i 1960, fordi de fleste fortællere er 60+. Den seneste dato er
// den, der giver MIN_AGE år, så en for ung bruger ikke kan vælges.
const START = new Date(1960, 0, 1);
const EARLIEST = new Date(1900, 0, 1);

// Datoen som ISO-dato i telefonens egen tidszone (toISOString ville bruge UTC
// og kunne give dagen før).
const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const fromIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export function BirthDateField({ value, onChange }: { value: string | null; onChange: (iso: string) => void }) {
  const { t, locale } = useI18n();
  const { scheme, colors } = useTheme();
  // Datoen på hjulet, mens arket er åbent; null, når det er lukket.
  const [draft, setDraft] = useState<Date | null>(null);
  const date = value ? fromIso(value) : START;
  const latest = fromIso(latestBirthDate());

  function press() {
    Keyboard.dismiss();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: date,
        mode: 'date',
        minimumDate: EARLIEST,
        maximumDate: latest,
        onChange: (event: DateTimePickerEvent, picked?: Date) => {
          if (event.type === 'set' && picked) onChange(toIso(picked));
        },
      });
      return;
    }
    setDraft(date);
  }

  const shown = value
    ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
    : t('mobile.welcome.chooseDate');

  return (
    <View className="gap-2">
      <Text variant="body" className="font-sans-bold">{t('welcome.birthDate')}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('welcome.birthDate')} ${shown}`}
        onPress={press}
        className={`min-h-12 justify-center rounded-input border bg-base-100 px-3 ${draft ? 'border-2 border-base-content' : 'border-field'}`}
      >
        <Text className={`text-[17px] ${value ? '' : 'opacity-60'}`}>{shown}</Text>
      </Pressable>
      {draft ? (
        <Sheet
          onClose={() => setDraft(null)}
          header={<Text variant="h3" accessibilityRole="header">{t('welcome.birthDate')}</Text>}
        >
          {(close) => (
            <View className="gap-4 px-6 pb-4 pt-2">
              <DateTimePicker
                value={draft}
                mode="date"
                display="spinner"
                locale={locale === 'da' ? 'da-DK' : 'en-GB'}
                minimumDate={EARLIEST}
                maximumDate={latest}
                themeVariant={scheme}
                textColor={colors.baseContent}
                onChange={(_event, picked) => picked && setDraft(picked)}
                style={{ alignSelf: 'center' }}
              />
              <Button
                label={t('mobile.welcome.chooseDate')}
                onPress={() => {
                  onChange(toIso(draft));
                  close();
                }}
              />
            </View>
          )}
        </Sheet>
      ) : null}
    </View>
  );
}
