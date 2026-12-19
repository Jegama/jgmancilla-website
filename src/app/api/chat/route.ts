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
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const input = AnswerQuestionsAboutMeInputSchema.safeParse(body);
  if (!input.success) return new Response('Invalid chat request', { status: 400 });

  const stream = new ReadableStream<string>({
    async start(controller) {
      try {
        for await (const chunk of answerQuestionsAboutMeStream(input.data, portfolio)) {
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
