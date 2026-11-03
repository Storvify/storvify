import { PlaceholderPage } from './placeholder-page';

const titles = {
  interview: 'book.interview',
  editor: 'book.editor',
  reader: 'book.reader',
  player: 'book.player',
} as const;

// Pladsholder indtil de enkelte sektioner bygges.
export function BookPage({ section }: { section: keyof typeof titles }) {
  return <PlaceholderPage title={titles[section]} />;
}
