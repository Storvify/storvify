import { escape, FONT, mailDocument, mailFooter, mailHeader, MUTED, PLUM, SAND } from '@storvify/shared';

export interface ReportLine {
  label: string;
  // Gårsdagen og samme dag ugen før, formateret.
  now: string;
  before: string;
}

/** Den daglige rapport til os selv: tallene i en tabel, i samme ramme som de andre mails. */
export function reportMail(
  { subject, date, lines }: { subject: string; date: string; lines: ReportLine[] },
): { subject: string; text: string; html: string } {
  const cell = (value: string, style: string, align = 'right') =>
    `<td align="${align}" style="padding:12px 0 12px ${align === 'right' ? 16 : 0}px;${style}">${escape(value)}</td>`;
  const head = `font:13px ${FONT};color:${MUTED}`;
  const rows = lines
    .map(({ label, now, before }) => {
      const border = `border-top:1px solid ${SAND};`;
      return `<tr>${cell(label, `${border}font:15px ${FONT};color:${PLUM}`, 'left')}${cell(now, `${border}font:700 15px ${FONT};color:${PLUM};white-space:nowrap`)}${cell(before, `${border}font:15px ${FONT};color:${MUTED};white-space:nowrap`)}</tr>`;
    })
    .join('');

  const html = mailDocument({
    locale: 'da',
    title: escape(subject),
    rows: `${mailHeader({ kicker: 'Daglig rapport', title: 'Storvify i går', lead: escape(date) })}
  <tr><td class="sv-px" style="padding:20px 40px 28px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cell('', head, 'left')}${cell('I går', head)}${cell('Ugen før', head)}</tr>${rows}</table>
  </td></tr>
  ${mailFooter('da', 'Du får denne mail, fordi du modtager den daglige rapport.')}`,
  });
  const text = [
    `Storvify i går, ${date}. I parentes: samme dag ugen før.`,
    '',
    ...lines.map(({ label, now, before }) => `${label}: ${now} (${before})`),
  ].join('\n');
  return { subject, text, html };
}
