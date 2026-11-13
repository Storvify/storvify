// Når man åbner et gavekort fra en ordre under Ordrer og gaver, følger ordrens
// id med i navigationens state. Gavens side bruger det til tilbage-linket, og
// headeren til ikke at markere Gaver. Det følger med historikken (også ved
// genindlæsning), men ikke et link, der åbnes et andet sted fra.
export type OrderOrigin = { fromOrder: string };

export function orderOrigin(state: unknown): string | undefined {
  return (state as Partial<OrderOrigin> | null)?.fromOrder;
}
