import { cn } from "@/lib/utils";
import { learningType, workspaceCard, workspaceMeta } from "../workspace/learning-presentation";
import { responseLabels, validBreakdown, type SimulationMetrics } from "./learning-profile";

export type ChartItem = { label: string; count: number; color: string };

function donutGradient(items: ChartItem[], total: number) {
  const segments: string[] = [];
  let end = 0;
  for (const { color, count } of items) {
    const start = end;
    end += count / total * 100;
    segments.push(`${color} ${start}% ${end}%`);
  }
  return `conic-gradient(${segments.join(", ")})`;
}

const formatPercent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 1 });

export function AssessmentBreakdown({ title, description, items, total, kind, centerLabel, centerPercent }: {
  title: string;
  description?: string;
  centerLabel?: string;
  centerPercent?: number;
  items: ChartItem[];
  total: number;
  kind: "bars" | "donut";
}) {
  return (
    <section className={cn(workspaceCard, "min-w-0 space-y-4")}>
      <div className="space-y-1">
        <h3 className={learningType.sectionTitle}>{title}</h3>
        {description && <p className={workspaceMeta}>{description}</p>}
      </div>
      <div className={cn(kind === "donut" && "flex flex-wrap items-center gap-4")}>
        {kind === "donut" && (
          <div
            aria-hidden="true"
            className="grid size-32 shrink-0 place-items-center rounded-full sm:size-36"
            style={{ backgroundImage: donutGradient(items, total) }}
          >
            <span className="grid size-[78%] content-center justify-items-center rounded-full bg-card">
              <strong className="text-xl tabular-nums">{centerPercent === undefined ? total : formatPercent.format(centerPercent)}</strong>
              {centerLabel && <span className="text-xs text-muted-foreground">{centerLabel}</span>}
            </span>
          </div>
        )}
        <ul className={cn("min-w-0 flex-1 space-y-2.5", learningType.body)}>
          {items.map(({ label, color, count }) => (
            <li key={label} className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2">
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                {label}
              </span>
              {kind === "bars" && (
                <span className="h-1.5 min-w-10 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <span className="block h-full rounded-full" style={{ width: `${count / total * 100}%`, backgroundColor: color }} />
                </span>
              )}
              <span className="ml-auto whitespace-nowrap tabular-nums">{count} lượt
                {kind === "bars" && <span className="ml-2 text-xs text-muted-foreground">{formatPercent.format(count / total)}</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const scores = [5, 4, 3, 2, 1, 0] as const;
const responses = ["IN_WINDOW", "EARLY", "LATE", "NO_RESPONSE", "UNKNOWN"] as const;
const scoreColors = ["#0758d9", "#3979db", "#6693db", "#809bc6", "#a06d71", "#b75f65"];
const responseColors = ["#0758d9", "#ba777b", "#9d5a5e", "#74839b", "#b8c6dc"];

export function SimulationBreakdowns({ metrics }: { metrics?: SimulationMetrics }) {
  if (!metrics) return null;
  const score = metrics.scores && validBreakdown(metrics.scores, scores, metrics.windowId, metrics.attempts) ? metrics.scores : null;
  const response = metrics.responses && validBreakdown(metrics.responses, responses, metrics.windowId, metrics.attempts) ? metrics.responses : null;
  if (!score && !response) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {score && <AssessmentBreakdown title="Phân bố điểm các lượt luyện" description={`Tổng số ${score.total} lượt luyện hợp lệ.`} kind="bars" total={score.total}
        items={scores.map((key, i) => ({ label: `${key} điểm`, count: score.counts[key], color: scoreColors[i] }))} />}
      {response && <AssessmentBreakdown title="Thời điểm phát hiện nguy hiểm" description="Tỷ lệ phản ứng theo thời điểm phát hiện nguy hiểm." kind="donut" total={response.total}
        centerPercent={response.counts.IN_WINDOW / response.total} centerLabel={`${response.total} lượt`}
        items={responses.map((key, i) => ({ label: responseLabels[key], count: response.counts[key], color: responseColors[i] }))} />}
    </div>
  );
}
