export const APP_CONFIG = {
  name: 'AI Career Buddy',
  tagline: 'Your personal career navigator, skill tracker, and AI coach',
  emoji: '🧭',
  icon: 'Compass',
  defaultTheme: 'system',
  defaultLoginRoute: '/admin/login',
};

export const AUTH_PROFILES = [
  {
    key: 'admin',
    name: 'Admin_c',
    profileSlug: "v2:JvklFjWt+KcgzsaVXCEHiekosbLOziv7eR9z+AOvF5Lc/qa4TFS+c0L7iZkOQwY=",
    redirectAfterAuth: '/',
    authPage: {
      loginTitle: 'Career Coach Admin Sign In',
      signupTitle: 'Create Career Coach Admin Account',
      loginDescription: null,
      signupDescription: null,
    },
    altLinksLeadIn: 'Go to the right portal',
    altLinks: [
      { href: '/member/login', label: 'I am Student / Candidate' }
    ],
    reportsTo: null,
    hasSignup: false,
  },
  {
    key: 'member',
    name: 'Member_c',
    profileSlug: "v2:eGNzs1laIIoLb5xmtAyHgiTDrvYfeLoya7+cTMPRMY7awb5GMbmOKUOXVV+8rgc=",
    redirectAfterAuth: '/',
    authPage: {
      loginTitle: 'Student / Candidate Sign In',
      signupTitle: 'Create Student / Candidate Account',
      loginDescription: null,
      signupDescription: null,
    },
    altLinksLeadIn: 'Go to the right portal',
    altLinks: [
      { href: '/admin/login', label: 'I am Career Coach Admin' }
    ],
    reportsTo: "Admin_c",
    hasSignup: true,
  }
];

export const GENERIC_AUTH = {
  loginTitle: 'Welcome back to AI Career Buddy',
  signupTitle: 'Start your career journey',
  loginDescription: 'Sign in to track your readiness score, roadmaps, and AI coach sessions.',
  signupDescription: 'Create an account to build your tailored career roadmap.',
  redirectAfterAuth: '/',
};
