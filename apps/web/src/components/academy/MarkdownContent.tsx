'use client';

interface MarkdownContentProps {
  html: string;
  className?: string;
}

export default function MarkdownContent({ html, className = '' }: MarkdownContentProps) {
  return (
    <article
      className={`academy-prose ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
