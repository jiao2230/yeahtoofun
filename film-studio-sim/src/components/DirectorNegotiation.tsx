import { useState } from "react";
import { GENRES, TUNING } from "../engine/data";
import { getDemandSheet, getWalkAwayRisk, signDirector } from "../engine/engine";
import { formatMoney } from "../engine/format";
import type { Demand, Director, Film, GameState } from "../engine/types";
import { styleLabel, TEMPERAMENT_LABELS } from "../ui/labels";
import { Bar, Modal, WeightDots } from "./ui";

function demandEffectText(demand: Demand): string {
  const parts: string[] = [];
  if (demand.effects) {
    const e = demand.effects;
    if (e.quality) parts.push(`质量 ${e.quality > 0 ? "+" : ""}${e.quality}`);
    if (e.market) parts.push(`市场 ${e.market > 0 ? "+" : ""}${e.market}`);
    if (e.typeFit) parts.push(`类型契合 ${e.typeFit > 0 ? "+" : ""}${e.typeFit}`);
    if (e.prestige) parts.push(`声望 ${e.prestige > 0 ? "+" : ""}${e.prestige}`);
    if (e.costPct) parts.push(`最低预算 ${e.costPct > 0 ? "+" : ""}${Math.round(e.costPct * 100)}%`);
  }
  if (demand.kind === "budgetFloor") parts.push("计入最低预算");
  if (demand.kind === "shootingDays") parts.push("计入最短周期");
  if (demand.kind === "backendPoints") parts.push(`导演后端分成 ${demand.points ?? 0}%`);
  if (demand.kind === "festivalPremiere") parts.push("电影节首映");
  if (demand.kind === "finalCut") parts.push("后期剪辑锁定为导演剪辑");
  if (demand.kind === "attachedActor") parts.push("该演员必须出演对应主演位置");
  if (demand.constraint === "noCgi") parts.push("不能用 CGI / 动作捕捉 / CG 动画");
  if (demand.constraint === "unknownLeads") parts.push("主角知名度需不超过 45");
  return parts.join(" · ") || "纯承诺，无额外数值";
}

export function DirectorNegotiation({
  game,
  film,
  director,
  onGame,
  onClose,
}: {
  game: GameState;
  film: Film;
  director: Director;
  onGame: (state: GameState) => void;
  onClose: () => void;
}) {
  const demands = getDemandSheet(game, film, director);
  const [grantedIds, setGrantedIds] = useState<string[]>(() => demands.map((demand) => demand.id));
  const denied = demands.filter((demand) => !grantedIds.includes(demand.id));
  const risk = getWalkAwayRisk(director, denied);
  const original = film.isSequelOf
    ? game.films.find((item) => item.id === film.isSequelOf)
    : undefined;
  const repeat = !!original && original.directorId === director.id;
  const genreFit = director.genreAffinity[film.genre] ?? 40;

  const toggle = (id: string, granted: boolean) => {
    setGrantedIds((current) =>
      granted ? [...new Set([...current, id])] : current.filter((value) => value !== id),
    );
  };

  const sign = () => {
    const next = signDirector(game, film.id, director.id, grantedIds);
    onGame(next);
    onClose();
  };

  return (
    <Modal
      title={`导演条款表 · ${director.name}`}
      kicker="DIRECTOR DEMANDS"
      onClose={onClose}
      wide
      footer={
        <>
          <div className="foot-note">
            拒绝会降低导演满意度；每拒绝一条都会影响成片，并可能让导演退出。
          </div>
          <button
            className="btn btn-ghost"
            onClick={() => setGrantedIds(demands.map((demand) => demand.id))}
          >
            全部接受
          </button>
          <button className="btn btn-accent" onClick={sign}>
            签字
          </button>
        </>
      }
    >
      <div className="director-summary">
        <div>
          <div className="kicker">导演</div>
          <h3>{director.name}</h3>
          <div className="inline-meta">
            <span>{styleLabel(director.style)}</span>
            <span>{TEMPERAMENT_LABELS[director.temperament]}</span>
            <span>{GENRES[film.genre].name}适配 {Math.round(genreFit)}</span>
          </div>
        </div>
        <div className="director-summary-stats">
          <div>
            <span>导演费</span>
            <strong>{formatMoney(director.fee)}</strong>
          </div>
          <div>
            <span>能力</span>
            <strong>{Math.round(director.craft)}</strong>
          </div>
          <div>
            <span>知名度</span>
            <strong>{Math.round(director.fame)}</strong>
          </div>
        </div>
      </div>

      {repeat ? (
        <div className="callout callout-good">
          续集沿用同一位导演：成片质量 +{TUNING.repeatDirector.quality}，导演费 −
          {Math.round(TUNING.repeatDirector.discount * 100)}%。
        </div>
      ) : null}

      <div className="demand-list">
        {demands.map((demand) => {
          const isGranted = grantedIds.includes(demand.id);
          return (
            <div className={`demand-row ${isGranted ? "is-granted" : "is-denied"}`} key={demand.id}>
              <div className="demand-main">
                <div className="demand-top">
                  <WeightDots value={demand.weight} />
                  <strong>{demand.label}</strong>
                </div>
                <div className="demand-detail">{demand.detail}</div>
                <div className="demand-effect">{demandEffectText(demand)}</div>
              </div>
              <div className="demand-actions">
                <button
                  className={`btn btn-small ${isGranted ? "btn-accent" : "btn-ghost"}`}
                  onClick={() => toggle(demand.id, true)}
                >
                  接受
                </button>
                <button
                  className={`btn btn-small ${!isGranted ? "btn-danger" : "btn-ghost"}`}
                  onClick={() => toggle(demand.id, false)}
                >
                  拒绝
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="risk-box">
        <div className="risk-head">
          <span>导演走人风险</span>
          <strong>{Math.round(risk * 100)}%</strong>
        </div>
        <Bar value={risk * 100} color={risk > 0.35 ? "var(--danger)" : "var(--gold)"} height={8} />
        <div className="risk-note">
          已接受 {grantedIds.length} / {demands.length} 条。权重 3 的拒绝每条 +25%，权重 2 每条
          +6%；“难搞”×1.8，“好合作”×0.4。
        </div>
      </div>
    </Modal>
  );
}
