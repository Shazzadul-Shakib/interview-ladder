export const LEVELS = ["Basic", "Mid", "Advanced", "FAANG"] as const;

export type User = {
  id: string; username: string; displayName: string; email: string; avatarUrl: string | null;
  bio: string; timezone: string; role: string; dailyGoal: number; profilePublic: boolean; onLeaderboard: boolean;
};
export type Stats = { points: number; streak: number; longest: number; known: number; due: number; today: number };
export type Me = { user: User | null; stats?: Stats };
export type Topic = {
  track: string; trackTitle: string; trackSummary: string; slug: string; title: string; summary: string;
  total: number; basic: number; mid: number; advanced: number; faang: number; known: number;
  samples: { slug: string; title: string; level: number }[];
  lastAt: string | null;
};
export type QuestionRow = {
  id: string; slug: string; title: string; level: number; kind: string; source: string;
  likes: number; answers: number; state: "known" | "learning" | null; topic: string; topicSlug: string;
};
export type Question = {
  id: string; slug: string; title: string; body: string; level: number; kind: string; source: string;
  likes: number; topic: string; topicSlug: string; author: string | null; mine: boolean;
  state: "known" | "learning" | null; note: string; liked: boolean; bookmarked: boolean;
};
export type Answer = {
  id: string; body: string; editorial: boolean; likes: number; author: string | null;
  authorName: string | null; mine: boolean; liked: boolean;
};
export type Card = {
  id: string; slug: string; title: string; body: string; answer: string; level: number;
  kind: string; topic: string; state: string | null;
};
export type Day = { day: string; actions: number; points: number };
export type TopicProgress = {
  slug: string; title: string; track: string; total: number; known: number; seen: number; lastAt: string | null;
};
export type Person = {
  username: string; displayName: string; avatarUrl: string | null; points: number; streak: number;
  known?: number; rank?: number; me?: boolean;
};
