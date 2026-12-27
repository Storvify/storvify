import {
  useAdminChapterReports,
  useAdminFollowUpReports,
  useAdminRefunds,
  usePostComments,
  useSupportUnread,
} from '@storvify/api-client';
import { draftsToApprove, useWeekPosts } from './week-posts';

export type QueueId =
  'contact' | 'refunds' | 'questionReports' | 'textReports' | 'drafts' | 'comments' | 'feedback';

/** null: kaldet fejlede. undefined: ikke hentet endnu. Ingen af dem må vises som klaret. */
export type QueueCount = number | null | undefined;

/** Det, der venter på os, til menuen og Overblik. */
export function useQueues(): Record<QueueId, QueueCount> {
  const unread = useSupportUnread();
  const refunds = useAdminRefunds({ status: 'requested' });
  const questionReports = useAdminFollowUpReports({ verdict: 'new' });
  const textReports = useAdminChapterReports({ verdict: 'new' });
  const { list: posts } = useWeekPosts();
  const comments = usePostComments();
  return {
    contact: count(unread, (data) => data.contact),
    refunds: count(refunds, (data) => data.waiting),
    questionReports: count(questionReports, (data) => data.total),
    textReports: count(textReports, (data) => data.total),
    drafts: count(posts, (data) => draftsToApprove(data.items, new Date()).length),
    comments: count(comments, (data) => data.waiting),
    feedback: count(unread, (data) => data.feedback),
  };
}

function count<T>(
  query: { data: T | undefined; isError: boolean },
  read: (data: T) => number,
): QueueCount {
  if (query.data !== undefined) return read(query.data);
  return query.isError ? null : undefined;
}
