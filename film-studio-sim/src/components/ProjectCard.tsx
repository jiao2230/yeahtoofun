import { GENRES } from "../engine/data";
import { formatMoney } from "../engine/format";
import type { Film } from "../engine/types";
import { LINE_LABELS, STAGE_LABELS } from "../ui/labels";
import { Bar, Tag } from "./ui";

export function ProjectCard({
  film,
  onOpen,
}: {
  film: Film;
  onOpen: (filmId: string) => void;
}) {
  const waiting =
    film.stage === "financing" ||
    film.stage === "casting" ||
    film.stage === "post" ||
    film.stage === "marketing" ||
    (film.stage === "shooting" && film.eventActive);
  const progress =
    film.stage === "shooting"
      ? Math.min(100, (film.weeksElapsed / Math.max(1, film.plannedWeeks)) * 100)
      : 0;
  const released = film.stage === "released" && film.score;
  const releasedValue =
    film.line === "short" || film.line === "ad" ? film.studioRevenue ?? 0 : film.gross ?? 0;
  const releasedLabel = film.line === "short" ? "收入" : film.line === "ad" ? "客户支付" : "票房";
  return (
    <button
      type="button"
      className={`project-card ${film.stage === "cancelled" ? "is-cancelled" : ""}`}
      onClick={() => onOpen(film.id)}
    >
      <div className="project-card-top">
        <span className="project-line">
          {LINE_LABELS[film.line]} · {GENRES[film.genre].name}
        </span>
        <Tag tone={waiting ? "gold" : released ? "green" : "neutral"}>
          {STAGE_LABELS[film.stage]}
        </Tag>
      </div>
      <div className="project-title">{film.title}</div>
      {film.stage === "shooting" ? (
        <>
          <Bar value={progress} color="var(--gold)" />
          <div className="project-meta">
            第 {film.weeksElapsed} / {film.plannedWeeks} 周
          </div>
        </>
      ) : null}
      {released && film.score ? (
        <div className="project-meta">
          综合 {Math.round(film.score.composite)} · {releasedLabel} {formatMoney(releasedValue)}
        </div>
      ) : null}
      {film.stage === "cancelled" ? (
        <div className="project-meta">预算 {formatMoney(film.budget)}</div>
      ) : null}
      {waiting ? <div className="project-wait">等待你的决定</div> : null}
    </button>
  );
}
