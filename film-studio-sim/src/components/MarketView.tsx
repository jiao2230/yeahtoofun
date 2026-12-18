import { GENRES, GENRE_IDS } from "../engine/data";
import { availableGenres } from "../engine/engine";
import type { GameState } from "../engine/types";
import { Bar, Tag } from "./ui";

export function MarketView({
  game,
  onNewProject,
}: {
  game: GameState;
  onNewProject: () => void;
}) {
  const available = new Set(availableGenres(game).map((genre) => genre.id));
  const scripts = game.market.scripts
    .filter((script) => available.has(script.genre))
    .slice()
    .sort((a, b) => b.quality - a.quality);
  const heatRows = [...GENRE_IDS]
    .map((id) => ({ id, heat: game.market.genreHeat[id] }))
    .sort((a, b) => b.heat - a.heat);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="kicker">THE TRADING FLOOR</div>
          <h1>市场</h1>
          <p className="dim">
            剧本只在市场上流动；类型热度每年都会变，科技和类型的可用性取决于年份与公司三维。
          </p>
        </div>
        <button className="btn btn-accent" onClick={onNewProject}>
          新项目
        </button>
      </div>

      <div className="market-grid">
        <section className="panel">
          <div className="section-head">
            <div>
              <div className="kicker">SCRIPTS ON THE TABLE</div>
              <h2>剧本市场</h2>
            </div>
            <span className="dim">{scripts.length} 个</span>
          </div>
          {scripts.length === 0 ? (
            <p className="dim">现在没有可用的剧本。等下一批剧本刷新。</p>
          ) : (
            <div className="script-list">
              {scripts.map((script) => (
                <div className="script-row" key={script.id}>
                  <div className="script-main">
                    <div className="script-head">
                      <h3>{script.title}</h3>
                      <Tag tone="gold">{GENRES[script.genre].name}</Tag>
                    </div>
                    <p>{script.concept}</p>
                    <div className="inline-meta">
                      <span>质量 {Math.round(script.quality)}</span>
                      <span>热度 {Math.round(script.buzz)}</span>
                      <span>编剧 {script.writerName}</span>
                    </div>
                  </div>
                  <div className="script-score">
                    <strong>{Math.round(script.quality)}</strong>
                    <span>剧本质量</span>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="mini-note">选剧本在“新项目”里完成：独立片和商业片从市场剧本中选；山寨片直接跟拍热门类型。</div>
        </section>

        <section className="panel">
          <div className="section-head">
            <div>
              <div className="kicker">TASTE OF THE YEAR</div>
              <h2>类型热度</h2>
            </div>
            <span className="dim">每年刷新</span>
          </div>
          <div className="heat-list tall">
            {heatRows.map((item) => (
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
            1.00 是常态；高于 1.05 是热门，低于 0.95 说明观众开始疲惫。2018 年后不再有新类型，但热度仍会波动。
          </div>
        </section>
      </div>
    </div>
  );
}
