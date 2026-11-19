export function enumLabel(value: string) {
  if (value === "PSU") return "PSU";
  return value.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
