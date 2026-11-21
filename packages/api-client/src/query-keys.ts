export const queryKeys = {
  health: ['health'] as const,
  // Pr. bruger, så et nyt login ikke ser den forriges profil fra cachen.
  me: (userId: string) => ['me', userId] as const,
  sessions: (userId: string) => ['me', userId, 'sessions'] as const,
  books: {
    all: ['books'] as const,
    detail: (id: string) => ['books', id] as const,
    setup: (id: string) => ['books', id, 'setup'] as const,
    story: (id: string, locale: string) => ['books', id, 'story', locale] as const,
    topics: (id: string, locale: string) => ['books', id, 'topics', locale] as const,
    memories: (id: string) => ['books', id, 'memories'] as const,
    gaps: (id: string) => ['books', id, 'gaps'] as const,
    facts: (id: string) => ['books', id, 'facts'] as const,
    outline: (id: string) => ['books', id, 'outline'] as const,
    chapters: (id: string) => ['books', id, 'chapters'] as const,
    voice: (id: string) => ['books', id, 'voice'] as const,
    sample: (id: string) => ['books', id, 'sample'] as const,
    audio: (id: string) => ['books', id, 'audio'] as const,
    chapterTrack: (id: string, chapterId: string) => ['books', id, 'audio', chapterId] as const,
    answers: (id: string, locale: string) => ['books', id, 'answers', locale] as const,
  },
  // Uden for 'books', så en ny bog ikke henter kataloget igen.
  templateTopics: (templateId: string, locale: string) =>
    ['templates', templateId, 'topics', locale] as const,
  orders: ['orders'] as const,
  access: {
    book: (bookId: string) => ['books', bookId, 'access'] as const,
    invite: (token: string) => ['invites', token] as const,
  },
  gifts: {
    all: ['gifts'] as const,
    preview: (code: string) => ['gifts', 'redeem', code] as const,
    public: (code: string) => ['gifts', 'public', code] as const,
  },
  cases: {
    all: ['cases'] as const,
    detail: (number: number) => ['cases', number] as const,
  },
  shared: (slug: string) => ['shared', slug] as const,
  admin: {
    metrics: ['admin', 'metrics'] as const,
    analytics: ['admin', 'metrics', 'analytics'] as const,
    questions: ['admin', 'questions'] as const,
    translationUsage: ['admin', 'questions', 'usage'] as const,
    support: ['admin', 'support'] as const,
    supportUnread: ['admin', 'support', 'unread'] as const,
    feedback: (filter: object) => ['admin', 'support', 'feedback', filter] as const,
    threads: (filter: object) => ['admin', 'support', 'threads', filter] as const,
    thread: (id: string) => ['admin', 'support', 'threads', id] as const,
    feedbackThread: (feedbackId: string) =>
      ['admin', 'support', 'feedback-thread', feedbackId] as const,
    followUps: ['admin', 'follow-ups'] as const,
    followUpReports: (filter: object) => ['admin', 'follow-ups', 'reports', filter] as const,
    followUpReportAnswers: (id: string) => ['admin', 'follow-ups', 'answers', id] as const,
    followUpStats: ['admin', 'follow-ups', 'stats'] as const,
  },
};
