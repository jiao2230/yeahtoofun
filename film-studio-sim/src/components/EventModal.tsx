import { resolveEvent } from "../engine/engine";
import { formatMoney } from "../engine/format";
import type { EventOption, Film, GameState } from "../engine/types";
import { Modal } from "./ui";

function optionEffectText(film: Film, option: EventOption): string {
  const parts: string[] = [];
  if (option.costPct) parts.push(`追加 ${formatMoney(film.budget * option.costPct)}`);
  if (option.weeks) parts.push(`周期 +${option.weeks} 周`);
  if (option.quality) parts.push(`质量 ${option.quality > 0 ? "+" : ""}${option.quality}`);
  if (option.market) parts.push(`市场 ${option.market > 0 ? "+" : ""}${option.market}`);
  if (option.typeFit) parts.push(`类型契合 ${option.typeFit > 0 ? "+" : ""}${option.typeFit}`);
  if (option.satisfaction) {
    parts.push(`导演满意度 ${option.satisfaction > 0 ? "+" : ""}${option.satisfaction}`);
  }
  if (option.cancel) parts.push("项目中止");
  return parts.join(" · ") || "无额外数值影响";
}

export function EventModal({
  game,
  film,
  onGame,
}: {
  game: GameState;
  film: Film;
  onGame: (state: GameState) => void;
}) {
  if (!film.event) return null;
  const event = film.event;
  return (
    <Modal
      title={event.title}
      kicker={`SETBACK · ${film.title}`}
      wide
    >
      <p className="event-body">{event.body}</p>
      <div className="event-options">
        {event.options.map((option) => (
          <div className={`event-option ${option.cancel ? "is-danger" : ""}`} key={option.id}>
            <div>
              <strong>{option.label}</strong>
              <p>{option.detail}</p>
              <div className="dim">{optionEffectText(film, option)}</div>
            </div>
            <button
              className={`btn ${option.cancel ? "btn-danger" : "btn-accent"}`}
              onClick={() => onGame(resolveEvent(game, film.id, option.id))}
            >
              选择
            </button>
          </div>
        ))}
      </div>
    </Modal>
  );
}
