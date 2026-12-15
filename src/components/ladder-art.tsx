import { ART_HEIGHT, ART_WIDTH, artMarkup } from "@/lib/ladder-svg";

/** Four steps and a flag: the climb from Basic to FAANG. Decorative; colours come from the theme. `bold` suits small sizes. */
export function LadderArt({ className = "", bold = false }: { className?: string; bold?: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${ART_WIDTH} ${ART_HEIGHT}`}
      fill="none"
      className={className}
      // Trusted, static markup built in lib/ladder-svg.ts, never from user input.
      dangerouslySetInnerHTML={{ __html: artMarkup(bold) }}
    />
  );
}
