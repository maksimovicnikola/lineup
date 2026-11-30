/** Serbian mobile number in E.164 form, e.g. +381641234567. */
export type PhoneNumber = string;

const MOBILE = /^6\d{7,8}$/;

export function normalizePhone(input: string): PhoneNumber | null {
  const compact = input.replace(/[\s/().-]/g, "");
  if (!/^\+?\d+$/.test(compact)) return null;
  let national: string;
  if (compact.startsWith("+381")) national = compact.slice(4);
  else if (compact.startsWith("00381")) national = compact.slice(5);
  else if (compact.startsWith("0")) national = compact.slice(1);
  else return null;
  return MOBILE.test(national) ? `+381${national}` : null;
}

/** "064 123 4567" */
export function formatPhone(phone: PhoneNumber): string {
  const national = `0${phone.replace(/^\+381/, "")}`;
  return `${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`;
}

export function lastDigits(phone: PhoneNumber, count: number): string {
  return phone.slice(-count);
}
