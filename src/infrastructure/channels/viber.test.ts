import { ManualViberChannel } from "./viber";

describe("manual Viber channel", () => {
  const channel = new ManualViberChannel();

  it("opens the recipient's chat and keeps the text for copying", () => {
    const delivery = channel.prepare({
      kind: "reminder",
      recipient: { name: "Detelinara", phone: "+381657778899" },
      title: "Potvrdite meč",
      body: "Potvrdite do ponedeljka.",
    });
    expect(delivery).toEqual({
      channel: "viber",
      channelLabel: "Viber",
      url: "viber://chat?number=%2B381657778899",
      text: "Potvrdite do ponedeljka.",
    });
  });

  it("has no chat link without a phone number", () => {
    const delivery = channel.prepare({
      kind: "direct",
      recipient: { name: "Grupa", phone: null },
      title: "",
      body: "Zdravo",
    });
    expect(delivery.url).toBeNull();
  });

  it("opens Viber's share sheet with the group text", () => {
    expect(channel.prepareBroadcast("Kolo 5 je otvoreno.").url).toBe(
      "viber://forward?text=Kolo%205%20je%20otvoreno.",
    );
  });
});
