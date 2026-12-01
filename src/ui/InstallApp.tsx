"use client";

import { useEffect, useState } from "react";
import { buttonClass } from "./Button";

/** Chrome's install offer. Safari never sends one, so iPhone users get the written steps. */
type InstallOffer = Event & { prompt: () => Promise<unknown> };

/** How to keep a personal link on the phone's home screen, where it opens like an app. */
export function InstallApp() {
  const [offer, setOffer] = useState<InstallOffer | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const keepOffer = (event: Event) => {
      event.preventDefault();
      setOffer(event as InstallOffer);
    };
    const markInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", keepOffer);
    window.addEventListener("appinstalled", markInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", keepOffer);
      window.removeEventListener("appinstalled", markInstalled);
    };
  }, []);
  if (installed) return null;
  return (
    <section className="lu-card lu-card--muted lu-install">
      <details className="lu-details">
        <summary>Dodajte LineUp na početni ekran</summary>
        <div className="lu-stack">
          <p className="lu-muted">
            Ovaj link se tada otvara kao aplikacija, pa ne morate da tražite poruku u Viberu.
          </p>
          {offer ? (
            <button
              type="button"
              className={buttonClass({ variant: "secondary", block: true })}
              onClick={() => {
                void offer.prompt();
                setOffer(null);
              }}
            >
              Dodaj na početni ekran
            </button>
          ) : (
            <>
              <p>
                <strong>iPhone:</strong> u Safariju dodirnite Podeli, pa „Dodaj na početni ekran“.
              </p>
              <p>
                <strong>Android:</strong> u Chrome-u otvorite meni sa tri tačke, pa „Dodaj na
                početni ekran“ ili „Instaliraj aplikaciju“.
              </p>
              <p className="lu-muted">
                Ako se link otvorio u Viberu, prvo ga otvorite u pregledaču (Safari ili Chrome).
              </p>
            </>
          )}
        </div>
      </details>
    </section>
  );
}
