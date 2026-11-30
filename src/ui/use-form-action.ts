"use client";

import { startTransition, useActionState, type FormEvent } from "react";

/**
 * Like useActionState, but keeps what the user typed when the action reports an error:
 * React resets a form after an `action` prop runs, which would wipe the fields to fix.
 */
export function useFormAction<S>(
  action: (state: Awaited<S>, form: FormData) => Promise<S>,
  initial: S,
) {
  const [state, dispatch, pending] = useActionState<S, FormData>(action, initial as Awaited<S>);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(() => dispatch(form));
  };
  return [state, onSubmit, pending] as const;
}
