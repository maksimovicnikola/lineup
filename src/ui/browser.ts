/** Browser side effects, kept in one module so components can be tested without a real window. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function openUrl(url: string) {
  window.location.assign(url);
}
