import { Suspense } from "react";
import { playerProfile } from "@/application/players";
import { linkDeps } from "@/server/deps";
import { ActionButton } from "@/ui/ActionButton";
import { ButtonLink } from "@/ui/Button";
import { Logo, Note } from "@/ui/primitives";
import { Loading, withLink } from "@/app/_shared/link";
import { leaveAction } from "./actions";

type Props = PageProps<"/i/[token]">;

async function Profile({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const deps = await linkDeps();
  return withLink(async () => {
    const profile = await playerProfile(deps, token);
    const { player } = profile;
    return (
      <>
        <div className="lu-phone__top">
          <Logo />
          <span>
            {profile.positionLabel} · {profile.venueName}
          </span>
        </div>
        {query.nova === "1" && (
          <Note>
            Prijavljeni ste. Sačuvajte ovaj link: preko njega menjate dane i vidite svoje ocene.
          </Note>
        )}
        {!player.active && (
          <Note>
            Niste na listi slobodnih igrača i kapiteni vas ne vide. Prijavite se ponovo preko linka
            balona kada poželite.
          </Note>
        )}
        <p className="lu-muted">Slobodan igrač</p>
        <h1 className="lu-display">{player.name}</h1>
        <div className="lu-card">
          <p className="lu-muted">Prosečna ocena</p>
          <div className="lu-spread">
            <span className="lu-big">{profile.averageLabel}</span>
            <span className="lu-muted lu-right">{profile.statsLabel}</span>
          </div>
        </div>
        <h2 className="lu-eyebrow">Komentari kapitena</h2>
        {profile.comments.length === 0 ? (
          <p className="lu-muted">Još nema komentara. Pojaviće se posle prvih mečeva.</p>
        ) : (
          <ul className="lu-stack lu-list">
            {profile.comments.map((comment) => (
              <li key={comment.id} className="lu-card">
                <div className="lu-spread">
                  <span className="lu-muted">
                    {comment.teamName} · {comment.date}
                  </span>
                  <span className="lu-score">{comment.score}</span>
                </div>
                <p>{comment.comment}</p>
              </li>
            ))}
          </ul>
        )}
        {player.active && (
          <div className="lu-phone__bottom lu-tiles">
            <ButtonLink href={`/i/${token}/dani`} variant="secondary" size="l" block>
              Kada mogu
            </ButtonLink>
            <ActionButton
              action={leaveAction.bind(null, token)}
              variant="secondary"
              size="l"
              block
              confirm="Kapiteni vas više neće videti na listi. Odjaviti se?"
            >
              Odjavi se sa liste
            </ActionButton>
          </div>
        )}
      </>
    );
  });
}

export default function PlayerPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Profile params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
