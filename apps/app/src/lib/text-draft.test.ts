import { beforeEach, expect, it } from 'vitest';
import { deleteTopicTextDrafts, loadTextDraft, saveTextDraft } from './text-draft';

// Et localStorage i hukommelsen, så kladderne kan testes uden en browser.
// Object.keys(localStorage) giver nøglerne som i en browser.
beforeEach(() => {
  const store = new Map<string, string>();
  const api = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  };
  globalThis.localStorage = new Proxy(api, {
    ownKeys: () => [...store.keys()],
    getOwnPropertyDescriptor: (_, key) =>
      store.has(String(key)) ? { enumerable: true, configurable: true, value: store.get(String(key)) } : undefined,
  }) as unknown as Storage;
});

const topic = { userId: 'u1', bookId: 'b1', topicKey: 'childhood' };

// #114: teksten i skrivefeltet fulgte med til næste spørgsmål i samme emne.
it('en kladde hører til sit spørgsmål og følger ikke med til det næste', () => {
  saveTextDraft({ ...topic, question: 'main-0' }, 'Vi boede i Ribe.');

  expect(loadTextDraft({ ...topic, question: 'main-1' })).toBe('');
  expect(loadTextDraft({ ...topic, question: 'main-0' })).toBe('Vi boede i Ribe.');

  deleteTopicTextDrafts(topic);
  expect(loadTextDraft({ ...topic, question: 'main-0' })).toBe('');
});
