/** Round tick values, highest first, that cover every value and always include zero. */
export function axisTicks(values: readonly number[]): number[] {
  const top = Math.max(0, ...values);
  const bottom = Math.min(0, ...values);
  if (top === bottom) return [0];

  const rough = (top - bottom) / 5;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = power * [1, 2, 2.5, 5, 10].find((n) => n * power >= rough)!;

  const ticks: number[] = [];
  for (let i = Math.ceil(top / step); i >= Math.floor(bottom / step); i--) ticks.push(i * step);
  return ticks;
}
