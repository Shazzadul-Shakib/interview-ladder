// The shapes the API returns, mirroring internal/api/types.go. A Go test checks
// that the field names match, so keep one type per block, closed by "};".

export const LEVELS = ["Basic", "Mid", "Advanced", "FAANG"] as const;

export type User = {
  id: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  bio: string;
  timezone: string;
  role: string;
  dailyGoal: number;
  profilePublic: boolean;
  onLeaderboard: boolean;
};

export type Stats = {
  points: number;
  streak: number;
  longest: number;
  known: number;
  due: number;
  today: number;
};

export type Me = { user: User | null; stats?: Stats };

export type Topic = {
  track: string;
  trackTitle: string;
  trackSummary: string;
  slug: string;
  title: string;
  summary: string;
  total: number;
  basic: number;
  mid: number;
  advanced: number;
  faang: number;
  samples: { slug: string; title: string; level: number }[];
  known: number;
  lastAt: string | null;
};

export type TopicDetail = {
  slug: string;
  title: string;
  summary: string;
  levelGuide: string;
  track: string;
};

export type QuestionRow = {
  id: string;
  slug: string;
  title: string;
  level: number;
  kind: string;
  source: string;
  likes: number;
  answers: number;
  state: "known" | "learning" | null;
  topic: string;
  topicSlug: string;
};

export type Question = {
  id: string;
  slug: string;
  title: string;
  body: string;
  level: number;
  kind: string;
  source: string;
  likes: number;
  topic: string;
  topicSlug: string;
  author: string | null;
  mine: boolean;
  state: "known" | "learning" | null;
  note: string;
  liked: boolean;
  bookmarked: boolean;
};

export type Answer = {
  id: string;
  body: string;
  editorial: boolean;
  likes: number;
  author: string | null;
  authorName: string | null;
  mine: boolean;
  liked: boolean;
};

export type QuestionLink = {
  slug: string;
  title: string;
};

export type Card = {
  id: string;
  slug: string;
  title: string;
  body: string;
  level: number;
  kind: string;
  topic: string;
  answer: string;
  state: string | null;
};

export type Badge = {
  key: string;
  title: string;
  text: string;
  icon: string;
  earnedAt: string;
};

export type Preset = {
  key: string;
  title: string;
  summary: string;
  topics: string[];
};

export type ExamSummary = {
  id: string;
  title: string;
  preset: string | null;
  topics: string[];
  levels: number[];
  minutes: number;
  total: number;
  got: number;
  status: "active" | "finished";
  startedAt: string;
  finishedAt: string | null;
  seconds: number | null;
};

export type ExamCard = {
  id: string;
  slug: string;
  title: string;
  body: string;
  level: number;
  kind: string;
  topic: string;
  answer: string;
  result: "got" | "again" | "skipped" | null;
};

export type Day = {
  day: string;
  actions: number;
  points: number;
};

export type TopicProgress = {
  slug: string;
  title: string;
  track: string;
  total: number;
  known: number;
  seen: number;
  lastAt: string | null;
};

export type Friend = {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  points: number;
  streak: number;
  known: number;
};

export type Ranking = {
  rank: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  points: number;
  streak: number;
  me: boolean;
};

export type Bookmark = {
  slug: string;
  title: string;
  level: number;
};

export type ProfileUser = {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  following: boolean;
  followers: number;
  questions: number;
  answers: number;
};

export type ProfileStats = {
  points: number;
  streak: number;
  longest: number;
  known: number;
  today: number;
};

export type Report = {
  id: string;
  type: string;
  reason: string;
  details: string;
  slug: string;
  title: string;
  answer: string;
};
