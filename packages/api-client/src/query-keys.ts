export const queryKeys = {
  health: ['health'] as const,
  books: {
    all: ['books'] as const,
    detail: (id: string) => ['books', id] as const,
  },
  shared: (slug: string) => ['shared', slug] as const,
};
