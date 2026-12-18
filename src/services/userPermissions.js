import { createPermissions } from '@/services/permissions';

export const PROFILES = {
  Admin_c: {
    label: 'Career Coach Admin',
    isDefault: false,
    isPublic: false,
    canManageTeam: true,
    reportsTo: null,
  },
  Member_c: {
    label: 'Student / Candidate',
    isDefault: true,
    isPublic: false,
    canManageTeam: false,
    reportsTo: 'Admin_c',
  },
};

const TABLE_PERMISSIONS = {
  Admin_c: {
    resumes_c: { access: 'Full' },
    roadmaps_c: { access: 'Full' },
    milestones_c: { access: 'Full' },
    assessments_c: { access: 'Full' },
    colleges_c: { access: 'Full' },
    jobs_c: { access: 'Full' },
    chats_c: { access: 'Full' },
    quizzes_c: { access: 'Full' },
  },
  Member_c: {
    resumes_c: { access: 'Full' },
    roadmaps_c: { access: 'Full' },
    milestones_c: { access: 'Full' },
    assessments_c: { access: 'Full' },
    colleges_c: { access: 'Read,Create,Update' },
    jobs_c: { access: 'Full' },
    chats_c: { access: 'Full' },
    quizzes_c: { access: 'Full' },
  },
};

export const { getProfileMeta, getTableAccess, getFieldAccess } = createPermissions(
  PROFILES,
  TABLE_PERMISSIONS
);
