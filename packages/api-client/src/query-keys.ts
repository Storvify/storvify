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
    memories: (id: string) => ['books', id, 'memories'] as const,
    facts: (id: string) => ['books', id, 'facts'] as const,
    outline: (id: string) => ['books', id, 'outline'] as const,
    chapters: (id: string) => ['books', id, 'chapters'] as const,
    answers: (id: string, locale: string) => ['books', id, 'answers', locale] as const,
  },
  shared: (slug: string) => ['shared', slug] as const,
  admin: {
    questions: ['admin', 'questions'] as const,
    translationUsage: ['admin', 'questions', 'usage'] as const,
    support: ['admin', 'support'] as const,
    supportUnread: ['admin', 'support', 'unread'] as const,
    feedback: (filter: object) => ['admin', 'support', 'feedback', filter] as const,
    contactRequests: (filter: object) => ['admin', 'support', 'contact', filter] as const,
    contactRequest: (id: string) => ['admin', 'support', 'contact', id] as const,
    replies: (target: string, id: string) => ['admin', 'support', 'replies', target, id] as const,
  },
};
