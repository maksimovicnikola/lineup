"use client";

import { useState, useTransition } from "react";
import { count, NOUN } from "@/domain/text/plural";
import { Button } from "@/ui/Button";
import { FormError, StatusBadge } from "@/ui/primitives";
import { importTeamsAction, previewImportAction, type ImportPreview } from "./actions";

/** Upload, check every row, then save the valid ones. Nothing is saved before the check. */
export function TeamImport({ onDone }: { onDone?: (saved: number) => void }) {
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="lu-stack">
      <form
        className="lu-form"
        action={(form) =>
          startTransition(async () => {
            setError(null);
            setSaved(null);
            const result = await previewImportAction(form);
            if (result.ok) setPreview(result.data);
            else {
              setPreview(null);
              setError(result.error);
            }
          })
        }
      >
        <label className="rf-field" htmlFor="team-file">
          Excel fajl sa ekipama
          <input
            id="team-file"
            name="file"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            required
            aria-describedby="team-file-help"
          />
          <span id="team-file-help" className="rf-field__help">
            Kolone: Ekipa, Liga, Kapiten, Telefon. <a href="/ekipe/sablon">Preuzmite šablon</a>.
          </span>
        </label>
        <div className="lu-actions">
          <Button type="submit" variant="secondary" disabled={pending}>
            Proveri fajl
          </Button>
        </div>
      </form>
      <FormError error={error} />

      {preview && (
        <div className="lu-stack">
          <p>
            <strong>{preview.fileName}</strong> · spremno za uvoz: {preview.okCount}
            {preview.errorCount > 0 &&
              ` · sa greškom: ${preview.errorCount}. Redovi sa greškom se ne uvoze; ispravite ih u fajlu i proverite ponovo.`}
          </p>
          <div className="lu-table-wrap">
            <table className="lu-table">
              <thead>
                <tr>
                  <th scope="col">Red u fajlu</th>
                  <th scope="col">Ekipa</th>
                  <th scope="col">Liga</th>
                  <th scope="col">Kapiten</th>
                  <th scope="col">Telefon</th>
                  <th scope="col">Provera</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr key={row.line}>
                    <td>{row.line + 1}</td>
                    <td>{row.input.team}</td>
                    <td>{row.input.league}</td>
                    <td>{row.input.captain}</td>
                    <td>{row.input.phone}</td>
                    <td>
                      {row.status === "ok" ? (
                        <StatusBadge kind="ok">U redu</StatusBadge>
                      ) : (
                        <span className="lu-error">{row.errors.join(". ")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="lu-actions">
            <Button
              variant="primary"
              disabled={pending || preview.okCount === 0}
              onClick={() =>
                startTransition(async () => {
                  const result = await importTeamsAction(preview.rows.map((row) => row.input));
                  if (!result.ok) {
                    setError(result.error);
                    return;
                  }
                  setPreview(null);
                  setSaved(result.data);
                  onDone?.(result.data);
                })
              }
            >
              Uvezi ekipe ({preview.okCount})
            </Button>
          </div>
        </div>
      )}
      {saved !== null && (
        <p role="status" className="lu-toast">
          Uvezeno: {count(saved, NOUN.team)}.
        </p>
      )}
    </div>
  );
}
