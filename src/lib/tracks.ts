import { Boxes, BrainCircuit, Database, Layers, MessagesSquare, Monitor, Server, Wrench } from "lucide-react";

// Keyed by track slug (topics.txt): an icon and a hue, so each group is found at a glance.
const TRACKS: Record<string, { icon: typeof Boxes; hue: number }> = {
  foundations: { icon: Boxes, hue: 165 },
  frontend: { icon: Monitor, hue: 245 },
  backend: { icon: Server, hue: 300 },
  data: { icon: Database, hue: 65 },
  architecture: { icon: Layers, hue: 20 },
  devops: { icon: Wrench, hue: 210 },
  ai: { icon: BrainCircuit, hue: 330 },
  career: { icon: MessagesSquare, hue: 120 },
};

export const trackStyle = (slug: string) => TRACKS[slug] ?? TRACKS.foundations;
