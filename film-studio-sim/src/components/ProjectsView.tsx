import type { GameState } from "../engine/types";
import { ProjectCard } from "./ProjectCard";

export function ProjectsView({
  game,
  onNewProject,
  onOpenFilm,
}: {
  game: GameState;
  onNewProject: () => void;
  onOpenFilm: (filmId: string) => void;
}) {
  const active = game.films.filter(
    (film) => film.stage !== "released" && film.stage !== "cancelled",
  );
  const released = game.films
    .filter((film) => film.stage === "released")
    .slice()
    .reverse();
  const cancelled = game.films.filter((film) => film.stage === "cancelled").slice().reverse();

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="kicker">PICTURES IN MOTION</div>
          <h1>项目</h1>
          <p className="dim">在制项目需要你推进；已上映影片可以查看评级、收入和续集资格。</p>
        </div>
        <button className="btn btn-accent" onClick={onNewProject}>
          新项目
        </button>
      </div>

      <section className="panel">
        <div className="section-head">
          <div>
            <div className="kicker">IN PRODUCTION</div>
            <h2>在制项目</h2>
          </div>
          <span className="dim">{active.length} 个</span>
        </div>
        {active.length === 0 ? (
          <div className="empty-state">
            <p>目前没有在制项目。</p>
            <button className="btn btn-accent" onClick={onNewProject}>
              新项目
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
            <div className="kicker">THE LIBRARY</div>
            <h2>影片库</h2>
          </div>
          <span className="dim">{released.length} 部已上映</span>
        </div>
        {released.length === 0 ? (
          <p className="dim">还没有上映过任何影片。先拍一部短片或独立片吧。</p>
        ) : (
          <div className="project-list">
            {released.map((film) => (
              <ProjectCard key={film.id} film={film} onOpen={onOpenFilm} />
            ))}
          </div>
        )}
      </section>

      {cancelled.length > 0 ? (
        <section className="panel">
          <div className="section-head">
            <div>
              <div className="kicker">TURNAROUND</div>
              <h2>已中止</h2>
            </div>
            <span className="dim">{cancelled.length} 个</span>
          </div>
          <div className="project-list">
            {cancelled.map((film) => (
              <ProjectCard key={film.id} film={film} onOpen={onOpenFilm} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
