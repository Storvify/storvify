import { appMessages } from '@storvify/shared';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Alert } from '../../components/ui/alert';
import { BookCard } from '../../components/ui/book-card';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Field } from '../../components/ui/field';
import { Loading } from '../../components/ui/loading';
import { Logo } from '../../components/ui/logo';
import { Text } from '../../components/ui/text';

// Alle komponenter i begge temaer, til at holde dem op mod designsystemet.
// Teksterne er eksisterende danske tekster; skærmen findes kun i development builds.
const da = appMessages.da;

export default function Komponenter() {
  const [email, setEmail] = useState('');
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
      <Alert message={da['login.errorGeneric']} />
      <BookCard title={da['books.title']} subtitle={[da['books.bookAndAudio'], da['library.chapterCount.other'].replace('{count}', '6')]} />
      <EmptyState title={da['books.title']} text={da['books.newHint']} actionLabel={da['books.new']} onAction={() => {}} />
      <View className="h-24"><Loading label={da['library.loading']} /></View>
    </ScrollView>
  );
}
