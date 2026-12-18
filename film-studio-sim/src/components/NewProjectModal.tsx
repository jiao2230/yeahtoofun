import { useState } from "react";
import { GENRES, LINES } from "../engine/data";
import {
  availableGenres,
  createProject,
  getClientOffers,
  lineAvailableReasons,
  type NewProjectRequest,
} from "../engine/engine";
import { formatMoney } from "../engine/format";
import type { GameState, LineId } from "../engine/types";
import { LINE_LABELS } from "../ui/labels";
import { Modal, Tag } from "./ui";

const LINE_ORDER: LineId[] = ["ad", "short", "mockbuster", "indie", "commercial"];

export function NewProjectModal({
  game,
  onGame,
  onCreated,
  onClose,
}: {
  game: GameState;
  onGame: (state: GameState) => void;
  onCreated: (filmId: string) => void;
  onClose: () => void;
}) {
  const [line, setLine] = useState<LineId | null>(null);
  const genres = availableGenres(game);

  const create = (request: NewProjectRequest) => {
    const next = createProject(game, request);
    const newFilm = next.films.find((film) => !game.films.some((old) => old.id === film.id));
    onGame(next);
    if (newFilm) onCreated(newFilm.id);
  };

  return (
    <Modal
      title={line ? `新建项目 · ${LINE_LABELS[line]}` : "新建项目"}
      kicker="NEW PICTURE"
      onClose={onClose}
      wide
      footer={
        line ? (
          <button className="btn btn-ghost" onClick={() => setLine(null)}>
            返回项目线
          </button>
        ) : (
          <div className="foot-note">
            开局四条线：广告、短片、山寨片、独立片。商业片在三维评级与资金达标后解锁。
          </div>
        )
      }
    >
      {!line ? (
        <div className="line-grid">
          {LINE_ORDER.map((lineId) => {
            const def = LINES[lineId];
            const reasons = lineAvailableReasons(game, lineId);
            const locked = reasons.length > 0;
            return (
              <button
                key={lineId}
                className={`line-card ${locked ? "is-locked" : ""}`}
                disabled={locked}
                onClick={() => setLine(lineId)}
              >
                <div className="line-card-head">
                  <strong>{def.name}</strong>
                  {locked ? <Tag tone="neutral">未解锁</Tag> : <Tag tone="gold">可立项</Tag>}
                </div>
                <p>{def.description}</p>
                <div className="line-card-foot">
                  <span>基础预算 {formatMoney(def.baseBudget)}</span>
                  <span>约 {def.baseWeeks} 周</span>
                </div>
                {locked ? <div className="lock-note">{reasons.join("；")}</div> : null}
              </button>
            );
          })}
        </div>
      ) : (line === "ad" || line === "short") ? (
        <div className="source-list">
          <div className="section-mini-head">
            <span>客户报价</span>
            <span className="dim">先接单，再组盘；客户要求替代投资方条款</span>
          </div>
          {getClientOffers(game, line).map((offer) => (
            <div className="source-card" key={offer.id}>
              <div className="source-main">
                <div className="source-head">
                  <h3>{offer.title}</h3>
                  <Tag tone="gold">{GENRES[offer.genre].name}</Tag>
                </div>
                <div className="inline-meta">
                  <span>客户 {offer.clientName}</span>
                  <span>预算 {formatMoney(offer.budget)}</span>
                  <span>客户支付 {formatMoney(offer.fee)}</span>
                  <span>质量 {offer.scriptQuality}</span>
                </div>
                <p>{offer.requirement}</p>
              </div>
              <button
                className="btn btn-accent"
                onClick={() => create({ line, clientOfferId: offer.id })}
              >
                接单
              </button>
            </div>
          ))}
        </div>
      ) : line === "mockbuster" ? (
        <div className="source-list">
          <div className="section-mini-head">
            <span>跟拍当前热门类型</span>
            <span className="dim">剧本质量偏低；回款快，但口碑风险高</span>
          </div>
          <div className="source-grid">
            {[...genres]
              .sort((a, b) => game.market.genreHeat[b.id] - game.market.genreHeat[a.id])
              .map((genre) => (
                <div className="source-card compact" key={genre.id}>
                  <div className="source-main">
                    <div className="source-head">
                      <h3>{genre.name}</h3>
                      <Tag tone={game.market.genreHeat[genre.id] > 1.05 ? "gold" : "neutral"}>
                        热度 {game.market.genreHeat[genre.id].toFixed(2)}
                      </Tag>
                    </div>
                    <p>{genre.description}</p>
                  </div>
                  <button
                    className="btn btn-accent"
                    onClick={() => create({ line: "mockbuster", genre: genre.id })}
                  >
                    跟拍
                  </button>
                </div>
              ))}
          </div>
        </div>
      ) : (
        <div className="source-list">
          <div className="section-mini-head">
            <span>从市场选剧本</span>
            <span className="dim">剧本不来自公司内部；质量与热度在立项时可见</span>
          </div>
          {game.market.scripts.filter((script) => {
            const available = new Set(genres.map((genre) => genre.id));
            return available.has(script.genre);
          }).length === 0 ? (
            <p className="dim">市场暂时没有合适的剧本，等下一批再来。</p>
          ) : (
            game.market.scripts
              .filter((script) => {
                const available = new Set(genres.map((genre) => genre.id));
                return available.has(script.genre);
              })
              .map((script) => (
                <div className="source-card" key={script.id}>
                  <div className="source-main">
                    <div className="source-head">
                      <h3>{script.title}</h3>
                      <Tag tone="gold">{GENRES[script.genre].name}</Tag>
                    </div>
                    <div className="inline-meta">
                      <span>质量 {Math.round(script.quality)}</span>
                      <span>热度 {Math.round(script.buzz)}</span>
                      <span>编剧 {script.writerName}</span>
                    </div>
                    <p>{script.concept}</p>
                  </div>
                  <button
                    className="btn btn-accent"
                    onClick={() => create({ line, scriptId: script.id })}
                  >
                    立项
                  </button>
                </div>
              ))
          )}
        </div>
      )}
    </Modal>
  );
}
