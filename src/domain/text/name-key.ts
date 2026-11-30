/** Case-insensitive key for names people type, to find duplicates. */
export function nameKey(name: string): string {
  return name.trim().toLocaleLowerCase("sr-Latn");
}
