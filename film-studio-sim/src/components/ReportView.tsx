import { AWARD_LABELS } from "../engine/engine";
import type { AwardCategory, YearEndReport } from "../engine/types";

const AWARD_ORDER: AwardCategory[] = [
  "bestPicture",
  "bestDirector",
  "bestActor",
  "bestActress",
  "bestShort",
];

export function ReportView({ report }: { report: YearEndReport }) {
  const awardMap = new Map(report.awards.map((award) => [award.category, award]));

  return (
    <div className="report">
      <div className="report-block">
        <div className="section-mini-head">
          <span>年度电影金帧奖</span>
          <span className="dim">{report.year}</span>
        </div>
        <div className="award-grid">
          {AWARD_ORDER.map((category) => {
            const award = awardMap.get(category);
            const subjectRole =
              category === "bestDirector"
                ? "导演"
                : category === "bestActor" || category === "bestActress"
                  ? "演员"
                  : "";
            return (
              <div className="award-cell" key={category}>
                <div className="award-category">{AWARD_LABELS[category]}</div>
                {award ? (
                  <>
                    <div className="award-film">{award.filmTitle}</div>
                    <div className="award-studio">
                      {award.studioName}
                      {award.subjectName !== award.filmTitle
                        ? ` · ${subjectRole ? `${subjectRole} ` : ""}${award.subjectName}`
                        : ""}
                    </div>
                    <div className="award-score">{Math.round(award.score)} 分</div>
                  </>
                ) : (
                  <div className="award-empty">空缺</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="report-block">
        <div className="section-mini-head">
          <span>年度制片公司榜</span>
          <span className="dim">声望 40 / 商业 35 / 制作 25</span>
        </div>
        <div className="ranking-table">
          {report.ranking.map((entry, index) => (
            <div className={`ranking-row ${entry.isPlayer ? "is-player" : ""}`} key={entry.studioId}>
              <span className="ranking-num">{index + 1}</span>
              <span className="ranking-name">{entry.studioName}</span>
              <span className="ranking-score">{entry.score.toFixed(1)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
