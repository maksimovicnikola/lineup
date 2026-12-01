"use client";

import { useState, type ReactNode } from "react";
import { renderGroupMessage } from "@/domain/messaging/messages";
import type { VenueSettings } from "@/domain/venue/venue-settings";
import { INITIAL_FORM_STATE } from "@/ui/action-result";
import { Button } from "@/ui/Button";
import { FormError, PageHeader, TextAreaField, TextField } from "@/ui/primitives";
import { useFormAction } from "@/ui/use-form-action";
import { saveSettingsAction } from "../_actions/venue";
import { CourtFields, SlotFields, WeekdaySelect } from "../_components/SettingsFields";

function Section({ title, help, children }: { title: string; help: string; children: ReactNode }) {
  return (
    <section className="lu-card">
      <div>
        <h2 className="lu-section-title">{title}</h2>
        <p className="lu-muted">{help}</p>
      </div>
      {children}
    </section>
  );
}

export function SettingsForm({
  venueName,
  courts,
  settings,
  channelLabel,
}: {
  venueName: string;
  courts: string[];
  settings: VenueSettings;
  channelLabel: string;
}) {
  const [state, onSubmit, pending] = useFormAction(saveSettingsAction, INITIAL_FORM_STATE);
  const [template, setTemplate] = useState(settings.groupMessageTemplate);
  const preview = renderGroupMessage(template, {
    roundNumber: 5,
    leagueName: "Liga A",
    deadline: { date: "2026-12-07", time: settings.confirmTime },
    link: "https://lineup.rs/k/…",
  });

  return (
    <form onSubmit={onSubmit} className="lu-stack lu-stack--lg">
      <PageHeader
        eyebrow={venueName}
        title="Podešavanja"
        actions={
          <>
            {state.done && (
              <span role="status" className="lu-toast">
                {state.message}
              </span>
            )}
            <Button type="submit" variant="primary" disabled={pending}>
              Sačuvaj izmene
            </Button>
          </>
        }
      />
      <FormError error={state.error} />
      <Section title="Tereni" help="Redosled je broj terena u rasporedu.">
        <CourtFields initial={courts} />
      </Section>
      <Section title="Termini" help="Kada se igraju ligaški mečevi.">
        <SlotFields
          weekdays={settings.weekdays}
          firstTime={settings.firstTime}
          lastTime={settings.lastTime}
          matchMinutes={settings.matchMinutes}
        />
      </Section>
      <Section title="Rokovi" help="Pravila koja aplikacija sama primenjuje.">
        <div className="lu-form-grid">
          <WeekdaySelect
            label="Zaključavanje dostupnosti"
            name="lockWeekday"
            value={settings.lockWeekday}
          />
          <TextField
            label="u"
            name="lockTime"
            type="time"
            defaultValue={settings.lockTime}
            help="Nedelju dana pre kola. Posle toga algoritam pravi kolo."
            required
          />
          <WeekdaySelect
            label="Rok za potvrdu meča"
            name="confirmWeekday"
            value={settings.confirmWeekday}
          />
          <TextField
            label="u"
            name="confirmTime"
            type="time"
            defaultValue={settings.confirmTime}
            help="U nedelji kola, pre prvog meča."
            required
          />
          <TextField
            label="Podsetnik ako nema potvrde (sati pre roka)"
            name="reminderHours"
            type="number"
            min={1}
            max={72}
            defaultValue={settings.reminderHoursBeforeDeadline}
            help={`Pojavljuje se na Pregledu sa dugmetom za ${channelLabel}.`}
            required
          />
          <TextField
            label="Drugi rok (sati posle roka za potvrdu)"
            name="escalationHours"
            type="number"
            min={1}
            max={72}
            defaultValue={settings.escalationHours}
            help="Meč koji ni tada nije potvrđen dolazi vama na odluku."
            required
          />
          <TextField
            label="Otkazivanje bez troška (sati pre meča)"
            name="freeCancellationHours"
            type="number"
            min={0}
            max={168}
            defaultValue={settings.freeCancellationHours}
            help="Kasnije otkazivanje zadržava depozit ekipe."
            required
          />
        </div>
      </Section>
      <Section
        title={`Poruka za ${channelLabel} grupu`}
        help="Tekst koji kopirate kada pošaljete novo kolo."
      >
        <TextAreaField
          label="Šablon poruke"
          name="groupMessageTemplate"
          value={template}
          onChange={(event) => setTemplate(event.target.value)}
          help="{kolo}, {liga}, {rok} i {link} se popunjavaju sami."
          required
        />
        <div className="lu-card lu-card--muted">
          <p className="lu-eyebrow">Primer</p>
          <p>{preview}</p>
        </div>
      </Section>
    </form>
  );
}
