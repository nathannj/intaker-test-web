import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";
import { TrendingDown, TrendingUp, Minus, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getSprintInsights, getTeams, type ErrorResponse, type SprintInsightDto, type SprintInsightsDto } from "@/lib/api";
import {
  CHART_MAX_SPRINTS,
  DEFAULT_SPRINT_RANGE,
  describeTrend,
  filterSprints,
  formatChange,
  formatPercent,
  HEALTH_FILTERS,
  paginate,
  SPRINT_INSIGHTS_KEY,
  SPRINT_RANGES,
  sprintsInRange,
  suggestCapacity,
  TONE_CLASSES,
  type HealthFilter,
  type SprintRange,
} from "@/lib/sprintInsights";
import { SprintHealthBadge } from "@/components/SprintHealthBadge";
import { UnestimatedWarning } from "@/components/UnestimatedWarning";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";

const TABLE_PAGE_SIZE = 10;

/** Typical capacity is shown for a two-week sprint, the most common length; the dialog scales it to real dates. */
const REFERENCE_SPRINT_DAYS = 14;

// Categorical slots 1 and 2 of the validated chart palette (light and dark stepped separately).
// "Typical capacity" is a reference line, not a series, so it wears the muted text colour.
const chartConfig = {
  completedPoints: { label: "Completed", theme: { light: "#257de0", dark: "#338ced" } },
  plannedPoints: { label: "Planned", theme: { light: "#f47230", dark: "#e76624" } },
  suggestedPoints: { label: "Typical capacity", color: "hsl(var(--muted-foreground))" },
} satisfies ChartConfig;

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

const Insights = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const navigate = useNavigate();
  const [teamId, setTeamId] = useState<string | null>(null);
  const [range, setRange] = useState<SprintRange>(DEFAULT_SPRINT_RANGE);

  // Admins pick a team; members always see their own (the API forbids other teams).
  const { data: teams, isLoading: loadingTeams } = useQuery({
    queryKey: ["teams"],
    queryFn: getTeams,
    enabled: isAdmin,
  });

  useEffect(() => {
    if (isAdmin && !teamId && teams && teams.length > 0) setTeamId(teams[0].id);
  }, [isAdmin, teamId, teams]);

  const {
    data: insights,
    isLoading,
    error,
  } = useQuery<SprintInsightsDto, ErrorResponse>({
    queryKey: [SPRINT_INSIGHTS_KEY, isAdmin ? teamId : "own"],
    queryFn: () => getSprintInsights(isAdmin ? teamId : null),
    enabled: !isAdmin || !!teamId,
  });

  return (
    <div className="flex flex-col gap-6 p-6 w-full">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Sprint insights</h1>
          <p className="text-sm text-muted-foreground">
            How much the team usually completes, whether sprints are planned within that, and whether delivery is improving.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={range}
            // Radix sends "" when the active item is clicked again; keep the current range instead.
            onValueChange={(v) => v && setRange(v as SprintRange)}
            aria-label="Sprints to show"
            className="flex-wrap justify-start"
          >
            {SPRINT_RANGES.map((r) => (
              <ToggleGroupItem key={r.value} value={r.value} className="text-xs">
                {r.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        {isAdmin &&
          (loadingTeams ? (
            <Skeleton className="h-10 w-[240px]" />
          ) : (
            <Select value={teamId ?? ""} onValueChange={setTeamId}>
              <SelectTrigger className="w-[240px]" aria-label="Team">
                <SelectValue placeholder="Select a team" />
              </SelectTrigger>
              <SelectContent>
                {teams?.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ))}
        </div>
      </div>

      {error ? (
        <p className="text-sm text-destructive">Could not load insights: {error.message || "please try again."}</p>
      ) : isLoading || !insights ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
          <Skeleton className="h-72 md:col-span-3" />
        </div>
      ) : (
        <InsightsContent insights={insights} range={range} onOpenSprint={(id) => navigate(`/dashboard?sprint=${id}`)} />
      )}
    </div>
  );
};

function InsightsContent({
  insights,
  range,
  onOpenSprint,
}: {
  insights: SprintInsightsDto;
  range: SprintRange;
  onOpenSprint: (id: string) => void;
}) {
  const current =
    insights.sprints.find((s) => s.phase === "Active") ?? insights.sprints.find((s) => s.phase === "Upcoming") ?? null;

  // The range applies to the chart and the table. The summary cards always describe the team as of today.
  const inRange = useMemo(() => sprintsInRange(insights.sprints, range), [insights.sprints, range]);
  const tableRows = useMemo(
    // Chronological (range, then the upcoming sprints that follow it), reversed to newest first.
    () => [...inRange, ...insights.sprints.filter((s) => s.phase === "Upcoming")].reverse(),
    [insights.sprints, inRange],
  );
  const rangeLabel = SPRINT_RANGES.find((r) => r.value === range)?.label.toLowerCase() ?? "";

  if (insights.sprints.length === 0) {
    return <p className="text-sm text-muted-foreground">{insights.teamName} has no sprints yet.</p>;
  }

  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        <CapacityCard insights={insights} />
        <TrendCard insights={insights} />
        <CurrentSprintCard sprint={current} />
      </div>
      <VelocityChart sprints={inRange} rangeLabel={rangeLabel} />
      <SprintTable sprints={tableRows} rangeLabel={rangeLabel} onOpenSprint={onOpenSprint} />
    </>
  );
}

function CapacityCard({ insights }: { insights: SprintInsightsDto }) {
  const capacity = suggestCapacity(insights.baseline, REFERENCE_SPRINT_DAYS);
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>Typical capacity</CardDescription>
        <CardTitle className="text-3xl tabular-nums">{capacity ? `~${capacity.suggested} pts` : "—"}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        {capacity && insights.baseline ? (
          <>
            per two-week sprint, usually {capacity.min}–{capacity.max}. Median of the last{" "}
            {insights.baseline.sprintsConsidered} finished sprints ({insights.baseline.medianPointsPerDay} pts/day).
          </>
        ) : (
          <>Needs at least two finished sprints with estimated tasks.</>
        )}
      </CardContent>
    </Card>
  );
}

function TrendCard({ insights }: { insights: SprintInsightsDto }) {
  const { trend } = insights;
  const display = describeTrend(trend.direction);
  const Icon = trend.direction === "Improving" ? TrendingUp : trend.direction === "Declining" ? TrendingDown : Minus;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>Delivery trend</CardDescription>
        <CardTitle className="flex items-center gap-2 text-xl">
          <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm", TONE_CLASSES[display.tone])}>
            <Icon className="h-4 w-4" aria-hidden />
            {display.label}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        {trend.direction === "NotEnoughData" ? (
          <>Needs at least four finished sprints with estimated tasks to compare.</>
        ) : (
          <>
            Last {trend.sprintsPerWindow} sprints delivered{" "}
            <span className="font-medium text-foreground">{formatPercent(trend.recentCompletionRate)}</span> of what was
            planned, vs {formatPercent(trend.previousCompletionRate)} in the {trend.sprintsPerWindow} before. Points per day{" "}
            {formatChange(trend.velocityChange)}.
          </>
        )}
      </CardContent>
    </Card>
  );
}

function CurrentSprintCard({ sprint }: { sprint: SprintInsightDto | null }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{sprint?.phase === "Upcoming" ? "Next sprint" : "Current sprint"}</CardDescription>
        <CardTitle className="flex flex-wrap items-center gap-2 text-xl">
          {sprint ? (
            <>
              {sprint.name}
              <SprintHealthBadge health={sprint.health} phase={sprint.phase} />
              <UnestimatedWarning count={sprint.unestimatedTaskCount} />
            </>
          ) : (
            "—"
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        {sprint ? sprint.healthReason : "No active or upcoming sprint."}
      </CardContent>
    </Card>
  );
}

function VelocityChart({ sprints, rangeLabel }: { sprints: SprintInsightDto[]; rangeLabel: string }) {
  const data = useMemo(
    () =>
      sprints
        .slice(-CHART_MAX_SPRINTS)
        .map((s) => ({ ...s, label: s.phase === "Active" ? `${s.name} (now)` : s.name })),
    [sprints],
  );
  const hidden = sprints.length - data.length;

  if (data.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No sprints started in the {rangeLabel}.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Planned vs completed story points per sprint</CardTitle>
        <CardDescription>
          Completed counts work finished by each sprint's end date. Typical capacity is what the team's earlier sprints
          suggested at the time. The current sprint is still in progress.
          {hidden > 0 && ` Showing the latest ${data.length} of ${sprints.length}; the table below lists them all.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-72 w-full">
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={2}>
            <CartesianGrid vertical={false} strokeOpacity={0.5} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval={0}
              tickFormatter={(v: string) => v.replace(/^Sprint\s+/, "")}
              fontSize={11}
            />
            <YAxis tickLine={false} axisLine={false} width={40} fontSize={11} allowDecimals={false} />
            <ChartTooltip cursor={{ fillOpacity: 0.08 }} content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="plannedPoints" fill="var(--color-plannedPoints)" radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Bar dataKey="completedPoints" fill="var(--color-completedPoints)" radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Line
              dataKey="suggestedPoints"
              type="step"
              stroke="var(--color-suggestedPoints)"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={false}
              connectNulls={false}
            />
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

function SprintTable({
  sprints,
  rangeLabel,
  onOpenSprint,
}: {
  /** Newest first: upcoming sprints, then those in the selected range. */
  sprints: SprintInsightDto[];
  rangeLabel: string;
  onOpenSprint: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [health, setHealth] = useState<HealthFilter>("all");
  const [page, setPage] = useState(1);

  // Back to the first page whenever what's being listed changes.
  useEffect(() => setPage(1), [sprints, query, health]);

  const filtered = useMemo(() => filterSprints(sprints, query, health), [sprints, query, health]);
  const current = paginate(filtered, page, TABLE_PAGE_SIZE);
  const filtering = query.trim() !== "" || health !== "all";

  return (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
        <div className="space-y-1.5">
          <CardTitle className="text-base">Sprints</CardTitle>
          <CardDescription>
            Upcoming sprints and the {rangeLabel}, newest first. Select a sprint to open its board.
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              placeholder="Search sprints"
              aria-label="Search sprints by name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-9 w-[200px] pl-8"
            />
          </div>
          <Select value={health} onValueChange={(v) => setHealth(v as HealthFilter)}>
            <SelectTrigger className="h-9 w-[180px]" aria-label="Filter by health">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HEALTH_FILTERS.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent className="px-0 sm:px-6">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sprint</TableHead>
              <TableHead className="text-right">Planned</TableHead>
              <TableHead className="text-right">Completed</TableHead>
              <TableHead className="text-right hidden md:table-cell">Typical</TableHead>
              <TableHead className="text-right hidden lg:table-cell">Added mid-sprint</TableHead>
              <TableHead>Health</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {current.items.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                  {filtering ? "No sprints match these filters." : `No sprints in the ${rangeLabel}.`}
                </TableCell>
              </TableRow>
            )}
            {current.items.map((s) => (
              <TableRow
                key={s.sprintId}
                className="cursor-pointer"
                tabIndex={0}
                onClick={() => onOpenSprint(s.sprintId)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenSprint(s.sprintId);
                  }
                }}
              >
                <TableCell>
                  <div className="font-medium">{s.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {shortDate(s.startDate)} – {shortDate(s.endDate)} · {s.durationDays} days
                    {s.phase !== "Closed" && ` · ${s.phase.toLowerCase()}`}
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {s.plannedPoints}
                  {s.unestimatedTaskCount > 0 && (
                    <div className="mt-1">
                      <UnestimatedWarning count={s.unestimatedTaskCount} />
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {s.completedPoints} <span className="text-muted-foreground">({formatPercent(s.completionRate)})</span>
                  {s.completedLatePoints > 0 && (
                    <div className="text-xs text-muted-foreground">+{s.completedLatePoints} late</div>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums hidden md:table-cell">
                  {s.suggestedPoints != null ? `~${s.suggestedPoints}` : "—"}
                </TableCell>
                <TableCell className="text-right tabular-nums hidden lg:table-cell">
                  {s.scopeAddedPoints > 0 ? `+${s.scopeAddedPoints}` : "—"}
                </TableCell>
                <TableCell className="max-w-[320px]">
                  <SprintHealthBadge health={s.health} phase={s.phase} />
                  <div className="mt-1 text-xs text-muted-foreground">{s.healthReason}</div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {current.total > 0 && (
          <div className="flex items-center justify-between gap-2 px-4 pt-4 sm:px-0 text-sm text-muted-foreground">
            <span className="tabular-nums" aria-live="polite">
              {current.from}–{current.to} of {current.total} sprints
            </span>
            {current.pageCount > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(current.page - 1)}
                  disabled={current.page === 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="tabular-nums">
                  Page {current.page} of {current.pageCount}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(current.page + 1)}
                  disabled={current.page === current.pageCount}
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default Insights;
