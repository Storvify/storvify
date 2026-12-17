// Hvilke kapitler der står som godkendt i gennemlæsningen. Er teksten låst, er
// bogen godkendt, og så er alle kapitler det, uanset hvad enheden husker.
// Ellers er det kapitlerne, der er godkendt på enheden (read).
export function approvedChapters(indexes: number[], locked: boolean, read: number[]): Set<number> {
  return new Set(locked ? indexes : indexes.filter((index) => read.includes(index)));
}
