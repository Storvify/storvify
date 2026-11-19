/**
 * Fælles Sentry-opsætning for api, worker og app (docs/RETENTION.md, "Tredjeparter").
 * Sentry får kun fejlen og stacktracen: ingen request-bodies, headers, cookies,
 * brugeroplysninger, lokale variabler, AI-prompts eller køjobbets data, og
 * ingen breadcrumbs. Ingen tracing og ingen replay.
 */
export const SENTRY_OPTIONS = {
  sendDefaultPii: false,
  maxBreadcrumbs: 0,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    frameContextLines: 0,
  },
};
