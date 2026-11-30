import { numberOr, signupInput, text, texts, weekdays } from "./form";

function formOf(entries: [string, string][]) {
  const form = new FormData();
  for (const [name, value] of entries) form.append(name, value);
  return form;
}

describe("form fields", () => {
  it("reads text fields and treats files or missing fields as empty", () => {
    const form = formOf([
      ["name", "Liga A"],
      ["court", "Teren 1"],
      ["court", "Teren 2"],
    ]);
    form.append("file", new Blob(["x"]));
    expect(text(form, "name")).toBe("Liga A");
    expect(text(form, "missing")).toBe("");
    expect(text(form, "file")).toBe("");
    expect(texts(form, "court")).toEqual(["Teren 1", "Teren 2"]);
  });

  it("falls back when a number field is empty or not a number", () => {
    const form = formOf([
      ["hours", "12"],
      ["empty", " "],
      ["word", "dvanaest"],
    ]);
    expect(numberOr(form, "hours", 24)).toBe(12);
    expect(numberOr(form, "empty", 24)).toBe(24);
    expect(numberOr(form, "word", 24)).toBe(24);
  });

  it("keeps only real weekdays", () => {
    const form = formOf([
      ["weekday", "2"],
      ["weekday", "9"],
      ["weekday", "x"],
      ["weekday", "7"],
    ]);
    expect(weekdays(form)).toEqual([2, 7]);
  });

  it("reads the free player signup form", () => {
    const form = formOf([
      ["name", "Marko"],
      ["phone", "064 111 2233"],
      ["position", "goalkeeper"],
      ["weekday", "3"],
      ["consent", "on"],
    ]);
    expect(signupInput(form)).toEqual({
      name: "Marko",
      phone: "064 111 2233",
      position: "goalkeeper",
      weekdays: [3],
      consent: true,
    });
    expect(signupInput(new FormData()).consent).toBe(false);
  });
});
