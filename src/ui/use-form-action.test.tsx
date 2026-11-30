// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useFormAction } from "./use-form-action";

type State = { error: string | null };

function Form({ action }: { action: (state: State, form: FormData) => Promise<State> }) {
  const [state, onSubmit] = useFormAction(action, { error: null });
  return (
    <form onSubmit={onSubmit}>
      <label>
        Ime
        <input name="name" />
      </label>
      {state.error && <p role="alert">{state.error}</p>}
      <button type="submit">Pošalji</button>
    </form>
  );
}

describe("useFormAction", () => {
  it("sends the form data and keeps the typed values when the action fails", async () => {
    const action = vi.fn(async (_: State, form: FormData) => ({
      error: `Neispravno: ${String(form.get("name"))}`,
    }));
    render(<Form action={action} />);

    await userEvent.type(screen.getByLabelText("Ime"), "Marko");
    await userEvent.click(screen.getByRole("button", { name: "Pošalji" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Neispravno: Marko");
    expect(screen.getByLabelText("Ime")).toHaveValue("Marko");
  });
});
