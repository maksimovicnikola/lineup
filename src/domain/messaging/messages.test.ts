import {
  availabilityReminderMessage,
  formatDeadline,
  newSlotProposalMessage,
  playerRequestMessage,
  reminderMessage,
  renderGroupMessage,
} from "./messages";

describe("neutral messages", () => {
  it("renders the group announcement template", () => {
    const text = renderGroupMessage("Kolo {kolo} ({liga}) do {rok}. {link}", {
      roundNumber: 5,
      leagueName: "Liga A",
      deadline: { date: "2026-12-07", time: "20:00" },
      link: "https://lineup.rs",
    });
    expect(text).toBe("Kolo 5 (Liga A) do ponedeljka, 7. dec u 20:00. https://lineup.rs");
  });

  it("formats deadlines with day and hour", () => {
    expect(formatDeadline({ date: "2026-12-09", time: "18:00" })).toBe("srede, 9. dec u 18:00");
  });

  it("builds a reminder for a captain who has not confirmed", () => {
    const message = reminderMessage({
      recipient: { name: "Nikola P.", phone: "+381657778899" },
      teamName: "Detelinara",
      opponentName: "Telep FC",
      slot: { date: "2026-12-08", time: "21:00", courtName: "Teren 2" },
      deadline: { date: "2026-12-07", time: "20:00" },
      link: "https://lineup.rs/k/abc",
    });
    expect(message).toEqual({
      kind: "reminder",
      recipient: { name: "Nikola P.", phone: "+381657778899" },
      title: "Potvrdite meč",
      body:
        "Detelinara – Telep FC, Utorak, 8. dec u 21:00, Teren 2. " +
        "Potvrdite do ponedeljka, 7. dec u 20:00: https://lineup.rs/k/abc",
      link: "https://lineup.rs/k/abc",
    });
  });

  it("asks for an answer as soon as possible once the deadline has passed", () => {
    const message = reminderMessage({
      recipient: { name: "Nikola P.", phone: "+381657778899" },
      teamName: "Detelinara",
      opponentName: "Telep FC",
      slot: { date: "2026-12-08", time: "21:00", courtName: "Teren 2" },
      deadline: null,
      link: "https://lineup.rs/k/abc",
    });
    expect(message.body).toBe(
      "Detelinara – Telep FC, Utorak, 8. dec u 21:00, Teren 2. " +
        "Rok za potvrdu je prošao, potvrdite što pre: https://lineup.rs/k/abc",
    );
  });

  it("reminds a captain to enter availability before the lock", () => {
    const message = availabilityReminderMessage({
      recipient: { name: "Nikola P.", phone: "+381657778899" },
      teamName: "Detelinara",
      lock: { date: "2026-11-30", time: "00:00" },
      link: "https://lineup.rs/k/abc",
    });
    expect(message).toMatchObject({ kind: "availability_reminder", title: "Unesite dostupnost" });
    expect(message.body).toBe(
      "Detelinara: označite kada možete da igrate, do ponedeljka, 30. nov u 00:00. " +
        "Bez toga ekipa ne dobija termin: https://lineup.rs/k/abc",
    );
  });

  it("builds the message the manager forwards to the other captain about a new slot", () => {
    const message = newSlotProposalMessage({
      recipient: { name: "Rotkvarija", phone: "+381648789090" },
      proposerName: "Salajka",
      slot: { date: "2026-12-10", time: "22:00", courtName: "Teren 3" },
      link: "https://lineup.rs/k/xyz",
    });
    expect(message.body).toBe(
      "Salajka predlaže novi termin: Četvrtak, 10. dec u 22:00, Teren 3. " +
        "Potvrdite ili odbijte preko linka: https://lineup.rs/k/xyz",
    );
  });

  it("builds the message a captain sends to a free player", () => {
    const message = playerRequestMessage({
      recipient: { name: "Marko J.", phone: "+381641111111" },
      teamName: "Detelinara",
      opponentName: "Telep FC",
      slot: { date: "2026-12-08", time: "21:00", courtName: "Teren 2" },
      position: "goalkeeper",
    });
    expect(message.body).toBe(
      "Zdravo, Marko J.! Ekipi Detelinara fali golman za meč protiv ekipe Telep FC, " +
        "Utorak, 8. dec u 21:00, Teren 2. Da li možete?",
    );
  });
});
