export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

export type Delivery = { url: string | null; text: string; channelLabel: string };

/** What a form action reports: an error to show, or that it is done with a message. */
export type FormState = { error: string | null; done?: boolean; message?: string };

export const INITIAL_FORM_STATE: FormState = { error: null };
