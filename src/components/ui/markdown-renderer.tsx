import React from 'react';
import ReactMarkdown, { Components } from 'react-markdown';
import Link from 'next/link';
import { cn } from '@/lib/utils';

const citations = new Map([
  ['/resume', 'Résumé'],
  ['/ml-portfolio', 'ML Portfolio'],
  ['/research-portfolio', 'Research Portfolio'],
  ['/research-papers', 'Research Papers'],
]);

interface MarkdownRendererProps {
  chat?: boolean;
  content: string;
  className?: string;
}

export function MarkdownRenderer({ content, className, chat = false }: MarkdownRendererProps) {
  const components: Components = {
    h1: ({ node, ...props }) => <h1 className="text-2xl font-bold leading-tight" {...props} />,
    h2: ({ node, ...props }) => <h2 className="text-xl font-bold leading-tight" {...props} />,
    h3: ({ node, ...props }) => <h3 className="text-lg font-bold leading-tight" {...props} />,
    h4: ({ node, ...props }) => <h4 className="font-bold leading-tight" {...props} />,
    ul: ({ node, ...props }) => <ul className="list-disc pl-5 leading-tight text-sm" {...props} />,
    ol: ({ node, ...props }) => <ol className="list-decimal pl-5 leading-tight text-sm" {...props} />,
    li: ({ node, ...props }) => <li className="leading-tight" {...props} />,
    a: ({ node, ...props }) => {
      if (chat) {
        const label = props.href && citations.get(props.href);
        if (!label || !props.href) return <>{props.children}</>;
        return (
          <Link
            href={props.href}
            className="inline-block rounded-full border border-accent/30 bg-card px-2 py-0.5 text-xs font-medium text-accent hover:underline"
          >
            {label}
          </Link>
        );
      }
      if (props.href?.startsWith('/')) {
        return <Link href={props.href} {...props} className="text-accent underline leading-tight hover:opacity-80 transition-colors" />;
      } else {
        return <a {...props} target="_blank" rel="noopener noreferrer" className="text-accent underline leading-tight hover:opacity-80 transition-colors" />;
      }
    },
    p: ({ node, ...props }) => <p className="leading-[1.5]" {...props} />,
    blockquote: ({ node, ...props }) => (
      <blockquote className="border-l-4 border-accent pl-2 italic text-muted-foreground leading-tight">
        {props.children}
      </blockquote>
    ),
  };

  return (
    <div className={cn('max-w-none break-words', className)}>
      <ReactMarkdown components={components} disallowedElements={chat ? ['img'] : undefined}>{content}</ReactMarkdown>
    </div>
  );
}
