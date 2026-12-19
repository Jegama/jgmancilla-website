'use client';

import React, { useState, useRef, useEffect, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowUpRight, BriefcaseBusiness, BookOpen, BrainCircuit, ChartNoAxesCombined, Send, Loader2, Sparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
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
      if (Array.isArray(parsedMessages) && parsedMessages.length > 0) {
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
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  };
  // Save messages to localStorage whenever messages change.
  useEffect(() => {
    try {
      localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(messages));
      const meta: StoredMetadata = { version: aiWelcomeMessageVersion, updatedAt: Date.now() };
      localStorage.setItem(MESSAGES_META_KEY, JSON.stringify(meta));
    } catch (error) {
      console.error('Error saving messages to localStorage:', error);
    }
  }, [messages]);
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Additional auto-scroll for smooth streaming experience
  useEffect(() => {
    if (isPending) {
      const scrollInterval = setInterval(() => {
        scrollToBottom();
      }, 100); // Scroll every 100ms during streaming

      return () => clearInterval(scrollInterval);
    }
  }, [isPending]);
  const clearMessages = () => {
    // The persist effect rewrites both the transcript and its metadata.
    setMessages(welcomeTranscript());
    toast({
      title: 'Chat Cleared',
      description: 'All messages have been cleared.',
    });
  };

  const send = async (currentQuestion: string) => {
    if (!currentQuestion || isPending) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      sender: 'user',
      text: currentQuestion,
    };
    setMessages((prevMessages) => [...prevMessages, userMessage]);
    setInputValue('');

    // Add an initial bot message that will be updated with streaming content
    const botMessageId = (Date.now() + 1).toString();
    const initialBotMessage: Message = {
      id: botMessageId,
      sender: 'bot',
      text: '',
      status: 'pending',
    };
    setMessages((prevMessages) => [...prevMessages, initialBotMessage]); startTransition(async () => {
      try {
        let accumulatedText = '';

        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ question: currentQuestion, conversationHistory: recentTurns(messages) }),
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        if (!response.body) {
          throw new Error('No response body received');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            setMessages(prev => prev.map(msg => msg.id === botMessageId ? { ...msg, status: undefined } : msg));
            break;
          }

          const chunk = decoder.decode(value, { stream: true });
          accumulatedText += chunk;

          // Update the bot message with the accumulated text
          setMessages((prevMessages) =>
            prevMessages.map((msg) =>
              msg.id === botMessageId
                ? { ...msg, text: accumulatedText }
                : msg
            )
          );
        }
      } catch (error) {
        console.error('AI Chat Error:', error);
        const errorMessage: Message = {
          id: (Date.now() + 2).toString(),
          sender: 'bot',
          status: 'failed',
          text: "Sorry, I encountered an error. Please try again.",
        };

        // Replace the empty bot message with the error message
        setMessages((prevMessages) =>
          prevMessages.map((msg) =>
            msg.id === botMessageId
              ? errorMessage
              : msg
          )
        );

        toast({
          title: 'Error',
          description: 'Failed to get response from AI. Please check the console for details.',
          variant: 'destructive',
        });
      }
    });
  };
  return (
    <Card className={cardStyle}>
      <CardHeader className="p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg text-primary sm:text-2xl">
            <Sparkles className="size-5 text-accent" aria-hidden />
            <h1>AI Representative</h1>
          </CardTitle>
          <Button
            variant="secondary"
            size="sm"
            onClick={clearMessages}
            className="text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors duration-200"
            aria-label="Clear chat"
          >
            Clear chat
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col p-0">
        <div className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6" ref={scrollContainerRef}>
          <ScrollArea className="py-1">
            <div className="space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    'flex items-end space-x-2',
                    message.sender === 'user' ? 'justify-end' : 'justify-start'
                  )}
                >
                  <div
                    className={cn(
                      'max-w-[95%] rounded-xl px-4 py-3 sm:max-w-[80%]',
                      message.sender === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-secondary-foreground'
                    )}
                  >
                    <div className="text-sm whitespace-pre-wrap break-words">
                      {typeof message.text === 'string' ? (
                        <MarkdownRenderer content={message.text} />
                      ) : (
                        message.text
                      )}
                    </div>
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
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>
        </div>
        <form
          className="flex items-center gap-2 border-t p-4 sm:p-6"
          onSubmit={event => {
            event.preventDefault();
            send(inputValue.trim());
          }}
        >
          <Input
            type="text"
            maxLength={MAX_QUESTION_LENGTH}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Ask a question about Jesús…"
            className="h-11 min-w-0 flex-1 bg-card"
            aria-label="Chat input"
            disabled={isPending}
          />
          <Button type="submit" size="icon" className="size-11 shrink-0" disabled={isPending || !inputValue.trim()} aria-label="Send message">
            {isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
