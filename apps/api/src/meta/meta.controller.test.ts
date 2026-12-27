import type { Db } from '@storvify/db';
import type { Request } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { MetaController } from './meta.controller';

vi.mock('varlock/env', () => ({ ENV: { WEB_URL_DA: 'https://storvify.dk', WEB_URL_EN: 'https://storvify.com' } }));

describe('samtykkeloggen', () => {
  it('tager kun imod fra landingen, noterer domænet og har en grænse pr. IP', async () => {
    const rows: unknown[] = [];
    const db = { insert: () => ({ values: async (row: unknown) => void rows.push(row) }) } as unknown as Db;
    const controller = new MetaController(db);
    const req = { headers: { 'cf-connecting-ip': '1.2.3.4' }, socket: {} } as unknown as Request;
    const log = { consentId: 'abcdefgh-1234', choice: 'granted', textVersion: '2026-12' } as const;

    await expect(controller.consent(req, 'https://evil.example', log)).rejects.toMatchObject({ status: 403 });
    for (let i = 0; i < 20; i++) await controller.consent(req, 'https://storvify.com', log);
    await expect(controller.consent(req, 'https://storvify.com', log)).rejects.toMatchObject({ status: 429 });

    expect(rows).toHaveLength(20);
    expect(rows[0]).toEqual({ ...log, domain: 'storvify.com' });
  });
});
