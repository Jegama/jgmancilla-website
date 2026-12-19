import { expect, test } from '@playwright/test';
import { chatClient, createChatLimiter } from '../src/app/api/chat/rate-limit';

test('only takes the IP from Vercel on Vercel', () => {
  const headers = new Headers({ 'x-forwarded-for': '192.0.2.1', 'x-vercel-forwarded-for': '192.0.2.2' });
  expect(chatClient(headers, true)).toBe('192.0.2.2');
  expect(chatClient(headers, false)).toBe('shared');
  headers.delete('x-vercel-forwarded-for');
  expect(chatClient(headers, true)).toBe('shared');
});

test('isolates clients and releases rolling minute and hour limits', () => {
  const reserve = createChatLimiter();
  for (let i = 0; i < 6; i++) expect(reserve('a', 0)).toBe(0);
  expect(reserve('a', 59_001)).toBe(1);
  expect(reserve('b', 59_001)).toBe(0);
  for (let i = 0; i < 14; i++) expect(reserve('a', 60_000 + i * 10_000)).toBe(0);
  expect(reserve('a', 300_000)).toBe(3300);
  expect(reserve('a', 3_600_000)).toBe(0);
});

test('caps total daily attempts even when each visitor is different', () => {
  const reserve = createChatLimiter();
  for (let i = 0; i < 100; i++) expect(reserve(String(i), 0)).toBe(0);
  expect(reserve('new', 1)).toBe(86_400);
  expect(reserve('new', 86_400_000)).toBe(0);
});
