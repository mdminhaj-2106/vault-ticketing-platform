import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getQuestById, getTourById } from '@/lib/academy-data';
import { readAcademyMarkdown, markdownToHtml } from '@/lib/academy-markdown';
import MarkdownContent from '@/components/academy/MarkdownContent';
import { ArrowLeft, FileCode2 } from 'lucide-react';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function TourPage({ params }: PageProps) {
  const { id } = await params;
  const tour = getTourById(id);
  if (!tour) notFound();

  const raw = readAcademyMarkdown('code-tours', `${tour.id}.md`);
  const html = raw ? markdownToHtml(raw) : '';

  return (
    <div className="academy-page animate-slide-up">
      <Link href="/academy" className="academy-back">
        <ArrowLeft size={16} /> Quest board
      </Link>

      <header className="academy-header compact">
        <h1>{tour.title}</h1>
        {tour.quest && (
          <Link href={`/academy/quests/${tour.quest}`} className="academy-inline-link">
            Related quest {tour.quest}
          </Link>
        )}
      </header>

      <ol className="academy-tour-steps">
        {tour.steps.map((step, i) => (
          <li key={`${step.file}-${i}`} className="academy-tour-step">
            <span className="academy-tour-num">{i + 1}</span>
            <div>
              <code className="academy-file-path">
                <FileCode2 size={14} aria-hidden />
                {step.file}
                {step.line ? `:${step.line}` : ''}
              </code>
              <p>{step.focus}</p>
            </div>
          </li>
        ))}
      </ol>

      {html ? (
        <div className="academy-doc">
          <MarkdownContent html={html} />
        </div>
      ) : null}
    </div>
  );
}
