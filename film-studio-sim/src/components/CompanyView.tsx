import { GENRES, GENRE_IDS, TECHS } from "../engine/data";
import {
  commercialUnlockReasons,
  genreAvailabilityReasons,
  studioTier,
  techAvailabilityReasons,
} from "../engine/engine";
import { formatMoney } from "../engine/format";
import type { GameState } from "../engine/types";
import { Bar, Tag } from "./ui";

export function CompanyView({ game }: { game: GameState }) {
  const tier = studioTier(game.player.ratings);
  const commercialReasons = commercialUnlockReasons(game.player.ratings, game.player.cash);
  const ratings: [string, number][] = [
    ["行业声望", game.player.ratings.prestige],
    ["商业信誉", game.player.ratings.commercial],
    ["制作实力", game.player.ratings.production],
  ];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="kicker">THE HOUSE</div>
          <h1>公司</h1>
          <p className="dim">三维评级决定能用什么科技、什么类型、能请到什么人，以及商业片何时解锁。</p>
        </div>
        <div className="company-cash">
          <span>现金</span>
          <strong>{formatMoney(game.player.cash)}</strong>
        </div>
      </div>

      <div className="company-grid">
        <section className="panel">
          <div className="section-head">
            <div>
              <div className="kicker">RATINGS</div>
              <h2>{game.player.name}</h2>
            </div>
            <Tag tone="gold">公司等级 {tier}</Tag>
          </div>
          <div className="rating-list">
            {ratings.map(([label, value]) => (
              <div className="rating-row" key={label}>
                <span>{label}</span>
                <Bar value={(value / 5) * 100} color="var(--gold)" height={8} />
                <strong>{value.toFixed(2)}</strong>
              </div>
            ))}
          </div>
          <div className="mini-note">
            声望来自奖项与高质量作品；商业信誉来自票房和历史表现；制作实力来自成片质量与周期控制。
          </div>
        </section>

        <section className="panel">
          <div className="section-head">
            <div>
              <div className="kicker">COMMERCIAL PICTURES</div>
              <h2>商业片解锁</h2>
            </div>
            <Tag tone={commercialReasons.length === 0 ? "green" : "neutral"}>
              {commercialReasons.length === 0 ? "已解锁" : "未解锁"}
            </Tag>
          </div>
          {commercialReasons.length === 0 ? (
            <p className="dim">重投资、高成本、知名导演、大牌明星、复杂特效、全球上映——商业片已经可以立项。</p>
          ) : (
            <div className="unlock-list">
              {commercialReasons.map((reason) => (
                <div className="unlock-row is-locked" key={reason}>
                  <span className="unlock-dot" />
                  <span>{reason}</span>
                </div>
              ))}
            </div>
          )}
          <div className="mini-note">建议门槛：行业声望 2 / 商业信誉 3 / 制作实力 3 / 现金 $5.0M。</div>
        </section>
      </div>

      <div className="company-grid">
        <section className="panel">
          <div className="section-head">
            <div>
              <div className="kicker">TOOLS OF THE TRADE</div>
              <h2>科技</h2>
            </div>
            <span className="dim">{TECHS.length} 张科技卡</span>
          </div>
          <div className="unlock-list compact">
            {TECHS.map((tech) => {
              const reasons = techAvailabilityReasons(game.date.year, game.player.ratings, tech);
              const available = reasons.length === 0;
              return (
                <div className={`unlock-row ${available ? "" : "is-locked"}`} key={tech.id}>
                  <span className={`unlock-dot ${available ? "is-on" : ""}`} />
                  <div className="unlock-main">
                    <div className="unlock-title">
                      <strong>{tech.name}</strong>
                      <Tag tone={available ? "green" : "neutral"}>
                        {available ? "可用" : `未解锁 · ${tech.year}`}
                      </Tag>
                    </div>
                    <div className="unlock-note">{tech.effectText}</div>
                    {!available ? <div className="unlock-reason">{reasons.join("；")}</div> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel">
          <div className="section-head">
            <div>
              <div className="kicker">STORY FORMS</div>
              <h2>类型</h2>
            </div>
            <span className="dim">{GENRE_IDS.length} 个类型</span>
          </div>
          <div className="unlock-list compact">
            {GENRE_IDS.map((id) => {
              const genre = GENRES[id];
              const reasons = genreAvailabilityReasons(game.date.year, game.player.ratings, genre);
              const available = reasons.length === 0;
              return (
                <div className={`unlock-row ${available ? "" : "is-locked"}`} key={id}>
                  <span className={`unlock-dot ${available ? "is-on" : ""}`} />
                  <div className="unlock-main">
                    <div className="unlock-title">
                      <strong>{genre.name}</strong>
                      <Tag tone={available ? "green" : "neutral"}>
                        {available ? "可用" : `未解锁 · ${genre.year}`}
                      </Tag>
                    </div>
                    <div className="unlock-note">{genre.description}</div>
                    {!available ? <div className="unlock-reason">{reasons.join("；")}</div> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
