import { initBotId } from 'botid/client/core';

if (process.env.NEXT_PUBLIC_VERCEL_ENV) {
  initBotId({
    protect: [{ path: '/api/chat', method: 'POST', advancedOptions: { checkLevel: 'basic' } }],
  });
}
