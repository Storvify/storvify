import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { latestBirthDate } from '@storvify/shared';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { Text } from '../ui/text';

// Fødselsdagen med telefonens eget datovælger: hjulet under feltet på iOS,
// kalenderdialogen på Android. Feltet er tomt, til brugeren har åbnet vælgeren.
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
  const [open, setOpen] = useState(false);
  const date = value ? fromIso(value) : START;
  const latest = fromIso(latestBirthDate());

  function pick(event: DateTimePickerEvent, picked?: Date) {
    if (event.type === 'set' && picked) onChange(toIso(picked));
  }

  function press() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: date, mode: 'date', minimumDate: EARLIEST, maximumDate: latest, onChange: pick });
      return;
    }
    // Det, hjulet viser, når det åbner, er valgt, så feltet og hjulet er enige.
    if (!value) onChange(toIso(START));
    setOpen(!open);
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
        className={`min-h-12 justify-center rounded-input border bg-base-100 px-3 ${open ? 'border-2 border-base-content' : 'border-field'}`}
      >
        <Text className={`text-[17px] ${value ? '' : 'opacity-60'}`}>{shown}</Text>
      </Pressable>
      {open ? (
        <DateTimePicker
          value={date}
          mode="date"
          display="spinner"
          locale={locale === 'da' ? 'da-DK' : 'en-GB'}
          minimumDate={EARLIEST}
          maximumDate={latest}
          themeVariant={scheme}
          textColor={colors.baseContent}
          onChange={pick}
        />
      ) : null}
    </View>
  );
}
