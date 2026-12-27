import { appMessages, BOOK_ENOUGH_SHARE } from '@storvify/shared';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { LegalSheet } from '../../components/legal-sheet';
import { Alert } from '../../components/ui/alert';
import { BookCard } from '../../components/ui/book-card';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { EmptyState } from '../../components/ui/empty-state';
import { Field } from '../../components/ui/field';
import { Header } from '../../components/ui/header';
import { Loading } from '../../components/ui/loading';
import { Logo } from '../../components/ui/logo';
import { ProgressBar } from '../../components/ui/progress-bar';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { BirthDateField } from '../../components/welcome/birth-date-field';

// Alle komponenter i begge temaer, til at holde dem op mod designsystemet.
// Teksterne er eksisterende danske tekster; skærmen findes kun i development builds.
const da = appMessages.da;

export default function Komponenter() {
  const [email, setEmail] = useState('');
  const [checked, setChecked] = useState(false);
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState(false);
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <ScrollView className="bg-base-100" contentContainerClassName="gap-6 px-4 py-16">
      <Text variant="h1">{da['mobile.dev.components']}</Text>
      <Logo />
      <Text variant="label">{da['books.title']}</Text>
      <Text variant="lead">{da['login.lead']}</Text>
      <Text>{da['login.lead']}</Text>
      <Text variant="bodySm" muted>{da['books.firstConversation']}</Text>
      <Button label={da['login.submit']} onPress={() => {}} />
      <Button variant="soft" icon="google" label={da['login.google']} onPress={() => {}} />
      <Button variant="ghost" label={da['books.delete.cancel']} onPress={() => {}} />
      <Button variant="error" label={da['books.delete.confirm']} onPress={() => {}} />
      <Button label={da['login.submitting']} loading onPress={() => {}} />
      <Field label={da['login.email']} kind="email" value={email} onChangeText={setEmail} placeholder={da['login.emailPlaceholder']} />
      <Field label={da['login.password']} kind="password" value="" onChangeText={() => {}} error={da['login.errorCredentials']} />
      <BirthDateField value={birthDate} onChange={setBirthDate} />
      <Checkbox checked={checked} onChange={setChecked}>
        <Text variant="bodySm">{da['welcome.storyConsent']}</Text>
      </Checkbox>
      <Button variant="soft" label={da['welcome.storyRead']} onPress={() => setSheet(true)} />
      <LegalSheet doc={sheet ? 'storyConsent' : null} onClose={() => setSheet(false)} />
      <Alert message={da['login.errorGeneric']} />
      <Button variant="soft" label="ErrorToast" onPress={() => setToast(true)} />
      {toast ? <ErrorToast message={da['login.errorCredentials']} onClose={() => setToast(false)} /> : null}
      <BookCard title={da['books.title']} subtitle={[da['books.bookAndAudio'], da['library.chapterCount.other'].replace('{count}', '6')]} />
      <EmptyState title={da['books.title']} text={da['books.newHint']} actionLabel={da['books.new']} onAction={() => {}} />
      <Header title={da['story.title']} backLabel={da['flow.back']} />
      <ProgressBar
        percent={42}
        mark={BOOK_ENOUGH_SHARE}
        markLabel={da['answers.mark']}
        accessibilityLabel={da['answers.fillLabel'].replace('{percent}', '42').replace('{mark}', String(BOOK_ENOUGH_SHARE * 100))}
      />
      <View className="h-24"><Loading label={da['library.loading']} /></View>
    </ScrollView>
  );
}
