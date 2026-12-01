import type { Validation } from "@/domain/players/free-player";

export type RegistrationInput = {
  venueName: string;
  city: string;
  email: string;
  password: string;
};

export const MIN_PASSWORD_LENGTH = 8;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CYRILLIC: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  ђ: "dj",
  е: "e",
  ж: "z",
  з: "z",
  и: "i",
  ј: "j",
  к: "k",
  л: "l",
  љ: "lj",
  м: "m",
  н: "n",
  њ: "nj",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  ћ: "c",
  у: "u",
  ф: "f",
  х: "h",
  ц: "c",
  ч: "c",
  џ: "dz",
  ш: "s",
  đ: "dj",
};

/** Slugs live in public links; the database allows 3 to 64 characters a-z, 0-9 and "-". */
const SLUG_MAX = 60;

const clean = (value: string) => value.trim().replace(/\s+/g, " ");

export function validateRegistration(
  input: RegistrationInput,
): Validation<RegistrationInput, keyof RegistrationInput> {
  const venueName = clean(input.venueName);
  const city = clean(input.city);
  const email = input.email.trim().toLowerCase();
  const errors: Partial<Record<keyof RegistrationInput, string>> = {};
  if (venueName.length < 2 || venueName.length > 80) {
    errors.venueName = "Upišite naziv balona, od 2 do 80 znakova.";
  }
  if (city.length < 2 || city.length > 60) errors.city = "Upišite grad.";
  if (!EMAIL.test(email)) errors.email = "Upišite e-poštu, npr. menadzer@balon.rs.";
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Lozinka mora imati bar ${MIN_PASSWORD_LENGTH} znakova.`;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { venueName, city, email, password: input.password } };
}

/** "Balon Liman" and "Балон Лиман" both become "balon-liman". */
export function venueSlug(name: string): string {
  const latin = [...name.toLowerCase()].map((char) => CYRILLIC[char] ?? char).join("");
  const slug = latin
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, SLUG_MAX)
    .replace(/^-+|-+$/g, "");
  return slug.length >= 3 ? slug : `balon-${slug}`.replace(/-+$/, "");
}

/** The slug and then numbered variants, for when another venue already has the name. */
export function slugCandidates(name: string, count = 20): string[] {
  const slug = venueSlug(name);
  return [slug, ...Array.from({ length: count - 1 }, (_, index) => `${slug}-${index + 2}`)];
}
