/** A smooth line through the points that never goes above or below them, so it shows no value that was not there. */
export function smooth(p: [x: number, y: number][]): string {
  const n = p.length;
  if (n < 2) return "";
  const slope = p.slice(1).map(([x, y], i) => (y - p[i][1]) / (x - p[i][0] || 1));
  const lean = p.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    const [a, b] = [slope[i - 1], slope[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  const at = (x: number, y: number) => `${x.toFixed(1)},${y.toFixed(1)}`;
  return p.slice(1).reduce((d, [x, y], i) => {
    const [px, py] = p[i];
    const third = (x - px) / 3;
    return `${d}C${at(px + third, py + lean[i] * third)} ${at(x - third, y - lean[i + 1] * third)} ${at(x, y)}`;
  }, `M${at(...p[0])}`);
}
