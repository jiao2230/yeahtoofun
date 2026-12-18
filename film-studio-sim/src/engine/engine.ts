import {
  CLIENT_NAMES,
  CRAFT_DEMANDS,
  FEMALE_NAMES,
  GENRES,
  GENRE_IDS,
  INVESTOR_NAMES,
  LINES,
  MALE_NAMES,
  RIVAL_STUDIO_NAMES,
  TECH_BY_ID,
  TECHS,
  TUNING,
  WRITER_NAMES,
} from "./data";
import { FILM_EVENTS } from "./events";
import { formatDate, formatMoney } from "./format";
import { clamp, hashString, Rng, roundTo } from "./rng";
import type {
  Actor,
  AwardCategory,
  AwardRecord,
  ClientOffer,
  CrewMember,
  Demand,
  DemandDecision,
  DemandEffects,
  Director,
  Film,
  FilmEvent,
  FilmScore,
  FinancingOffer,
  GameDate,
  GameState,
  GenreId,
  IndustryFilm,
  LineId,
  MarketingLevel,
  Notice,
  PostOptions,
  Ratings,
  RankingEntry,
  Script,
  Studio,
  TechId,
  YearEndReport,
} from "./types";

export type NewProjectRequest =
  | { line: "indie" | "commercial"; scriptId: string }
  | { line: "ad" | "short"; clientOfferId: string }
  | { line: "mockbuster"; genre: GenreId };

export const RATING_LABELS: Record<keyof Ratings, string> = {
  prestige: "行业声望",
  commercial: "商业信誉",
  production: "制作实力",
};

export const AWARD_LABELS: Record<AwardCategory, string> = {
  bestPicture: "最佳影片",
  bestDirector: "最佳导演",
  bestActor: "最佳男主角",
  bestActress: "最佳女主角",
  bestShort: "最佳短片",
};

function clone<T>(value: T): T {
  return structuredClone(value);
}

function setNotice(s: GameState, text: string, tone: Notice["tone"] = "info") {
  s.notice = { id: s.nextId++, text, tone };
}

function refuse(state: GameState, text: string): GameState {
  const s = clone(state);
  setNotice(s, text, "bad");
  return s;
}

function addNews(s: GameState, text: string) {
  s.news.unshift({ id: `news-${s.nextId++}`, date: formatDate(s.date), text });
  if (s.news.length > 120) s.news = s.news.slice(0, 120);
}

function addMoney(s: GameState, delta: number) {
  s.player.cash = Math.round(s.player.cash + delta);
}

function roundBudget(value: number): number {
  const step = value >= 2_000_000 ? 50_000 : value >= 200_000 ? 5_000 : 1_000;
  return Math.max(0, Math.ceil(value / step) * step);
}

function dateKey(date: GameDate): string {
  return `${date.year}-${date.month}-${date.week}`;
}

export function studioTier(ratings: Ratings): number {
  return clamp(Math.floor((ratings.prestige + ratings.commercial + ratings.production) / 3), 1, 5);
}

export function randomSeed(): number {
  return ((Date.now() & 0xffffffff) ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

// ---------------------------------------------------------------------------
// Availability
// ---------------------------------------------------------------------------

export function techAvailabilityReasons(
  year: number,
  ratings: Ratings,
  tech: (typeof TECHS)[number],
): string[] {
  const reasons: string[] = [];
  if (year < tech.year) reasons.push(`需到 ${tech.year} 年`);
  const req = tech.ratingReq;
  if (req) {
    (Object.keys(req) as (keyof Ratings)[]).forEach((key) => {
      const required = req[key];
      if (required !== undefined && ratings[key] < required) {
        reasons.push(`${RATING_LABELS[key]}需达到 ${required}`);
      }
    });
  }
  return reasons;
}

export function isTechAvailable(
  year: number,
  ratings: Ratings,
  tech: (typeof TECHS)[number],
): boolean {
  return techAvailabilityReasons(year, ratings, tech).length === 0;
}

export function genreAvailabilityReasons(
  year: number,
  ratings: Ratings,
  genre: (typeof GENRES)[GenreId],
): string[] {
  const reasons: string[] = [];
  if (year < genre.year) reasons.push(`需到 ${genre.year} 年`);
  if (genre.ratingReq) {
    (Object.keys(genre.ratingReq) as (keyof Ratings)[]).forEach((key) => {
      const required = genre.ratingReq?.[key];
      if (required !== undefined && ratings[key] < required) {
        reasons.push(`${RATING_LABELS[key]}需达到 ${required}`);
      }
    });
  }
  for (const techId of genre.techReq ?? []) {
    const tech = TECH_BY_ID[techId];
    if (tech && techAvailabilityReasons(year, ratings, tech).length > 0) {
      reasons.push(`需要科技：${tech.name}`);
    }
  }
  return reasons;
}

export function commercialUnlockReasons(ratings: Ratings, cash: number): string[] {
  const reasons: string[] = [];
  if (ratings.prestige < TUNING.commercialUnlock.prestige) {
    reasons.push(`行业声望需达到 ${TUNING.commercialUnlock.prestige}`);
  }
  if (ratings.commercial < TUNING.commercialUnlock.commercial) {
    reasons.push(`商业信誉需达到 ${TUNING.commercialUnlock.commercial}`);
  }
  if (ratings.production < TUNING.commercialUnlock.production) {
    reasons.push(`制作实力需达到 ${TUNING.commercialUnlock.production}`);
  }
  if (cash < TUNING.commercialUnlock.cash) {
    reasons.push(`现金需达到 ${formatMoney(TUNING.commercialUnlock.cash)}`);
  }
  return reasons;
}

export function availableGenresFor(year: number, ratings: Ratings): (typeof GENRES)[GenreId][] {
  return GENRE_IDS.map((id) => GENRES[id]).filter(
    (genre) => genreAvailabilityReasons(year, ratings, genre).length === 0,
  );
}

export function availableGenres(state: GameState): (typeof GENRES)[GenreId][] {
  return availableGenresFor(state.date.year, state.player.ratings);
}

export function lineAvailableReasons(state: GameState, line: LineId): string[] {
  if (line === "commercial") {
    return commercialUnlockReasons(state.player.ratings, state.player.cash);
  }
  return [];
}

export function techApplicableToFilm(
  tech: (typeof TECHS)[number],
  film: Pick<Film, "line" | "genre" | "noCgi">,
): boolean {
  if (tech.genres && !tech.genres.includes(film.genre)) return false;
  if (tech.lines && !tech.lines.includes(film.line)) return false;
  if (
    film.noCgi &&
    (tech.id === "cgi" || tech.id === "motionCapture" || tech.id === "cgAnimation")
  ) {
    return false;
  }
  return true;
}

export function availableProductionTechs(state: GameState, film: Film): (typeof TECHS)[number][] {
  return TECHS.filter(
    (tech) =>
      tech.mode === "production" &&
      isTechAvailable(state.date.year, state.player.ratings, tech) &&
      techApplicableToFilm(tech, film),
  );
}

export function availableDistributionTechs(
  state: GameState,
  film: Pick<Film, "line" | "genre" | "noCgi">,
): (typeof TECHS)[number][] {
  return TECHS.filter(
    (tech) =>
      tech.mode === "distribution" &&
      isTechAvailable(state.date.year, state.player.ratings, tech) &&
      techApplicableToFilm(tech, film),
  );
}

// ---------------------------------------------------------------------------
// Budget / weeks helpers
// ---------------------------------------------------------------------------

export function targetBudgetFor(line: LineId, genreId: GenreId, quality: number): number {
  const lineDef = LINES[line];
  const genre = GENRES[genreId];
  const factor = 0.85 + (quality / 100) * 0.3;
  return roundBudget(lineDef.baseBudget * genre.budgetMult * factor);
}

export function baseWeeksFor(line: LineId, genreId: GenreId): number {
  return Math.max(TUNING.minWeeks, Math.round(LINES[line].baseWeeks * GENRES[genreId].weeksMult));
}

export function filmBaseWeeks(film: Film): number {
  if (film.clientOffer) return Math.max(TUNING.minWeeks, Math.round(film.clientOffer.baseWeeks));
  return baseWeeksFor(film.line, film.genre);
}

function lineGrossMultiple(line: LineId): number {
  if (line === "mockbuster" || line === "indie" || line === "commercial") {
    return TUNING.lineGrossMultiple[line];
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Name and market generation
// ---------------------------------------------------------------------------

function pickUniqueName(rng: Rng, pool: string[], used: Set<string>, fallback: string): string {
  for (let i = 0; i < 60; i++) {
    const name = rng.pick(pool);
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  let index = 1;
  let name = `${fallback}${index}`;
  while (used.has(name)) {
    index += 1;
    name = `${fallback}${index}`;
  }
  used.add(name);
  return name;
}

function makeAffinity(rng: Rng, min = 2, max = 4): Partial<Record<GenreId, number>> {
  const shuffled = rng.shuffle([...GENRE_IDS]);
  const count = rng.int(min, max);
  const out: Partial<Record<GenreId, number>> = {};
  for (let i = 0; i < count; i++) out[shuffled[i]] = rng.int(60, 95);
  return out;
}

const DIRECTOR_FEES: Record<number, [number, number]> = {
  1: [20_000, 70_000],
  2: [70_000, 250_000],
  3: [250_000, 900_000],
  4: [900_000, 3_000_000],
  5: [3_000_000, 8_000_000],
};

const ACTOR_FEES: Record<number, [number, number]> = {
  1: [5_000, 30_000],
  2: [30_000, 120_000],
  3: [120_000, 500_000],
  4: [500_000, 2_000_000],
  5: [2_000_000, 6_000_000],
};

function directorTierFame(tier: number): [number, number] {
  switch (tier) {
    case 1: return [8, 28];
    case 2: return [28, 50];
    case 3: return [50, 70];
    case 4: return [70, 88];
    default: return [88, 100];
  }
}

function actorTierFame(tier: number): [number, number] {
  switch (tier) {
    case 1: return [5, 25];
    case 2: return [25, 45];
    case 3: return [45, 65];
    case 4: return [65, 85];
    default: return [85, 100];
  }
}

function generateDirectors(s: GameState, rng: Rng, usedNames: Set<string>): Director[] {
  const tiers = [1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 5];
  const pool = [...MALE_NAMES, ...FEMALE_NAMES];
  const crewNames = new Set<string>();
  return tiers.map((tier) => {
    const name = pickUniqueName(rng, pool, usedNames, "导演");
    const [fameMin, fameMax] = directorTierFame(tier);
    const [feeMin, feeMax] = DIRECTOR_FEES[tier];
    const crewCount = rng.int(1, 2);
    const roles: CrewMember["role"][] = ["摄影指导", "剪辑师", "配乐师", "视效总监"];
    const collaborators: CrewMember[] = [];
    for (let i = 0; i < crewCount; i++) {
      collaborators.push({
        id: `crew-${s.nextId++}`,
        name: pickUniqueName(rng, pool, crewNames, "班底"),
        role: rng.pick(roles),
        quality: clamp(45 + tier * 6 + rng.range(-8, 8), 30, 95),
        fee: roundTo(rng.range(10_000, 50_000) * (1 + (tier - 1) * 0.7), 1_000),
      });
    }
    const temperamentRoll = rng.next();
    const temperament =
      temperamentRoll < 0.18 ? "difficult" : temperamentRoll > 0.85 ? "easy" : "normal";
    return {
      id: `director-${s.nextId++}`,
      name,
      style: rng.range(-80, 80),
      craft: clamp(35 + tier * 8 + rng.range(-6, 6), 30, 95),
      vision: clamp(20 + rng.range(0, 75), 10, 95),
      fame: rng.range(fameMin, fameMax),
      fee: roundTo(rng.range(feeMin, feeMax), 1_000),
      minTier: tier,
      genreAffinity: makeAffinity(rng, 2, 4),
      temperament,
      collaborators,
    };
  });
}

function generateActors(s: GameState, rng: Rng, usedNames: Set<string>): Actor[] {
  const tiers = [1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 5];
  const actors: Actor[] = [];
  (["male", "female"] as const).forEach((gender) => {
    const pool = gender === "male" ? MALE_NAMES : FEMALE_NAMES;
    tiers.forEach((tier) => {
      const name = pickUniqueName(rng, pool, usedNames, gender === "male" ? "男演员" : "女演员");
      const [fameMin, fameMax] = actorTierFame(tier);
      const [feeMin, feeMax] = ACTOR_FEES[tier];
      actors.push({
        id: `actor-${s.nextId++}`,
        name,
        gender,
        craft: clamp(28 + tier * 8 + rng.range(-6, 6), 20, 95),
        fame: rng.range(fameMin, fameMax),
        fee: roundTo(rng.range(feeMin, feeMax), 1_000),
        minTier: tier,
        genreAffinity: makeAffinity(rng, 1, 3),
      });
    });
  });
  return actors;
}

function chooseTitle(
  rng: Rng,
  genreId: GenreId,
  existing: Set<string>,
): string {
  const titles = rng.shuffle([...GENRES[genreId].titles]);
  for (const title of titles) {
    if (!existing.has(title)) {
      existing.add(title);
      return title;
    }
  }
  const base = titles[0] ?? "未命名";
  let index = existing.size + 1;
  let title = `${base}·${index}`;
  while (existing.has(title)) {
    index += 1;
    title = `${base}·${index}`;
  }
  existing.add(title);
  return title;
}

function makeScript(
  s: GameState,
  rng: Rng,
  genreId: GenreId,
  qualityRange: [number, number],
  existingTitles: Set<string>,
): Script {
  return {
    id: `script-${s.nextId++}`,
    title: chooseTitle(rng, genreId, existingTitles),
    genre: genreId,
    quality: Math.round(clamp(rng.range(qualityRange[0], qualityRange[1]), 20, 95)),
    buzz: Math.round(clamp(rng.range(20, 85), 10, 95)),
    concept: rng.pick(GENRES[genreId].concepts),
    writerName: rng.pick(WRITER_NAMES),
  };
}

function makeClientScript(s: GameState, offer: ClientOffer, rng: Rng): Script {
  return {
    id: `script-${s.nextId++}`,
    title: offer.title,
    genre: offer.genre,
    quality: offer.scriptQuality,
    buzz: offer.buzz,
    concept: rng.pick(GENRES[offer.genre].concepts),
    writerName: rng.pick(WRITER_NAMES),
  };
}

function refreshMarketScripts(s: GameState, rng: Rng) {
  const genres = availableGenresFor(s.date.year, s.player.ratings);
  const pool = genres.length > 0 ? genres : [GENRES.drama];
  const genreIds = rng.shuffle(pool.map((genre) => genre.id));
  const existingTitles = new Set(s.films.map((film) => film.title));
  const scripts: Script[] = [];
  for (let i = 0; i < 9; i++) {
    const genreId = genreIds[i % genreIds.length];
    scripts.push(makeScript(s, rng, genreId, [36, 85], existingTitles));
  }
  s.market.scripts = scripts;
}

// ---------------------------------------------------------------------------
// New game
// ---------------------------------------------------------------------------

export function newGame(inputSeed?: number): GameState {
  const seed = (inputSeed ?? randomSeed()) >>> 0;
  const rng = new Rng(seed);
  const baseRatings: Ratings = { ...TUNING.initialRatings };
  const rivals: Studio[] = RIVAL_STUDIO_NAMES.map((name, index) => ({
    id: `rival-${index + 1}`,
    name,
    isPlayer: false,
    cash: TUNING.initialCash,
    ratings: { ...baseRatings },
  }));
  const s: GameState = {
    version: 1,
    seed,
    rngState: seed,
    date: { year: 1998, month: 3, week: 1 },
    player: {
      id: "player",
      name: "yeahtoofun",
      isPlayer: true,
      cash: TUNING.initialCash,
      ratings: { ...baseRatings },
    },
    rivals,
    market: {
      scripts: [],
      directors: [],
      actors: [],
      genreHeat: Object.fromEntries(
        GENRE_IDS.map((id) => [id, clamp(1 + rng.range(-0.08, 0.18), 0.8, 1.3)]),
      ) as Record<GenreId, number>,
    },
    films: [],
    rivalFilms: [],
    awardsByYear: [],
    news: [],
    notice: undefined,
    bankrupt: false,
    negativeWeeks: 0,
    nextId: 1,
  };

  const usedNames = new Set<string>();
  s.market.directors = generateDirectors(s, rng, usedNames);
  s.market.actors = generateActors(s, rng, usedNames);
  refreshMarketScripts(s, rng);
  addNews(s, "1998 年 3 月：yeahtoofun 制片公司成立。先接广告、短片，或者从市场挑一个剧本。");
  s.rngState = rng.state;
  return s;
}

// ---------------------------------------------------------------------------
// Client offers and financing
// ---------------------------------------------------------------------------

export function getClientOffers(state: GameState, line: "ad" | "short"): ClientOffer[] {
  const rng = new Rng(hashString(`${state.seed}:client:${line}:${dateKey(state.date)}`));
  const genres = availableGenresFor(state.date.year, state.player.ratings);
  const pool = genres.length > 0 ? genres : [GENRES.drama];
  const clients = rng.shuffle([...CLIENT_NAMES]);
  const offers: ClientOffer[] = [];
  for (let i = 0; i < 3; i++) {
    const genre = rng.pick(pool);
    const base = LINES[line].baseBudget * genre.budgetMult;
    const budget = roundBudget(base * rng.range(0.9, 1.2));
    const baseWeeks = Math.max(
      TUNING.minWeeks,
      Math.round(LINES[line].baseWeeks * genre.weeksMult * rng.range(0.9, 1.1)),
    );
    const cycleLimit = baseWeeks + rng.int(0, 2);
    const fee =
      line === "ad"
        ? roundBudget(budget * rng.range(1.7, 2.3))
        : roundBudget(budget * rng.range(0.75, 1.1));
    const clientName = clients[i % clients.length];
    offers.push({
      id: `${line}-client-${dateKey(state.date)}-${i}`,
      clientName,
      title: line === "ad" ? `${clientName} 的 30 秒广告` : `${clientName} 委托短片`,
      genre: genre.id,
      fee,
      budget,
      baseWeeks,
      scriptQuality: Math.round(
        line === "ad" ? rng.range(34, 60) : rng.range(45, 75),
      ),
      buzz: Math.round(rng.range(20, 78)),
      requirement: `须在 ${cycleLimit} 周内交付；题材：${genre.name}`,
      cycleLimit,
      penaltyPct: 0.2,
    });
  }
  return offers;
}

export interface InvestorAssessment {
  scriptPotential: number;
  studioStrength: number;
  recentBoxOffice: number;
  recentMarket: number;
  overall: number;
}

export function getInvestorAssessment(state: GameState, film: Film): InvestorAssessment {
  const recentFeatures = state.films
    .filter((f) => f.stage === "released" && LINES[f.line].featureFilm && f.score)
    .slice(-3);
  const recentBoxOffice =
    recentFeatures.length > 0
      ? average(recentFeatures.map((f) => f.score?.boxOffice ?? 50))
      : 50;
  const recentMarket =
    recentFeatures.length > 0
      ? average(recentFeatures.map((f) => f.score?.market ?? 50))
      : 50;
  const avgRating =
    (state.player.ratings.prestige +
      state.player.ratings.commercial +
      state.player.ratings.production) /
    3;
  const studioStrength = clamp(((avgRating - 1) / 4) * 100, 0, 100);
  const scriptPotential = film.script.quality;
  const overall = clamp(
    scriptPotential * 0.35 + studioStrength * 0.2 + recentBoxOffice * 0.2 + recentMarket * 0.25,
    0,
    100,
  );
  return { scriptPotential, studioStrength, recentBoxOffice, recentMarket, overall };
}

function makeFinancingOffers(state: GameState, film: Film): FinancingOffer[] {
  const assessment = getInvestorAssessment(state, film);
  const baseInvest = clamp(0.45 + (assessment.overall / 100) * 0.25, 0.35, 0.7);
  const baseShare = clamp(0.55 - (assessment.overall / 100) * 0.2, 0.3, 0.6);
  const baseWeeks = filmBaseWeeks(film);
  const targetGross = roundBudget(
    film.targetBudget * (1.5 + (assessment.overall / 100) * 0.5),
  );
  const investors = [...INVESTOR_NAMES];
  return [
    {
      id: `${film.id}-fin-a`,
      investorName: investors[0],
      investPct: clamp(baseInvest + 0.08, 0.3, 0.8),
      revenueShare: clamp(baseShare + 0.08, 0.25, 0.7),
      terms: [
        {
          id: `${film.id}-fin-a-cycle`,
          kind: "cycleLimit",
          label: "周期条款",
          detail: `须在 ${baseWeeks + 2} 周内杀青；超期需赔付 5% 预算。`,
          limitWeeks: baseWeeks + 2,
          penaltyPct: 0.05,
        },
      ],
    },
    {
      id: `${film.id}-fin-b`,
      investorName: investors[1],
      investPct: clamp(baseInvest - 0.05, 0.25, 0.75),
      revenueShare: clamp(baseShare - 0.03, 0.2, 0.65),
      terms: [
        {
          id: `${film.id}-fin-b-bet`,
          kind: "boxOfficeBet",
          label: "票房对赌",
          detail: `总票房低于 ${formatMoney(targetGross)} 时，需赔付 5% 预算。`,
          targetGross,
          penaltyPct: 0.05,
        },
      ],
    },
  ];
}

function makeFilmTitle(rng: Rng, genreId: GenreId): string {
  return rng.pick(GENRES[genreId].titles);
}

// ---------------------------------------------------------------------------
// Director demand sheet
// ---------------------------------------------------------------------------

function demandEffectsToScore(effects: DemandEffects | undefined, targetBudget: number): {
  quality: number;
  market: number;
  typeFit: number;
  prestige: number;
  costPct: number;
} {
  return {
    quality: effects?.quality ?? 0,
    market: effects?.market ?? 0,
    typeFit: effects?.typeFit ?? 0,
    prestige: effects?.prestige ?? 0,
    costPct: effects?.costPct ?? 0,
  };
}

export function getDemandSheet(state: GameState, film: Film, director: Director): Demand[] {
  const rng = new Rng(hashString(`${state.seed}:demands:${film.id}:${director.id}`));
  const auteur = (director.style + 100) / 200;
  const tier = studioTier(state.player.ratings);
  const baseWeeks = filmBaseWeeks(film);
  const accessibleActors = state.market.actors.filter(
    (actor) =>
      actor.minTier <= tier &&
      actor.fee <= Math.max(50_000, film.targetBudget * 0.18),
  );
  const craftPool = CRAFT_DEMANDS[film.genre] ?? [];
  const candidates: Omit<Demand, "id">[] = [];
  const present = new Set<string>();

  const pickWeight = (): 1 | 2 | 3 => {
    let weight = 1 + Math.floor(rng.next() * 3);
    if (director.style > 25 && weight < 3 && rng.chance(0.4)) weight += 1;
    if (director.style < -25 && weight > 1 && rng.chance(0.4)) weight -= 1;
    return clamp(weight, 1, 3) as 1 | 2 | 3;
  };

  const add = (kind: Demand["kind"], make: () => Omit<Demand, "id" | "weight">, force = false) => {
    if (present.has(kind)) return;
    if (!force && !rng.chance(0.65)) return;
    present.add(kind);
    candidates.push({ ...make(), kind, weight: pickWeight() });
  };

  add("budgetFloor", () => {
    const raw = roundBudget(film.targetBudget * rng.range(0.8, 1.15));
    const amount = film.clientOffer
      ? Math.min(raw, film.clientOffer.budget)
      : raw;
    return {
      kind: "budgetFloor",
      label: `预算保底：至少 ${formatMoney(amount)}`,
      detail: "“这个预算，至少得是这个数。”",
      budget: amount,
    };
  });

  add("shootingDays", () => {
    const weeks = Math.max(
      TUNING.minWeeks,
      Math.round(baseWeeks * rng.range(1.0, 1.2)) + (director.temperament === "difficult" ? 1 : 0),
    );
    return {
      kind: "shootingDays",
      label: `拍摄周期：至少 ${weeks} 周`,
      detail: "“周期太紧，片子会死在日程表上。”",
      weeks,
    };
  });

  if (rng.chance(0.2 + auteur * 0.6)) {
    candidates.push({
      kind: "finalCut",
      weight: pickWeight(),
      label: "终剪权",
      detail: "“交到我手里的，必须是我剪的版本。”",
    });
    present.add("finalCut");
  }

  if (accessibleActors.length > 0 && rng.chance(0.35)) {
    const actor = rng.pick(accessibleActors);
    candidates.push({
      kind: "attachedActor",
      weight: pickWeight(),
      label: `指定主演：${actor.name}`,
      detail: `“我没有${actor.name}，就不接这部戏。”`,
      actorId: actor.id,
    });
    present.add("attachedActor");
  }

  const crew = director.collaborators.length > 0 && rng.chance(0.45)
    ? rng.pick(director.collaborators)
    : null;
  if (crew) {
    candidates.push({
      kind: "crew",
      weight: pickWeight(),
      label: `指定班底：${crew.name}（${crew.role}）`,
      detail: "“我们合作惯了，默契会出现在银幕上。”",
      crewMember: crew,
      effects: {
        quality: 2,
        typeFit: 1,
        costPct: clamp(crew.fee / film.targetBudget, 0.005, 0.05),
      },
    });
    present.add("crew");
  }

  if (rng.chance(0.25 + (director.fame / 100) * 0.2)) {
    const points = rng.int(2, 6);
    candidates.push({
      kind: "backendPoints",
      weight: pickWeight(),
      label: `后端分成：${points}%`,
      detail: "“片子成了，我也要分一口。”",
      points,
    });
    present.add("backendPoints");
  }

  if (rng.chance(0.15 + auteur * 0.35)) {
    candidates.push({
      kind: "festivalPremiere",
      weight: pickWeight(),
      label: "电影节首映",
      detail: "“它需要一个愿意认真看电影的地方。”",
    });
    present.add("festivalPremiere");
  }

  if (craftPool.length > 0 && rng.chance(0.45 + auteur * 0.3)) {
    const craft = rng.pick(craftPool);
    candidates.push({
      kind: "craft",
      weight: pickWeight(),
      label: craft.label,
      detail: craft.detail,
      effects: { ...craft.effects },
      constraint: craft.constraint,
    });
    present.add("craft");
  }

  // 至少 3 条，最多 4 条。
  if (candidates.length < 3) {
    const fallbackBuilders: (() => Omit<Demand, "id" | "weight"> | null)[] = [
      () => {
        const weeks = Math.max(TUNING.minWeeks, baseWeeks);
        return {
          kind: "shootingDays",
          label: `拍摄周期：至少 ${weeks} 周`,
          detail: "“周期太紧，片子会死在日程表上。”",
          weeks,
        };
      },
      () => ({
        kind: "finalCut",
        label: "终剪权",
        detail: "“交到我手里的，必须是我剪的版本。”",
      }),
      () => {
        const amount = film.clientOffer
          ? Math.min(film.targetBudget, film.clientOffer.budget)
          : film.targetBudget;
        return {
          kind: "budgetFloor",
          label: `预算保底：至少 ${formatMoney(amount)}`,
          detail: "“这个预算，至少得是这个数。”",
          budget: amount,
        };
      },
      () => {
        const craft = craftPool[0];
        if (!craft) return null;
        return {
          kind: "craft",
          label: craft.label,
          detail: craft.detail,
          effects: { ...craft.effects },
          constraint: craft.constraint,
        };
      },
    ];
    for (const builder of fallbackBuilders) {
      if (candidates.length >= 3) break;
      const made = builder();
      if (!made || present.has(made.kind)) continue;
      present.add(made.kind);
      candidates.push({ ...made, weight: pickWeight() });
    }
  }

  let finalCandidates = candidates;
  if (candidates.length > 4) {
    finalCandidates = rng.shuffle(candidates).slice(0, 4);
  }

  return finalCandidates.map((candidate, index) => ({
    ...candidate,
    id: `${film.id}-demand-${index}`,
  }));
}

export function getWalkAwayRisk(director: Director, denied: Demand[]): number {
  const risk = denied.reduce((total, demand) => {
    if (demand.weight === 3) return total + 0.25;
    if (demand.weight === 2) return total + 0.06;
    return total;
  }, 0);
  const multiplier =
    director.temperament === "difficult" ? 1.8 : director.temperament === "easy" ? 0.4 : 1;
  return Math.min(0.9, risk * multiplier);
}

function defaultPostOptions(): PostOptions {
  return { edit: "balanced", music: "library", vfx: "none" };
}

export interface FinancePlan {
  productionMin: number;
  directorFee: number;
  actorFees: number;
  techCost: number;
  demandCost: number;
  minBudget: number;
  minWeeks: number;
  studioShare: number;
  investorAmount: number;
  discount: number;
  cashOk: boolean;
  budgetOk: boolean;
  weeksOk: boolean;
  cycleLimit?: number;
}

export function getFinancePlan(state: GameState, film: Film): FinancePlan {
  const director = film.directorId
    ? state.market.directors.find((d) => d.id === film.directorId)
    : undefined;
  const original = film.isSequelOf
    ? state.films.find((f) => f.id === film.isSequelOf)
    : undefined;
  const repeatDirector =
    !!director && !!original && original.directorId === director.id;
  const discount = repeatDirector && director ? director.fee * TUNING.repeatDirector.discount : 0;
  const directorFee = director ? director.fee - discount : 0;
  const actors = [film.leadActorId, film.leadActressId]
    .map((id) => state.market.actors.find((actor) => actor.id === id))
    .filter((actor): actor is Actor => !!actor);
  const actorFees = actors.reduce((total, actor) => total + actor.fee, 0);
  const techCost = film.techIds.reduce(
    (total, techId) => total + (TECH_BY_ID[techId]?.costPct ?? 0) * film.targetBudget,
    0,
  );
  const demandCost = film.costPct * film.targetBudget;
  const productionMin = LINES[film.line].productionMin;
  const budgetFloor = film.demands
    .filter((d) => d.granted && d.demand.kind === "budgetFloor")
    .reduce((best, d) => Math.max(best, d.demand.budget ?? 0), 0);
  let required = productionMin + directorFee + actorFees + techCost + demandCost;
  if (budgetFloor > 0) required = Math.max(required, budgetFloor);
  const minBudget = roundBudget(Math.max(0, required));

  let minWeeks = filmBaseWeeks(film);
  for (const decision of film.demands) {
    if (decision.granted && decision.demand.kind === "shootingDays") {
      minWeeks = Math.max(minWeeks, decision.demand.weeks ?? 0);
    }
  }

  const investPct = film.financingOffer?.investPct ?? 0;
  const studioShare = Math.max(0, film.budget * (1 - investPct) - discount);
  const investorAmount = film.budget * investPct;
  const cycleTerm = film.financingOffer?.terms.find((term) => term.kind === "cycleLimit");
  const cycleLimit = film.clientOffer?.cycleLimit ?? cycleTerm?.limitWeeks;

  return {
    productionMin,
    directorFee,
    actorFees,
    techCost,
    demandCost,
    minBudget,
    minWeeks,
    studioShare,
    investorAmount,
    discount,
    cashOk: state.player.cash >= studioShare,
    budgetOk: film.budget >= minBudget,
    weeksOk: film.plannedWeeks >= minWeeks,
    cycleLimit,
  };
}

export function createProject(state: GameState, request: NewProjectRequest): GameState {
  const s = clone(state);
  if (s.bankrupt) return refuse(state, "公司已经破产，无法立项。");
  const line = request.line;
  if (line === "commercial") {
    const reasons = commercialUnlockReasons(s.player.ratings, s.player.cash);
    if (reasons.length > 0) {
      return refuse(state, `商业片尚未解锁：${reasons.join("；")}`);
    }
  }

  const rng = new Rng(s.rngState);
  let script: Script;
  let clientOffer: ClientOffer | undefined;
  let usedScriptId: string | undefined;

  if (request.line === "ad" || request.line === "short") {
    const offers = getClientOffers(s, request.line);
    clientOffer = offers.find((offer) => offer.id === request.clientOfferId);
    if (!clientOffer) return refuse(state, "这个客户报价已经过期。");
    if (genreAvailabilityReasons(s.date.year, s.player.ratings, GENRES[clientOffer.genre]).length > 0) {
      return refuse(state, "客户指定的题材目前还不可用。");
    }
    script = makeClientScript(s, clientOffer, rng);
  } else if (request.line === "indie" || request.line === "commercial") {
    const found = s.market.scripts.find((sc) => sc.id === request.scriptId);
    if (!found) return refuse(state, "这个剧本已经不在市场上。");
    const reasons = genreAvailabilityReasons(s.date.year, s.player.ratings, GENRES[found.genre]);
    if (reasons.length > 0) return refuse(state, `该题材尚未解锁：${reasons.join("；")}`);
    script = found;
    usedScriptId = found.id;
  } else if (request.line === "mockbuster") {
    const genreId = request.genre;
    const reasons = genreAvailabilityReasons(s.date.year, s.player.ratings, GENRES[genreId]);
    if (reasons.length > 0) return refuse(state, `这个题材尚未解锁：${reasons.join("；")}`);
    const existingTitles = new Set([
      ...s.market.scripts.map((sc) => sc.title),
      ...s.films.map((f) => f.title),
    ]);
    script = makeScript(s, rng, genreId, [28, 55], existingTitles);
  } else {
    return refuse(state, "未知的项目类型。");
  }

  const targetBudget = clientOffer
    ? clientOffer.budget
    : targetBudgetFor(line, script.genre, script.quality);
  const baseWeeks = clientOffer
    ? Math.max(TUNING.minWeeks, clientOffer.baseWeeks)
    : baseWeeksFor(line, script.genre);

  const film: Film = {
    id: `film-${s.nextId++}`,
    title: script.title,
    line,
    genre: script.genre,
    stage: "financing",
    studioId: s.player.id,
    isPlayer: true,
    createdAt: { ...s.date },
    script,
    clientOffer,
    financingOffers: undefined,
    financingOffer: undefined,
    directorId: undefined,
    demands: [],
    leadActorId: undefined,
    leadActressId: undefined,
    attachedActorId: undefined,
    budget: targetBudget,
    targetBudget,
    plannedWeeks: baseWeeks,
    weeksElapsed: 0,
    weeksRemaining: 0,
    techIds: [],
    post: defaultPostOptions(),
    marketingLevel: "none",
    event: undefined,
    eventTriggered: false,
    eventResolved: false,
    eventActive: false,
    satisfaction: 100,
    finalCut: false,
    festivalPremiere: false,
    directorBackend: 0,
    noCgi: false,
    maxLeadFame: undefined,
    costPct: 0,
    qualityBonus: 0,
    marketBonus: 0,
    typeFitBonus: 0,
    prestigeBonus: 0,
    isSequelOf: undefined,
    sequelEligible: undefined,
    sequelCreated: undefined,
  };
  if (LINES[line].featureFilm) film.financingOffers = makeFinancingOffers(s, film);
  if (usedScriptId) s.market.scripts = s.market.scripts.filter((sc) => sc.id !== usedScriptId);
  s.films.push(film);
  s.rngState = rng.state;
  addNews(s, `立项：《${film.title}》（${LINES[line].name} / ${GENRES[film.genre].name}）`);
  setNotice(
    s,
    `项目《${film.title}》已立项，请确认${clientOffer ? "客户条款" : "投资条款"}。`,
    "good",
  );
  return s;
}

export function confirmFinancing(state: GameState, filmId: string, offerId?: string): GameState {
  const s = clone(state);
  const film = s.films.find((f) => f.id === filmId);
  if (!film) return refuse(state, "找不到这个项目。");
  if (film.stage !== "financing") return refuse(state, "当前阶段不能确认融资条款。");
  if (film.clientOffer) {
    film.stage = "casting";
    setNotice(s, "客户条款已接受，进入组盘。", "good");
    return s;
  }
  if (!offerId) return refuse(state, "请选择一份投资方案。");
  const offer = film.financingOffers?.find((item) => item.id === offerId);
  if (!offer) return refuse(state, "这份投资方案已经不存在。");
  film.financingOffer = offer;
  film.stage = "casting";
  setNotice(s, "融资方案已确定，进入组盘。", "good");
  return s;
}

export function setFilmBudget(state: GameState, filmId: string, budget: number): GameState {
  const s = clone(state);
  const film = s.films.find((f) => f.id === filmId);
  if (!film) return refuse(state, "找不到这个项目。");
  if (film.stage !== "casting") return refuse(state, "只有组盘阶段可以调整预算。");
  if (film.clientOffer) return refuse(state, "客户项目的预算由客户报价决定。");
  film.budget = Math.round(clamp(budget, 0, TUNING.maxBudget));
  return s;
}

export function setFilmWeeks(state: GameState, filmId: string, weeks: number): GameState {
  const s = clone(state);
  const film = s.films.find((f) => f.id === filmId);
  if (!film) return refuse(state, "找不到这个项目。");
  if (film.stage !== "casting") return refuse(state, "只有组盘阶段可以调整周期。");
  film.plannedWeeks = Math.round(clamp(weeks, TUNING.minWeeks, TUNING.maxWeeks));
  return s;
}

export function toggleFilmTech(state: GameState, filmId: string, techId: TechId): GameState {
  const s = clone(state);
  const film = s.films.find((f) => f.id === filmId);
  if (!film) return refuse(state, "找不到这个项目。");
  if (film.stage !== "casting") return refuse(state, "只有组盘阶段可以选择科技。");
  if (film.techIds.includes(techId)) {
    film.techIds = film.techIds.filter((id) => id !== techId);
    return s;
  }
  const available = availableProductionTechs(s, film);
  if (!available.some((tech) => tech.id === techId)) {
    return refuse(state, "这项科技现在还不能用于这个项目。");
  }
  film.techIds = [...film.techIds, techId];
  return s;
}

export function setLeadActor(
  state: GameState,
  filmId: string,
  gender: "male" | "female",
  actorId: string | null,
): GameState {
  const s = clone(state);
  const film = s.films.find((f) => f.id === filmId);
  if (!film) return refuse(state, "找不到这个项目。");
  if (film.stage !== "casting") return refuse(state, "只有组盘阶段可以调整主演。");
  const field = gender === "male" ? "leadActorId" : "leadActressId";
  const current = film[field];

  if (!actorId) {
    if (current && film.attachedActorId === current) {
      return refuse(state, "导演指定了这位主演，不能取消。");
    }
    film[field] = undefined;
    return s;
  }

  const actor = s.market.actors.find((item) => item.id === actorId);
  if (!actor) return refuse(state, "找不到这位演员。");
  if (actor.gender !== gender) return refuse(state, "演员性别与这个位置不符。");
  if (actor.minTier > studioTier(s.player.ratings)) {
    return refuse(state, `这位演员需要公司等级达到 ${actor.minTier}。`);
  }
  if (film.maxLeadFame !== undefined && actor.fame > film.maxLeadFame) {
    return refuse(state, `导演要求主角知名度不超过 ${film.maxLeadFame}。`);
  }
  if (film.attachedActorId) {
    const attached = s.market.actors.find((item) => item.id === film.attachedActorId);
    if (attached && attached.gender === gender && attached.id !== actor.id) {
      return refuse(state, `导演指定了${attached.name}出演这个位置。`);
    }
  }
  const other = gender === "male" ? film.leadActressId : film.leadActorId;
  if (other === actor.id) return refuse(state, "同一位演员不能同时占据两个主演位置。");
  film[field] = actor.id;
  return s;
}

export function clearDirector(state: GameState, filmId: string): GameState {
  const s = clone(state);
  const film = s.films.find((f) => f.id === filmId);
  if (!film) return refuse(state, "找不到这个项目。");
  if (film.stage !== "casting") return refuse(state, "只有组盘阶段可以更换导演。");
  if (!film.directorId) return s;

  const attachedId = film.attachedActorId;
  if (attachedId) {
    const attached = s.market.actors.find((actor) => actor.id === attachedId);
    if (attached?.gender === "male" && film.leadActorId === attachedId) film.leadActorId = undefined;
    if (attached?.gender === "female" && film.leadActressId === attachedId) film.leadActressId = undefined;
  }
  film.directorId = undefined;
  film.demands = [];
  film.attachedActorId = undefined;
  film.finalCut = false;
  film.festivalPremiere = false;
  film.directorBackend = 0;
  film.noCgi = false;
  film.maxLeadFame = undefined;
  film.costPct = 0;
  film.qualityBonus = 0;
  film.marketBonus = 0;
  film.typeFitBonus = 0;
  film.prestigeBonus = 0;
  film.satisfaction = 100;
  setNotice(s, "已解除导演合约，可以重新选择导演。");
  return s;
}

export function signDirector(
  state: GameState,
  filmId: string,
  directorId: string,
  grantedIds: string[],
): GameState {
  const s = clone(state);
  const film = s.films.find((f) => f.id === filmId);
  if (!film) return refuse(state, "找不到这个项目。");
  if (film.stage !== "casting") return refuse(state, "只有组盘阶段可以跟导演谈判。");
  if (film.directorId) return refuse(state, "已经签过导演了；如需更换，请先解除合约。");
  const director = s.market.directors.find((item) => item.id === directorId);
  if (!director) return refuse(state, "找不到这位导演。");
  if (director.minTier > studioTier(s.player.ratings)) {
    return refuse(state, `这位导演需要公司等级达到 ${director.minTier}。`);
  }

  const demands = getDemandSheet(s, film, director);
  const decisions: DemandDecision[] = demands.map((demand) => ({
    demand,
    granted: grantedIds.includes(demand.id),
  }));
  const denied = decisions.filter((decision) => !decision.granted).map((item) => item.demand);
  const risk = getWalkAwayRisk(director, denied);
  const rng = new Rng(s.rngState);
  const walks = rng.chance(risk);
  s.rngState = rng.state;
  if (walks) {
    addNews(s, `${director.name}因创作分歧退出《${film.title}》。`);
    setNotice(s, `${director.name}拒绝签约，只能重新选导演。`, "bad");
    return s;
  }

  film.directorId = director.id;
  film.demands = decisions;
  film.attachedActorId = undefined;
  film.finalCut = false;
  film.festivalPremiere = false;
  film.directorBackend = 0;
  film.noCgi = false;
  film.maxLeadFame = undefined;
  film.costPct = 0;
  film.qualityBonus = 0;
  film.marketBonus = 0;
  film.typeFitBonus = 0;
  film.prestigeBonus = 0;
  film.satisfaction = 100;

  for (const decision of decisions) {
    const demand = decision.demand;
    if (!decision.granted) {
      film.satisfaction -= 10 * demand.weight;
      continue;
    }
    if (demand.effects) {
      film.qualityBonus += demand.effects.quality ?? 0;
      film.marketBonus += demand.effects.market ?? 0;
      film.typeFitBonus += demand.effects.typeFit ?? 0;
      film.prestigeBonus += demand.effects.prestige ?? 0;
      film.costPct += demand.effects.costPct ?? 0;
    }
    switch (demand.kind) {
      case "finalCut":
        film.finalCut = true;
        break;
      case "festivalPremiere":
        film.festivalPremiere = true;
        break;
      case "backendPoints":
        film.directorBackend = demand.points ?? 0;
        break;
      case "attachedActor": {
        film.attachedActorId = demand.actorId;
        const actor = s.market.actors.find((item) => item.id === demand.actorId);
        if (actor) {
          if (actor.gender === "male") film.leadActorId = actor.id;
          else film.leadActressId = actor.id;
        }
        break;
      }
      case "craft":
        if (demand.constraint === "noCgi") film.noCgi = true;
        if (demand.constraint === "unknownLeads") film.maxLeadFame = 45;
        break;
      default:
        break;
    }
  }
  film.satisfaction = clamp(film.satisfaction, 0, 100);

  if (film.noCgi) {
    film.techIds = film.techIds.filter(
      (id) => id !== "cgi" && id !== "motionCapture" && id !== "cgAnimation",
    );
  }
  if (film.maxLeadFame !== undefined) {
    const male = s.market.actors.find((actor) => actor.id === film.leadActorId);
    const female = s.market.actors.find((actor) => actor.id === film.leadActressId);
    if (male && male.fame > film.maxLeadFame) film.leadActorId = undefined;
    if (female && female.fame > film.maxLeadFame) film.leadActressId = undefined;
  }

  addNews(s, `${director.name}签约执导《${film.title}》。`);
  setNotice(s, `${director.name}已签约；接下来完成选角和预算，然后开机。`, "good");
  return s;
}

export function startShooting(state: GameState, filmId: string): GameState {
  const s = clone(state);
  const film = s.films.find((f) => f.id === filmId);
  if (!film) return refuse(state, "找不到这个项目。");
  if (film.stage !== "casting") return refuse(state, "当前阶段不能开机。");
  if (!film.directorId) return refuse(state, "请先选一位导演。");
  if (!film.leadActorId && !film.leadActressId) return refuse(state, "至少需要一位主演。");

  const plan = getFinancePlan(s, film);
  if (!plan.budgetOk) return refuse(state, `预算低于最低要求 ${formatMoney(plan.minBudget)}。`);
  if (!plan.weeksOk) return refuse(state, `拍摄周期至少需要 ${plan.minWeeks} 周。`);
  if (!plan.cashOk) return refuse(state, `现金不足：需要先支付 ${formatMoney(plan.studioShare)}。`);

  if (film.attachedActorId) {
    if (film.leadActorId !== film.attachedActorId && film.leadActressId !== film.attachedActorId) {
      return refuse(state, "导演指定的主演还没有确定。");
    }
  }
  if (film.maxLeadFame !== undefined) {
    for (const id of [film.leadActorId, film.leadActressId]) {
      const actor = s.market.actors.find((item) => item.id === id);
      if (actor && actor.fame > film.maxLeadFame) {
        return refuse(state, `导演要求主角知名度不超过 ${film.maxLeadFame}。`);
      }
    }
  }
  const availableTech = new Set(availableProductionTechs(s, film).map((tech) => tech.id));
  if (film.techIds.some((id) => !availableTech.has(id))) {
    return refuse(state, "有科技尚未解锁或与导演要求冲突，请重新选择。");
  }

  s.player.cash = Math.round(s.player.cash - plan.studioShare);
  film.stage = "shooting";
  film.weeksElapsed = 0;
  film.weeksRemaining = film.plannedWeeks;
  film.eventTriggered = false;
  film.eventResolved = false;
  film.eventActive = false;

  const eventRng = new Rng(hashString(`${s.seed}:event:${film.id}`));
  const candidates = FILM_EVENTS.filter((event) => !event.lines || event.lines.includes(film.line));
  const template = eventRng.pick(candidates);
  film.event = {
    id: template.id,
    title: template.title,
    body: template.body,
    options: template.options.map((option) => ({ ...option })),
  };

  addNews(s, `《${film.title}》开机，计划 ${film.plannedWeeks} 周。`);
  setNotice(s, "剧组已开机。时间会自动推进，遇到事件会自动停下。", "good");
  return s;
}

export function hasPendingDecision(state: GameState): boolean {
  if (state.pendingYearEnd) return true;
  return state.films.some(
    (film) =>
      film.stage === "financing" ||
      film.stage === "casting" ||
      film.stage === "post" ||
      film.stage === "marketing" ||
      (film.stage === "shooting" && film.eventActive),
  );
}

export function canAutoAdvance(state: GameState): boolean {
  return !state.bankrupt && !state.pendingYearEnd && !hasPendingDecision(state);
}

function nextDate(date: GameDate): { date: GameDate; yearChanged: boolean } {
  let year = date.year;
  let month = date.month;
  let week = date.week + 1;
  if (week > 4) {
    week = 1;
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return { date: { year, month, week }, yearChanged: year !== date.year };
}

export function advanceWeek(state: GameState): GameState {
  if (state.bankrupt || hasPendingDecision(state)) return state;
  const s = clone(state);
  const rng = new Rng(s.rngState);
  const oldYear = s.date.year;
  const next = nextDate(s.date);
  s.date = next.date;
  const hadShooting = s.films.some((film) => film.stage === "shooting");

  for (const film of s.films) {
    if (film.stage !== "shooting" || film.eventActive) continue;
    film.weeksElapsed += 1;
    film.weeksRemaining = Math.max(0, film.weeksRemaining - 1);
    const triggerAt = Math.max(1, Math.floor(film.plannedWeeks / 2));
    if (!film.eventTriggered && film.weeksElapsed >= triggerAt) {
      film.eventTriggered = true;
      if (film.event && !film.eventResolved) film.eventActive = true;
    }
    if (film.weeksRemaining <= 0 && !film.eventActive) {
      film.weeksRemaining = 0;
      film.stage = "post";
    }
  }

  if (hadShooting) {
    const ratingSum =
      s.player.ratings.prestige + s.player.ratings.commercial + s.player.ratings.production;
    const overhead = TUNING.overheadBase + ratingSum * TUNING.overheadPerRating;
    s.player.cash = Math.round(s.player.cash - overhead);
  }
  if (s.player.cash < 0) s.negativeWeeks += 1;
  else s.negativeWeeks = 0;

  if (s.negativeWeeks >= TUNING.bankruptcyWeeks) {
    s.bankrupt = true;
    addNews(s, "yeahtoofun 无法偿还债务，宣告破产。");
    setNotice(s, "公司破产了。", "bad");
  }

  if (next.yearChanged && !s.bankrupt) {
    handleYearEnd(s, oldYear, rng);
  }
  s.rngState = rng.state;
  return s;
}

export function resolveEvent(state: GameState, filmId: string, optionId: string): GameState {
  const s = clone(state);
  const film = s.films.find((f) => f.id === filmId);
  if (!film) return refuse(state, "找不到这个项目。");
  if (!film.eventActive || !film.event) return refuse(state, "现在没有需要处理的片场事件。");
  const option = film.event.options.find((item) => item.id === optionId);
  if (!option) return refuse(state, "找不到这个选项。");

  if (option.cancel) {
    film.stage = "cancelled";
    film.eventActive = false;
    film.eventResolved = true;
    addNews(s, `《${film.title}》因片场事件停拍。`);
    setNotice(s, `《${film.title}》停止了制作。`, "bad");
    return s;
  }

  if (option.costPct) s.player.cash = Math.round(s.player.cash - film.budget * option.costPct);
  if (option.weeks) film.weeksRemaining += option.weeks;
  if (option.quality) film.qualityBonus += option.quality;
  if (option.market) film.marketBonus += option.market;
  if (option.typeFit) film.typeFitBonus += option.typeFit;
  if (option.satisfaction) {
    film.satisfaction = clamp(film.satisfaction + option.satisfaction, 0, 100);
  }
  film.eventActive = false;
  film.eventResolved = true;
  if (film.weeksRemaining <= 0) film.stage = "post";
  addNews(s, `《${film.title}》片场事件：${option.label}。`);
  setNotice(s, `已处理：${option.label}。`, "info");
  return s;
}

function normalizePost(film: Film, post: PostOptions): PostOptions {
  const next = { ...post };
  if (film.finalCut) next.edit = "director";
  if (film.noCgi && next.vfx === "digital") next.vfx = "practical";
  return next;
}

export function postCostFor(film: Film, post: PostOptions): number {
  const normalized = normalizePost(film, post);
  const costPct =
    (normalized.music === "original" ? TUNING.post.musicOriginalCostPct : 0) +
    (normalized.vfx === "digital" ? TUNING.post.vfxDigitalCostPct : 0);
  return Math.round(film.budget * costPct);
}

export function confirmPost(state: GameState, filmId: string, post: PostOptions): GameState {
  const s = clone(state);
  const film = s.films.find((f) => f.id === filmId);
  if (!film) return refuse(state, "找不到这个项目。");
  if (film.stage !== "post") return refuse(state, "当前阶段不能进入后期确认。");
  const normalized = normalizePost(film, post);
  const cost = postCostFor(film, normalized);
  s.player.cash = Math.round(s.player.cash - cost);
  film.post = normalized;
  film.stage = "marketing";
  setNotice(
    s,
    cost > 0 ? `后期完成，支付 ${formatMoney(cost)}，进入宣发。` : "后期完成，进入宣发。",
    "good",
  );
  return s;
}

interface FilmOutcome {
  score: FilmScore;
  gross: number;
  expectedGross: number;
}

function computeOutcome(state: GameState, film: Film, rng: Rng): FilmOutcome {
  const director = state.market.directors.find((d) => d.id === film.directorId);
  const leadActors = [film.leadActorId, film.leadActressId]
    .map((id) => state.market.actors.find((actor) => actor.id === id))
    .filter((actor): actor is Actor => !!actor);
  const avgLeadCraft = leadActors.length
    ? average(leadActors.map((actor) => actor.craft))
    : 40;
  const starFame = leadActors.length ? Math.max(...leadActors.map((actor) => actor.fame)) : 20;
  const avgActorFit = leadActors.length
    ? average(leadActors.map((actor) => actor.genreAffinity[film.genre] ?? 50))
    : 45;
  const directorCraft = director?.craft ?? 40;
  const directorAffinity = director?.genreAffinity[film.genre] ?? 45;
  const originalFilm = film.isSequelOf
    ? state.films.find((item) => item.id === film.isSequelOf)
    : undefined;
  const repeatDirectorBonus =
    director && originalFilm && originalFilm.directorId === director.id
      ? TUNING.repeatDirector.quality
      : 0;

  const productionTechs = film.techIds
    .map((id) => TECH_BY_ID[id])
    .filter((tech) => !!tech && tech.mode === "production");
  const distributionTechs = availableDistributionTechs(state, film);
  const techQuality = productionTechs.reduce((total, tech) => total + (tech.quality ?? 0), 0);
  const techTypeFit = productionTechs.reduce((total, tech) => total + (tech.typeFit ?? 0), 0);
  const techMarket = productionTechs.reduce((total, tech) => total + (tech.market ?? 0), 0);
  const boxOfficePct = [...productionTechs, ...distributionTechs].reduce(
    (total, tech) => total + (tech.boxOfficePct ?? 0),
    0,
  );
  const bluray = distributionTechs.some((tech) => tech.id === "bluray");
  const genreHeat = state.market.genreHeat[film.genre];
  const marketing = TUNING.marketing[film.marketingLevel];

  const editQuality =
    film.post.edit === "director" ? 3 : film.post.edit === "commercial" ? -1 : 1;
  const editMarket =
    film.post.edit === "director" ? -2 : film.post.edit === "commercial" ? 3 : 1;
  const musicQuality = film.post.music === "original" ? 2 : -1;
  const vfxQuality =
    film.post.vfx === "practical" ? 1 : film.post.vfx === "digital" ? 2 : -2;
  const vfxTypeFit = film.post.vfx === "practical" ? 1 : film.post.vfx === "digital" ? 2 : -1;

  const budgetAdequacy = clamp((film.budget / Math.max(1, film.targetBudget)) * 10, 4, 15);
  const satisfactionEffect = (film.satisfaction - 100) * 0.25;

  const quality = clamp(
    30 +
      directorCraft * 0.25 +
      film.script.quality * 0.2 +
      avgLeadCraft * 0.1 +
      budgetAdequacy +
      techQuality +
      film.qualityBonus +
      editQuality +
      musicQuality +
      vfxQuality +
      satisfactionEffect +
      repeatDirectorBonus +
      rng.range(-5, 5),
    0,
    100,
  );
  const typeFit = clamp(
    40 +
      directorAffinity * 0.35 +
      avgActorFit * 0.15 +
      techTypeFit +
      film.typeFitBonus +
      vfxTypeFit +
      rng.range(-5, 5),
    0,
    100,
  );
  const cycle = clamp(
    100 - Math.max(0, film.weeksElapsed - film.plannedWeeks) * 10,
    0,
    100,
  );
  const market = clamp(
    25 +
      quality * 0.3 +
      typeFit * 0.15 +
      marketing.bonus +
      starFame * 0.12 +
      (film.script.buzz - 50) * 0.1 +
      (genreHeat - 1) * 15 +
      (film.festivalPremiere ? 5 : 0) +
      techMarket +
      film.marketBonus +
      rng.range(-5, 5),
    0,
    100,
  );

  let gross = 0;
  let expectedGross = 0;
  let boxOfficeScore: number;

  if (LINES[film.line].featureFilm) {
    const baseMultiple = lineGrossMultiple(film.line);
    expectedGross =
      film.budget *
      baseMultiple *
      genreHeat *
      (0.85 + (film.script.quality / 100) * 0.3) *
      (0.85 + (starFame / 100) * 0.35) *
      (1 + boxOfficePct) *
      (film.isSequelOf ? TUNING.sequelGrossMult : 1);
    const actualFactor =
      clamp(0.5 + (quality / 100) * 0.45 + (market / 100) * 0.45, 0.2, 2.0) *
      rng.range(0.75, 1.25);
    gross = expectedGross * actualFactor;
    boxOfficeScore = clamp(50 + (actualFactor - 1) * 70, 0, 100);
  } else if (film.line === "short") {
    boxOfficeScore = clamp(
      30 +
        quality * 0.35 +
        typeFit * 0.15 +
        (film.festivalPremiere ? 10 : 0) +
        (film.script.buzz - 50) * 0.1 +
        rng.range(-5, 5),
      0,
      100,
    );
  } else {
    boxOfficeScore = clamp(50 + (quality - 50) * 0.6 + (cycle - 85) * 0.2, 0, 100);
  }

  const composite =
    quality * TUNING.scoreWeights.quality +
    typeFit * TUNING.scoreWeights.typeFit +
    market * TUNING.scoreWeights.market +
    cycle * TUNING.scoreWeights.cycle +
    boxOfficeScore * TUNING.scoreWeights.boxOffice;

  return {
    score: {
      cycle,
      typeFit,
      quality,
      market,
      boxOffice: boxOfficeScore,
      composite,
    },
    gross,
    expectedGross,
  };
}

function applyScoreToRatings(ratings: Ratings, score: FilmScore, line: LineId): Ratings {
  const factor =
    line === "ad" ? 0.25 : line === "short" ? 0.5 : line === "mockbuster" ? 0.8 : line === "indie" ? 1 : 1.2;
  const prestigeDelta =
    clamp((score.quality - 55) / 100, -0.12, 0.28) * 0.8 * factor;
  const commercialDelta =
    clamp((score.boxOffice - 50) / 100, -0.15, 0.3) * 0.7 * factor +
    clamp((score.market - 50) / 100, -0.1, 0.2) * 0.5 * factor;
  const productionDelta =
    clamp((score.quality - 55) / 100, -0.1, 0.25) * 0.6 * factor +
    clamp((score.cycle - 65) / 100, -0.15, 0.1) * 0.4 * factor;
  return {
    prestige: clamp(ratings.prestige + prestigeDelta, 1, 5),
    commercial: clamp(ratings.commercial + commercialDelta, 1, 5),
    production: clamp(ratings.production + productionDelta, 1, 5),
  };
}

export function releaseFilm(
  state: GameState,
  filmId: string,
  marketingLevel: MarketingLevel,
): GameState {
  const s = clone(state);
  const film = s.films.find((f) => f.id === filmId);
  if (!film) return refuse(state, "找不到这个项目。");
  if (film.stage !== "marketing") return refuse(state, "当前阶段不能上映或交付。");

  const feature = LINES[film.line].featureFilm;
  film.marketingLevel = feature ? marketingLevel : "none";
  const rng = new Rng(s.rngState);
  const outcome = computeOutcome(s, film, rng);
  film.score = outcome.score;
  film.gross = outcome.gross;
  film.expectedGross = outcome.expectedGross;
  film.weeksRemaining = 0;

  const notes: string[] = [];
  let studioRevenue = 0;
  let investorRevenue = 0;
  let marketingSpend = 0;

  if (feature) {
    const distributionTechs = availableDistributionTechs(s, film);
    const bluray = distributionTechs.some((tech) => tech.id === "bluray");
    const totalStudioReceipts =
      outcome.gross *
      (TUNING.revenue.theatricalShare +
        TUNING.revenue.homeVideoShare * (bluray ? 1.25 : 1) +
        TUNING.revenue.tvShare);
    const revenueShare = film.financingOffer?.revenueShare ?? 0;
    investorRevenue = totalStudioReceipts * revenueShare;
    studioRevenue = totalStudioReceipts - investorRevenue;
    if (film.directorBackend > 0) {
      studioRevenue *= 1 - film.directorBackend / 100;
    }
    for (const term of film.financingOffer?.terms ?? []) {
      if (term.kind === "cycleLimit" && term.limitWeeks && film.weeksElapsed > term.limitWeeks) {
        studioRevenue -= film.budget * (term.penaltyPct ?? 0.05);
        notes.push("周期条款违约");
      }
      if (
        term.kind === "boxOfficeBet" &&
        term.targetGross &&
        outcome.gross < term.targetGross
      ) {
        studioRevenue -= film.budget * (term.penaltyPct ?? 0.05);
        notes.push("票房对赌未达标");
      }
    }
    const marketing = TUNING.marketing[film.marketingLevel];
    const internetMarketing = distributionTechs.some((tech) => tech.id === "internetMarketing");
    marketingSpend = film.budget * marketing.costPct * (internetMarketing ? 0.85 : 1);
    s.player.cash = Math.round(s.player.cash + studioRevenue - marketingSpend);
  } else if (film.line === "short") {
    let fee = film.clientOffer?.fee ?? 0;
    const limit = film.clientOffer?.cycleLimit;
    if (limit && film.weeksElapsed > limit) {
      fee *= 1 - (film.clientOffer?.penaltyPct ?? 0.2);
      notes.push("客户周期条款违约");
    }
    const distributionRevenue = film.budget * (0.2 + (outcome.score.boxOffice / 100) * 0.8);
    studioRevenue = fee + distributionRevenue;
    s.player.cash = Math.round(s.player.cash + studioRevenue);
  } else {
    let fee = film.clientOffer?.fee ?? 0;
    const limit = film.clientOffer?.cycleLimit;
    if (limit && film.weeksElapsed > limit) {
      fee *= 1 - (film.clientOffer?.penaltyPct ?? 0.2);
      notes.push("客户周期条款违约");
    }
    studioRevenue = fee;
    s.player.cash = Math.round(s.player.cash + studioRevenue);
  }

  film.studioRevenue = studioRevenue;
  film.investorRevenue = investorRevenue;
  film.marketingSpend = marketingSpend;

  const nextRatings = applyScoreToRatings(s.player.ratings, outcome.score, film.line);
  nextRatings.prestige = clamp(
    nextRatings.prestige + film.prestigeBonus * 0.01 + (film.festivalPremiere ? 0.03 : 0),
    1,
    5,
  );
  s.player.ratings = nextRatings;

  film.sequelEligible =
    feature &&
    (outcome.score.boxOffice >= TUNING.sequelThreshold.boxOffice ||
      outcome.score.market >= TUNING.sequelThreshold.market);
  film.sequelCreated = false;
  film.releasedYear = s.date.year;
  film.stage = "released";

  const fifthLabel = feature ? "票房表现" : film.line === "short" ? "发行与回收" : "客户满意度";
  film.summary =
    `制作周期 ${Math.round(outcome.score.cycle)} / 类型契合 ${Math.round(outcome.score.typeFit)} / ` +
    `制作质量 ${Math.round(outcome.score.quality)} / 市场反响 ${Math.round(outcome.score.market)} / ` +
    `${fifthLabel} ${Math.round(outcome.score.boxOffice)}` +
    (notes.length > 0 ? `（${notes.join("，")}）` : "");

  if (feature) {
    addNews(
      s,
      `《${film.title}》上映，票房 ${formatMoney(outcome.gross)}，制作质量 ${Math.round(outcome.score.quality)}。`,
    );
  } else if (film.line === "short") {
    addNews(s, `短片《${film.title}》完成交付，回收 ${formatMoney(studioRevenue)}。`);
  } else {
    addNews(s, `广告《${film.title}》完成交付，客户支付 ${formatMoney(studioRevenue)}。`);
  }
  setNotice(
    s,
    feature
      ? `《${film.title}》上映完成，${film.score.composite >= 65 ? "反响不错。" : "结果一般。"}`
      : `《${film.title}》已交付。`,
    feature && film.score.composite >= 65 ? "good" : "info",
  );
  s.rngState = rng.state;
  return s;
}

function makeSequelTitle(title: string): string {
  const match = title.match(/^(.*?)(\d+)$/);
  if (match) return `${match[1]}${Number(match[2]) + 1}`;
  return `${title} 2`;
}

export function createSequel(state: GameState, originalId: string): GameState {
  const s = clone(state);
  const original = s.films.find((f) => f.id === originalId);
  if (!original) return refuse(state, "找不到原影片。");
  if (original.stage !== "released") return refuse(state, "只有已上映的影片可以做续集。");
  if (!LINES[original.line].featureFilm) return refuse(state, "短片和广告不能立项续集。");
  if (!original.sequelEligible) return refuse(state, "这部影片的票房或口碑还没有达到续集门槛。");
  if (original.sequelCreated) return refuse(state, "这部影片已经有续集项目了。");
  if (original.line === "commercial") {
    const reasons = commercialUnlockReasons(s.player.ratings, s.player.cash);
    if (reasons.length > 0) return refuse(state, `商业片尚未解锁：${reasons.join("；")}`);
  }

  const script: Script = {
    id: `script-${s.nextId++}`,
    title: makeSequelTitle(original.title),
    genre: original.genre,
    quality: Math.round(clamp(original.script.quality + 5, 30, 95)),
    buzz: Math.round(clamp((original.score?.market ?? 50) + 5, 20, 95)),
    concept: `续集：${original.script.concept}`,
    writerName: original.script.writerName,
  };
  const targetBudget = roundBudget(
    Math.max(
      original.targetBudget * 1.2,
      targetBudgetFor(original.line, original.genre, script.quality),
    ),
  );
  const baseWeeks = Math.max(
    TUNING.minWeeks,
    Math.round(original.plannedWeeks * 1.1),
  );
  const film: Film = {
    id: `film-${s.nextId++}`,
    title: script.title,
    line: original.line,
    genre: original.genre,
    stage: "financing",
    studioId: s.player.id,
    isPlayer: true,
    createdAt: { ...s.date },
    script,
    clientOffer: undefined,
    financingOffers: undefined,
    financingOffer: undefined,
    directorId: undefined,
    demands: [],
    leadActorId: undefined,
    leadActressId: undefined,
    attachedActorId: undefined,
    budget: targetBudget,
    targetBudget,
    plannedWeeks: baseWeeks,
    weeksElapsed: 0,
    weeksRemaining: 0,
    techIds: [],
    post: defaultPostOptions(),
    marketingLevel: "none",
    event: undefined,
    eventTriggered: false,
    eventResolved: false,
    eventActive: false,
    satisfaction: 100,
    finalCut: false,
    festivalPremiere: false,
    directorBackend: 0,
    noCgi: false,
    maxLeadFame: undefined,
    costPct: 0,
    qualityBonus: 0,
    marketBonus: 0,
    typeFitBonus: 0,
    prestigeBonus: 0,
    isSequelOf: original.id,
    sequelEligible: undefined,
    sequelCreated: undefined,
  };
  film.financingOffers = makeFinancingOffers(s, film);
  original.sequelCreated = true;
  s.films.push(film);
  addNews(s, `立项续集：《${film.title}》（沿用《${original.title}》的类型）。`);
  setNotice(s, `续集《${film.title}》已立项。若沿用同一位导演，会有质量加成和导演费折扣。`, "good");
  return s;
}

export function cancelFilm(state: GameState, filmId: string): GameState {
  const s = clone(state);
  const film = s.films.find((f) => f.id === filmId);
  if (!film) return refuse(state, "找不到这个项目。");
  if (film.stage === "released") return refuse(state, "已上映的影片不能中止。");
  if (film.stage === "cancelled") return refuse(state, "这个项目已经中止了。");
  film.stage = "cancelled";
  film.eventActive = false;
  addNews(s, `《${film.title}》项目中止。`);
  setNotice(s, `《${film.title}》已中止，已投入的资金不会退回。`, "bad");
  return s;
}

export function dismissYearEnd(state: GameState): GameState {
  const s = clone(state);
  delete s.pendingYearEnd;
  return s;
}

export function clearNotice(state: GameState): GameState {
  const s = clone(state);
  delete s.notice;
  return s;
}

// ---------------------------------------------------------------------------
// AI rivals, awards, ranking
// ---------------------------------------------------------------------------

function generateAiFeature(s: GameState, rival: Studio, year: number, rng: Rng): IndustryFilm {
  const available = availableGenresFor(year, rival.ratings);
  const pool = available.length > 0 ? available : [GENRES.drama];
  const genre = rng.pick(pool);
  const commercialReady = commercialUnlockReasons(rival.ratings, rival.cash).length === 0;
  const line: LineId =
    commercialReady && rng.chance(0.35)
      ? "commercial"
      : rng.chance(0.5)
        ? "mockbuster"
        : "indie";
  const heat = s.market.genreHeat[genre.id];
  const budget = roundBudget(LINES[line].baseBudget * genre.budgetMult * rng.range(0.9, 1.2));
  const quality = clamp(
    35 + rival.ratings.production * 8 + (heat - 1) * 10 + rng.range(-10, 10) + (line === "commercial" ? 5 : 0),
    0,
    100,
  );
  const typeFit = clamp(50 + rng.range(-12, 12), 0, 100);
  const market = clamp(
    35 + rival.ratings.commercial * 8 + (heat - 1) * 20 + rng.range(-10, 10),
    0,
    100,
  );
  const cycle = clamp(70 + rng.range(0, 25), 0, 100);
  const actualFactor =
    clamp(0.5 + (quality / 100) * 0.4 + (market / 100) * 0.4 + rng.range(-0.15, 0.15), 0.2, 2.0);
  const boxOffice = clamp(50 + (actualFactor - 1) * 70, 0, 100);
  const composite =
    quality * TUNING.scoreWeights.quality +
    typeFit * TUNING.scoreWeights.typeFit +
    market * TUNING.scoreWeights.market +
    cycle * TUNING.scoreWeights.cycle +
    boxOffice * TUNING.scoreWeights.boxOffice;
  const expectedGross =
    budget *
    lineGrossMultiple(line) *
    heat *
    (0.85 + (rival.ratings.commercial / 100) * 0.3) *
    rng.range(0.9, 1.15);
  const gross = expectedGross * actualFactor;
  const title = makeFilmTitle(rng, genre.id);
  const film: IndustryFilm = {
    id: `rival-film-${s.nextId++}`,
    studioId: rival.id,
    studioName: rival.name,
    title,
    line,
    genre: genre.id,
    year,
    directorName: rng.pick([...MALE_NAMES, ...FEMALE_NAMES]),
    leadActorName: rng.pick(MALE_NAMES),
    leadActorScore: clamp(45 + rng.range(-15, 15) + (quality - 50) * 0.15, 0, 100),
    leadActressName: rng.pick(FEMALE_NAMES),
    leadActressScore: clamp(45 + rng.range(-15, 15) + (quality - 50) * 0.15, 0, 100),
    score: { cycle, typeFit, quality, market, boxOffice, composite },
    gross,
  };
  rival.cash = Math.max(0, rival.cash + gross * 0.35 - budget * 0.5);
  rival.ratings = applyScoreToRatings(rival.ratings, film.score, line);
  addNews(s, `${rival.name}推出《${title}》（${GENRES[genre.id].name}）。`);
  return film;
}

function generateAiShort(s: GameState, rival: Studio, year: number, rng: Rng): IndustryFilm {
  const available = availableGenresFor(year, rival.ratings);
  const pool = available.length > 0 ? available : [GENRES.drama];
  const genre = rng.pick(pool);
  const heat = s.market.genreHeat[genre.id];
  const quality = clamp(35 + rival.ratings.production * 7 + rng.range(-8, 8), 0, 100);
  const typeFit = clamp(50 + rng.range(-12, 12), 0, 100);
  const market = clamp(35 + rival.ratings.commercial * 6 + (heat - 1) * 15 + rng.range(-10, 10), 0, 100);
  const cycle = clamp(70 + rng.range(0, 25), 0, 100);
  const distribution = clamp(35 + quality * 0.35 + rng.range(-10, 20), 0, 100);
  const composite =
    quality * TUNING.scoreWeights.quality +
    typeFit * TUNING.scoreWeights.typeFit +
    market * TUNING.scoreWeights.market +
    cycle * TUNING.scoreWeights.cycle +
    distribution * TUNING.scoreWeights.boxOffice;
  const film: IndustryFilm = {
    id: `rival-short-${s.nextId++}`,
    studioId: rival.id,
    studioName: rival.name,
    title: makeFilmTitle(rng, genre.id),
    line: "short",
    genre: genre.id,
    year,
    directorName: rng.pick([...MALE_NAMES, ...FEMALE_NAMES]),
    leadActorName: rng.pick(MALE_NAMES),
    leadActorScore: clamp(40 + rng.range(-15, 15), 0, 100),
    leadActressName: rng.pick(FEMALE_NAMES),
    leadActressScore: clamp(40 + rng.range(-15, 15), 0, 100),
    score: {
      cycle,
      typeFit,
      quality,
      market,
      boxOffice: distribution,
      composite,
    },
    gross: 0,
  };
  rival.ratings = applyScoreToRatings(rival.ratings, film.score, "short");
  rival.cash = Math.max(0, rival.cash + rng.range(-30_000, 80_000));
  return film;
}

interface AwardCandidate {
  filmId: string;
  filmTitle: string;
  studioId: string;
  studioName: string;
  subjectName: string;
  score: number;
}

function pickWinner(candidates: AwardCandidate[]): AwardCandidate | undefined {
  if (candidates.length === 0) return undefined;
  return candidates.reduce((best, candidate) => {
    if (candidate.score > best.score) return candidate;
    if (candidate.score === best.score && candidate.filmId < best.filmId) return candidate;
    return best;
  });
}

function actorPerformance(actor: Actor, film: Film): number {
  const quality = film.score?.quality ?? 50;
  const typeFit = film.score?.typeFit ?? 50;
  return clamp(
    actor.craft * 0.6 +
      (actor.genreAffinity[film.genre] ?? 50) * 0.2 +
      quality * 0.15 +
      typeFit * 0.05,
    0,
    100,
  );
}

function computeAwards(s: GameState, year: number): AwardRecord[] {
  const playerFeatures = s.films.filter(
    (film) => film.stage === "released" && film.releasedYear === year && LINES[film.line].featureFilm,
  );
  const rivalFeatures = s.rivalFilms.filter(
    (film) => film.year === year && LINES[film.line].featureFilm,
  );
  const playerShorts = s.films.filter(
    (film) => film.stage === "released" && film.releasedYear === year && film.line === "short",
  );
  const rivalShorts = s.rivalFilms.filter(
    (film) => film.year === year && film.line === "short",
  );
  const awards: AwardRecord[] = [];

  const addAward = (category: AwardCategory, candidates: AwardCandidate[]) => {
    const winner = pickWinner(candidates);
    if (!winner) return;
    awards.push({ category, ...winner });
  };

  addAward(
    "bestPicture",
    [
      ...playerFeatures
        .filter((film) => film.score)
        .map((film) => ({
          filmId: film.id,
          filmTitle: film.title,
          studioId: s.player.id,
          studioName: s.player.name,
          subjectName: film.title,
          score: film.score?.composite ?? 0,
        })),
      ...rivalFeatures.map((film) => ({
        filmId: film.id,
        filmTitle: film.title,
        studioId: film.studioId,
        studioName: film.studioName,
        subjectName: film.title,
        score: film.score.composite,
      })),
    ],
  );

  addAward(
    "bestDirector",
    [
      ...playerFeatures
        .filter((film) => film.score)
        .map((film) => {
          const director = s.market.directors.find((item) => item.id === film.directorId);
          const score = film.score;
          const index = score
            ? score.quality * TUNING.awardDirectorWeights.quality +
              score.typeFit * TUNING.awardDirectorWeights.typeFit +
              score.cycle * TUNING.awardDirectorWeights.cycle +
              score.market * TUNING.awardDirectorWeights.market
            : 0;
          return {
            filmId: film.id,
            filmTitle: film.title,
            studioId: s.player.id,
            studioName: s.player.name,
            subjectName: director?.name ?? "未知导演",
            score: index,
          };
        }),
      ...rivalFeatures.map((film) => ({
        filmId: film.id,
        filmTitle: film.title,
        studioId: film.studioId,
        studioName: film.studioName,
        subjectName: film.directorName,
        score:
          film.score.quality * TUNING.awardDirectorWeights.quality +
          film.score.typeFit * TUNING.awardDirectorWeights.typeFit +
          film.score.cycle * TUNING.awardDirectorWeights.cycle +
          film.score.market * TUNING.awardDirectorWeights.market,
      })),
    ],
  );

  addAward(
    "bestActor",
    [
      ...playerFeatures.flatMap((film) => {
        const actor = s.market.actors.find((item) => item.id === film.leadActorId);
        if (!actor || !film.score) return [];
        return [
          {
            filmId: film.id,
            filmTitle: film.title,
            studioId: s.player.id,
            studioName: s.player.name,
            subjectName: actor.name,
            score: actorPerformance(actor, film),
          },
        ];
      }),
      ...rivalFeatures.flatMap((film) => {
        if (!film.leadActorName || film.leadActorScore === undefined) return [];
        return [
          {
            filmId: film.id,
            filmTitle: film.title,
            studioId: film.studioId,
            studioName: film.studioName,
            subjectName: film.leadActorName,
            score: film.leadActorScore,
          },
        ];
      }),
    ],
  );

  addAward(
    "bestActress",
    [
      ...playerFeatures.flatMap((film) => {
        const actor = s.market.actors.find((item) => item.id === film.leadActressId);
        if (!actor || !film.score) return [];
        return [
          {
            filmId: film.id,
            filmTitle: film.title,
            studioId: s.player.id,
            studioName: s.player.name,
            subjectName: actor.name,
            score: actorPerformance(actor, film),
          },
        ];
      }),
      ...rivalFeatures.flatMap((film) => {
        if (!film.leadActressName || film.leadActressScore === undefined) return [];
        return [
          {
            filmId: film.id,
            filmTitle: film.title,
            studioId: film.studioId,
            studioName: film.studioName,
            subjectName: film.leadActressName,
            score: film.leadActressScore,
          },
        ];
      }),
    ],
  );

  addAward(
    "bestShort",
    [
      ...playerShorts
        .filter((film) => film.score)
        .map((film) => ({
          filmId: film.id,
          filmTitle: film.title,
          studioId: s.player.id,
          studioName: s.player.name,
          subjectName: film.title,
          score: film.score?.composite ?? 0,
        })),
      ...rivalShorts.map((film) => ({
        filmId: film.id,
        filmTitle: film.title,
        studioId: film.studioId,
        studioName: film.studioName,
        subjectName: film.title,
        score: film.score.composite,
      })),
    ],
  );
  return awards;
}

export function getStudioRanking(state: GameState): RankingEntry[] {
  const studios = [state.player, ...state.rivals];
  return studios
    .map((studio) => ({
      studioId: studio.id,
      studioName: studio.name,
      isPlayer: studio.isPlayer,
      score:
        Math.round(
          (studio.ratings.prestige * 0.4 +
            studio.ratings.commercial * 0.35 +
            studio.ratings.production * 0.25) *
            20 *
            10,
        ) / 10,
    }))
    .sort((a, b) => b.score - a.score)
    .map(({ studioId, studioName, isPlayer, score }) => ({
      studioId,
      studioName,
      isPlayer,
      score,
    }));
}

function updateGenreHeat(s: GameState, rng: Rng) {
  for (const id of GENRE_IDS) {
    s.market.genreHeat[id] = clamp(s.market.genreHeat[id] + rng.range(-0.08, 0.08), 0.65, 1.35);
  }
  const shuffled = rng.shuffle([...GENRE_IDS]);
  s.market.genreHeat[shuffled[0]] = clamp(
    s.market.genreHeat[shuffled[0]] + rng.range(0.05, 0.15),
    0.65,
    1.4,
  );
  s.market.genreHeat[shuffled[1]] = clamp(
    s.market.genreHeat[shuffled[1]] + rng.range(0.02, 0.08),
    0.65,
    1.4,
  );
  s.market.genreHeat[shuffled[2]] = clamp(
    s.market.genreHeat[shuffled[2]] - rng.range(0.04, 0.1),
    0.65,
    1.4,
  );
}

function handleYearEnd(s: GameState, year: number, rng: Rng) {
  for (const rival of s.rivals) {
    s.rivalFilms.push(generateAiFeature(s, rival, year, rng));
    if (rng.chance(0.35)) s.rivalFilms.push(generateAiShort(s, rival, year, rng));
  }

  const awards = computeAwards(s, year);
  for (const award of awards) {
    const studio =
      award.studioId === s.player.id
        ? s.player
        : s.rivals.find((item) => item.id === award.studioId);
    if (studio) {
      studio.ratings.prestige = clamp(studio.ratings.prestige + 0.3, 1, 5);
    }
    addNews(
      s,
      `年度电影金帧奖 · ${AWARD_LABELS[award.category]}：《${award.filmTitle}》（${award.studioName}）` +
        (award.subjectName !== award.filmTitle ? ` / ${award.subjectName}` : ""),
    );
  }

  const ranking = getStudioRanking(s);
  const report: YearEndReport = { year, awards, ranking };
  s.awardsByYear.push(report);
  s.pendingYearEnd = report;
  if (ranking[0] && !ranking[0].isPlayer) {
    addNews(s, `年度公司榜：${ranking[0].studioName} 位列第一。`);
  }
  updateGenreHeat(s, rng);
  refreshMarketScripts(s, rng);
}
