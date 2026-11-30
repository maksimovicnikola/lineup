import { nameKey } from "../text/name-key";

export const MAX_COURTS = 12;

/** Court names in court order, trimmed and without empty ones. */
export function validateCourtNames(
  names: readonly string[],
): { ok: true; value: string[] } | { ok: false; error: string } {
  const value = names.map((name) => name.trim()).filter(Boolean);
  if (value.length === 0) return { ok: false, error: "Dodajte bar jedan teren." };
  if (value.length > MAX_COURTS) {
    return { ok: false, error: `Balon može imati najviše ${MAX_COURTS} terena.` };
  }
  if (new Set(value.map(nameKey)).size !== value.length) {
    return { ok: false, error: "Tereni moraju imati različite nazive." };
  }
  return { ok: true, value };
}
