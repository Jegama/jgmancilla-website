import { checkBotId } from 'botid/server';
import { chatClient, createChatLimiter } from './rate-limit';
import {
  AnswerQuestionsAboutMeInputSchema,
  answerQuestionsAboutMeStream,
} from '@/ai/flows/answer-questions-about-me';
import {
  getResumeTextForAI,
  getMlPortfolioTextForAI,
  getResearchPortfolioTextForAI,
  getResearchPapersTextForAI,
} from '@/lib/content-data';

const portfolio = {
  resume: getResumeTextForAI(),
  mlPortfolio: getMlPortfolioTextForAI(),
  researchPortfolio: getResearchPortfolioTextForAI(),
  researchPapers: getResearchPapersTextForAI(),
};

const reserveAttempt = createChatLimiter();
const MAX_BODY_BYTES = 16 * 1024;

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;

  // Content-Length can be absent on streamed requests.
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let body = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        return new Response('Request too large', { status: 413 });
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode()) as unknown;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') {
    return new Response('Expected JSON', { status: 415 });
  }
  const onVercel = process.env.VERCEL === '1';
  const protocol = onVercel ? 'https:' : new URL(request.url).protocol;
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  if (origin !== `${protocol}//${request.headers.get('host')}` || (site && site !== 'same-origin')) {
    return new Response('Forbidden', { status: 403 });
  }
  if (process.env.CHAT_DISABLED === '1') {
    return new Response('Chat unavailable', { status: 503 });
  }

  const body = await readBody(request);
  if (body instanceof Response) return body;
  const input = AnswerQuestionsAboutMeInputSchema.safeParse(body);
  if (!input.success) return new Response('Invalid chat request', { status: 400 });

  if (onVercel) {
    try {
      const verdict = await checkBotId({ advancedOptions: { checkLevel: 'basic' } });
      if (verdict.isBot !== false || verdict.isVerifiedBot || verdict.bypassed) {
        return new Response('Forbidden', { status: 403 });
      }
    } catch {
      return new Response('Verification unavailable', { status: 503 });
    }
  }

  // Reserve before contacting Gemini. Stopped or failed requests can still cost money.
  const retryAfter = reserveAttempt(chatClient(request.headers, onVercel));
  if (retryAfter) {
    return new Response('Chat limit reached', {
      status: 429,
      headers: { 'Retry-After': String(retryAfter) },
    });
  }

  const cancellation = new AbortController();
  const signal = AbortSignal.any([request.signal, cancellation.signal, AbortSignal.timeout(30_000)]);
  const stream = new ReadableStream<string>({
    cancel() {
      cancellation.abort();
    },
    async start(controller) {
      try {
        signal.throwIfAborted();
        for await (const chunk of answerQuestionsAboutMeStream(input.data, portfolio, signal)) {
          signal.throwIfAborted();
          controller.enqueue(chunk);
        }
        controller.close();
      } catch {
        controller.error(new Error('Chat unavailable'));
      }
    },
  });

  return new Response(stream.pipeThrough(new TextEncoderStream()), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
