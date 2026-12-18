import { sdk } from '@/services/sdk';

const { eq, ne } = window.ApperSDK.CoreSDK;

export const GAP_PREFIX = 'Close skill gap: ';

const PAGE_SIZE = 100;
const SKILL_BUMP = 10;
const MILESTONE_WEIGHT = { Done: 1, 'In Progress': 0.5, Todo: 0 };

const SKILL_FIELDS = [
  'Id',
  'Name',
  'category_c',
  'level_c',
  'score_c',
  'target_score_c',
  'source_c',
];

const RESUME_FIELDS = [
  'Id',
  'Name',
  'target_role_c',
  'full_name_c',
  'contact_email_c',
  'contact_phone_c',
  'summary_c',
  'skills_list_c',
  'experience_c',
  'status_c',
  'is_active_c',
];

const JOB_FIT_FIELDS = [
  'Id',
  'Name',
  'company_c',
  'match_score_c',
  'status_c',
  'required_skills_c',
];

// ---------------------------------------------------------------------------
// Skill name helpers
// ---------------------------------------------------------------------------

export function splitCsv(value) {
  return (value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

const STOP_WORDS = new Set(['and', 'the', 'of', 'with']);

function tokens(name) {
  return String(name || '')
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter((t) => t.length > 0 && !STOP_WORDS.has(t));
}

// "React" matches "React & TypeScript": every token of the shorter name appears in the longer one.
export function skillsMatch(a, b) {
  const ta = tokens(a);
  const tb = tokens(b);
  if (!ta.length || !tb.length) return false;
  const [small, big] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  const bigSet = new Set(big);
  return small.every((t) => bigSet.has(t));
}

export function findSkill(rows, name) {
  return (rows ?? []).find((r) => skillsMatch(r.Name, name)) ?? null;
}

export function levelForScore(score) {
  if (score >= 90) return 'Expert';
  if (score >= 75) return 'Advanced';
  if (score >= 55) return 'Intermediate';
  return 'Beginner';
}

function clampScore(value) {
  return Math.min(100, Math.max(0, Math.round(value)));
}

function dueDateInDays(days) {
  const due = new Date();
  due.setDate(due.getDate() + days);
  return due.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Reads shared by several features
// ---------------------------------------------------------------------------

async function fetchAll(table, fields, build) {
  const rows = [];
  for (let page = 1; page <= 20; page += 1) {
    let q = sdk.table(table).select(fields);
    if (build) q = build(q);
    const res = await q.page(page, PAGE_SIZE).fetch();
    if (!res.success) throw new Error(res.message || `Could not read ${table}`);
    rows.push(...(res.data ?? []));
    if (!res.hasMore) break;
  }
  return rows;
}

export function fetchSkillMatrix() {
  return fetchAll('assessments_c', SKILL_FIELDS);
}

export async function fetchPrimaryResume() {
  const primary = await sdk
    .table('resumes_c')
    .select(RESUME_FIELDS)
    .where(eq('is_active_c', true))
    .limit(1)
    .fetch();
  if (primary.success && primary.data?.length) return primary.data[0];

  const latest = await sdk
    .table('resumes_c')
    .select(RESUME_FIELDS)
    .orderByDesc('ModifiedOn')
    .limit(1)
    .fetch();
  if (!latest.success) throw new Error(latest.message || 'Could not read resumes');
  return latest.data?.[0] ?? null;
}

export async function fetchJobsRequiringSkill(skillName) {
  const jobs = await fetchAll('jobs_c', JOB_FIT_FIELDS);
  // Loose name matching cannot be written as a server filter, so it runs here.
  return jobs.filter((job) =>
    splitCsv(job.required_skills_c).some((req) => skillsMatch(req, skillName))
  );
}

// ---------------------------------------------------------------------------
// Resume / quiz / job skills -> Skill Matrix
// ---------------------------------------------------------------------------

export async function syncSkillsToMatrix(skillsCsv, source = 'Resume', opts = {}) {
  const names = splitCsv(skillsCsv);
  if (names.length === 0) {
    return { added: 0, skipped: 0 };
  }

  const existing = await fetchSkillMatrix();
  const toCreate = [];
  for (const name of names) {
    const known = findSkill(existing, name) || toCreate.some((t) => skillsMatch(t, name));
    if (!known) toCreate.push(name);
  }

  if (toCreate.length === 0) {
    return { added: 0, skipped: names.length };
  }

  const isGap = opts.asGap ?? source === 'Quiz';
  const defaultNote = isGap
    ? 'Imported from Personal Quiz skill gaps.'
    : 'Imported from active Resume skills.';
  const payloads = toCreate.map((skillName) => ({
    Name: skillName,
    category_c: 'Technical',
    level_c: opts.level ?? (isGap ? 'Beginner' : 'Intermediate'),
    score_c: opts.score ?? (isGap ? 45 : 75),
    target_score_c: 85,
    source_c: source,
    notes_c: opts.note ?? defaultNote,
  }));

  const createRes = await sdk.table('assessments_c').create(payloads);
  if (!createRes.data?.length) {
    throw new Error(createRes.messages?.[0] || createRes.message || 'Could not add skills');
  }
  const added = createRes.data.length;
  return { added, skipped: names.length - added };
}

// ---------------------------------------------------------------------------
// Skill Matrix + Resume -> Job fit
// ---------------------------------------------------------------------------

export function computeJobFit(job, matrix, resumeSkills = []) {
  const required = splitCsv(job?.required_skills_c);
  if (required.length === 0) return null;

  const matched = [];
  const weak = [];
  const missing = [];
  let total = 0;

  for (const name of required) {
    const skill = findSkill(matrix, name);
    if (skill) {
      const target = skill.target_score_c || 85;
      const score = skill.score_c ?? 0;
      const ratio = Math.min(1, score / target);
      total += ratio;
      const entry = { name, score, target, skillId: skill.Id };
      if (ratio >= 0.9) matched.push(entry);
      else weak.push(entry);
    } else if (resumeSkills.some((r) => skillsMatch(r, name))) {
      total += 0.8;
      matched.push({ name, score: null, target: null, skillId: null, fromResume: true });
    } else {
      missing.push({ name });
    }
  }

  return {
    score: Math.round((total / required.length) * 100),
    matched,
    weak,
    missing,
    total: required.length,
  };
}

export async function rescoreJobs() {
  const [matrix, resume, jobs] = await Promise.all([
    fetchSkillMatrix(),
    fetchPrimaryResume(),
    fetchAll('jobs_c', JOB_FIT_FIELDS),
  ]);
  const resumeSkills = splitCsv(resume?.skills_list_c);

  let scored = 0;
  const updates = [];
  for (const job of jobs) {
    const fit = computeJobFit(job, matrix, resumeSkills);
    if (!fit) continue;
    scored += 1;
    if (fit.score !== job.match_score_c) {
      updates.push({ Id: job.Id, match_score_c: fit.score });
    }
  }

  if (updates.length === 0) return { updated: 0, scored };

  const res = await sdk.table('jobs_c').update(updates);
  if (!res.data?.length) {
    throw new Error(res.messages?.[0] || res.message || 'Could not update match scores');
  }
  return { updated: res.data.length, scored };
}

// ---------------------------------------------------------------------------
// Milestones -> Roadmap progress and Skill scores
// ---------------------------------------------------------------------------

export async function recomputeRoadmapProgress(roadmapRef) {
  const roadmapId = roadmapRef?.Id ?? roadmapRef;
  if (!roadmapId) return null;

  const msRes = await sdk
    .table('milestones_c')
    .select(['Id', 'status_c'])
    .where(eq('roadmap_c', roadmapId))
    .limit(PAGE_SIZE)
    .fetch();
  if (!msRes.success) throw new Error(msRes.message || 'Could not read milestones');

  const rows = msRes.data ?? [];
  if (rows.length === 0) return null;

  const weighted = rows.reduce((sum, m) => sum + (MILESTONE_WEIGHT[m.status_c] ?? 0), 0);
  const progress = Math.round((weighted / rows.length) * 100);
  const done = rows.filter((m) => m.status_c === 'Done').length;

  const rmRes = await sdk.table('roadmaps_c').select(['Id', 'status_c']).get(roadmapId);
  const roadmap = rmRes.data;
  if (!roadmap) return null;

  const patch = { Id: roadmapId, progress_c: progress };
  if (progress === 100 && roadmap.status_c === 'Active') patch.status_c = 'Completed';
  if (progress < 100 && roadmap.status_c === 'Completed') patch.status_c = 'Active';

  const upd = await sdk.table('roadmaps_c').update(patch);
  if (!upd.data?.length) {
    throw new Error(upd.messages?.[0] || upd.message || 'Could not update roadmap progress');
  }
  return { progress, done, total: rows.length };
}

export function describeMilestoneEffects(base, effects) {
  const parts = [];
  if (effects?.skill) {
    parts.push(`${effects.skill.Name} ${effects.skill.from}% to ${effects.skill.to}%`);
  }
  if (effects?.progress != null) parts.push(`roadmap ${effects.progress}%`);
  return parts.length ? `${base} · ${parts.join(' · ')}` : base;
}

// Call after a milestone's status was saved. Never throws: side effects are reported in `errors`.
export async function afterMilestoneStatusChange(milestone, fromStatus, toStatus) {
  const result = { progress: null, skill: null, errors: [] };

  try {
    const rm = await recomputeRoadmapProgress(milestone?.roadmap_c);
    result.progress = rm?.progress ?? null;
  } catch (err) {
    result.errors.push(err?.message || 'Could not update roadmap progress');
  }

  const skillId = milestone?.skill_c?.Id ?? milestone?.skill_c;
  let delta = 0;
  if (toStatus === 'Done' && fromStatus !== 'Done') delta = SKILL_BUMP;
  if (fromStatus === 'Done' && toStatus !== 'Done') delta = -SKILL_BUMP;

  if (skillId && delta !== 0) {
    try {
      const skRes = await sdk
        .table('assessments_c')
        .select(['Id', 'Name', 'score_c', 'target_score_c'])
        .get(skillId);
      const skill = skRes.data;
      if (skill) {
        const before = skill.score_c ?? 0;
        const after = clampScore(before + delta);
        const upd = await sdk.table('assessments_c').update({
          Id: skill.Id,
          score_c: after,
          level_c: levelForScore(after),
        });
        if (!upd.data?.length) {
          throw new Error(upd.messages?.[0] || upd.message || 'Could not update skill score');
        }
        result.skill = { Id: skill.Id, Name: skill.Name, from: before, to: after };
      }
    } catch (err) {
      result.errors.push(err?.message || 'Could not update skill score');
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Builders: gaps -> roadmap + linked milestones
// ---------------------------------------------------------------------------

export async function buildRoadmapFromGaps({
  title,
  goal,
  gaps,
  months = 6,
  skillSource = 'Self',
  skillNote,
  notesFor,
}) {
  const rmRes = await sdk.table('roadmaps_c').create({
    Name: title,
    career_goal_c: goal,
    timeframe_months_c: months,
    learning_style_c: 'Hands-on',
    budget_c: 'Free',
    progress_c: 0,
    status_c: 'Active',
  });

  if (!rmRes.data?.length) {
    throw new Error(rmRes.messages?.[0] || rmRes.message || 'Could not create roadmap');
  }

  const roadmapId = rmRes.data[0].Id;
  const gapNames = (gaps ?? []).filter(Boolean);
  if (gapNames.length === 0) return { roadmapId, milestoneCount: 0 };

  // Make sure every gap exists in the Skill Matrix so each milestone can point at a skill.
  await syncSkillsToMatrix(gapNames.join(', '), skillSource, {
    asGap: true,
    note: skillNote ?? `Gap identified for ${goal}.`,
  });
  const matrix = await fetchSkillMatrix();

  const milestones = gapNames.map((gap, index) => {
    const skill = findSkill(matrix, gap);
    const row = {
      Name: `${GAP_PREFIX}${gap}`,
      roadmap_c: roadmapId,
      phase_c: `Phase ${index + 1}: Gap Closure`,
      due_date_c: dueDateInDays((index + 1) * 7),
      priority_c: index === 0 ? 'High' : 'Medium',
      status_c: 'Todo',
      notes_c: notesFor ? notesFor(gap) : `Close the ${gap} gap for ${goal}.`,
    };
    if (skill) row.skill_c = skill.Id;
    return row;
  });

  const msRes = await sdk.table('milestones_c').create(milestones);
  if (!msRes.data?.length) {
    throw new Error(msRes.messages?.[0] || msRes.message || 'Could not create milestones');
  }

  return { roadmapId, milestoneCount: msRes.data.length };
}

export function createRoadmapFromQuiz(quiz) {
  return buildRoadmapFromGaps({
    title: `${quiz.Name} Action Plan`,
    goal: quiz.Name,
    gaps: splitCsv(quiz.missing_skills_c),
    months: 6,
    skillSource: 'Quiz',
    skillNote: 'Imported from Personal Quiz skill gaps.',
    notesFor: () =>
      `Auto-generated from Personal Quiz (${quiz.score_c ?? 0}% match for ${quiz.Name}).`,
  });
}

export async function startCoachSession({ title, targetRole, topic, initialSummary }) {
  const res = await sdk.table('chats_c').create({
    Name: title,
    target_role_c: targetRole || 'Software Engineer',
    topic_c: topic || 'Career Path',
    message_count_c: 1,
    last_message_c: initialSummary,
    status_c: 'Active',
    session_date_c: new Date().toISOString(),
  });

  if (!res.data?.length) {
    throw new Error(res.messages?.[0] || res.message || 'Could not start AI Coach session');
  }

  return res.data[0].Id;
}

export async function createMilestoneInActiveRoadmap({
  title,
  phase = 'Phase 1: Focus',
  notes = '',
  priority = 'High',
  skillId = null,
  dueInDays = 5,
}) {
  let rmRes = await sdk
    .table('roadmaps_c')
    .select(['Id', 'Name'])
    .where(eq('status_c', 'Active'))
    .limit(1)
    .fetch();

  if (!rmRes.success || !rmRes.data?.length) {
    rmRes = await sdk.table('roadmaps_c').select(['Id', 'Name']).limit(1).fetch();
  }

  const roadmap = rmRes.data?.[0];
  if (!roadmap) {
    throw new Error('Create a Roadmap first so milestones can be linked to it.');
  }

  const payload = {
    Name: title,
    roadmap_c: roadmap.Id,
    phase_c: phase,
    due_date_c: dueDateInDays(dueInDays),
    priority_c: priority,
    status_c: 'Todo',
    notes_c: notes,
  };
  if (skillId) payload.skill_c = skillId;

  const msRes = await sdk.table('milestones_c').create(payload);
  if (!msRes.data?.length) {
    throw new Error(msRes.messages?.[0] || msRes.message || 'Could not create milestone');
  }

  // A new Todo milestone changes the roadmap's percentage; a failure here must not undo the create.
  await recomputeRoadmapProgress(roadmap.Id).catch(() => null);

  return { milestoneId: msRes.data[0].Id, roadmapName: roadmap.Name, roadmapId: roadmap.Id };
}

// ---------------------------------------------------------------------------
// Builders: quiz / job -> resume
// ---------------------------------------------------------------------------

export async function createResumeFromQuiz(quiz, { fullName, email } = {}) {
  const base = await fetchPrimaryResume();

  const payload = {
    Name: `${quiz.Name} Resume (Draft)`,
    target_role_c: quiz.Name,
    full_name_c: base?.full_name_c || fullName || 'Candidate',
    summary_c: base?.summary_c || quiz.explanation_c || '',
    skills_list_c: quiz.matched_skills_c || base?.skills_list_c || '',
    experience_c: base?.experience_c || '',
    status_c: 'Draft',
    is_active_c: false,
  };
  const contactEmail = base?.contact_email_c || email;
  if (contactEmail) payload.contact_email_c = contactEmail;
  if (base?.contact_phone_c) payload.contact_phone_c = base.contact_phone_c;

  const res = await sdk.table('resumes_c').create(payload);
  if (!res.data?.length) {
    throw new Error(res.messages?.[0] || res.message || 'Could not create resume draft');
  }
  return res.data[0].Id;
}

export async function createTailoredResumeForJob(job, fit, base) {
  if (!base) throw new Error('Create a resume first so it can be tailored.');

  const required = splitCsv(job.required_skills_c);
  const baseSkills = splitCsv(base.skills_list_c);
  const relevant = baseSkills.filter((s) => required.some((r) => skillsMatch(r, s)));
  const rest = baseSkills.filter((s) => !relevant.includes(s));
  // Only skills already proven in the Skill Matrix are added, never invented ones.
  const extra = (fit?.matched ?? [])
    .filter((m) => !m.fromResume)
    .map((m) => m.name)
    .filter((name) => !baseSkills.some((b) => skillsMatch(b, name)));

  const payload = {
    Name: `${base.Name} - ${job.company_c}`,
    target_role_c: job.Name,
    full_name_c: base.full_name_c || 'Candidate',
    summary_c: base.summary_c || '',
    skills_list_c: [...relevant, ...extra, ...rest].join(', '),
    experience_c: base.experience_c || '',
    status_c: 'Draft',
    is_active_c: false,
  };
  if (base.contact_email_c) payload.contact_email_c = base.contact_email_c;
  if (base.contact_phone_c) payload.contact_phone_c = base.contact_phone_c;

  const res = await sdk.table('resumes_c').create(payload);
  if (!res.data?.length) {
    throw new Error(res.messages?.[0] || res.message || 'Could not create tailored resume');
  }
  const resumeId = res.data[0].Id;

  const link = await sdk.table('jobs_c').update({ Id: job.Id, resume_c: resumeId });
  if (!link.data?.length) {
    throw new Error(link.messages?.[0] || 'Resume was created but could not be linked to the job');
  }
  return resumeId;
}

// ---------------------------------------------------------------------------
// Coach context: what the Coach knows about the rest of the app
// ---------------------------------------------------------------------------

export async function getCoachContext() {
  const safe = async (fn) => {
    try {
      return await fn();
    } catch {
      return null;
    }
  };

  const [matrix, roadmap, jobs, milestone] = await Promise.all([
    safe(() => fetchSkillMatrix()),
    safe(async () => {
      const r = await sdk
        .table('roadmaps_c')
        .select(['Id', 'Name', 'progress_c'])
        .where(eq('status_c', 'Active'))
        .orderByDesc('ModifiedOn')
        .limit(1)
        .fetch();
      return r.success ? (r.data?.[0] ?? null) : null;
    }),
    safe(async () => {
      const r = await sdk
        .table('jobs_c')
        .select(['Id', 'Name', 'company_c', 'match_score_c', 'status_c'])
        .orderByDesc('match_score_c')
        .limit(20)
        .fetch();
      return r.success ? (r.data ?? []) : [];
    }),
    safe(async () => {
      const r = await sdk
        .table('milestones_c')
        .select(['Id', 'Name', 'due_date_c', 'status_c'])
        .where(ne('status_c', 'Done'))
        .orderBy('due_date_c')
        .limit(1)
        .fetch();
      return r.success ? (r.data?.[0] ?? null) : null;
    }),
  ]);

  const gaps = (matrix ?? [])
    .map((s) => ({ ...s, gap: (s.target_score_c ?? 85) - (s.score_c ?? 0) }))
    .filter((s) => s.gap > 0)
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 3);

  const job = (jobs ?? []).find((j) => j.status_c === 'Interviewing') ?? (jobs ?? [])[0] ?? null;

  return { gaps, roadmap, job, milestone };
}
