export type GenreId =
  | "action"
  | "comedy"
  | "horror"
  | "romance"
  | "crime"
  | "drama"
  | "war"
  | "scifi"
  | "disaster"
  | "animation"
  | "mockumentary"
  | "fantasy"
  | "superhero";

export type TechId =
  | "cgi"
  | "digitalCamera"
  | "di"
  | "cgAnimation"
  | "motionCapture"
  | "dci"
  | "bluray"
  | "internetMarketing"
  | "imax3d"
  | "largeFormat";

export type LineId = "ad" | "short" | "mockbuster" | "indie" | "commercial";

export type FilmStage =
  | "financing"
  | "casting"
  | "shooting"
  | "post"
  | "marketing"
  | "released"
  | "cancelled";

export type MarketingLevel = "none" | "low" | "medium" | "high";

export type TalentGender = "male" | "female";
export type Temperament = "difficult" | "normal" | "easy";

export interface GameDate {
  year: number;
  month: number;
  week: number;
}

/** 公司三维，范围 1–5（允许小数进度）。 */
export interface Ratings {
  prestige: number;
  commercial: number;
  production: number;
}

/** 影片五项评级，范围 0–100。 */
export interface FilmScore {
  cycle: number;
  typeFit: number;
  quality: number;
  market: number;
  boxOffice: number;
  composite: number;
}

export interface Studio {
  id: string;
  name: string;
  isPlayer: boolean;
  cash: number;
  ratings: Ratings;
}

export interface Script {
  id: string;
  title: string;
  genre: GenreId;
  quality: number;
  buzz: number;
  concept: string;
  writerName: string;
}

export interface CrewMember {
  id: string;
  name: string;
  role: "摄影指导" | "剪辑师" | "配乐师" | "视效总监";
  quality: number;
  fee: number;
}

export interface Director {
  id: string;
  name: string;
  /** -100 商业 -> +100 作者 */
  style: number;
  craft: number;
  vision: number;
  fame: number;
  fee: number;
  minTier: number;
  genreAffinity: Partial<Record<GenreId, number>>;
  temperament: Temperament;
  collaborators: CrewMember[];
}

export interface Actor {
  id: string;
  name: string;
  gender: TalentGender;
  craft: number;
  fame: number;
  fee: number;
  minTier: number;
  genreAffinity: Partial<Record<GenreId, number>>;
}

export type DemandKind =
  | "budgetFloor"
  | "shootingDays"
  | "finalCut"
  | "attachedActor"
  | "crew"
  | "backendPoints"
  | "festivalPremiere"
  | "craft";

export interface DemandEffects {
  quality?: number;
  market?: number;
  typeFit?: number;
  prestige?: number;
  /** 相对目标预算增加的最低成本 */
  costPct?: number;
}

export interface Demand {
  id: string;
  kind: DemandKind;
  weight: 1 | 2 | 3;
  label: string;
  detail: string;
  effects?: DemandEffects;
  budget?: number;
  weeks?: number;
  actorId?: string;
  crewMember?: CrewMember;
  points?: number;
  constraint?: "noCgi" | "unknownLeads";
}

export interface DemandDecision {
  demand: Demand;
  granted: boolean;
}

export interface InvestorTerm {
  id: string;
  kind: "cycleLimit" | "boxOfficeBet";
  label: string;
  detail: string;
  limitWeeks?: number;
  targetGross?: number;
  penaltyPct?: number;
}

export interface FinancingOffer {
  id: string;
  investorName: string;
  investPct: number;
  revenueShare: number;
  terms: InvestorTerm[];
}

export interface ClientOffer {
  id: string;
  clientName: string;
  title: string;
  genre: GenreId;
  fee: number;
  budget: number;
  baseWeeks: number;
  scriptQuality: number;
  buzz: number;
  requirement: string;
  cycleLimit?: number;
  penaltyPct?: number;
}

export interface PostOptions {
  edit: "director" | "commercial" | "balanced";
  music: "original" | "library";
  vfx: "practical" | "digital" | "none";
}

export interface EventOption {
  id: string;
  label: string;
  detail: string;
  costPct?: number;
  weeks?: number;
  quality?: number;
  market?: number;
  typeFit?: number;
  satisfaction?: number;
  cancel?: boolean;
}

export interface FilmEvent {
  id: string;
  title: string;
  body: string;
  options: EventOption[];
}

export interface Film {
  id: string;
  title: string;
  line: LineId;
  genre: GenreId;
  stage: FilmStage;
  studioId: string;
  isPlayer: boolean;
  createdAt: GameDate;
  script: Script;
  clientOffer?: ClientOffer;
  financingOffers?: FinancingOffer[];
  financingOffer?: FinancingOffer;
  directorId?: string;
  demands: DemandDecision[];
  leadActorId?: string;
  leadActressId?: string;
  attachedActorId?: string;
  budget: number;
  targetBudget: number;
  plannedWeeks: number;
  weeksElapsed: number;
  weeksRemaining: number;
  techIds: TechId[];
  post: PostOptions;
  marketingLevel: MarketingLevel;
  event?: FilmEvent;
  eventTriggered: boolean;
  eventResolved: boolean;
  eventActive: boolean;
  satisfaction: number;
  finalCut: boolean;
  festivalPremiere: boolean;
  directorBackend: number;
  noCgi: boolean;
  maxLeadFame?: number;
  costPct: number;
  qualityBonus: number;
  marketBonus: number;
  typeFitBonus: number;
  prestigeBonus: number;
  isSequelOf?: string;
  sequelEligible?: boolean;
  sequelCreated?: boolean;
  releasedYear?: number;
  score?: FilmScore;
  gross?: number;
  expectedGross?: number;
  studioRevenue?: number;
  investorRevenue?: number;
  marketingSpend?: number;
  summary?: string;
}

export interface IndustryFilm {
  id: string;
  studioId: string;
  studioName: string;
  title: string;
  line: LineId;
  genre: GenreId;
  year: number;
  directorName: string;
  leadActorName?: string;
  leadActorScore?: number;
  leadActressName?: string;
  leadActressScore?: number;
  score: FilmScore;
  gross: number;
}

export type AwardCategory =
  | "bestPicture"
  | "bestDirector"
  | "bestActor"
  | "bestActress"
  | "bestShort";

export interface AwardRecord {
  category: AwardCategory;
  filmId: string;
  filmTitle: string;
  studioId: string;
  studioName: string;
  subjectName: string;
  score: number;
}

export interface RankingEntry {
  studioId: string;
  studioName: string;
  score: number;
  isPlayer: boolean;
}

export interface YearEndReport {
  year: number;
  awards: AwardRecord[];
  ranking: RankingEntry[];
}

export interface NewsItem {
  id: string;
  date: string;
  text: string;
}

export interface Notice {
  id: number;
  text: string;
  tone: "info" | "good" | "bad";
}

export interface GameState {
  version: number;
  seed: number;
  rngState: number;
  date: GameDate;
  player: Studio;
  rivals: Studio[];
  market: {
    scripts: Script[];
    directors: Director[];
    actors: Actor[];
    genreHeat: Record<GenreId, number>;
  };
  films: Film[];
  rivalFilms: IndustryFilm[];
  awardsByYear: YearEndReport[];
  news: NewsItem[];
  pendingYearEnd?: YearEndReport;
  notice?: Notice;
  bankrupt?: boolean;
  negativeWeeks: number;
  nextId: number;
}
