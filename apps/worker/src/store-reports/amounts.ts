/** Beløb i øre. net er det, kunden har betalt uden moms, når refusioner er trukket fra. */
export type Amounts = { inclusive: number; exclusive: number; tax: number; net: number };

// Priserne er inkl. 25 % moms, så momsen er en femtedel (som på betalingssiden).
const withoutVat = (ore: number) => ore - Math.round(ore / 5);

export function purchaseAmounts(amount: number): Amounts {
  const exclusive = withoutVat(amount);
  return { inclusive: amount, exclusive, tax: amount - exclusive, net: exclusive };
}

/**
 * left: hvad kunden har betalt inkl. moms efter refusionen. Beløbet uden moms
 * er forskellen på før og efter, så flere skæve refusioner går op med salget.
 */
export function refundAmounts(amount: number, left: number): Amounts {
  const net = withoutVat(left);
  const exclusive = withoutVat(left + amount) - net;
  return { inclusive: amount, exclusive, tax: amount - exclusive, net };
}
