export type PluralForm = "one" | "few" | "many";

/** Forms for 1, 2–4 and 5+ (e.g. ["ekipa", "ekipe", "ekipa"]). */
export type Forms = readonly [one: string, few: string, many: string];

export function pluralForm(n: number): PluralForm {
  const lastTwo = Math.abs(n) % 100;
  const last = lastTwo % 10;
  if (last === 1 && lastTwo !== 11) return "one";
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return "few";
  return "many";
}

function plural(n: number, forms: Forms): string {
  const form = pluralForm(n);
  return form === "one" ? forms[0] : form === "few" ? forms[1] : forms[2];
}

export function count(n: number, forms: Forms): string {
  return `${n} ${plural(n, forms)}`;
}

export const NOUN = {
  team: ["ekipa", "ekipe", "ekipa"],
  league: ["liga", "lige", "liga"],
  match: ["meč", "meča", "mečeva"],
  player: ["igrač", "igrača", "igrača"],
  goalkeeper: ["golman", "golmana", "golmana"],
  rating: ["ocena", "ocene", "ocena"],
  captain: ["kapiten", "kapitena", "kapitena"],
  round: ["kolo", "kola", "kola"],
  court: ["teren", "terena", "terena"],
  freeCourt: ["slobodan teren", "slobodna terena", "slobodnih terena"],
  freeSlot: ["slobodan termin", "slobodna termina", "slobodnih termina"],
} as const satisfies Record<string, Forms>;
