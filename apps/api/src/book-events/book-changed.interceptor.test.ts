import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { BookChangedInterceptor } from './book-changed.interceptor';
import type { BookEventsService } from './book-events.service';

function run(
  req: { method: string; route?: { path: string }; params?: Record<string, string> },
  fails = false,
) {
  const publish = vi.fn(() => Promise.resolve());
  const interceptor = new BookChangedInterceptor({ publish } as unknown as BookEventsService);
  const context = {
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  const next: CallHandler = {
    handle: () => (fails ? throwError(() => new Error('nej')) : of('ok')),
  };
  return { publish, done: lastValueFrom(interceptor.intercept(context, next)) };
}

describe('BookChangedInterceptor', () => {
  it('melder kun bogen, når en ændring gennem en bog-rute er gået godt', async () => {
    const saved = run({
      method: 'POST',
      route: { path: '/books/:id/interview/answers' },
      params: { id: 'kruam8dg' },
    });
    await saved.done;
    expect(saved.publish).toHaveBeenCalledWith('kruam8dg');

    const read = run({ method: 'GET', route: { path: '/books/:id' }, params: { id: 'kruam8dg' } });
    await read.done;
    expect(read.publish).not.toHaveBeenCalled();

    const other = run({ method: 'POST', route: { path: '/gifts/checkout' } });
    await other.done;
    expect(other.publish).not.toHaveBeenCalled();

    const failed = run(
      { method: 'POST', route: { path: '/books/:id/topics' }, params: { id: 'kruam8dg' } },
      true,
    );
    await expect(failed.done).rejects.toThrow('nej');
    expect(failed.publish).not.toHaveBeenCalled();
  });
});
