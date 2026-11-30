import { CalendarDays, ListOrdered, UserPlus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { captainHome, type CaptainMatchView } from "@/application/captain";
import { slotLabel, withLink } from "@/app/_shared/link";
import { formatDateLong } from "@/domain/time/calendar";
import { ActionButton } from "@/ui/ActionButton";
import { ButtonLink } from "@/ui/Button";
import { MatchCard, StatusDot } from "@/ui/MatchCard";
import { Logo } from "@/ui/primitives";
import { confirmAction, noneFitsAction } from "./actions";

function statusLine(match: CaptainMatchView): { text: string; muted: boolean } {
  const opponent = `Ekipa ${match.opponentName}`;
  const proposed = match.proposedSlot ? slotLabel(match.proposedSlot, match.proposedCourtName) : "";
  switch (match.status) {
    case "confirmed":
      return { text: "Meč je potvrđen", muted: false };
    case "reschedule_proposed":
      return match.proposedByMe
        ? { text: `Predložili ste novi termin: ${proposed}. Čeka se odgovor.`, muted: true }
        : { text: `${opponent} predlaže novi termin: ${proposed}`, muted: true };
    case "needs_decision":
      return { text: "Menadžer bira novi termin i javiće vam se.", muted: true };
    case "late_cancelled":
      return { text: "Meč je otkazan.", muted: true };
    default:
      if (match.confirmed)
        return { text: `Potvrdili ste. ${opponent} još nije potvrdila.`, muted: true };
      return match.opponentConfirmed
        ? { text: `${opponent} je potvrdila`, muted: false }
        : { text: `${opponent} još nije potvrdila`, muted: true };
  }
}

function Actions({ token, match }: { token: string; match: CaptainMatchView }) {
  const termin = `/k/${token}/mec/${match.id}/termin`;
  const canChange = match.policy !== "closed";
  if (match.status === "reschedule_proposed" && !match.proposedByMe) {
    return (
      <>
        <ActionButton
          action={confirmAction.bind(null, token, match.id)}
          variant="primary"
          size="l"
          block
        >
          Prihvatam novi termin
        </ActionButton>
        <ActionButton
          action={noneFitsAction.bind(null, token, match.id)}
          variant="secondary"
          size="l"
          block
          confirm="Menadžer će izabrati drugi termin. Nastaviti?"
        >
          Ne odgovara nam
        </ActionButton>
      </>
    );
  }
  if (match.status === "pending" || match.status === "confirmed") {
    return (
      <>
        {!match.confirmed && (
          <ActionButton
            action={confirmAction.bind(null, token, match.id)}
            variant="primary"
            size="l"
            block
          >
            Potvrđujem
          </ActionButton>
        )}
        {canChange && (
          <ButtonLink href={termin} variant="secondary" size="l" block>
            Ne možemo
          </ButtonLink>
        )}
      </>
    );
  }
  return null;
}

function NextMatch({ token, match }: { token: string; match: CaptainMatchView }) {
  const line = statusLine(match);
  const awaitsAnswer =
    !match.confirmed && (match.status === "pending" || match.status === "reschedule_proposed");
  return (
    <>
      <MatchCard
        label={`Kolo ${match.roundNumber} · sledeći meč`}
        teams={
          match.side === "home"
            ? `${match.teamName} – ${match.opponentName}`
            : `${match.opponentName} – ${match.teamName}`
        }
        day={match.slot ? formatDateLong(match.slot.date) : "Termin se bira"}
        time={match.slot?.time ?? "—"}
        court={match.courtName}
        status={<StatusDot muted={line.muted}>{line.text}</StatusDot>}
        deadline={awaitsAnswer ? `Potvrdite do ${match.deadline}` : undefined}
      />
      <div className="lu-stack">
        <Actions token={token} match={match} />
      </div>
    </>
  );
}

export default async function CaptainHomePage({ params }: PageProps<"/k/[token]">) {
  const { token } = await params;
  return withLink(async (deps) => {
    const { team, league, venue, next, availabilityEntered } = await captainHome(deps, token);
    const base = `/k/${token}`;
    if (!availabilityEntered) redirect(`${base}/dostupnost`);
    return (
      <>
        <div className="lu-phone__top">
          <Logo />
          <span>
            {team.name} · {league.name}
          </span>
        </div>
        {next ? (
          <NextMatch token={token} match={next} />
        ) : (
          <div className="lu-card">
            <h1 className="lu-display">Nema zakazanog meča</h1>
            <p className="lu-muted">
              Raspored sledećeg kola stiže od menadžera balona {venue.name}. Do tada proverite svoju
              dostupnost.
            </p>
          </div>
        )}
        <nav className="lu-tiles" aria-label="Kapiten">
          {next?.slot && next.status !== "late_cancelled" && (
            <Link className="lu-tile" href={`${base}/mec/${next.id}/igrac`}>
              <UserPlus aria-hidden />
              Fali nam igrač
            </Link>
          )}
          <Link className="lu-tile" href={`${base}/dostupnost`}>
            <CalendarDays aria-hidden />
            Moja dostupnost
          </Link>
          <Link className="lu-tile" href={`${base}/raspored`}>
            <ListOrdered aria-hidden />
            Raspored ekipe
          </Link>
        </nav>
        <p className="lu-phone__bottom lu-muted lu-center">
          Otkazivanje do {venue.settings.freeCancellationHours} h pre meča je bez troška.
        </p>
      </>
    );
  });
}
