export const pickableLicenses = [
  "CC0",
  "CC BY 3.0",
  "CC BY 4.0",
  "CC BY-SA 3.0",
  "CC BY-SA 4.0",
] as const;
export function attributionFor(
  license: (typeof pickableLicenses)[number],
  image: string,
  creator: string,
) {
  return license === "CC0"
    ? "None"
    : '"' + image.replace(/\.[^.]+$/, "") + '" by ' + creator + ", " + license;
}
