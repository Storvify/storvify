import { useParams } from 'react-router';

const titles = {
  interview: 'Interview',
  editor: 'Editor',
  reader: 'Læser',
  player: 'Afspiller',
} as const;

// Pladsholder indtil de enkelte sektioner bygges.
export function BookPage({ section }: { section: keyof typeof titles }) {
  const { id } = useParams();
  return (
    <section>
      <h1 className="text-2xl font-semibold">{titles[section]}</h1>
      <p className="mt-2 text-stone-500">Bog {id}</p>
    </section>
  );
}
