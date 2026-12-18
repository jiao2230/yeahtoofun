import type { GameState } from "../engine/types";
import { ReportView } from "./ReportView";

export function AwardsView({ game }: { game: GameState }) {
  const reports = [...game.awardsByYear].reverse();

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="kicker">THE GOLD FRAME AWARDS</div>
          <h1>奖项</h1>
          <p className="dim">每年年底颁发最佳影片、最佳导演、最佳男女主角与最佳短片，同时公布制片公司榜。</p>
        </div>
      </div>

      {reports.length === 0 ? (
        <section className="panel empty-state">
          <p>{game.date.year} 年的颁奖将在年底举行。先拍出你的第一部作品。</p>
        </section>
      ) : (
        reports.map((report) => (
          <section className="panel award-year" key={report.year}>
            <div className="section-head">
              <div>
                <div className="kicker">YEAR IN REVIEW</div>
                <h2>{report.year} 年度</h2>
              </div>
            </div>
            <ReportView report={report} />
          </section>
        ))
      )}
    </div>
  );
}
