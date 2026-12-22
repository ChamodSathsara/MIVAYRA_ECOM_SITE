import localFont from "next/font/local";

const display = localFont({ src: "../fonts/bodoni-moda-latin-opsz-normal.woff2", variable: "--font-bodoni", weight: "400 900", display: "swap" });
const sans = localFont({ src: "../fonts/jost-latin-wght-normal.woff2", variable: "--font-jost", weight: "100 900", display: "swap" });
// Only downloaded when a page actually contains Sinhala letters.
const siSans = localFont({ src: "../fonts/noto-sans-sinhala-sinhala-wght-normal.woff2", variable: "--font-si-sans", weight: "100 900", display: "swap", preload: false, adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0D81-0DF4,U+1CF2,U+200C-200D,U+25CC,U+111E1-111F4" }] });
const siSerif = localFont({ src: "../fonts/noto-serif-sinhala-sinhala-wght-normal.woff2", variable: "--font-si-serif", weight: "100 900", display: "swap", preload: false, adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0D81-0DF4,U+1CF2,U+200C-200D,U+25CC,U+111E1-111F4" }] });
export const fontVars = `${display.variable} ${sans.variable} ${siSans.variable} ${siSerif.variable}`;
