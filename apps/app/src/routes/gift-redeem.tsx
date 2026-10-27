import { GiftCodeSchema } from '@storvify/shared';
import { useParams } from 'react-router';

export function GiftRedeem() {
  const { code } = useParams();
  const parsed = GiftCodeSchema.safeParse(code);

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      {parsed.success ? (
        <>
          <h1 className="text-2xl font-semibold">Du har fået en gave</h1>
          <p className="mt-2 text-stone-600">Gavekode: {parsed.data}</p>
        </>
      ) : (
        <h1 className="text-2xl font-semibold">Ugyldig gavekode</h1>
      )}
    </main>
  );
}
