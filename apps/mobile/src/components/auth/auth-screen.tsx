import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Logo } from '../ui/logo';

// Rammen om login, opret konto og glemt adgangskode: logoet øverst, og
// tastaturet skubber formularen op i stedet for at dække den.
export function AuthScreen({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView contentContainerClassName="flex-grow justify-center gap-6 px-4 py-16" keyboardShouldPersistTaps="handled">
        <Logo />
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
