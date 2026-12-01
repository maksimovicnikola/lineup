/** Dark theme background from tokens.css: icons and the manifest cannot read CSS variables. */
export const NIGHT = "#0e1116";
const LIME = "#d4ff3a";

/**
 * Home-screen mark: a condensed "LU" drawn with borders, so it needs no font file. The letters
 * stay inside the central 80% that launchers keep when they crop the icon to a circle.
 */
export function AppMark({ side }: { side: number }) {
  const stroke = Math.round(side * 0.09);
  const line = `${stroke}px solid ${LIME}`;
  const letter = { width: Math.round(side * 0.26), height: Math.round(side * 0.44) };
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: Math.round(side * 0.06),
        width: "100%",
        height: "100%",
        background: NIGHT,
      }}
    >
      <div style={{ ...letter, borderLeft: line, borderBottom: line }} />
      <div
        style={{
          ...letter,
          borderLeft: line,
          borderRight: line,
          borderBottom: line,
          borderBottomLeftRadius: letter.width / 2,
          borderBottomRightRadius: letter.width / 2,
        }}
      />
    </div>
  );
}
