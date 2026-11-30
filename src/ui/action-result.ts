export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

export type Delivery = { url: string | null; text: string; channelLabel: string };
