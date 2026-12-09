const NUMERALS: [number, string][] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
]

/** 2026 → "MMXXVI". Zero has no numeral, so it returns "N" (nulla), as medieval scribes wrote it. */
export function toRoman(n: number): string {
  let rest = Math.floor(n)
  if (rest <= 0) return 'N'
  let out = ''
  for (const [value, glyph] of NUMERALS) {
    while (rest >= value) {
      out += glyph
      rest -= value
    }
  }
  return out
}
