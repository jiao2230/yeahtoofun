import { useState } from "react";
import {
  availableDistributionTechs,
  availableProductionTechs,
  cancelFilm,
  clearDirector,
  confirmFinancing,
  confirmPost,
  createSequel,
  getFinancePlan,
  getInvestorAssessment,
  postCostFor,
  releaseFilm,
  setFilmBudget,
  setFilmWeeks,
  setLeadActor,
  startShooting,
  studioTier,
  toggleFilmTech,
} from "../engine/engine";
import { GENRES, LINES, TUNING } from "../engine/data";
import { formatDate, formatMoney } from "../engine/format";
import type { Film, GameState, MarketingLevel, PostOptions } from "../engine/types";
import {
  GENDER_LABELS,
  LINE_LABELS,
  MARKETING_LABELS,
  STAGE_LABELS,
  STAGE_ORDER,
  styleLabel,
  TEMPERAMENT_LABELS,
} from "../ui/labels";
import { DirectorNegotiation } from "./DirectorNegotiation";
import { Bar, Modal, ScoreLine, Tag } from "./ui";

const DEFAULT_POST: PostOptions = { edit: "balanced", music: "library", vfx: "none" };

function StageTrack({ film }: { film: Film }) {
  if (film.stage === "cancelled") {
    return (
      <div className="stage-track is-cancelled">
        <span>项目已中止</span>
      </div>
    );
  }
  const currentIndex = STAGE_ORDER.indexOf(film.stage);
  return (
    <div className="stage-track">
      {STAGE_ORDER.map((stage, index) => (
        <div
          className={`stage-step ${index === currentIndex ? "is-current" : ""} ${index < currentIndex ? "is-done" : ""}`}
          key={stage}
        >
          <span className="stage-num">{index + 1}</span>
          {STAGE_LABELS[stage]}
        </div>
      ))}
    </div>
  );
}

function actorLockText(
  actor: { minTier: number; fame: number },
  tier: number,
  maxFame?: number,
): string {
  if (actor.minTier > tier) return `需公司等级 ${actor.minTier}`;
  if (maxFame !== undefined && actor.fame > maxFame) return `新人限制：知名度 ≤ ${maxFame}`;
  return "";
}

export function ProjectDetail({
  game,
  filmId,
  onGame,
  onClose,
  onOpenFilm,
}: {
  game: GameState;
  filmId: string;
  onGame: (state: GameState) => void;
  onClose: () => void;
  onOpenFilm: (filmId: string) => void;
}) {
  const film = game.films.find((item) => item.id === filmId);
  const [negotiatingDirectorId, setNegotiatingDirectorId] = useState<string | null>(null);
  const [postDraft, setPostDraft] = useState<PostOptions>(film?.post ?? DEFAULT_POST);
  const [marketingDraft, setMarketingDraft] = useState<MarketingLevel>(
    film?.marketingLevel ?? "none",
  );

  if (!film) {
    return (
      <Modal title="项目不存在" onClose={onClose}>
        <p className="dim">找不到这个项目，可能已经被移出。</p>
      </Modal>
    );
  }

  const tier = studioTier(game.player.ratings);
  const plan = getFinancePlan(game, film);
  const assessment = getInvestorAssessment(game, film);
  const originalFilm = film.isSequelOf
    ? game.films.find((item) => item.id === film.isSequelOf)
    : undefined;
  const selectedDirector = film.directorId
    ? game.market.directors.find((director) => director.id === film.directorId)
    : undefined;
  const negotiatingDirector = negotiatingDirectorId
    ? game.market.directors.find((director) => director.id === negotiatingDirectorId)
    : undefined;
  const feature = LINES[film.line].featureFilm;
  const fifthLabel = feature
    ? "票房表现"
    : film.line === "short"
      ? "发行与回收"
      : "客户满意度";

  const apply = (next: GameState) => onGame(next);

  const acceptClient = () => apply(confirmFinancing(game, film.id));
  const chooseOffer = (offerId: string) => apply(confirmFinancing(game, film.id, offerId));

  const handleCancel = () => {
    if (window.confirm(`确定中止《${film.title}》吗？已经投入的钱不会退回。`)) {
      apply(cancelFilm(game, film.id));
    }
  };

  const handleStartShooting = () => {
    const next = startShooting(game, film.id);
    apply(next);
    const updated = next.films.find((item) => item.id === film.id);
    if (updated?.stage === "shooting") onClose();
  };

  const renderFinancing = () => {
    if (film.clientOffer) {
      const offer = film.clientOffer;
      return (
        <>
          <div className="panel">
            <div className="section-mini-head">
              <span>客户条款</span>
              <Tag tone="gold">{offer.clientName}</Tag>
            </div>
            <div className="offer-grid two">
              <div className="offer-card">
                <h3>{offer.title}</h3>
                <div className="inline-meta">
                  <span>{GENRES[offer.genre].name}</span>
                  <span>短片/广告预算 {formatMoney(offer.budget)}</span>
                </div>
                <div className="term-list compact">
                  <div className="term-row">
                    <span>客户支付</span>
                    <strong>{formatMoney(offer.fee)}</strong>
                  </div>
                  <div className="term-row">
                    <span>交付要求</span>
                    <strong>{offer.requirement}</strong>
                  </div>
                  <div className="term-row">
                    <span>违约</span>
                    <strong>客户支付减少 {Math.round((offer.penaltyPct ?? 0.2) * 100)}%</strong>
                  </div>
                </div>
              </div>
              <div className="note-card">
                <p>客户项目要先由公司垫付制作预算，交付后客户才付款。</p>
                <p>客户要求替代投资方条款；之后进入组盘。</p>
              </div>
            </div>
          </div>
          <div className="action-row">
            <button className="btn btn-accent" onClick={acceptClient}>
              接受条款，进入组盘
            </button>
          </div>
        </>
      );
    }

    const offers = film.financingOffers ?? [];
    return (
      <>
        <div className="panel">
          <div className="section-mini-head">
            <span>投资方评估</span>
            <span className="dim">剧本潜力 / 制片方实力 / 历史票房 / 市场反响</span>
          </div>
          <div className="assessment-grid">
            <ScoreLine label="剧本潜力" value={assessment.scriptPotential} tone="gold" />
            <ScoreLine label="制片方实力" value={assessment.studioStrength} tone="blue" />
            <ScoreLine label="历史票房" value={assessment.recentBoxOffice} tone="green" />
            <ScoreLine label="市场反响" value={assessment.recentMarket} tone="accent" />
          </div>
          <div className="assessment-total">
            <span>投资吸引力</span>
            <strong>{Math.round(assessment.overall)}</strong>
          </div>
        </div>

        <div className="offer-grid">
          {offers.map((offer, index) => {
            const studioShare = film.budget * (1 - offer.investPct);
            const investorAmount = film.budget * offer.investPct;
            return (
              <div className="offer-card" key={offer.id}>
                <div className="offer-head">
                  <h3>{offer.investorName}</h3>
                  <Tag tone="gold">{index === 0 ? "方案 A" : "方案 B"}</Tag>
                </div>
                <div className="offer-numbers">
                  <div>
                    <span>投资方出资</span>
                    <strong>{Math.round(offer.investPct * 100)}%</strong>
                  </div>
                  <div>
                    <span>票房分账</span>
                    <strong>{Math.round(offer.revenueShare * 100)}%</strong>
                  </div>
                  <div>
                    <span>按当前预算测算</span>
                    <strong>{formatMoney(investorAmount)}</strong>
                  </div>
                  <div>
                    <span>公司需自付</span>
                    <strong>{formatMoney(studioShare)}</strong>
                  </div>
                </div>
                <div className="term-list">
                  {offer.terms.map((term) => (
                    <div className="term-row" key={term.id}>
                      <span>{term.label}</span>
                      <strong>{term.detail}</strong>
                    </div>
                  ))}
                </div>
                <button className="btn btn-accent" onClick={() => chooseOffer(offer.id)}>
                  选择 {offer.investorName}
                </button>
              </div>
            );
          })}
        </div>
        {offers.length === 0 ? <p className="dim">目前没有投资方愿意接这个项目。</p> : null}
      </>
    );
  };

  const renderDirectorSection = () => {
    if (selectedDirector) {
      const repeatDirector = originalFilm?.directorId === selectedDirector.id;
      const fit = selectedDirector.genreAffinity[film.genre] ?? 40;
      return (
        <div className="panel">
          <div className="section-mini-head">
            <span>导演已签约</span>
            <button className="text-btn" onClick={() => apply(clearDirector(game, film.id))}>
              更换导演
            </button>
          </div>
          <div className="director-selected">
            <div>
              <h3>{selectedDirector.name}</h3>
              <div className="inline-meta">
                <span>{styleLabel(selectedDirector.style)}</span>
                <span>{TEMPERAMENT_LABELS[selectedDirector.temperament]}</span>
                <span>{GENRES[film.genre].name}适配 {Math.round(fit)}</span>
                <span>导演费 {formatMoney(selectedDirector.fee)}</span>
                <span>满意度 {Math.round(film.satisfaction)}</span>
              </div>
              {repeatDirector ? (
                <div className="callout callout-good">
                  续集沿用同一位导演：成片质量 +{TUNING.repeatDirector.quality}，导演费 −
                  {Math.round(TUNING.repeatDirector.discount * 100)}%。
                </div>
              ) : null}
            </div>
          </div>
          <div className="demand-summary">
            {film.demands.map((decision) => (
              <div className="demand-summary-row" key={decision.demand.id}>
                <Tag tone={decision.granted ? "green" : "red"}>
                  {decision.granted ? "接受" : "拒绝"}
                </Tag>
                <span>{decision.demand.label}</span>
              </div>
            ))}
          </div>
          {film.finalCut ? <div className="callout">导演拥有终剪权：后期剪辑只能选择导演剪辑。</div> : null}
          {film.noCgi ? (
            <div className="callout">导演要求实拍特效：CGI、动作捕捉、CG 动画不可用。</div>
          ) : null}
        </div>
      );
    }

    const directors = [...game.market.directors].sort((a, b) => {
      const lockA = a.minTier > tier ? 1 : 0;
      const lockB = b.minTier > tier ? 1 : 0;
      if (lockA !== lockB) return lockA - lockB;
      const fitA = a.genreAffinity[film.genre] ?? 40;
      const fitB = b.genreAffinity[film.genre] ?? 40;
      return fitB - fitA || a.fee - b.fee;
    });

    return (
      <div className="panel">
        <div className="section-mini-head">
          <span>选择导演</span>
          <span className="dim">选定后进入导演条款表；导演可能因拒绝条款而走人</span>
        </div>
        <div className="talent-grid">
          {directors.map((director) => {
            const locked = director.minTier > tier;
            const fit = director.genreAffinity[film.genre] ?? 40;
            const repeatDirector = originalFilm?.directorId === director.id;
            return (
              <div className={`talent-card ${locked ? "is-locked" : ""}`} key={director.id}>
                <div className="talent-head">
                  <strong>{director.name}</strong>
                  {repeatDirector ? <Tag tone="gold">前作导演</Tag> : null}
                </div>
                <div className="talent-meta">
                  <span>{styleLabel(director.style)}</span>
                  <span>{TEMPERAMENT_LABELS[director.temperament]}</span>
                  <span>适配 {Math.round(fit)}</span>
                </div>
                <div className="talent-facts">
                  <span>导演费 {formatMoney(director.fee)}</span>
                  <span>能力 {Math.round(director.craft)}</span>
                  <span>知名度 {Math.round(director.fame)}</span>
                </div>
                {locked ? <div className="lock-note">需要公司等级 {director.minTier}</div> : null}
                <button
                  className="btn btn-small btn-accent"
                  disabled={locked}
                  onClick={() => setNegotiatingDirectorId(director.id)}
                >
                  谈判
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderActorSelect = (gender: "male" | "female") => {
    const current = gender === "male" ? film.leadActorId : film.leadActressId;
    const other = gender === "male" ? film.leadActressId : film.leadActorId;
    const attached = film.attachedActorId
      ? game.market.actors.find((actor) => actor.id === film.attachedActorId)
      : undefined;
    const lockedByDirector = attached?.gender === gender;
    const actors = game.market.actors
      .filter((actor) => actor.gender === gender)
      .sort((a, b) => {
        const lockA = a.minTier > tier ? 1 : 0;
        const lockB = b.minTier > tier ? 1 : 0;
        if (lockA !== lockB) return lockA - lockB;
        return a.minTier - b.minTier || b.fame - a.fame;
      });
    const selected = game.market.actors.find((actor) => actor.id === current);
    return (
      <div className="cast-card" key={gender}>
        <div className="cast-title">{GENDER_LABELS[gender]}</div>
        {lockedByDirector && attached ? (
          <div className="callout callout-gold">导演指定：{attached.name}，这个位置不能更换。</div>
        ) : null}
        {film.maxLeadFame !== undefined ? (
          <div className="callout">导演要求主角知名度不超过 {film.maxLeadFame}。</div>
        ) : null}
        <select
          className="select"
          value={current ?? ""}
          disabled={lockedByDirector}
          onChange={(event) =>
            apply(
              setLeadActor(game, film.id, gender, event.target.value ? event.target.value : null),
            )
          }
        >
          {!lockedByDirector ? <option value="">未选择</option> : null}
          {actors.map((actor) => {
            const lock = actorLockText(actor, tier, film.maxLeadFame);
            const conflictAttached =
              attached && attached.gender === gender && attached.id !== actor.id
                ? "导演指定"
                : "";
            const conflictOther = other === actor.id ? "已在另一主演位" : "";
            const disabled = !!lock || !!conflictAttached || !!conflictOther;
            const suffix = lock || conflictAttached || conflictOther;
            return (
              <option value={actor.id} disabled={disabled} key={actor.id}>
                {actor.name} · 演技 {Math.round(actor.craft)} · 知名度 {Math.round(actor.fame)} ·
                片酬 {formatMoney(actor.fee)}
                {suffix ? ` · ${suffix}` : ""}
              </option>
            );
          })}
        </select>
        {selected ? (
          <div className="cast-selected">
            当前：<strong>{selected.name}</strong> · 演技 {Math.round(selected.craft)} · 知名度{" "}
            {Math.round(selected.fame)} · 片酬 {formatMoney(selected.fee)}
          </div>
        ) : (
          <div className="dim">至少选一位主演，才能开机。</div>
        )}
      </div>
    );
  };

  const renderCasting = () => {
    const reasons: string[] = [];
    if (!film.directorId) reasons.push("先选一位导演并谈好条款");
    if (!film.leadActorId && !film.leadActressId) reasons.push("至少选一位主演");
    if (film.attachedActorId) {
      if (
        film.leadActorId !== film.attachedActorId &&
        film.leadActressId !== film.attachedActorId
      ) {
        reasons.push("导演指定的主演还没有确定");
      }
    }
    if (!plan.budgetOk) reasons.push(`预算低于最低要求 ${formatMoney(plan.minBudget)}`);
    if (!plan.weeksOk) reasons.push(`拍摄周期至少需要 ${plan.minWeeks} 周`);
    if (!plan.cashOk) reasons.push(`现金不足：需要先支付 ${formatMoney(plan.studioShare)}`);

    const techs = availableProductionTechs(game, film);
    const distTechs = availableDistributionTechs(game, film);

    return (
      <>
        {renderDirectorSection()}

        <div className="panel">
          <div className="section-mini-head">选主演</div>
          <div className="cast-grid">
            {renderActorSelect("male")}
            {renderActorSelect("female")}
          </div>
        </div>

        <div className="panel">
          <div className="section-mini-head">
            <span>预算与周期</span>
            <span className="dim">预算包含导演、主演与制作；宣发和后期另计</span>
          </div>
          <div className="money-grid">
            <label className="field">
              <span>总预算</span>
              <input
                className="input"
                type="number"
                step={film.budget > 2_000_000 ? 50_000 : 10_000}
                min={0}
                value={film.budget}
                disabled={!!film.clientOffer}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if (Number.isFinite(value)) apply(setFilmBudget(game, film.id, value));
                }}
              />
              {film.clientOffer ? (
                <small>客户项目预算固定为 {formatMoney(film.clientOffer.budget)}</small>
              ) : (
                <small>目标预算 {formatMoney(film.targetBudget)}</small>
              )}
            </label>
            <label className="field">
              <span>拍摄周期（周）</span>
              <input
                className="input"
                type="number"
                min={TUNING.minWeeks}
                max={TUNING.maxWeeks}
                step={1}
                value={film.plannedWeeks}
                onChange={(event) => apply(setFilmWeeks(game, film.id, Number(event.target.value)))}
              />
              <small>
                最短 {plan.minWeeks} 周
                {plan.cycleLimit ? ` / 投资人上限 ${plan.cycleLimit} 周` : ""}
              </small>
            </label>
          </div>
          <div className="plan-grid">
            <div>
              <span>最低预算</span>
              <strong>{formatMoney(plan.minBudget)}</strong>
            </div>
            <div>
              <span>公司需先付</span>
              <strong>{formatMoney(plan.studioShare)}</strong>
            </div>
            <div>
              <span>投资方投入</span>
              <strong>{formatMoney(plan.investorAmount)}</strong>
            </div>
            {film.financingOffer ? (
              <div>
                <span>投资方分账</span>
                <strong>{Math.round(film.financingOffer.revenueShare * 100)}%</strong>
              </div>
            ) : null}
            {plan.discount > 0 ? (
              <div>
                <span>导演合作折扣</span>
                <strong>−{formatMoney(plan.discount)}</strong>
              </div>
            ) : null}
            <div>
              <span>公司现金</span>
              <strong className={plan.cashOk ? "" : "danger-text"}>
                {formatMoney(game.player.cash)}
              </strong>
            </div>
          </div>
          {!plan.budgetOk || !plan.weeksOk || !plan.cashOk ? (
            <div className="warnings">
              {!plan.budgetOk ? <div>预算低于最低要求。</div> : null}
              {!plan.weeksOk ? <div>周期低于最低要求。</div> : null}
              {!plan.cashOk ? <div>现金不足以支付公司的开机份额。</div> : null}
            </div>
          ) : null}
          {plan.cycleLimit && film.plannedWeeks > plan.cycleLimit ? (
            <div className="callout callout-gold">
              {film.clientOffer
                ? `超过客户交付期限 ${plan.cycleLimit} 周；交付时客户付款会减少。`
                : `超过投资人周期上限 ${plan.cycleLimit} 周；上映时需赔付 5% 预算。`}
            </div>
          ) : null}
        </div>

        <div className="panel">
          <div className="section-mini-head">
            <span>拍摄科技</span>
            <span className="dim">选择会在开机时锁定</span>
          </div>
          {film.noCgi ? (
            <div className="callout">导演要求实拍特效：CGI、动作捕捉、CG 动画不可用。</div>
          ) : null}
          {techs.length > 0 ? (
            <div className="tech-grid">
              {techs.map((tech) => (
                <label className="tech-toggle" key={tech.id}>
                  <input
                    type="checkbox"
                    checked={film.techIds.includes(tech.id)}
                    onChange={() => apply(toggleFilmTech(game, film.id, tech.id))}
                  />
                  <span>
                    <strong>{tech.name}</strong>
                    <small>{tech.effectText}</small>
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <p className="dim">本片目前没有可用科技。</p>
          )}
          {distTechs.length > 0 ? (
            <div className="auto-tech">
              自动生效的发行科技：{distTechs.map((tech) => tech.name).join("、")}
            </div>
          ) : null}
        </div>

        <div className="action-row">
          <div className="warnings">
            {reasons.length > 0 ? reasons.map((reason) => <div key={reason}>{reason}</div>) : null}
          </div>
          <button
            className="btn btn-accent"
            disabled={reasons.length > 0}
            onClick={handleStartShooting}
          >
            开机
          </button>
        </div>
      </>
    );
  };

  const renderShooting = () => {
    const progress =
      film.plannedWeeks > 0
        ? Math.min(100, (film.weeksElapsed / film.plannedWeeks) * 100)
        : 0;
    return (
      <>
        <div className="panel">
          <div className="section-mini-head">
            <span>拍摄中</span>
            <Tag tone="gold">第 {film.weeksElapsed} / {film.plannedWeeks} 周</Tag>
          </div>
          <Bar value={progress} color="var(--gold)" height={10} />
          <p className="dim">关闭这个窗口后时间会继续推进；片场事件会自动暂停。</p>
          <div className="plan-grid">
            <div>
              <span>导演</span>
              <strong>{selectedDirector?.name ?? "—"}</strong>
            </div>
            <div>
              <span>主演</span>
              <strong>
                {[
                  game.market.actors.find((actor) => actor.id === film.leadActorId)?.name,
                  game.market.actors.find((actor) => actor.id === film.leadActressId)?.name,
                ]
                  .filter(Boolean)
                  .join(" / ") || "—"}
              </strong>
            </div>
            <div>
              <span>预算</span>
              <strong>{formatMoney(film.budget)}</strong>
            </div>
            <div>
              <span>导演满意度</span>
              <strong>{Math.round(film.satisfaction)}</strong>
            </div>
          </div>
          {film.techIds.length > 0 ? (
            <div className="auto-tech">
              已采用科技：{film.techIds.map((id) => (id === "cgi" ? "早期 CGI" : id)).join("、")}
            </div>
          ) : null}
        </div>
        <div className="action-row">
          <button className="btn btn-ghost" onClick={handleCancel}>
            中止项目
          </button>
        </div>
      </>
    );
  };

  const renderPost = () => {
    return (
      <>
        <div className="panel">
          <div className="section-mini-head">后期方案</div>
          {film.finalCut ? (
            <div className="callout">导演拥有终剪权，剪辑方向锁定为导演剪辑。</div>
          ) : null}
          {film.noCgi ? (
            <div className="callout">导演要求实拍特效，数字特效不可选。</div>
          ) : null}

          <div className="choice-group">
            <div className="choice-label">剪辑方向</div>
            <div className="choice-row">
              {(
                [
                  ["director", "导演剪辑", "质量 +3 / 市场 −2"],
                  ["commercial", "商业剪辑", "质量 −1 / 市场 +3"],
                  ["balanced", "平衡版本", "质量 +1 / 市场 +1"],
                ] as const
              ).map(([value, label, hint]) => (
                <button
                  key={value}
                  className={`choice ${postDraft.edit === value ? "is-active" : ""}`}
                  disabled={film.finalCut && value !== "director"}
                  onClick={() => setPostDraft({ ...postDraft, edit: value })}
                >
                  <strong>{label}</strong>
                  <small>{hint}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="choice-group">
            <div className="choice-label">配乐</div>
            <div className="choice-row">
              {(
                [
                  ["original", "原创配乐", `成本 +${Math.round(TUNING.post.musicOriginalCostPct * 1000) / 10}% / 质量 +2`],
                  ["library", "现成配乐", "成本 0 / 质量 −1"],
                ] as const
              ).map(([value, label, hint]) => (
                <button
                  key={value}
                  className={`choice ${postDraft.music === value ? "is-active" : ""}`}
                  onClick={() => setPostDraft({ ...postDraft, music: value })}
                >
                  <strong>{label}</strong>
                  <small>{hint}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="choice-group">
            <div className="choice-label">特效</div>
            <div className="choice-row">
              {(
                [
                  ["practical", "实拍特效", "质量 +1 / 类型契合 +1"],
                  ["digital", "数字特效", "成本 +2.5% / 质量 +2 / 类型契合 +2"],
                  ["none", "不做特效", "质量 −2 / 类型契合 −1"],
                ] as const
              ).map(([value, label, hint]) => (
                <button
                  key={value}
                  className={`choice ${postDraft.vfx === value ? "is-active" : ""}`}
                  disabled={film.noCgi && value === "digital"}
                  onClick={() => setPostDraft({ ...postDraft, vfx: value })}
                >
                  <strong>{label}</strong>
                  <small>{hint}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="plan-grid">
            <div>
              <span>后期追加成本</span>
              <strong>{formatMoney(postCostFor(film, postDraft))}</strong>
            </div>
            <div>
              <span>当前现金</span>
              <strong>{formatMoney(game.player.cash)}</strong>
            </div>
          </div>
        </div>
        <div className="action-row">
          <button
            className="btn btn-accent"
            onClick={() => apply(confirmPost(game, film.id, postDraft))}
          >
            完成后期，进入宣发
          </button>
        </div>
      </>
    );
  };

  const renderMarketing = () => {
    if (!feature) {
      const label = film.line === "ad" ? "交付客户" : "提交发行";
      return (
        <div className="panel">
          <div className="section-mini-head">
            <span>宣发与交付</span>
            <span className="dim">{film.line === "ad" ? "客户验收后付款" : "短片发行与回收"}</span>
          </div>
          <p className="dim">
            {film.line === "ad"
              ? "没有院线窗口。交付后会按客户满意度结算。"
              : "短片不进入长片奖项，但可以参评最佳短片；第五项评级为发行与回收。"}
          </p>
          <div className="action-row">
            <button className="btn btn-accent" onClick={() => apply(releaseFilm(game, film.id, "none"))}>
              {label}
            </button>
          </div>
        </div>
      );
    }

    const internetMarketing = availableDistributionTechs(game, film).some(
      (tech) => tech.id === "internetMarketing",
    );
    const levels: MarketingLevel[] = ["none", "low", "medium", "high"];
    return (
      <>
        <div className="panel">
          <div className="section-mini-head">
            <span>宣发投入</span>
            <span className="dim">档期与竞争会进一步影响市场反响</span>
          </div>
          <div className="choice-row wrap">
            {levels.map((level) => {
              const info = TUNING.marketing[level];
              const cost = film.budget * info.costPct * (internetMarketing ? 0.85 : 1);
              return (
                <button
                  key={level}
                  className={`choice ${marketingDraft === level ? "is-active" : ""}`}
                  onClick={() => setMarketingDraft(level)}
                >
                  <strong>{MARKETING_LABELS[level]}</strong>
                  <small>
                    成本 {formatMoney(cost)} / 市场 {info.bonus > 0 ? "+" : ""}
                    {info.bonus}
                  </small>
                </button>
              );
            })}
          </div>
          {internetMarketing ? (
            <div className="callout">网络营销已解锁：宣传成本 ×0.85，并略微改善市场口碑。</div>
          ) : null}
          <div className="plan-grid">
            <div>
              <span>已选方案</span>
              <strong>{MARKETING_LABELS[marketingDraft]}</strong>
            </div>
            <div>
              <span>预计宣发成本</span>
              <strong>
                {formatMoney(
                  film.budget * TUNING.marketing[marketingDraft].costPct * (internetMarketing ? 0.85 : 1),
                )}
              </strong>
            </div>
          </div>
        </div>
        <div className="action-row">
          <button
            className="btn btn-accent"
            onClick={() => apply(releaseFilm(game, film.id, marketingDraft))}
          >
            上映
          </button>
        </div>
      </>
    );
  };

  const renderReleased = () => {
    const score = film.score;
    if (!score) {
      return <p className="dim">这部影片没有评级记录。</p>;
    }
    return (
      <>
        <div className="result-grid">
          <div className="panel">
            <div className="section-mini-head">
              <span>影片评级</span>
              <Tag tone="gold">{film.releasedYear ?? game.date.year}</Tag>
            </div>
            <div className="score-stack">
              <ScoreLine label="制作周期" value={score.cycle} tone="blue" />
              <ScoreLine label="类型契合" value={score.typeFit} tone="blue" />
              <ScoreLine label="制作质量" value={score.quality} tone="gold" />
              <ScoreLine label="市场反响" value={score.market} tone="accent" />
              <ScoreLine label={fifthLabel} value={score.boxOffice} tone="green" />
            </div>
            <div className="big-score">
              <span>综合评级</span>
              <strong>{Math.round(score.composite)}</strong>
            </div>
          </div>
          <div className="panel">
            <div className="section-mini-head">财务</div>
            <div className="plan-grid one">
              {feature ? (
                <>
                  <div>
                    <span>预期票房</span>
                    <strong>{formatMoney(film.expectedGross ?? 0)}</strong>
                  </div>
                  <div>
                    <span>实际票房</span>
                    <strong>{formatMoney(film.gross ?? 0)}</strong>
                  </div>
                  <div>
                    <span>投资方分账</span>
                    <strong>{formatMoney(film.investorRevenue ?? 0)}</strong>
                  </div>
                  <div>
                    <span>公司票房收入</span>
                    <strong>{formatMoney(film.studioRevenue ?? 0)}</strong>
                  </div>
                  <div>
                    <span>宣发支出</span>
                    <strong>−{formatMoney(film.marketingSpend ?? 0)}</strong>
                  </div>
                </>
              ) : film.line === "short" ? (
                <div>
                  <span>公司收入</span>
                  <strong>{formatMoney(film.studioRevenue ?? 0)}</strong>
                </div>
              ) : (
                <div>
                  <span>客户支付</span>
                  <strong>{formatMoney(film.studioRevenue ?? 0)}</strong>
                </div>
              )}
            </div>
            <div className="summary-text">{film.summary}</div>
            <div className="inline-meta">
              {film.festivalPremiere ? <Tag tone="gold">电影节首映</Tag> : null}
              {film.sequelEligible ? <Tag tone="green">可立项续集</Tag> : null}
            </div>
          </div>
        </div>
        {feature && film.sequelEligible && !film.sequelCreated ? (
          <div className="action-row">
            <button
              className="btn btn-accent"
              onClick={() => {
                const next = createSequel(game, film.id);
                apply(next);
                const newFilm = next.films.find(
                  (item) => !game.films.some((old) => old.id === item.id),
                );
                if (newFilm) onOpenFilm(newFilm.id);
              }}
            >
              立项续集
            </button>
          </div>
        ) : null}
      </>
    );
  };

  const renderStage = () => {
    switch (film.stage) {
      case "financing":
        return renderFinancing();
      case "casting":
        return renderCasting();
      case "shooting":
        return renderShooting();
      case "post":
        return renderPost();
      case "marketing":
        return renderMarketing();
      case "released":
        return renderReleased();
      case "cancelled":
        return (
          <div className="panel">
            <div className="section-mini-head">项目已中止</div>
            <p className="dim">这个项目已经停止制作，已投入的资金不会退回。</p>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <Modal
        title={film.title}
        kicker={`${LINE_LABELS[film.line]} · ${GENRES[film.genre].name}`}
        onClose={onClose}
        wide
      >
        <StageTrack film={film} />
        <div className="film-facts">
          <span>立项 {formatDate(film.createdAt)}</span>
          <span>预算 {formatMoney(film.budget)}</span>
          <span>周期 {film.plannedWeeks} 周</span>
          {film.clientOffer ? <span>客户 {film.clientOffer.clientName}</span> : null}
          {film.financingOffer ? <span>投资方 {film.financingOffer.investorName}</span> : null}
          {selectedDirector ? <span>导演 {selectedDirector.name}</span> : null}
        </div>
        {renderStage()}
        {film.stage !== "released" && film.stage !== "cancelled" && film.stage !== "casting" && film.stage !== "shooting" ? (
          <div className="detail-footer">
            <button className="btn btn-ghost" onClick={handleCancel}>
              中止项目
            </button>
          </div>
        ) : null}
      </Modal>

      {negotiatingDirector ? (
        <DirectorNegotiation
          game={game}
          film={film}
          director={negotiatingDirector}
          onGame={onGame}
          onClose={() => setNegotiatingDirectorId(null)}
        />
      ) : null}
    </>
  );
}
