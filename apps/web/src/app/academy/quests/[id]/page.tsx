import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getQuestById } from '@/lib/academy-data';
import { readAcademyMarkdown, markdownToHtml } from '@/lib/academy-markdown';
import MarkdownContent from '@/components/academy/MarkdownContent';
import { ArrowLeft, Route } from 'lucide-react';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function QuestPage({ params }: PageProps) {
  const { id } = await params;
  const quest = getQuestById(id);
  if (!quest) notFound();

  const raw = readAcademyMarkdown('quests', `${quest.slug}.md`);
  const html = raw ? markdownToHtml(raw) : '<p>Quest document not found in docs/academy/quests/.</p>';

  return (
    <div className="academy-page animate-slide-up">
      <Link href="/academy" className="academy-back">
        <ArrowLeft size={16} /> Quest board
      </Link>

      <header className="academy-header compact">
        <span className="badge badge-primary">{quest.id}</span>
        <h1>{quest.title}</h1>
        {quest.tour && (
          <Link href={`/academy/tours/${quest.tour}`} className="academy-inline-link">
            <Route size={14} aria-hidden />
            Open code tour
          </Link>
        )}
        {quest.prove && (
          <p className="academy-prove-cmd">
            Prove: <code>{quest.prove}</code>
          </p>
        )}
      </header>

      <div className="academy-doc">
        <MarkdownContent html={html} />
      </div>
    </div>
  );
}
