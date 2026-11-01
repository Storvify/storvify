import { useI18n } from '../i18n/i18n';

type Props = { columns: [string, string]; rows: [string, string][] };

// Tallene bag en graf, til skærmlæsere og til når man vil se de præcise værdier.
export function DataTable({ columns, rows }: Props) {
  const { t } = useI18n();
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200">
        {t('chart.showTable')}
      </summary>
      <table className="mt-3 w-full max-w-sm tabular-nums">
        <thead>
          <tr className="text-left text-stone-500 dark:text-stone-400">
            <th className="py-1 font-normal">{columns[0]}</th>
            <th className="py-1 text-right font-normal">{columns[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label} className="border-t border-stone-100 dark:border-stone-800">
              <td className="py-1">{label}</td>
              <td className="py-1 text-right">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
