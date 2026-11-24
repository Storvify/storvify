// Ord-for-ord-forskel mellem et afsnit før og efter et ønske, så det ændrede
// kan markeres i teksten, og kun de gamle ord vises under "Før:".

export interface DiffPiece {
  text: string;
  changed: boolean;
}

type Op = { kind: 'same' | 'add' | 'del'; text: string };

// Ord, tal og tegn hver for sig, så "87." → "57." kun markerer tallet.
const TOKEN = /\s+|[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu;

export function wordDiff(before: string, after: string): { pieces: DiffPiece[]; removed: string[] } {
  const ops = diffTokens(before.match(TOKEN) ?? [], after.match(TOKEN) ?? []);
  const pieces: DiffPiece[] = [];
  const removed: string[] = [];
  let i = 0;
  while (i < ops.length) {
    if (!isChange(ops, i)) {
      let text = '';
      while (i < ops.length && !isChange(ops, i)) text += ops[i++]!.text;
      pieces.push({ text, changed: false });
      continue;
    }
    let added = '';
    let gone = '';
    while (i < ops.length && isChange(ops, i)) {
      const op = ops[i++]!;
      if (op.kind !== 'del') added += op.text;
      if (op.kind !== 'add') gone += op.text;
    }
    if (added) pieces.push({ text: added, changed: true });
    if (gone.trim()) removed.push(gone.trim());
  }
  return { pieces, removed };
}

// Et mellemrum mellem to ændringer hører med til ændringen, så "to nye ord"
// bliver én markering og ikke to.
function isChange(ops: Op[], i: number): boolean {
  const op = ops[i]!;
  if (op.kind !== 'same') return true;
  if (op.text.trim()) return false;
  return ops[i - 1]?.kind !== undefined && ops[i - 1]!.kind !== 'same' && ops[i + 1]?.kind !== undefined && ops[i + 1]!.kind !== 'same';
}

// Længste fælles delfølge; et afsnit er få hundrede tegn, så tabellen er lille.
function diffTokens(a: string[], b: string[]): Op[] {
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let x = a.length - 1; x >= 0; x--) {
    for (let y = b.length - 1; y >= 0; y--) {
      lcs[x]![y] = a[x] === b[y] ? lcs[x + 1]![y + 1]! + 1 : Math.max(lcs[x + 1]![y]!, lcs[x]![y + 1]!);
    }
  }
  const ops: Op[] = [];
  let x = 0;
  let y = 0;
  while (x < a.length || y < b.length) {
    if (x < a.length && y < b.length && a[x] === b[y]) {
      ops.push({ kind: 'same', text: a[x++]! });
      y++;
    } else if (y < b.length && (x === a.length || lcs[x]![y + 1]! >= lcs[x + 1]![y]!)) {
      ops.push({ kind: 'add', text: b[y++]! });
    } else {
      ops.push({ kind: 'del', text: a[x++]! });
    }
  }
  return ops;
}
