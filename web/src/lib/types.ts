export interface TagMeta {
  tag: string;
  category: string;
  firstMonth: string | null;
  totalQuestions: number;
  share12m: number;
}

export interface Meta {
  generatedAt: string;
  through: string;
  firstMonth: string;
  synthetic: boolean;
  sources: Record<string, unknown>;
  warnings: string[];
  licence: { name: string; url: string; attribution: string };
  categories: Record<string, string[]>;
  tags: TagMeta[];
}

export interface Series {
  months: string[];
  total: number[];
  tags: Record<string, number[]>;
}

export interface LeaderboardRow {
  tag: string;
  category: string;
  firstMonth: string | null;
  share12m: number;
  sharePrev12m: number;
  shareYoY: number | null;
  shareCagr3: number | null;
  count12m: number;
  countPrev12m: number;
  countYoY: number | null;
  excluded?: string;
}

export interface Leaderboard {
  windows: { latest: [string, string]; previous: [string, string]; threeYearsEarlier: [string, string] };
  rows: LeaderboardRow[];
}

export interface NetworkNode {
  id: string;
  category: string;
  count: number;
  /** Layout position, added by the web build so the browser can skip the simulation. */
  x?: number;
  y?: number;
}

export interface NetworkLink {
  source: string;
  target: string;
  weight: number;
  lift: number;
}

export interface Network {
  window: [string, string] | null;
  questions: number;
  nodes: NetworkNode[];
  links: NetworkLink[];
  note?: string;
}

export interface ForecastPoint {
  month: string;
  mean: number;
  lo80: number;
  hi80: number;
  lo95: number;
  hi95: number;
}

export interface Backtest {
  mape: number | null;
  naiveMape: number | null;
  baseline: string;
  lastValueMape: number | null;
  seasonalNaiveMape: number | null;
  beatsBaseline: boolean;
  origins: number;
  points: number;
}

export interface TagForecast {
  model: string;
  history: { month: string; share: number }[];
  forecast: ForecastPoint[];
  backtest: Backtest;
}

export interface Forecasts {
  model: string;
  fitMonths: number;
  horizon: number;
  backtestMonths: number;
  tags: Record<string, TagForecast>;
}

export interface ChatGptTag {
  tag: string;
  countBefore: number;
  countAfter: number;
  countLatest: number;
  shareBefore: number;
  shareAfter: number;
  shareLatest: number;
  countChangePct: number | null;
  shareChangePct: number | null;
}

export interface Insights {
  chatgpt: {
    release: string;
    before: [string, string];
    after: [string, string];
    latest: [string, string];
    site: { before: number; after: number; latest: number; changeAfterPct: number; changeLatestPct: number };
    tags: ChatGptTag[];
    gainers: string[];
    losers: string[];
    minQuestionsBefore: number;
  };
  highlights: string[];
}
