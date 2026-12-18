export function buildAdaptiveQuestions(primaryResume) {
  const resumeSkills = (primaryResume?.skills_list_c || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const topSkill = resumeSkills[0] || 'React & TypeScript';
  const secondSkill = resumeSkills[1] || 'Python';
  const targetRole = primaryResume?.target_role_c || 'Full-Stack AI Engineer';
  const hasResume = Boolean(primaryResume);

  return [
    {
      id: 'q-work-energy',
      category: 'Work Style',
      type: 'single',
      referencesResume: hasResume,
      question: hasResume
        ? `When building with ${topSkill}, which part of the problem gives you the most energy?`
        : 'Which part of building a technical product gives you the most energy?',
      options: [
        'Designing clean user interfaces and interactive flows',
        'Architecting APIs, databases, and scalable backend systems',
        'Training, evaluating, and fine-tuning AI/ML models',
        'Analyzing user funnels, metrics, and product experiments',
      ],
    },
    {
      id: 'q-interests',
      category: 'Interests',
      type: 'multi',
      referencesResume: false,
      question: 'Which domains excite you most for your next 12 months? (Pick up to 3)',
      options: [
        'LLM Applications & Agents',
        'Distributed Cloud Systems',
        'Frontend & Design Systems',
        'Applied NLP & Fine-Tuning',
        'Product Analytics & Growth',
        'Developer Tools & Infra',
      ],
    },
    {
      id: 'q-depth-vs-breadth',
      category: 'Personality',
      type: 'scale',
      referencesResume: false,
      question: 'How strongly do you prefer owning a feature end-to-end vs specializing deeply in one layer?',
      options: ['Deep specialist in one layer', 'End-to-end product builder'],
    },
    {
      id: 'q-resume-skill',
      category: 'Skills',
      type: 'single',
      referencesResume: hasResume,
      question: hasResume
        ? `Your resume highlights ${secondSkill} alongside ${targetRole}. How confident are you shipping production code with it today?`
        : 'How confident are you shipping production software or models independently today?',
      options: [
        'Very confident — I have shipped production or capstone projects',
        'Comfortable — I can build features with occasional guidance',
        'Growing — I understand fundamentals and need real-world reps',
        'Exploring — I am transitioning from another background',
      ],
    },
    {
      id: 'q-values',
      category: 'Work Values',
      type: 'single',
      referencesResume: false,
      question: 'What matters most in your ideal engineering or product team?',
      options: [
        'High shipping velocity and rapid user feedback',
        'Technical rigor, system reliability, and clean architecture',
        'Research depth, experimentation, and publishing benchmarks',
        'Cross-functional strategy and measurable business impact',
      ],
    },
    {
      id: 'q-ambiguity',
      category: 'Personality',
      type: 'scale',
      referencesResume: false,
      question: 'How comfortable are you working on open-ended problems with no fixed specification?',
      options: ['Prefer clear specs & tickets', 'Thrive in open-ended ambiguity'],
    },
    {
      id: 'q-goal-horizon',
      category: 'Career Goals',
      type: 'single',
      referencesResume: false,
      question: 'What is your primary career milestone over the next 6 months?',
      options: [
        'Land a Full-Stack AI / Product Engineering role',
        'Secure a Backend / Cloud Systems engineering offer',
        'Break into Applied ML / NLP engineering',
        'Transition into Product Analytics or Technical PM',
      ],
    },
    {
      id: 'q-gap-focus',
      category: 'Skills',
      type: 'multi',
      referencesResume: false,
      question: 'Which areas feel like your biggest gaps right now? (Pick all that apply)',
      options: [
        'System Design & Scalability',
        'RAG & LLM Evaluation',
        'DSA & Timed Coding Interviews',
        'Production Deployment & Docker/CI',
        'Quantifying Resume Impact',
      ],
    },
  ];
}

const CAREER_TRACKS = [
  {
    path: 'Full-Stack AI Engineer',
    keywords: ['user interfaces', 'LLM Applications', 'Product Engineering', 'Full-Stack AI'],
    coreSkills: ['React & TypeScript', 'Node.js & REST APIs', 'LLM Prompting & RAG', 'PostgreSQL'],
    gapDefaults: ['System Design & Scalability', 'Hybrid RAG Evaluation'],
    workStyle: 'Fast-paced builder, product-minded',
  },
  {
    path: 'Backend Software Engineer',
    keywords: ['APIs, databases', 'Distributed Cloud', 'Technical rigor', 'Backend / Cloud'],
    coreSkills: ['Node.js & REST APIs', 'PostgreSQL', 'Docker & CI/CD', 'Redis Caching'],
    gapDefaults: ['Distributed Systems', 'Kubernetes'],
    workStyle: 'Systems thinker, reliability-focused',
  },
  {
    path: 'Machine Learning Engineer',
    keywords: ['AI/ML models', 'Applied NLP', 'Research depth', 'Applied ML / NLP'],
    coreSkills: ['Python', 'PyTorch & NLP', 'Hugging Face', 'Model Evaluation'],
    gapDefaults: ['vLLM Serving', 'Model Quantization'],
    workStyle: 'Research-driven, analytical',
  },
  {
    path: 'Product Analyst',
    keywords: ['user funnels', 'Product Analytics', 'Cross-functional', 'Product Analytics'],
    coreSkills: ['SQL', 'Python', 'Experimentation', 'Funnel Diagnostics'],
    gapDefaults: ['Cohort Retention Modeling', 'Product Strategy'],
    workStyle: 'Collaborative, data-informed',
  },
];

export function scoreQuizAnswers(answers, primaryResume) {
  const serialized = answers.map((a) =>
    Array.isArray(a.value) ? a.value.join(' ') : String(a.value)
  ).join(' ');

  const resumeSkills = (primaryResume?.skills_list_c || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  let bestTrack = CAREER_TRACKS[0];
  let bestHits = -1;

  for (const track of CAREER_TRACKS) {
    const hits = track.keywords.reduce(
      (acc, kw) => (serialized.toLowerCase().includes(kw.toLowerCase()) ? acc + 1 : acc),
      0
    );
    if (hits > bestHits) {
      bestHits = hits;
      bestTrack = track;
    }
  }

  const confidenceBoost = serialized.includes('Very confident') ? 8 : serialized.includes('Comfortable') ? 5 : 2;
  const resumeBoost = resumeSkills.length > 0 ? 6 : 0;
  const score = Math.min(96, Math.max(72, 74 + bestHits * 5 + confidenceBoost + resumeBoost));

  const interestsAnswer = answers.find((a) => a.id === 'q-interests');
  const interests = Array.isArray(interestsAnswer?.value) && interestsAnswer.value.length
    ? interestsAnswer.value
    : bestTrack.coreSkills.slice(0, 3);

  const gapsAnswer = answers.find((a) => a.id === 'q-gap-focus');
  const missing = Array.isArray(gapsAnswer?.value) && gapsAnswer.value.length
    ? gapsAnswer.value
    : bestTrack.gapDefaults;

  const matched = resumeSkills.length > 0
    ? resumeSkills.slice(0, 5)
    : bestTrack.coreSkills;

  const explanation = primaryResume
    ? `Based on your "${primaryResume.Name}" resume and ${answers.length} adaptive responses, ${bestTrack.path} aligns strongest with your ${matched.slice(0, 3).join(', ')} foundation and ${bestTrack.workStyle.toLowerCase()} approach.`
    : `Based on your ${answers.length} quiz responses, ${bestTrack.path} best matches your interests in ${interests.slice(0, 2).join(' and ')} and your ${bestTrack.workStyle.toLowerCase()} style.`;

  return {
    Name: bestTrack.path,
    kind_c: 'Adaptive',
    score_c: score,
    work_style_c: bestTrack.workStyle,
    matched_skills_c: matched.join(', '),
    missing_skills_c: missing.join(', '),
    interests_c: interests.join(', '),
    explanation_c: explanation,
    completed_at_c: new Date().toISOString(),
  };
}
