import type { YearEndReport } from "../engine/types";
import { ReportView } from "./ReportView";
import { Modal } from "./ui";

export function YearEndModal({
  report,
  onClose,
}: {
  report: YearEndReport;
  onClose: () => void;
}) {
  return (
    <Modal
      title={`${report.year} 年度颁奖与公司排名`}
      kicker="THE YEAR IN PICTURES"
      onClose={onClose}
      wide
      footer={
        <button className="btn btn-accent" onClick={onClose}>
          继续经营
        </button>
      }
    >
      <ReportView report={report} />
    </Modal>
  );
}
