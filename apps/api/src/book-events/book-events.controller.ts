import { Controller, Param, Sse, UseGuards, type MessageEvent } from '@nestjs/common';
import { interval, map, merge, type Observable } from 'rxjs';
import { BookIdPipe } from '../books/book-id.pipe';
import { BooksService } from '../books/books.service';
import { AuthGuard, UserId } from '../common/auth.guard';
import { BookEventsService } from './book-events.service';

/** Så tit strømmen siger "stadig her", så proxyer ikke lukker en stille forbindelse. */
const HEARTBEAT_MS = 25_000;

@Controller('books/:id/events')
@UseGuards(AuthGuard)
export class BookEventsController {
  constructor(
    private readonly books: BooksService,
    private readonly events: BookEventsService,
  ) {}

  /**
   * Server-Sent Events: `changed`, hver gang bogen er ændret, uanset om det
   * var brugeren, workeren eller en anden enhed. Siden henter selv det nye.
   * Samme adgang som at hente bogen.
   */
  @Sse()
  async stream(
    @UserId() userId: string,
    @Param('id', BookIdPipe) id: string,
  ): Promise<Observable<MessageEvent>> {
    const book = await this.books.get(userId, id);
    return merge(
      this.events.changes(book).pipe(map((): MessageEvent => ({ type: 'changed', data: '' }))),
      interval(HEARTBEAT_MS).pipe(map((): MessageEvent => ({ type: 'ping', data: '' }))),
    );
  }
}
