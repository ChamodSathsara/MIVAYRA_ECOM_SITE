export type SizeRow = { size: string; bustMin: number; bustMax: number; waistMin: number; waistMax: number; hipMin: number; hipMax: number };
export type Measurements = { bust?: number; waist?: number; hip?: number };
export type SizeResult = { size: string; alternative: string | null; exact: boolean; perPart: { part: keyof Measurements; size: string }[] } | null;

/**
 * Finds the first size that covers each measurement, then recommends the largest of them,
 * because a size that is too small at any one point will not be comfortable.
 */
export function recommendSize(rows: SizeRow[], m: Measurements): SizeResult {
  const parts = (["bust", "waist", "hip"] as const).filter((p) => m[p]);
  if (!rows.length || !parts.length) return null;
  const idx = parts.map((p) => {
    const v = m[p]!;
    const i = rows.findIndex((r) => v <= Number(r[`${p}Max`]));
    return { part: p, i: i === -1 ? rows.length : i };
  });
  if (idx.some((x) => x.i >= rows.length)) return null; // larger than the chart covers
  if (idx.every((x) => m[x.part]! < Number(rows[0][`${x.part}Min`]) * 0.93)) return null; // well below the chart
  const top = Math.max(...idx.map((x) => x.i));
  const low = Math.min(...idx.map((x) => x.i));
  return {
    size: rows[top].size,
    alternative: low < top ? rows[top - 1].size : null,
    exact: low === top,
    perPart: idx.map((x) => ({ part: x.part, size: rows[x.i].size })),
  };
}
