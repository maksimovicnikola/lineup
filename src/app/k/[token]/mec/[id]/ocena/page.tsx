import { Clock } from "lucide-react";
import { Suspense, type CSSProperties } from "react";
import { ratingTarget } from "@/application/captain";
import { POSITION_LABEL } from "@/domain/players/free-player";
import { formatDayMonth } from "@/domain/time/calendar";
import { linkDeps } from "@/server/deps";
import { PhoneForm } from "@/ui/PhoneForm";
import { Avatar, BackLink, TextAreaField } from "@/ui/primitives";
import { rateAction } from "../../../actions";
import { Loading, withLink } from "@/app/_shared/link";

type Params = PageProps<"/k/[token]/mec/[id]/ocena">["params"];

async function Rate({ params }: { params: Params }) {
  const { token, id } = await params;
  const deps = await linkDeps();
  return withLink(async () => {
    const { match, player } = await ratingTarget(deps, token, id);
    return (
      <>
        <BackLink href={`/k/${token}/raspored`} />
        <p className="lu-muted">
          Kolo {match.roundNumber} · {match.teamName} – {match.opponentName}
          {match.slot && ` · ${formatDayMonth(match.slot.date)}`}
        </p>
        <h1 className="lu-display">Kako je igrao {player.name}?</h1>
        <div className="lu-card">
          <div className="lu-row">
            <Avatar name={player.name} />
            <span>
              <strong>{player.name}</strong>
              <span className="lu-muted lu-block">
                {POSITION_LABEL[player.position]} · slobodan igrač
              </span>
            </span>
          </div>
        </div>
        <PhoneForm action={rateAction.bind(null, token, id)} submitLabel="Pošalji ocenu">
          <fieldset className="lu-fieldset">
            <legend>Ocena</legend>
            <div className="lu-chips" style={{ "--chips": 5 } as CSSProperties}>
              {[1, 2, 3, 4, 5].map((score) => (
                <label key={score} className="lu-chip lu-chip--time lu-chip--radio">
                  <input
                    type="radio"
                    name="score"
                    value={score}
                    required
                    aria-label={`Ocena ${score}`}
                  />
                  {score}
                </label>
              ))}
            </div>
            <div className="lu-spread lu-muted">
              <span>Loše</span>
              <span>Odlično</span>
            </div>
          </fieldset>
          <TextAreaField
            label="Komentar (nije obavezno)"
            name="comment"
            maxLength={500}
            placeholder="npr. Siguran na liniji, dolazi na vreme."
          />
          <p className="lu-note">
            <Clock size={18} aria-hidden />
            <span>
              {player.name} vidi ocenu i komentar, kao i menadžer i kapiteni ovog balona. Pišite
              onako kako biste rekli uživo.
            </span>
          </p>
        </PhoneForm>
      </>
    );
  });
}

export default function RatePage(props: PageProps<"/k/[token]/mec/[id]/ocena">) {
  return (
    <Suspense fallback={<Loading />}>
      <Rate params={props.params} />
    </Suspense>
  );
}
