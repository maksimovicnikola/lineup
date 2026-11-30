import { CalendarDays, ListOrdered, UserPlus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { captainHome, type CaptainMatchView } from "@/application/captain";
import { formatDateLong } from "@/domain/time/calendar";
import { linkDeps } from "@/server/deps";
import { ActionButton } from "@/ui/ActionButton";
import { ButtonLink } from "@/ui/Button";
import { MatchCard, StatusDot } from "@/ui/MatchCard";
import { Logo } from "@/ui/primitives";
import { confirmAction, noneFitsAction } from "./actions";
import { Loading, slotLabel, withLink } from "@/app/_shared/link";

function statusLine(match: CaptainMatchView): { text: string; muted: boolean } {
  const opponent = `Ekipa ${match.opponentName}`;
  switch (match.status) {
    case "confirmed":
      return { text: "Meč je potvrđen", muted: false };
    case "reschedule_proposed":
      if (match.proposedByMe) {
        return {
          text: `Predložili ste novi termin: ${match.proposedSlot ? slotLabel(match.proposedSlot, match.proposedCourtName) : ""}. Čeka se odgovor.`,
          muted: true,
        };
      }
      return {
        text: `${opponent} predlaže novi termin: ${match.proposedSlot ? slotLabel(match.proposedSlot, match.proposedCourtName) : ""}`,
        muted: true,
      };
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

async function Home({ params }: { params: PageProps<"/k/[token]">["params"] }) {
  const { token } = await params;
  const deps = await linkDeps();
  return withLink(async () => {
    const { team, league, venue, next } = await captainHome(deps, token);
    const base = `/k/${token}`;
    return (
      <>
        <div className="lu-phone__top">
          <Logo />
          <span>
            {team.name} · {league.name}
          </span>
        </div>
        {next ? (
          <>
            <MatchCard
              label={`Kolo ${next.roundNumber} · sledeći meč`}
              teams={
                next.side === "home"
                  ? `${next.teamName} – ${next.opponentName}`
                  : `${next.opponentName} – ${next.teamName}`
              }
              day={next.slot ? formatDateLong(next.slot.date) : "Termin se bira"}
              time={next.slot?.time ?? "—"}
              court={next.courtName}
              status={(() => {
                const line = statusLine(next);
                return <StatusDot muted={line.muted}>{line.text}</StatusDot>;
              })()}
              deadline={
                !next.confirmed &&
                (next.status === "pending" || next.status === "reschedule_proposed")
                  ? `Potvrdite do ${next.deadline}`
                  : undefined
              }
            />
            <div className="lu-stack">
              <Actions token={token} match={next} />
            </div>
          </>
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

export default function CaptainHomePage(props: PageProps<"/k/[token]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Home params={props.params} />
    </Suspense>
  );
}
