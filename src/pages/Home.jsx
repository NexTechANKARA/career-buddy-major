import { useState } from 'react';
import { Link } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import { useAuth } from '@/layouts/RootLayout';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { StatsSkeleton } from '@/components/PageSkeleton';
import { formatLocalDate, DATE_FORMATS } from '@/utils/date';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  MILESTONE_STATUS_STYLES,
  PRIORITY_STYLES,
  JOB_STATUS_STYLES,
} from '@/lib/careerConstants';
import { afterMilestoneStatusChange, describeMilestoneEffects } from '@/lib/careerFlow';

export const route = { path: '/', layout: 'owner', access: 'authenticated' };
export const nav = {
  icon: 'LayoutDashboard',
  label: 'Dashboard',
  section: 'Overview',
  profiles: null,
  order: 10,
};

const { eq } = window.ApperSDK.CoreSDK;

const SKILL_FIELDS = ['Id', 'Name', 'category_c', 'level_c', 'score_c', 'target_score_c'];
const MILESTONE_FIELDS = [
  'Id',
  'Name',
  'roadmap_c',
  'skill_c',
  'phase_c',
  'due_date_c',
  'priority_c',
  'status_c',
];
const ROADMAP_FIELDS = ['Id', 'Name', 'career_goal_c', 'progress_c', 'status_c'];
const JOB_FIELDS = ['Id', 'Name', 'company_c', 'match_score_c', 'status_c'];

const QUICK_TOOLS = [
  {
    title: 'AI Career Coach',
    desc: 'Get role-specific interview & strategy guidance',
    to: '/coach',
    icon: 'MessageCircle',
    cta: 'Open Coach',
  },
  {
    title: 'Tailor Resume',
    desc: 'Align your bullets & skills to a target role',
    to: '/resumes',
    icon: 'FileText',
    cta: 'Manage Resumes',
  },
  {
    title: 'Skill Gap Matrix',
    desc: 'Benchmark current scores against target roles',
    to: '/skills',
    icon: 'Award',
    cta: 'View Skills',
  },
  {
    title: 'College & Job Explorer',
    desc: 'Shortlist top programs and track applications',
    to: '/jobs',
    icon: 'Briefcase',
    cta: 'Track Jobs',
  },
];

export default function Home() {
  const { user } = useAuth();
  const [updatingId, setUpdatingId] = useState(null);

  const {
    data: dashboardData,
    loading,
    error,
    run: refetchDashboard,
  } = useFetch(async () => {
    const [
      skillAgg,
      roadmapAgg,
      jobAgg,
      resumeAgg,
      skillsRes,
      milestonesRes,
      roadmapsRes,
      jobsRes,
    ] = await Promise.all([
      sdk
        .table('assessments_c')
        .select([{ field: 'Id' }])
        .aggregate([
          { id: 'count', fields: [{ field: 'Id', fn: 'Count', alias: 'count' }] },
          { id: 'avgScore', fields: [{ field: 'score_c', fn: 'Avg', alias: 'count' }] },
        ])
        .limit(1)
        .fetch(),
      sdk
        .table('roadmaps_c')
        .select([{ field: 'Id' }])
        .aggregate([
          {
            id: 'active',
            fields: [{ field: 'Id', fn: 'Count', alias: 'count' }],
            where: eq('status_c', 'Active'),
          },
          { id: 'avgProgress', fields: [{ field: 'progress_c', fn: 'Avg', alias: 'count' }] },
        ])
        .limit(1)
        .fetch(),
      sdk
        .table('jobs_c')
        .select([{ field: 'Id' }])
        .aggregate([
          { id: 'total', fields: [{ field: 'Id', fn: 'Count', alias: 'count' }] },
          {
            id: 'interviewing',
            fields: [{ field: 'Id', fn: 'Count', alias: 'count' }],
            where: eq('status_c', 'Interviewing'),
          },
        ])
        .limit(1)
        .fetch(),
      sdk
        .table('resumes_c')
        .select([{ field: 'Id' }])
        .aggregate([
          { id: 'total', fields: [{ field: 'Id', fn: 'Count', alias: 'count' }] },
        ])
        .limit(1)
        .fetch(),
      sdk.table('assessments_c').select(SKILL_FIELDS).orderBy('score_c').limit(5).fetch(),
      sdk.table('milestones_c').select(MILESTONE_FIELDS).orderBy('due_date_c').limit(8).fetch(),
      sdk.table('roadmaps_c').select(ROADMAP_FIELDS).orderByDesc('ModifiedOn').limit(4).fetch(),
      sdk.table('jobs_c').select(JOB_FIELDS).orderByDesc('match_score_c').limit(4).fetch(),
    ]);

    if (!skillsRes.success) throw new Error(skillsRes.message);
    if (!milestonesRes.success) throw new Error(milestonesRes.message);
    if (!roadmapsRes.success) throw new Error(roadmapsRes.message);
    if (!jobsRes.success) throw new Error(jobsRes.message);

    const readAgg = (res, id) => {
      const item = res?.aggregators?.find((a) => a.id === id);
      return Math.round(item?.data?.count ?? item?.count ?? item?.value ?? 0);
    };

    const avgSkillScore = readAgg(skillAgg, 'avgScore');
    const avgRoadmapProgress = readAgg(roadmapAgg, 'avgProgress');
    const resumeCount = readAgg(resumeAgg, 'total');
    const readinessScore = Math.min(
      100,
      Math.round(avgSkillScore * 0.55 + avgRoadmapProgress * 0.35 + (resumeCount > 0 ? 10 : 0))
    );

    return {
      metrics: {
        readinessScore,
        avgSkillScore,
        skillCount: readAgg(skillAgg, 'count'),
        activeRoadmaps: readAgg(roadmapAgg, 'active'),
        avgRoadmapProgress,
        totalJobs: readAgg(jobAgg, 'total'),
        interviewingJobs: readAgg(jobAgg, 'interviewing'),
        resumeCount,
      },
      gapSkills: skillsRes.data ?? [],
      milestones: milestonesRes.data ?? [],
      roadmaps: roadmapsRes.data ?? [],
      topJobs: jobsRes.data ?? [],
    };
  }, []);

  const firstLoad = loading && dashboardData === undefined;
  const metrics = dashboardData?.metrics;
  const gapSkills = dashboardData?.gapSkills ?? [];
  const milestones = dashboardData?.milestones ?? [];
  const roadmaps = dashboardData?.roadmaps ?? [];
  const topJobs = dashboardData?.topJobs ?? [];

  const todayStr = new Date().toISOString().slice(0, 10);

  // Next steps are picked from the other tools' data so one feature points at the next.
  const nextSteps = [];
  const lowestSkill = gapSkills.find((s) => (s.target_score_c ?? 85) - (s.score_c ?? 0) > 0);
  if (lowestSkill) {
    nextSteps.push({
      key: 'skill',
      icon: 'Award',
      title: `Raise ${lowestSkill.Name}`,
      hint: `${lowestSkill.score_c ?? 0}% of a ${lowestSkill.target_score_c ?? 85}% target. Add a gap milestone or start a coaching session.`,
      to: `/skills/${lowestSkill.Id}`,
    });
  }
  const liveJob = topJobs.find((j) => j.status_c === 'Interviewing');
  if (liveJob) {
    nextSteps.push({
      key: 'job',
      icon: 'Briefcase',
      title: `Prepare for ${liveJob.company_c}`,
      hint: 'You are interviewing. Check your skill fit and open an interview coaching session.',
      to: `/jobs/${liveJob.Id}`,
    });
  }
  const overdueMilestone = milestones.find(
    (m) => m.status_c !== 'Done' && m.due_date_c && m.due_date_c < todayStr
  );
  if (overdueMilestone) {
    nextSteps.push({
      key: 'milestone',
      icon: 'CheckCircle2',
      title: `Finish: ${overdueMilestone.Name}`,
      hint: 'Overdue. Completing it updates roadmap progress and the linked skill.',
      to: `/milestones/${overdueMilestone.Id}`,
    });
  }
  if (!firstLoad && metrics && metrics.resumeCount === 0) {
    nextSteps.push({
      key: 'resume',
      icon: 'FileText',
      title: 'Create your first resume',
      hint: 'Resumes feed your Skill Matrix, job fit and coaching.',
      to: '/resumes',
    });
  }

  async function toggleMilestoneStatus(milestone) {
    const nextStatus = milestone.status_c === 'Done' ? 'Todo' : 'Done';
    setUpdatingId(milestone.Id);
    try {
      const res = await sdk.table('milestones_c').update({
        Id: milestone.Id,
        status_c: nextStatus,
      });
      if (res.messages?.length) {
        toast.error(res.messages[0]);
      }
      if (!res.data?.length) return;
      const effects = await afterMilestoneStatusChange(milestone, milestone.status_c, nextStatus);
      toast.success(
        describeMilestoneEffects(
          nextStatus === 'Done' ? 'Milestone completed' : 'Marked as Todo',
          effects
        )
      );
      if (effects.errors.length) toast.warning(effects.errors[0]);
      refetchDashboard();
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-highlight">
            Career Readiness Command
          </p>
          <h1 className="font-heading text-3xl font-bold tracking-tight">
            Welcome back, {user?.FirstName || user?.Name || 'Builder'}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Your placement readiness, active skill gaps, and today&apos;s roadmap checkpoints.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link to="/resumes">
              <ApperIcon name="FileText" size={16} />
              <span>Resumes</span>
            </Link>
          </Button>
          <Button asChild>
            <Link to="/coach">
              <ApperIcon name="MessageCircle" size={16} />
              <span>Ask AI Coach</span>
            </Link>
          </Button>
        </div>
      </div>

      {error && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex items-center justify-between gap-4 py-4">
            <div className="flex items-center gap-2.5 text-sm text-destructive">
              <ApperIcon name="AlertCircle" size={18} />
              <span>{error}</span>
            </div>
            <Button size="sm" variant="outline" onClick={refetchDashboard}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {firstLoad ? (
        <StatsSkeleton count={4} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="border-highlight/40">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">Placement Readiness</p>
                <span className="rounded-lg bg-highlight/15 p-1.5 text-highlight">
                  <ApperIcon name="Gauge" size={16} />
                </span>
              </div>
              <p className="font-heading text-3xl font-bold mt-2">
                {metrics?.readinessScore ?? 0}%
              </p>
              <Progress value={metrics?.readinessScore ?? 0} className="mt-3 h-2" />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">Avg Skill Score</p>
                <span className="rounded-lg bg-primary/10 p-1.5 text-primary">
                  <ApperIcon name="Award" size={16} />
                </span>
              </div>
              <p className="font-heading text-3xl font-bold mt-2">
                {metrics?.avgSkillScore ?? 0}
                <span className="text-base font-normal text-muted-foreground">/100</span>
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                Across {metrics?.skillCount ?? 0} tracked competencies
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">Roadmap Momentum</p>
                <span className="rounded-lg bg-primary/10 p-1.5 text-primary">
                  <ApperIcon name="Map" size={16} />
                </span>
              </div>
              <p className="font-heading text-3xl font-bold mt-2">
                {metrics?.avgRoadmapProgress ?? 0}%
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                {metrics?.activeRoadmaps ?? 0} active learning tracks
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">Job Pipeline</p>
                <span className="rounded-lg bg-success-muted p-1.5 text-success">
                  <ApperIcon name="Briefcase" size={16} />
                </span>
              </div>
              <p className="font-heading text-3xl font-bold mt-2">
                {metrics?.interviewingJobs ?? 0}
                <span className="text-base font-normal text-muted-foreground"> interviewing</span>
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                {metrics?.totalJobs ?? 0} matched roles · {metrics?.resumeCount ?? 0} resumes
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {!firstLoad && nextSteps.length > 0 && (
        <Card className="border-highlight/40">
          <CardHeader>
            <CardTitle className="font-heading text-lg">Connected Next Steps</CardTitle>
            <p className="text-xs text-muted-foreground">
              Picked from your skills, jobs and roadmap so each tool feeds the next.
            </p>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            {nextSteps.slice(0, 3).map((step) => (
              <Link
                key={step.key}
                to={step.to}
                className="flex items-start gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-accent"
              >
                <span className="rounded-lg bg-highlight/15 p-1.5 text-highlight shrink-0">
                  <ApperIcon name={step.icon} size={16} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold truncate">{step.title}</span>
                  <span className="block text-xs text-muted-foreground mt-0.5">{step.hint}</span>
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_21rem] xl:grid-cols-[1fr_23rem] items-start">
        <div className="space-y-6 min-w-0">
          <div className="grid gap-4 sm:grid-cols-2">
            {QUICK_TOOLS.map((tool) => (
              <Card
                key={tool.to}
                className="transition-shadow hover:shadow-md"
              >
                <CardContent className="pt-5 flex flex-col justify-between gap-4 h-full">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <ApperIcon name={tool.icon} size={18} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-heading text-base font-bold">{tool.title}</h2>
                      <p className="text-xs text-muted-foreground mt-0.5">{tool.desc}</p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button variant="ghost" size="sm" asChild>
                      <Link to={tool.to}>
                        <span>{tool.cta}</span>
                        <ApperIcon name="ArrowRight" size={14} />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="font-heading text-lg">Priority Skill Gaps</CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Lowest current scores compared to your target role benchmark
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to="/skills">All Skills</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {firstLoad ? (
                <div className="space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : gapSkills.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No skills assessed yet. Add skills to see your gap analysis.
                </p>
              ) : (
                gapSkills.map((skill) => {
                  const score = skill.score_c ?? 0;
                  const target = skill.target_score_c ?? 85;
                  const gap = Math.max(0, target - score);
                  return (
                    <Link
                      key={skill.Id}
                      to={`/skills/${skill.Id}`}
                      className="block rounded-xl border border-border p-3 transition-colors hover:bg-accent"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-medium text-sm truncate">{skill.Name}</span>
                          <Badge variant="outline" className="text-[11px]">
                            {skill.category_c}
                          </Badge>
                        </div>
                        <span className="text-xs font-semibold text-muted-foreground shrink-0">
                          {score}% / {target}% {gap > 0 ? `(-${gap}%)` : '✓'}
                        </span>
                      </div>
                      <Progress value={score} className="mt-2 h-1.5" />
                    </Link>
                  );
                })
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="font-heading text-lg">Active Roadmaps</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/roadmaps">View all</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {firstLoad ? (
                  <Skeleton className="h-24 w-full" />
                ) : roadmaps.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No roadmaps yet.</p>
                ) : (
                  roadmaps.map((rm) => (
                    <Link
                      key={rm.Id}
                      to={`/roadmaps/${rm.Id}`}
                      className="block rounded-xl border border-border p-3 hover:bg-accent transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold truncate">{rm.Name}</p>
                        <span className="text-xs font-bold text-primary">
                          {rm.progress_c ?? 0}%
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        Goal: {rm.career_goal_c}
                      </p>
                      <Progress value={rm.progress_c ?? 0} className="mt-2 h-1.5" />
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="font-heading text-lg">Top Matched Jobs</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/jobs">View all</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {firstLoad ? (
                  <Skeleton className="h-24 w-full" />
                ) : topJobs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No jobs tracked yet.</p>
                ) : (
                  topJobs.map((job) => (
                    <Link
                      key={job.Id}
                      to={`/jobs/${job.Id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 hover:bg-accent transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{job.Name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {job.company_c} · {job.match_score_c ?? 0}% match
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn('shrink-0', JOB_STATUS_STYLES[job.status_c])}
                      >
                        {job.status_c}
                      </Badge>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <aside className="rounded-2xl border border-border bg-card text-card-foreground p-5 shadow-sm lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-border">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-highlight">
                Today&apos;s Focus
              </p>
              <h2 className="font-heading text-lg font-bold">Career Timeline</h2>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/milestones">All</Link>
            </Button>
          </div>

          <div className="mt-4">
            {firstLoad ? (
              <div className="space-y-4">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : milestones.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <ApperIcon name="CalendarCheck" size={24} className="mx-auto text-muted-foreground" />
                <p className="text-sm text-muted-foreground">No milestones scheduled yet.</p>
                <Button size="sm" variant="outline" asChild>
                  <Link to="/milestones">Add Milestone</Link>
                </Button>
              </div>
            ) : (
              <div className="relative pl-5 space-y-4 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-border">
                {milestones.map((m) => {
                  const isDone = m.status_c === 'Done';
                  const isOverdue = !isDone && m.due_date_c && m.due_date_c < todayStr;
                  const isToday = m.due_date_c === todayStr;

                  return (
                    <div key={m.Id} className="relative">
                      <span
                        className={cn(
                          'absolute -left-5 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-card',
                          isDone
                            ? 'bg-success'
                            : isOverdue
                              ? 'bg-destructive'
                              : isToday
                                ? 'bg-highlight'
                                : 'bg-primary'
                        )}
                      />
                      <div className="rounded-xl border border-border p-3 space-y-2 hover:bg-accent/50 transition-colors">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/milestones/${m.Id}`}
                            className={cn(
                              'text-sm font-medium leading-snug hover:underline',
                              isDone && 'line-through text-muted-foreground'
                            )}
                          >
                            {m.Name}
                          </Link>
                          <button
                            type="button"
                            disabled={updatingId === m.Id}
                            onClick={() => toggleMilestoneStatus(m)}
                            aria-label={isDone ? 'Mark milestone todo' : 'Mark milestone done'}
                            className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
                          >
                            <ApperIcon
                              name={
                                updatingId === m.Id
                                  ? 'LoaderCircle'
                                  : isDone
                                    ? 'CheckCircle2'
                                    : 'Circle'
                              }
                              size={16}
                              className={cn(
                                updatingId === m.Id && 'animate-spin',
                                isDone && 'text-success'
                              )}
                            />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {m.due_date_c && (
                            <span
                              className={cn(
                                'font-medium',
                                isOverdue
                                  ? 'text-destructive'
                                  : isToday
                                    ? 'text-highlight'
                                    : 'text-muted-foreground'
                              )}
                            >
                              {isToday
                                ? 'Today'
                                : isOverdue
                                  ? `Overdue · ${formatLocalDate(m.due_date_c, DATE_FORMATS.SHORT)}`
                                  : formatLocalDate(m.due_date_c, DATE_FORMATS.SHORT)}
                            </span>
                          )}
                          <Badge
                            variant="outline"
                            className={cn('text-[10px] px-1.5 py-0', PRIORITY_STYLES[m.priority_c])}
                          >
                            {m.priority_c}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={cn('text-[10px] px-1.5 py-0', MILESTONE_STATUS_STYLES[m.status_c])}
                          >
                            {m.status_c}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
