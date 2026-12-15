// The staircase illustration, as SVG text. It is the one drawing behind the home page art,
// the header and footer logo, the favicon, the Apple icon and the share image.

export const ART_WIDTH = 320;
export const ART_HEIGHT = 220;

/** Colours of the dark theme, for places that cannot read the page's CSS variables. */
export const DARK = { accent: "#5ee6b5", surface: "#0e1311", foreground: "#eef3f0", tile: "#07100d" };

type Colours = { accent: string; surface: string; foreground: string };

export const CSS_COLOURS: Colours = {
  accent: "var(--accent)",
  surface: "var(--surface)",
  foreground: "var(--foreground)",
};

const STEPS = [
  [20, 150],
  [84, 118],
  [148, 86],
  [212, 54],
];

// `bold` is for small sizes (logo, icons): the same drawing with brighter faces and thicker lines.
function art({ accent, surface, foreground }: Colours, bold = false) {
  const top = (i: number) => (bold ? 0.75 + i * 0.08 : 0.35 + i * 0.2);
  const face = (i: number) => (bold ? 0.3 + i * 0.12 : 0.08 + i * 0.05);
  const side = bold ? 0.5 : 0.18;
  const line = bold ? 4 : 1;
  const blocks = STEPS.map(([x, y], i) => {
    const h = 200 - y;
    return (
      `<path d="M${x} ${y}l16-12h64l-16 12z" fill="${accent}" opacity="${top(i)}"/>` +
      `<path d="M${x} ${y}h64v${h}h-64z" fill="${surface}"/>` +
      `<path d="M${x} ${y}h64v${h}h-64z" fill="${accent}" opacity="${face(i)}"/>` +
      `<path d="M${x + 64} ${y}l16-12v${h}l-16 12z" fill="${accent}" opacity="${side}"/>` +
      `<path d="M${x} ${y}h64v${h}h-64zM${x} ${y}l16-12h64l-16 12M${x + 80} ${y - 12}v${h}l-16 12" stroke="${accent}" stroke-opacity="${bold ? 1 : 0.55}" stroke-width="${line}" stroke-linejoin="round" fill="none"/>`
    );
  }).join("");
  return (
    `<ellipse cx="160" cy="204" rx="140" ry="9" fill="${accent}" opacity="0.1"/>` +
    blocks +
    `<path d="M254 48V8" stroke="${foreground}" stroke-width="${bold ? 5 : 3}" stroke-linecap="round"/>` +
    `<path d="M256 10h34l-9 10 9 10h-34z" fill="${accent}"/>` +
    `<path d="M52 132q22-42 48-30q20-44 52-28q20-44 54-30" stroke="${accent}" stroke-width="${bold ? 5 : 2}" stroke-dasharray="${bold ? "1 10" : "2 7"}" stroke-linecap="round" fill="none"/>` +
    `<circle cx="52" cy="134" r="${bold ? 9 : 7}" fill="${foreground}"/>` +
    `<g fill="${accent}"><circle cx="36" cy="60" r="${bold ? 5 : 3}"/><circle cx="112" cy="34" r="${bold ? 4 : 2}" opacity="0.6"/><circle cx="300" cy="92" r="${bold ? 4.5 : 2.5}" opacity="0.7"/></g>`
  );
}

/** The art on its own, drawn with the page's theme colours. */
export const artMarkup = (bold = false) => art(CSS_COLOURS, bold);

/** A standalone square icon: the art centred on a dark tile, in fixed colours. */
export function iconSvg({ rounded = true } = {}) {
  const scale = 0.19;
  const x = (64 - ART_WIDTH * scale) / 2;
  const y = (64 - ART_HEIGHT * scale) / 2 + 1;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<rect width="64" height="64" rx="${rounded ? 14 : 0}" fill="${DARK.tile}"/>` +
    `<g transform="translate(${x} ${y}) scale(${scale})">${art(DARK, true)}</g></svg>`
  );
}

/** The art alone in fixed colours, as a data address for images that cannot use CSS variables. */
export const artDataUrl = () =>
  `data:image/svg+xml;base64,${Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ART_WIDTH} ${ART_HEIGHT}">${art(DARK, true)}</svg>`,
  ).toString("base64")}`;
