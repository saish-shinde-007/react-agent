interface FxResponse {
  amount: number;
  base: string;
  date: string;
  rates: Record<string, number>;
}

export async function currencyConvert(amount: number, from: string, to: string): Promise<string> {
  const fromCode = from.toUpperCase();
  const toCode = to.toUpperCase();
  const url =
    `https://api.frankfurter.app/latest?amount=${amount}&from=${fromCode}&to=${toCode}`;
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Frankfurter API error: ${resp.status} ${resp.statusText}`);
  const data = (await resp.json()) as FxResponse;
  const rate = data.rates?.[toCode];
  if (rate === undefined) {
    throw new Error(`No rate returned for ${toCode}. Check the currency code.`);
  }
  return `${amount} ${fromCode} = ${rate} ${toCode} (rate date: ${data.date})`;
}
