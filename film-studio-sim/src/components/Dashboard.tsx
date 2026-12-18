import { GENRES, GENRE_IDS } from "../engine/data";
import { getStudioRanking } from "../engine/engine";
import type { GameState } from "../engine/types";
import { STAGE_LABELS } from "../ui/labels";
import { ProjectCard } from "./ProjectCard";
import { Bar, Tag } from "./ui";

export type DashboardTab = "dashboard" | "projects" | "market" | "company" | "awards";

export function Dashboard({
  game,
  onNewProject,
  onOpenFilm,
  onTab,
}: {
  game: GameState;
  onNewProject: () => void;
  onOpenFilm: (filmId: string) => void;
  onTab: (tab: DashboardTab) => void;
}) {
  const active = game.films.filter(
    (film) => film.stage !== "released" && film.stage !== "cancelled",
  );
  const waiting = active.filter(
    (film) =>
      film.stage === "financing" ||
      film.stage === "casting" ||
      film.stage === "post" ||
      film.stage === "marketing" ||
      (film.stage === "shooting" && film.eventActive),
  );
  const ranking = getStudioRanking(game);
  const hotGenres = [...GENRE_IDS]
    .map((id) => ({ id, heat: game.market.genreHeat[id] }))
    .sort((a, b) => b.heat - a.heat)
    .slice(0, 6);
  const news = game.news.slice(0, 8);
  const releasedCount = game.films.filter((film) => film.stage === "released").length;
  const awardsWon = game.awardsByYear
    .flatMap((report) => report.awards)
    .filter((award) => award.studioId === game.player.id).length;

  return (
    <div className="dashboard">
      <section className="hero-panel">
        <div className="hero-main">
          <div className="kicker">{game.player.name} / PRODUCTION COMPANY</div>
          <h1>把电影拍出来，<br />然后活着看到下一部。</h1>
          <p>
            从广告、短片、山寨片和独立片起步。谈导演条款、选明星、压预算，等到有一天，
            你可以拍一部真正的大片。
          </p>
          <div className="hero-stats">
            <div>
              <span>在制项目</span>
              <strong>{active.length}</strong>
            </div>
            <div>
              <span>已上映</span>
              <strong>{releasedCount}</strong>
            </div>
            <div>
              <span>公司获奖</span>
              <strong>{awardsWon}</strong>
            </div>
          </div>
        </div>
        <div className="hero-actions">
          <button className="btn btn-accent" onClick={onNewProject}>
            新项目
          </button>
          <button className="btn btn-ghost" onClick={() => onTab("projects")}>
            我的项目
          </button>
          {waiting.length > 0 ? (
            <div className="hero-waiting">
              有 {waiting.length} 个项目在等你决定。
            </div>
          ) : null}
        </div>
      </section>

      {waiting.length > 0 ? (
        <section className="waiting-strip">
          <span className="kicker">WAITING ON YOU</span>
          <div className="waiting-list">
            {waiting.map((film) => (
              <button key={film.id} className="waiting-pill" onClick={() => onOpenFilm(film.id)}>
                {film.title} · {STAGE_LABELS[film.stage]}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <div className="dashboard-grid">
        <div className="dash-left">
          <section className="panel">
            <div className="section-head">
              <div>
                <div className="kicker">ON THE SLATE</div>
                <h2>在制项目</h2>
              </div>
              <button className="text-btn" onClick={() => onTab("projects")}>
                全部项目
              </button>
            </div>
            {active.length === 0 ? (
              <div className="empty-state">
                <p>还没有项目。先接一个广告或短片，或者从市场挑一个剧本。</p>
                <button className="btn btn-accent" onClick={onNewProject}>
                  立项第一部
                </button>
              </div>
            ) : (
              <div className="project-list">
                {active.map((film) => (
                  <ProjectCard key={film.id} film={film} onOpen={onOpenFilm} />
                ))}
              </div>
            )}
          </section>

          <section className="panel">
            <div className="section-head">
              <div>
                <div className="kicker">TRADE PAPER</div>
                <h2>行业动态</h2>
              </div>
            </div>
            {news.length === 0 ? (
              <p className="dim">暂无消息。</p>
            ) : (
              <div className="news-list">
                {news.map((item) => (
                  <div className="news-item" key={item.id}>
                    <span className="news-date">{item.date}</span>
                    <span>{item.text}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="panel">
            <div className="section-head">
              <div>
                <div className="kicker">THE STUDIO</div>
                <h2>公司状态</h2>
              </div>
            </div>
            <div className="studio-state">
              <div>
                <span>行业声望</span>
                <strong>{game.player.ratings.prestige.toFixed(2)}</strong>
              </div>
              <div>
                <span>商业信誉</span>
                <strong>{game.player.ratings.commercial.toFixed(2)}</strong>
              </div>
              <div>
                <span>制作实力</span>
                <strong>{game.player.ratings.production.toFixed(2)}</strong>
              </div>
            </div>
            <div className="mini-note">
              <Tag tone={game.bankrupt ? "red" : "green"}>{game.bankrupt ? "已破产" : "经营中"}</Tag>
              {game.player.cash < 0 ? " 现金为负，时间每走一周债务都会增加。" : " 三维评级越高，能用的科技、类型与人才越多。"}
            </div>
          </section>
        </div>

        <div className="dash-right">
          <section className="panel">
            <div className="section-head">
              <div>
                <div className="kicker">THE BOARD</div>
                <h2>制片公司榜</h2>
              </div>
              <button className="text-btn" onClick={() => onTab("awards")}>
                年度颁奖
              </button>
            </div>
            <div className="ranking-table">
              {ranking.map((entry, index) => (
                <div className={`ranking-row ${entry.isPlayer ? "is-player" : ""}`} key={entry.studioId}>
                  <span className="ranking-num">{index + 1}</span>
                  <span className="ranking-name">{entry.studioName}</span>
                  <span className="ranking-score">{entry.score.toFixed(1)}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="section-head">
              <div>
                <div className="kicker">MARKET PULSE</div>
                <h2>类型热度</h2>
              </div>
              <button className="text-btn" onClick={() => onTab("market")}>
                市场全览
              </button>
            </div>
            <div className="heat-list">
              {hotGenres.map((item) => (
                <div className="heat-row" key={item.id}>
                  <span>{GENRES[item.id].name}</span>
                  <Bar
                    value={((item.heat - 0.6) / 0.8) * 100}
                    color={item.heat > 1.05 ? "var(--gold)" : "var(--accent)"}
                  />
                  <strong>{item.heat.toFixed(2)}</strong>
                </div>
              ))}
            </div>
            <div className="mini-note">
              热门类型更容易卖票，也会让投资人更愿意谈条件；等观众腻了，热度会掉下来。
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
