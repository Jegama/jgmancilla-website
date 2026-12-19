'use client';

import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowUpRight, BriefcaseBusiness, BookOpen, BrainCircuit, ChartNoAxesCombined, Send, Loader2, Sparkles } from 'lucide-react';
import { aiWelcomeMessage, aiWelcomeMessageVersion } from '@/lib/ai-welcome-message';
import { MAX_HISTORY_ANSWER_LENGTH, MAX_HISTORY_TURNS, MAX_QUESTION_LENGTH } from '@/lib/chat';
import { cn } from '@/lib/utils';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';
import { useIsHydrated } from '@/hooks/use-is-hydrated';

const starters = [
  { icon: BriefcaseBusiness, question: 'What did Jesús work on at Meta?' },
  { icon: BrainCircuit, question: 'How has he used RAG?' },
  { icon: ChartNoAxesCombined, question: 'What did he research at Roku?' },
  { icon: BookOpen, question: 'What has he published?' },
];

const cardStyle = 'flex min-h-80 h-[min(35rem,calc(100dvh-7rem))] flex-col rounded-xl shadow-lg sm:h-[min(30rem,calc(100dvh-9rem))]';

const MESSAGES_STORAGE_KEY = 'ai-chat-messages';
const MESSAGES_META_KEY = 'ai-chat-messages-meta';
const MESSAGES_TTL_MS = 60 * 24 * 60 * 60 * 1000; // 60 days in milliseconds

type StoredMetadata = {
  version: string;
  updatedAt: number; // epoch ms when messages were last written
};

type Message = {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  status?: 'pending' | 'failed' | 'stopped';
};

function recentTurns(messages: Message[]) {
  return messages.flatMap((message, index) => {
    const previous = messages[index - 1];
    if (message.sender !== 'bot' || message.status || !message.text.trim() || previous?.sender !== 'user') {
      return [];
    }
    return [{ question: previous.text, answer: message.text.trim().slice(0, MAX_HISTORY_ANSWER_LENGTH) }];
  }).slice(-MAX_HISTORY_TURNS);
}

const welcomeTranscript = (): Message[] => [{ id: 'initial', sender: 'bot', text: aiWelcomeMessage }];

/**
 * Reads the persisted transcript, discarding it when the welcome-message version
 * has moved on or the TTL has lapsed.
 *
 * Runs on the client only: `AIChat` withholds `AIChatContent` until after
 * hydration, so `localStorage` is available and this can seed `useState`
 * directly rather than being pushed in from an effect.
 */
function loadStoredMessages(): Message[] {
  try {
    const stored = localStorage.getItem(MESSAGES_STORAGE_KEY);
    const metaRaw = localStorage.getItem(MESSAGES_META_KEY);

    let meta: StoredMetadata | null = null;
    if (metaRaw) {
      try {
        meta = JSON.parse(metaRaw);
      } catch (e) {
        console.warn('Invalid metadata JSON, will reset.', e);
      }
    }

    const shouldReset =
      !meta ||
      meta.version !== aiWelcomeMessageVersion || // version bump
      Date.now() - meta.updatedAt > MESSAGES_TTL_MS; // expired

    if (stored && !shouldReset) {
      const parsedMessages = JSON.parse(stored);
      if (Array.isArray(parsedMessages) && parsedMessages[0]?.id === 'initial'
        && parsedMessages.length % 2 === 1
        && parsedMessages.every((message, index) =>
          typeof message?.text === 'string' && typeof message.id === 'string'
          && message.sender === (index % 2 === 0 ? 'bot' : 'user')
          && [undefined, 'failed', 'stopped'].includes(message.status)
        )) {
        return parsedMessages;
      }
    }
  } catch (error) {
    console.error('Error loading messages from localStorage:', error);
  }

  // No stored messages, version changed, corrupted, or expired. The persist
  // effect below rewrites the metadata as soon as this transcript mounts.
  return welcomeTranscript();
}

export function AIChat() {
  const isHydrated = useIsHydrated();

  if (!isHydrated) {
    return (
      <Card className={cardStyle}>
        <CardContent className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  return <AIChatContent />;
}

function AIChatContent() {
  const [messages, setMessages] = useState<Message[]>(loadStoredMessages);
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const clearButton = useRef<HTMLButtonElement>(null);
  const active = useRef<AbortController | null>(null);
  const scrollContainer = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const isPending = messages.some(message => message.status === 'pending');

  useEffect(() => () => active.current?.abort(), []);

  useEffect(() => {
    // A reload should never restore an incomplete reply as history.
    if (isPending) return;
    try {
      localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(messages));
      const meta: StoredMetadata = { version: aiWelcomeMessageVersion, updatedAt: Date.now() };
      localStorage.setItem(MESSAGES_META_KEY, JSON.stringify(meta));
    } catch {
      console.warn('Chat history could not be saved.');
    }
  }, [messages, isPending]);

  useLayoutEffect(() => {
    const list = scrollContainer.current;
    if (list && follow.current) list.scrollTop = messages.length === 1 ? 0 : list.scrollHeight;
  }, [messages]);

  async function send(question: string, retryIndex?: number) {
    if (!question || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    inputRef.current?.focus({ preventScroll: true });

    const retry = retryIndex !== undefined;
    const history = retry ? messages.slice(0, retryIndex - 1) : messages;
    const id = crypto.randomUUID();
    const pending: Message = { id, sender: 'bot', text: '', status: 'pending' };
    if (retry) {
      setMessages(messages.map((message, index) => index === retryIndex ? pending : message));
    } else {
      setMessages([...messages, { id: crypto.randomUUID(), sender: 'user', text: question }, pending]);
      if (question === inputValue.trim()) setInputValue('');
    }

    function update(text: string, status?: Message['status']) {
      setMessages(prev => prev.map(message => message.id === id ? { ...message, text, status } : message));
    }

    let answer = '';
    let failure = 'I couldn’t finish this answer. Please try again.';
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, conversationHistory: recentTurns(history) }),
        signal: controller.signal,
      });
      if (response.status === 429) {
        const minutes = Math.ceil(Number(response.headers.get('retry-after')) / 60);
        failure = minutes > 0
          ? `Chat limit reached. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`
          : 'Chat limit reached. Please try again later.';
      }
      if (!response.ok || !response.body) throw new Error('Chat unavailable');

      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      while (true) {
        const { done, value } = await reader.read();
        controller.signal.throwIfAborted();
        if (done) break;
        answer += value;
        update(answer, 'pending');
      }
      if (!answer.trim()) throw new Error('Empty reply');
      update(answer);
    } catch {
      if (controller.signal.aborted) update(answer, 'stopped');
      else update(failure, 'failed');
    } finally {
      active.current = null;
    }
  }

  return (
    <Card className={cardStyle} role="region" aria-labelledby="chat-title">
      <CardHeader className="p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg text-primary sm:text-2xl">
            <Sparkles className="size-5 text-accent" aria-hidden />
            <h1 id="chat-title">AI Representative</h1>
          </CardTitle>
          {messages.length > 1 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button ref={clearButton} variant="secondary" size="sm" disabled={isPending}>Clear chat</Button>
              </AlertDialogTrigger>
              <AlertDialogContent
                onCloseAutoFocus={event => {
                  // Confirm removes the trigger that Radix normally refocuses.
                  if (!clearButton.current) {
                    event.preventDefault();
                    inputRef.current?.focus({ preventScroll: true });
                  }
                }}
              >
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear this chat?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This removes all messages from this browser. You can’t undo this.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      follow.current = true;
                      setMessages(welcomeTranscript());
                    }}
                  >
                    Clear chat
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col p-0">
        <div
          className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4 sm:px-6"
          role="log"
          aria-label="Conversation"
          aria-live="polite"
          aria-relevant="additions"
          tabIndex={0}
          ref={scrollContainer}
          onScroll={({ currentTarget: list }) => {
            follow.current = list.scrollHeight - list.clientHeight - list.scrollTop < 48;
          }}
        >
          {messages.map((message, index) => (
            <div
              // Add the full attributed answer to the log once, after streaming.
              key={message.id + (message.status ?? 'complete')}
              className={cn('flex', message.sender === 'user' && 'justify-end')}
            >
              <div className={cn(
                'max-w-[95%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap break-words sm:max-w-[80%]',
                message.sender === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-secondary-foreground'
              )}>
                <span className="sr-only">{message.sender === 'user' ? 'You said' : 'AI said'} </span>
                {message.sender === 'user' ? (
                  <span>{message.text}</span>
                ) : message.status === 'pending' ? (
                  <>
                    <span className={message.text ? 'sr-only' : 'motion-safe:animate-pulse'}>Thinking…</span>
                    <div aria-hidden inert><MarkdownRenderer content={message.text} chat /></div>
                  </>
                ) : (
                  <MarkdownRenderer content={message.text} chat />
                )}
                {message.status === 'stopped' && <p>Response stopped.</p>}
                {message.status === 'failed' && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    className="mt-2"
                    onClick={() => send(messages[index - 1].text, index)}
                  >
                    Retry
                  </Button>
                )}
              </div>
            </div>
          ))}
          {messages.length === 1 && (
            <div className="grid gap-2 py-2 sm:grid-cols-2 sm:gap-3">
              {starters.map(({ question, icon: Icon }) => (
                <Button
                  key={question}
                  variant="outline"
                  className="group h-auto justify-start gap-2 whitespace-normal border-border bg-card px-3 py-3 text-left hover:border-accent hover:bg-accent/5 hover:text-accent sm:gap-3 sm:p-4"
                  onClick={() => send(question)}
                >
                  <Icon aria-hidden className="text-accent" />
                  {question}
                  <ArrowUpRight aria-hidden className="ml-auto text-muted-foreground group-hover:text-accent" />
                </Button>
              ))}
            </div>
          )}
        </div>
        <form
          className="flex items-center gap-2 border-t p-4 sm:p-6"
          onSubmit={event => {
            event.preventDefault();
            send(inputValue.trim());
          }}
        >
          <Input
            ref={inputRef}
            type="text"
            maxLength={MAX_QUESTION_LENGTH}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Ask a question about Jesús…"
            className="h-11 min-w-0 flex-1 bg-card"
            aria-label="Chat input"
          />
          {isPending ? (
            <Button
              key="stop"
              type="button"
              variant="outline"
              className="h-11"
              onClick={event => {
                event.preventDefault();
                active.current?.abort();
                inputRef.current?.focus({ preventScroll: true });
              }}
            >
              Stop
            </Button>
          ) : (
            <Button key="send" type="submit" size="icon" className="size-11 shrink-0" disabled={!inputValue.trim()} aria-label="Send message">
              <Send aria-hidden />
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
