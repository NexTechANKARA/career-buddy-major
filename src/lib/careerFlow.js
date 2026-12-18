import { sdk } from '@/services/sdk';

const { eq } = window.ApperSDK.CoreSDK;

export async function syncSkillsToMatrix(skillsCsv, source = 'Resume') {
  const names = (skillsCsv || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (names.length === 0) {
    return { added: 0, skipped: 0 };
  }

  const existingRes = await sdk.table('assessments_c').select(['Id', 'Name']).limit(100).fetch();
  if (!existingRes.success) throw new Error(existingRes.message);

  const existingSet = new Set(
    (existingRes.data ?? []).map((r) => String(r.Name).trim().toLowerCase())
  );

  const toCreate = names.filter((n) => !existingSet.has(n.toLowerCase()));
  if (toCreate.length === 0) {
    return { added: 0, skipped: names.length };
  }

  const isGap = source === 'Quiz';
  const payloads = toCreate.map((skillName) => ({
    Name: skillName,
    category_c: 'Technical',
    level_c: isGap ? 'Beginner' : 'Intermediate',
    score_c: isGap ? 45 : 75,
    target_score_c: 85,
    source_c: source,
    notes_c: isGap
      ? 'Imported from Personal Quiz skill gaps.'
      : 'Imported from active Resume skills.',
  }));

  const createRes = await sdk.table('assessments_c').create(payloads);
  const added = createRes.data?.length ?? 0;
  return { added, skipped: names.length - added };
}

export async function createRoadmapFromQuiz(quiz) {
  const rmRes = await sdk.table('roadmaps_c').create({
    Name: `${quiz.Name} Action Plan`,
    career_goal_c: quiz.Name,
    timeframe_months_c: 6,
    learning_style_c: 'Hands-on',
    budget_c: 'Free',
    progress_c: 0,
    status_c: 'Active',
  });

  if (!rmRes.data?.length) {
    throw new Error(rmRes.messages?.[0] || rmRes.message || 'Could not create roadmap');
  }

  const roadmapId = rmRes.data[0].Id;
  const gaps = (quiz.missing_skills_c || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (gaps.length > 0) {
    const today = new Date();
    const milestones = gaps.map((gap, index) => {
      const due = new Date(today);
      due.setDate(due.getDate() + (index + 1) * 7);
      return {
        Name: `Close skill gap: ${gap}`,
        roadmap_c: roadmapId,
        phase_c: `Phase ${index + 1}: Gap Closure`,
        due_date_c: due.toISOString().slice(0, 10),
        priority_c: index === 0 ? 'High' : 'Medium',
        status_c: 'Todo',
        notes_c: `Auto-generated from Personal Quiz (${quiz.score_c ?? 0}% match for ${quiz.Name}).`,
      };
    });
    await sdk.table('milestones_c').create(milestones);
  }

  return { roadmapId, milestoneCount: gaps.length };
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

  const due = new Date();
  due.setDate(due.getDate() + 5);

  const msRes = await sdk.table('milestones_c').create({
    Name: title,
    roadmap_c: roadmap.Id,
    phase_c: phase,
    due_date_c: due.toISOString().slice(0, 10),
    priority_c: priority,
    status_c: 'Todo',
    notes_c: notes,
  });

  if (!msRes.data?.length) {
    throw new Error(msRes.messages?.[0] || msRes.message || 'Could not create milestone');
  }

  return { milestoneId: msRes.data[0].Id, roadmapName: roadmap.Name };
}
