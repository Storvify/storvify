import {
  Injectable,
  Logger,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { tap, type Observable } from 'rxjs';
import { BookEventsService } from './book-events.service';

/**
 * Melder "bogen er ændret", når et kald, der kan ændre en bog
 * (`POST/PUT/PATCH/DELETE /books/:id/...`), er gået godt. Ét sted for alle
 * bog-ruter, så en ny rute, eller en MCP-server der går gennem api'en, også
 * får siderne til at følge med uden at huske det selv.
 */
@Injectable()
export class BookChangedInterceptor implements NestInterceptor {
  private readonly logger = new Logger(BookChangedInterceptor.name);

  constructor(private readonly events: BookEventsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const route = (req.route as { path?: string } | undefined)?.path ?? '';
    const book = req.params?.id;
    if (req.method === 'GET' || !route.startsWith('/books/:id') || typeof book !== 'string')
      return next.handle();
    return next.handle().pipe(
      tap(() => {
        // Siderne må ikke vente på meldingen, og et svar der er gemt, er gemt.
        this.events.publish(book).catch((error: unknown) => {
          this.logger.warn(`Could not announce change to book ${book}`, error);
        });
      }),
    );
  }
}
