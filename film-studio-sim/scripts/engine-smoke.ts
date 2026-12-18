import assert from "node:assert/strict";
import { GENRE_IDS } from "../src/engine/data";
import {
  advanceWeek,
  availableGenres,
  cancelFilm,
  availableProductionTechs,
  canAutoAdvance,
  commercialUnlockReasons,
  confirmFinancing,
  confirmPost,
  createProject,
  createSequel,
  dismissYearEnd,
  getClientOffers,
  getDemandSheet,
  getFinancePlan,
  getStudioRanking,
  getWalkAwayRisk,
  hasPendingDecision,
  newGame,
  releaseFilm,
  resolveEvent,
  setFilmBudget,
  setFilmWeeks,
  setLeadActor,
  signDirector,
  startShooting,
  studioTier,
  toggleFilmTech,
  type NewProjectRequest,
} from "../src/engine/engine";
import type { Film, GameState, YearEndReport } from "../src/engine/types";

function must<T>(value: T | undefined | null, label: string): T {
  assert.ok(value !== undefined && value !== null, label);
  return value;
}

function filmIn(state: GameState, filmId: string): Film {
  return must(
    state.films.find((film) => film.id === filmId),
    `film ${filmId} exists`,
  );
}

function newFilmIn(previous: GameState, next: GameState): Film {
  return must(
    next.films.find((film) => !previous.films.some((old) => old.id === film.id)),
    "new project film exists",
  );
}

function createAndConfirm(
  state: GameState,
  request: NewProjectRequest,
): { state: GameState; filmId: string } {
  const created = createProject(state, request);
  assert.notEqual(created, state, "createProject should be accepted");
  const film = newFilmIn(state, created);
  const offerId = film.clientOffer ? undefined : film.financingOffers?.[0]?.id;
  const confirmed = confirmFinancing(created, film.id, offerId);
  assert.notEqual(confirmed, created, "confirmFinancing should be accepted");
  return { state: confirmed, filmId: film.id };
}

function castAndStart(state: GameState, filmId: string): GameState {
  const baseFilm = filmIn(state, filmId);
  assert.equal(baseFilm.stage, "casting", "film must be casting before castAndStart");
  const tier = studioTier(state.player.ratings);
  const directors = state.market.directors
    .filter((director) => director.minTier <= tier)
    .sort((a, b) => a.fee - b.fee);

  for (const director of directors) {
    const demands = getDemandSheet(state, baseFilm, director);
    let next = signDirector(
      state,
      filmId,
      director.id,
      demands.map((demand) => demand.id),
    );
    let film = filmIn(next, filmId);
    if (film.directorId !== director.id) continue;

    if (!film.leadActorId && !film.leadActressId) {
      let selected = false;
      for (const actor of [...next.market.actors].sort((a, b) => a.fee - b.fee)) {
        const attempted = setLeadActor(next, filmId, actor.gender, actor.id);
        const attemptedFilm = filmIn(attempted, filmId);
        if (attemptedFilm.leadActorId === actor.id || attemptedFilm.leadActressId === actor.id) {
          next = attempted;
          film = attemptedFilm;
          selected = true;
          break;
        }
      }
      if (!selected) continue;
    }

    let plan = getFinancePlan(next, film);
    if (baseFilm.clientOffer) {
      if (!plan.budgetOk) continue;
      next = setFilmWeeks(next, filmId, plan.minWeeks);
      film = filmIn(next, filmId);
      plan = getFinancePlan(next, film);
      if (!plan.weeksOk || !plan.cashOk) continue;
    } else {
      next = setFilmBudget(next, filmId, plan.minBudget);
      next = setFilmWeeks(next, filmId, plan.minWeeks);
      film = filmIn(next, filmId);
      plan = getFinancePlan(next, film);
      if (!plan.budgetOk || !plan.weeksOk || !plan.cashOk) continue;
    }

    const started = startShooting(next, filmId);
    if (filmIn(started, filmId).stage === "shooting") return started;
  }

  throw new Error(`could not find a feasible cast for ${filmId}`);
}

function runToPost(
  state: GameState,
  filmId: string,
  reports: YearEndReport[],
): GameState {
  let current = state;
  for (let index = 0; index < 500; index += 1) {
    if (current.pendingYearEnd) {
      reports.push(current.pendingYearEnd);
      assert.equal(canAutoAdvance(current), false, "year end pauses time");
      current = dismissYearEnd(current);
      continue;
    }
    const film = filmIn(current, filmId);
    if (film.stage === "post") return current;
    if (film.stage === "released" || film.stage === "cancelled") return current;
    if (film.eventActive) {
      const option = must(
        film.event?.options.find((item) => !item.cancel),
        "event has a non-cancel option",
      );
      current = resolveEvent(current, filmId, option.id);
      continue;
    }
    assert.equal(film.stage, "shooting", "film should be shooting while running");
    const before = current;
    current = advanceWeek(current);
    assert.notEqual(current, before, "advanceWeek should advance a shooting film");
  }
  throw new Error(`film ${filmId} did not reach post`);
}

function finishShort(state: GameState, filmId: string): GameState {
  let current = confirmPost(state, filmId, {
    edit: "balanced",
    music: "library",
    vfx: "none",
  });
  assert.equal(filmIn(current, filmId).stage, "marketing", "post should enter marketing");
  current = releaseFilm(current, filmId, "none");
  const film = filmIn(current, filmId);
  assert.equal(film.stage, "released", "short should be released");
  assert.ok(film.score, "short should have a score");
  return current;
}

function finishFeature(state: GameState, filmId: string): GameState {
  const before = filmIn(state, filmId);
  let current = confirmPost(state, filmId, {
    edit: "balanced",
    music: "original",
    vfx: before.noCgi ? "practical" : "digital",
  });
  assert.equal(filmIn(current, filmId).stage, "marketing", "post should enter marketing");
  current = releaseFilm(current, filmId, "high");
  const film = filmIn(current, filmId);
  assert.equal(film.stage, "released", "feature should be released");
  assert.ok(film.score, "feature should have a score");
  assert.ok(film.gross && film.gross > 0, "feature should have a gross");
  return current;
}

function advanceToNextYearEnd(state: GameState, reports: YearEndReport[]): GameState {
  let current = state;
  for (let index = 0; index < 120; index += 1) {
    if (current.pendingYearEnd) return current;
    const before = current;
    current = advanceWeek(current);
    assert.notEqual(current, before, "empty studio should still advance time");
  }
  throw new Error("did not reach a year end");
}

let state = newGame(1998);
assert.deepEqual(state.date, { year: 1998, month: 3, week: 1 });
assert.equal(state.player.cash, 2_000_000);
assert.deepEqual(state.player.ratings, { prestige: 1, commercial: 1, production: 1 });
assert.equal(state.films.length, 0);
assert.equal(getStudioRanking(state).length, 4);
assert.equal(canAutoAdvance(state), true, "time should run before there are pending decisions");
console.log("1. new game", state.date, state.player.cash, state.player.ratings);

// Check that the ad and mockbuster lines can be initiated and cancelled while still in casting.
const adOffer = getClientOffers(state, "ad")[0];
assert.ok(adOffer, "there should be ad client offers");
const adCreated = createProject(state, { line: "ad", clientOfferId: adOffer.id });
const adFilm = newFilmIn(state, adCreated);
const adConfirmed = confirmFinancing(adCreated, adFilm.id);
assert.equal(filmIn(adConfirmed, adFilm.id).stage, "casting");
assert.equal(filmIn(adConfirmed, adFilm.id).line, "ad");
state = cancelFilm(adConfirmed, adFilm.id);
assert.equal(filmIn(state, adFilm.id).stage, "cancelled");

const mockCreated = createProject(state, { line: "mockbuster", genre: "action" });
const mockFilm = newFilmIn(state, mockCreated);
const mockConfirmed = confirmFinancing(
  mockCreated,
  mockFilm.id,
  mockFilm.financingOffers?.[0]?.id,
);
assert.equal(filmIn(mockConfirmed, mockFilm.id).stage, "casting");
assert.equal(filmIn(mockConfirmed, mockFilm.id).line, "mockbuster");
state = cancelFilm(mockConfirmed, mockFilm.id);
assert.equal(filmIn(state, mockFilm.id).stage, "cancelled");
console.log("   ad and mockbuster branches ok");

// A short is a complete client-project cycle, including an event and post-production.
const shortOffer = [...getClientOffers(state, "short")].sort((a, b) => b.budget - a.budget)[0];
assert.ok(shortOffer, "there should be short client offers");
const shortCreated = createAndConfirm(state, {
  line: "short",
  clientOfferId: shortOffer.id,
});
state = shortCreated.state;
const shortId = shortCreated.filmId;
assert.equal(filmIn(state, shortId).stage, "casting");
assert.equal(filmIn(state, shortId).clientOffer?.id, shortOffer.id);

const firstDirector = must(
  state.market.directors.find((director) => director.minTier <= studioTier(state.player.ratings)),
  "a tier-1 director",
);
const firstDemands = getDemandSheet(state, filmIn(state, shortId), firstDirector);
assert.equal(getWalkAwayRisk(firstDirector, []), 0);
const fakeWeightThree = { ...firstDemands[0], weight: 3 as const };
assert.ok(getWalkAwayRisk(firstDirector, [fakeWeightThree]) > 0, "weight 3 denial creates risk");

state = castAndStart(state, shortId);
const reports: YearEndReport[] = [];
state = runToPost(state, shortId, reports);
assert.equal(hasPendingDecision(state), true, "post-production pauses time");
assert.equal(canAutoAdvance(state), false, "post-production pauses time");
state = finishShort(state, shortId);
const releasedShort = filmIn(state, shortId);
assert.ok(releasedShort.score, "short score");
console.log("2. short complete", releasedShort.title, "composite", Math.round(releasedShort.score.composite), "revenue", releasedShort.studioRevenue);

// Advance to the annual awards. AI rivals produce films, and a report is issued.
state = advanceToNextYearEnd(state, reports);
const firstReport = must(state.pendingYearEnd, "first year-end report");
assert.equal(firstReport.year, 1998);
assert.equal(firstReport.ranking.length, 4);
assert.ok(firstReport.awards.length > 0, "AI should create award candidates");
assert.ok(state.rivalFilms.length > 0, "AI should have released films");
assert.equal(canAutoAdvance(state), false, "year end pauses time");
reports.push(firstReport);
state = dismissYearEnd(state);
console.log("3. first year end", firstReport.year, "awards", firstReport.awards.map((award) => `${award.category}:${award.filmTitle}`).join(" | "));

// A feature exercises investor financing, marketing, and the feature revenue split.
const featureScript = [...state.market.scripts]
  .filter((script) => availableGenres(state).some((genre) => genre.id === script.genre))
  .sort((a, b) => b.quality - a.quality)[0];
assert.ok(featureScript, "an available feature script");
const featureCreated = createAndConfirm(state, {
  line: "indie",
  scriptId: featureScript.id,
});
state = featureCreated.state;
const featureId = featureCreated.filmId;
assert.equal(filmIn(state, featureId).line, "indie");
assert.equal(filmIn(state, featureId).financingOffer?.investorName !== undefined, true);

state = castAndStart(state, featureId);
state = runToPost(state, featureId, reports);
state = finishFeature(state, featureId);
const releasedFeature = filmIn(state, featureId);
console.log(
  "4. feature complete",
  releasedFeature.title,
  "composite",
  Math.round(releasedFeature.score?.composite ?? 0),
  "gross",
  releasedFeature.gross,
  "sequel eligible",
  releasedFeature.sequelEligible,
);

// Test the sequel path even if this randomly generated film did not cross the sequel threshold.
let sequelBase = state;
const releasedOriginal = filmIn(state, featureId);
if (!releasedOriginal.sequelEligible) {
  sequelBase = structuredClone(state);
  const adjusted = filmIn(sequelBase, featureId);
  adjusted.sequelEligible = true;
  adjusted.sequelCreated = false;
  if (adjusted.score) adjusted.score.boxOffice = 80;
}
const sequelState = createSequel(sequelBase, featureId);
assert.notEqual(sequelState, sequelBase, "createSequel should be accepted");
const sequelFilm = newFilmIn(sequelBase, sequelState);
assert.equal(sequelFilm.isSequelOf, featureId);
assert.equal(sequelFilm.line, "indie");
const originalDirectorId = filmIn(sequelBase, featureId).directorId;
const sequelConfirmed = confirmFinancing(
  sequelState,
  sequelFilm.id,
  sequelFilm.financingOffers?.[0]?.id,
);
assert.notEqual(sequelConfirmed, sequelState, "sequel financing");
const sequelCasting = filmIn(sequelConfirmed, sequelFilm.id);
const originalDirector = must(
  sequelConfirmed.market.directors.find((director) => director.id === originalDirectorId),
  "original director is still available",
);
const sequelDemands = getDemandSheet(sequelConfirmed, sequelCasting, originalDirector);
const sequelSigned = signDirector(
  sequelConfirmed,
  sequelFilm.id,
  originalDirector.id,
  sequelDemands.map((demand) => demand.id),
);
const signedSequel = filmIn(sequelSigned, sequelFilm.id);
assert.equal(signedSequel.directorId, originalDirector.id, "repeat director signs the sequel");
const sequelPlan = getFinancePlan(sequelSigned, signedSequel);
assert.ok(sequelPlan.discount > 0, "repeat director gets a fee discount");
console.log("5. sequel created", sequelFilm.title, "repeat director discount", sequelPlan.discount);

// Late-game unlock and technology path in a sandbox clone.
const late = structuredClone(state);
late.player.ratings = { prestige: 5, commercial: 5, production: 5 };
late.player.cash = 200_000_000;
late.date = { year: 2000, month: 1, week: 1 };
assert.equal(commercialUnlockReasons(late.player.ratings, late.player.cash).length, 0);
assert.equal(availableGenres(late).length, GENRE_IDS.length);
const lateScript = late.market.scripts.find((script) =>
  availableGenres(late).some((genre) => genre.id === script.genre),
);
assert.ok(lateScript, "late-game script");
const lateCreated = createProject(late, { line: "commercial", scriptId: lateScript.id });
const lateFilm = newFilmIn(late, lateCreated);
const lateCasting = confirmFinancing(
  lateCreated,
  lateFilm.id,
  lateFilm.financingOffers?.[0]?.id,
);
assert.equal(filmIn(lateCasting, lateFilm.id).stage, "casting");
const availableTechs = availableProductionTechs(lateCasting, filmIn(lateCasting, lateFilm.id));
assert.ok(availableTechs.length > 0, "commercial production tech is available");
const chosenTech = availableTechs[0];
const techState = toggleFilmTech(lateCasting, lateFilm.id, chosenTech.id);
assert.ok(filmIn(techState, lateFilm.id).techIds.includes(chosenTech.id), "tech toggle applies");
console.log(
  "6. late game",
  "commercial unlocked",
  "available techs",
  availableTechs.map((tech) => tech.name).join(", "),
);

console.log("all engine smoke checks passed");
