import Link from 'next/link';
import { readAcademyMarkdown, markdownToHtml } from '@/lib/academy-markdown';
import MarkdownContent from '@/components/academy/MarkdownContent';
import { ArrowLeft } from 'lucide-react';

export default function PlaybookPage() {
  const raw = readAcademyMarkdown('PLAYBOOK.md');
  const html = raw
    ? markdownToHtml(raw)
    : '<p>Playbook not found. See SETUP.md in repo root.</p>';

  return (
    <div className="academy-page animate-slide-up">
      <Link href="/academy" className="academy-back">
        <ArrowLeft size={16} aria-hidden />
        Quest board
      </Link>
      <div className="academy-doc">
        <MarkdownContent html={html} />
      </div>
    </div>
  );
}
