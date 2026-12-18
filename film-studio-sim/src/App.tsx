import { useEffect, useState } from "react";
import { AwardsView } from "./components/AwardsView";
import { CompanyView } from "./components/CompanyView";
import { Dashboard, type DashboardTab } from "./components/Dashboard";
import { EventModal } from "./components/EventModal";
import { MarketView } from "./components/MarketView";
import { NewProjectModal } from "./components/NewProjectModal";
import { ProjectDetail } from "./components/ProjectDetail";
import { ProjectsView } from "./components/ProjectsView";
import { Modal } from "./components/ui";
import { YearEndModal } from "./components/YearEndModal";
import { TUNING } from "./engine/data";
import {
  advanceWeek,
  canAutoAdvance,
  clearNotice,
  dismissYearEnd,
  hasPendingDecision,
  newGame,
  RATING_LABELS,
} from "./engine/engine";
import { formatDate, formatMoney } from "./engine/format";
import type { GameState } from "./engine/types";
import { loadGame, saveGame } from "./state/storage";

type TabId = DashboardTab;

const TABS: { id: TabId; label: string }[] = [
  { id: "dashboard", label: "工作台" },
  { id: "projects", label: "项目" },
  { id: "market", label: "市场" },
  { id: "company", label: "公司" },
  { id: "awards", label: "奖项" },
];

export default function App() {
  const [game, setGame] = useState<GameState>(() => loadGame() ?? newGame());
  const [tab, setTab] = useState<TabId>("dashboard");
  const [speed, setSpeed] = useState<number>(1);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [selectedFilmId, setSelectedFilmId] = useState<string | null>(null);

  const activeEventFilm = game.films.find((film) => film.eventActive);
  const modalOpen =
    !!selectedFilmId ||
    newProjectOpen ||
    !!game.pendingYearEnd ||
    !!activeEventFilm ||
    !!game.bankrupt;

  useEffect(() => {
    saveGame(game);
  }, [game]);

  useEffect(() => {
    if (speed <= 0 || modalOpen) return;
    const intervalMs = Math.max(250, 1500 / speed);
    const timer = window.setInterval(() => {
      setGame((previous) => (canAutoAdvance(previous) ? advanceWeek(previous) : previous));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [speed, modalOpen]);

  useEffect(() => {
    if (!game.notice) return;
    const timer = window.setTimeout(() => {
      setGame((previous) => clearNotice(previous));
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [game.notice?.id]);

  const updateGame = (next: GameState) => setGame(next);
  const openNewProject = () => {
    if (!game.bankrupt) setNewProjectOpen(true);
  };
  const openFilm = (filmId: string) => {
    setNewProjectOpen(false);
    setSelectedFilmId(filmId);
  };
  const createdProject = (filmId: string) => {
    setNewProjectOpen(false);
    setSelectedFilmId(filmId);
  };
  const closeProject = () => setSelectedFilmId(null);
  const closeYearEnd = () => setGame((previous) => dismissYearEnd(previous));

  const startFreshGame = () => {
    setGame(newGame());
    setSelectedFilmId(null);
    setNewProjectOpen(false);
    setTab("dashboard");
    setSpeed(1);
  };

  const handleNewGame = () => {
    if (game.bankrupt || window.confirm("开新游戏会覆盖当前存档，确定吗？")) {
      startFreshGame();
    }
  };

  const pending = hasPendingDecision(game);
  let statusText = "自动推进";
  let statusClass = "status-good";
  if (game.bankrupt) {
    statusText = "已破产";
    statusClass = "status-bad";
  } else if (pending) {
    statusText = "等待决策";
    statusClass = "status-waiting";
  } else if (speed === 0) {
    statusText = "已暂停";
    statusClass = "status-neutral";
  } else if (game.player.cash < 0) {
    statusText = `债务倒计时 ${game.negativeWeeks}/${TUNING.bankruptcyWeeks}`;
    statusClass = "status-bad";
  }

  const ratingEntries: [keyof GameState["player"]["ratings"], number][] = [
    ["prestige", game.player.ratings.prestige],
    ["commercial", game.player.ratings.commercial],
    ["production", game.player.ratings.production],
  ];

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" type="button" onClick={() => setTab("dashboard")}>
          <span className="brand-mark">y</span>
          <span className="brand-text">
            <strong>yeahtoofun</strong>
            <span>制片人 / 1998—2018</span>
          </span>
        </button>

        <div className="topbar-main">
          <div className="topbar-block date-block">
            <span className="kicker">TODAY</span>
            <strong>{formatDate(game.date)}</strong>
            <span className={`time-status ${statusClass}`}>{statusText}</span>
          </div>
          <div className="topbar-block cash-block">
            <span className="kicker">CASH</span>
            <strong className={game.player.cash < 0 ? "danger-text" : ""}>
              {formatMoney(game.player.cash)}
            </strong>
          </div>
          <div className="topbar-ratings">
            {ratingEntries.map(([key, value]) => (
              <div className="rating-chip" key={key}>
                <span>{RATING_LABELS[key]}</span>
                <strong>{value.toFixed(2)}</strong>
              </div>
            ))}
          </div>
          <div className="speed-group">
            <span className="kicker">TIME</span>
            <div className="speed-buttons">
              {[0, 1, 2, 4].map((value) => (
                <button
                  type="button"
                  key={value}
                  className={`speed-btn ${speed === value ? "is-active" : ""}`}
                  aria-pressed={speed === value}
                  onClick={() => setSpeed(value)}
                >
                  {value === 0 ? "暂停" : `${value}×`}
                </button>
              ))}
            </div>
          </div>
          <button type="button" className="btn btn-ghost small topbar-new" onClick={handleNewGame}>
            新游戏
          </button>
        </div>
      </header>

      <nav className="tabs" aria-label="主导航">
        {TABS.map((item) => (
          <button
            type="button"
            key={item.id}
            className={`tab ${tab === item.id ? "is-active" : ""}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
            {item.id === "projects" ? (
              <span className="tab-count">
                {game.films.filter((film) => film.stage !== "released" && film.stage !== "cancelled").length}
              </span>
            ) : null}
            {item.id === "market" ? <span className="tab-count">{game.market.scripts.length}</span> : null}
            {item.id === "awards" ? <span className="tab-count">{game.awardsByYear.length}</span> : null}
          </button>
        ))}
      </nav>

      <main className="main">
        {tab === "dashboard" ? (
          <Dashboard
            game={game}
            onNewProject={openNewProject}
            onOpenFilm={openFilm}
            onTab={setTab}
          />
        ) : null}
        {tab === "projects" ? (
          <ProjectsView game={game} onNewProject={openNewProject} onOpenFilm={openFilm} />
        ) : null}
        {tab === "market" ? <MarketView game={game} onNewProject={openNewProject} /> : null}
        {tab === "company" ? <CompanyView game={game} /> : null}
        {tab === "awards" ? <AwardsView game={game} /> : null}
      </main>

      <footer className="footer">
        <span>1998—2018 主线 · 之后只保留类型需求波动</span>
        <span>纯前端 · 浏览器 localStorage 自动存档</span>
      </footer>

      {newProjectOpen ? (
        <NewProjectModal
          game={game}
          onGame={updateGame}
          onCreated={createdProject}
          onClose={() => setNewProjectOpen(false)}
        />
      ) : null}

      {selectedFilmId ? (
        <ProjectDetail
          key={selectedFilmId}
          game={game}
          filmId={selectedFilmId}
          onGame={updateGame}
          onClose={closeProject}
          onOpenFilm={openFilm}
        />
      ) : null}

      {game.pendingYearEnd && !activeEventFilm ? (
        <YearEndModal report={game.pendingYearEnd} onClose={closeYearEnd} />
      ) : null}

      {activeEventFilm ? (
        <EventModal game={game} film={activeEventFilm} onGame={updateGame} />
      ) : null}

      {game.bankrupt ? (
        <Modal title="公司破产" kicker="THE END">
          <p className="event-body">
            债务连续 {TUNING.bankruptcyWeeks} 周未清，银行收走了 {game.player.name}。
          </p>
          <p className="dim">
            你留下了 {game.films.filter((film) => film.stage === "released").length} 部影片和{" "}
            {game.awardsByYear.length} 个颁奖季。
          </p>
          <div className="action-row">
            <button className="btn btn-accent" onClick={startFreshGame}>
              重新开始
            </button>
          </div>
        </Modal>
      ) : null}

      {game.notice ? (
        <div className={`toast toast-${game.notice.tone}`} role="status">
          <span>{game.notice.text}</span>
          <button
            type="button"
            className="icon-btn"
            aria-label="关闭提示"
            onClick={() => setGame((previous) => clearNotice(previous))}
          >
            ×
          </button>
        </div>
      ) : null}
    </div>
  );
}
