import { isIP } from 'node:net';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function chatClient(headers: Headers, onVercel: boolean) {
  // Only trust an IP supplied by the deployment platform. Use one shared
  // bucket when running behind an unknown proxy or directly on localhost.
  const ip = onVercel && headers.get('x-vercel-forwarded-for');
  return ip && isIP(ip) ? ip : 'shared';
}

// Rolling windows within this process. The daily limit bounds the array even
// under high IP churn. A provider quota is needed across instances/restarts.
export function createChatLimiter() {
  let attempts: { client: string; time: number }[] = [];

  return (client: string, now = Date.now()) => {
    attempts = attempts.filter(entry => entry.time > now - DAY);
    const personal = attempts.filter(entry => entry.client === client);
    const retryAt = Math.max(
      (personal.at(-6)?.time ?? -Infinity) + MINUTE,
      (personal.at(-20)?.time ?? -Infinity) + HOUR,
      (attempts.at(-100)?.time ?? -Infinity) + DAY,
    );

    if (retryAt > now) return Math.ceil((retryAt - now) / 1000);
    attempts.push({ client, time: now });
    return 0;
  };
}
