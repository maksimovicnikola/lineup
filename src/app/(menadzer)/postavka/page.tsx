import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSetupState, SETUP_STEP_LABEL, SETUP_STEPS, type SetupStep } from "@/application/setup";
import { today } from "@/application/rounds";
import { count, NOUN } from "@/domain/text/plural";
import { addDays, formatDateShort, isoWeekday, mondayOf } from "@/domain/time/calendar";
import { requireManager } from "@/server/deps";
import { ButtonLink } from "@/ui/Button";
import { FormDialog } from "@/ui/FormDialog";
import { ActionButton } from "@/ui/ActionButton";
import { List, ListItem, PageHeader, SelectField, TextField } from "@/ui/primitives";
import {
  addTeamAction,
  completeSetupAction,
  createLeagueAction,
  setupBasicsAction,
  setupCourtsAction,
  setupSlotsAction,
} from "../actions";
import { CourtFields, SlotFields } from "../SettingsFields";
import { TeamImport } from "../TeamImport";
import { StepForm } from "./StepForm";

export const metadata: Metadata = { title: "Postavka balona · LineUp" };

const href = (step: SetupStep) => `/postavka?korak=${step}`;
const back = (step: SetupStep) => ({ href: href(step), label: `Nazad: ${SETUP_STEP_LABEL[step]}` });

function Steps({ current, reached }: { current: SetupStep; reached: number }) {
  return (
    <ol className="lu-steps" aria-label="Koraci postavke">
      {SETUP_STEPS.map((step, index) => {
        const done = index < reached && step !== current;
        const state = step === current ? "lu-step--current" : done ? "lu-step--done" : "";
        const content = (
          <>
            <span className="lu-step__mark" aria-hidden>
              {done ? <Check size={16} /> : index + 1}
            </span>
            {SETUP_STEP_LABEL[step]}
          </>
        );
        return (
          <li key={step} className={state}>
            {index <= reached ? (
              <Link href={href(step)} aria-current={step === current ? "step" : undefined}>
                {content}
              </Link>
            ) : (
              <span>{content}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

async function Setup({ searchParams }: { searchParams: PageProps<"/postavka">["searchParams"] }) {
  const params = await searchParams;
  const { deps, venueId } = await requireManager();
  const state = await getSetupState(deps, venueId);
  if (state.completed) redirect("/pregled");

  const reached = SETUP_STEPS.indexOf(state.step);
  const requested = SETUP_STEPS.find((step) => step === params.korak);
  const current = requested && SETUP_STEPS.indexOf(requested) <= reached ? requested : state.step;
  const index = SETUP_STEPS.indexOf(current);
  const { venue, courts, leagues, teams } = state;
  const date = today(deps);
  const nextMonday = isoWeekday(date) === 1 ? date : addDays(mondayOf(date), 7);

  let body;
  switch (current) {
    case "basics":
      body = (
        <StepForm action={setupBasicsAction} submitLabel="Nastavi: Tereni">
          <div className="lu-form-grid">
            <TextField label="Naziv balona" name="name" defaultValue={venue.name} required />
            <TextField label="Grad" name="city" defaultValue={venue.city} />
          </div>
        </StepForm>
      );
      break;
    case "courts":
      body = (
        <StepForm action={setupCourtsAction} back={back("basics")} submitLabel="Nastavi: Termini">
          <p className="lu-muted">Koliko terena ima balon? Nazive možete kasnije promeniti.</p>
          <CourtFields
            initial={courts.length ? courts.map((court) => court.name) : ["Teren 1", "Teren 2"]}
          />
        </StepForm>
      );
      break;
    case "slots":
      body = (
        <StepForm action={setupSlotsAction} back={back("courts")} submitLabel="Nastavi: Lige">
          <p className="lu-muted">Dani i sati kada se igraju ligaški mečevi.</p>
          <SlotFields
            weekdays={venue.settings.weekdays}
            firstTime={venue.settings.firstTime}
            lastTime={venue.settings.lastTime}
            matchMinutes={venue.settings.matchMinutes}
          />
        </StepForm>
      );
      break;
    case "leagues":
      body = (
        <div className="lu-stack lu-stack--lg">
          <div className="lu-card">
            {leagues.length === 0 ? (
              <p className="lu-muted">
                Napravite bar jednu ligu. Ekipe dodajete u sledećem koraku.
              </p>
            ) : (
              <List label="Lige">
                {leagues.map((league) => (
                  <ListItem
                    key={league.id}
                    title={league.name}
                    meta={`${league.legs === 1 ? "Jedan krug" : "Dva kruga"} · prvo kolo ${formatDateShort(league.startDate)}`}
                  />
                ))}
              </List>
            )}
            <div>
              <FormDialog
                label="Nova liga"
                title="Nova liga"
                submitLabel="Napravi ligu"
                variant="strong"
                action={createLeagueAction}
              >
                <TextField
                  label="Naziv lige"
                  name="name"
                  defaultValue={`Liga ${String.fromCharCode(65 + leagues.length)}`}
                  required
                />
                <SelectField label="Broj krugova" name="legs" defaultValue="1">
                  <option value="1">Jedan krug</option>
                  <option value="2">Dva kruga</option>
                </SelectField>
                <TextField
                  label="Prvo kolo počinje"
                  name="startDate"
                  type="date"
                  defaultValue={nextMonday}
                  help="Ponedeljak nedelje prvog kola."
                  required
                />
              </FormDialog>
            </div>
          </div>
          <div className="lu-spread">
            <ButtonLink href={href("slots")} variant="secondary">
              Nazad: Termini
            </ButtonLink>
            {leagues.length > 0 && (
              <ButtonLink href={href("teams")} variant="primary">
                Nastavi: Ekipe
              </ButtonLink>
            )}
          </div>
        </div>
      );
      break;
    case "teams":
      body = (
        <div className="lu-stack lu-stack--lg">
          <div className="lu-card lu-card--dashed">
            <div className="lu-spread">
              <p>
                <strong>Ekipe u balonu: {teams.length}</strong>
              </p>
              <FormDialog
                label="Dodaj ekipu ručno"
                title="Nova ekipa"
                submitLabel="Dodaj ekipu"
                action={addTeamAction}
              >
                <TextField label="Naziv ekipe" name="team" required />
                <SelectField label="Liga" name="league" required>
                  {leagues.map((league) => (
                    <option key={league.id} value={league.name}>
                      {league.name}
                    </option>
                  ))}
                </SelectField>
                <TextField label="Kapiten" name="captain" required />
                <TextField label="Telefon kapitena" name="phone" type="tel" required />
              </FormDialog>
            </div>
            <TeamImport />
          </div>
          <div className="lu-spread">
            <ButtonLink href={href("leagues")} variant="secondary">
              Nazad: Lige
            </ButtonLink>
            {teams.length > 0 && (
              <ButtonLink href={href("done")} variant="primary">
                Nastavi: Kraj
              </ButtonLink>
            )}
          </div>
        </div>
      );
      break;
    case "done":
      body = (
        <div className="lu-stack lu-stack--lg">
          <div className="lu-card">
            <h2 className="lu-section-title">Balon je spreman</h2>
            <p>
              {venue.name}: {count(courts.length, NOUN.court)}, {count(leagues.length, NOUN.league)}{" "}
              i {count(teams.length, NOUN.team)}.
            </p>
            <p className="lu-muted">
              Sledeći korak: pošaljite kapitenima njihove lične linkove sa stranice Ekipe i
              kapiteni, da unesu dostupnost. Zatim otvorite prvo kolo.
            </p>
          </div>
          <div className="lu-spread">
            <ButtonLink href={href("teams")} variant="secondary">
              Nazad: Ekipe
            </ButtonLink>
            <ActionButton action={completeSetupAction} variant="primary">
              Završi postavku
            </ActionButton>
          </div>
        </div>
      );
      break;
  }

  return (
    <>
      <PageHeader
        eyebrow={`Postavka balona · korak ${index + 1} od ${SETUP_STEPS.length}`}
        title={SETUP_STEP_LABEL[current]}
      />
      <div className="lu-columns lu-columns--setup">
        <Steps current={current} reached={reached} />
        {body}
      </div>
    </>
  );
}

export default function SetupPage(props: PageProps<"/postavka">) {
  return (
    <Suspense fallback={<div className="lu-skeleton" aria-label="Učitavanje postavke" />}>
      <Setup searchParams={props.searchParams} />
    </Suspense>
  );
}
