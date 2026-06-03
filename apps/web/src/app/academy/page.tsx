import Link from 'next/link';
import { QUESTS } from '@/lib/academy-data';
import { ArrowRight, BookOpen, Layers } from 'lucide-react';

export default function AcademyPage() {
  return (
    <div className="academy-page animate-slide-up">
      <header className="academy-header">
        <span className="badge badge-primary">Vault Academy</span>
        <h1>Quest board</h1>
        <p>
          Eight integrated scenarios that rehearse Infinito registration, payments, QR, and live ops.
          Complete each quest in the app, then prove it with tests.
        </p>
        <div className="academy-header-actions">
          <Link href="/academy/playbook" className="btn btn-secondary">
            <BookOpen size={16} aria-hidden />
            Playbook
          </Link>
          <Link href="/academy/ops" className="btn btn-primary">
            Ops cockpit
            <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      </header>

      <section className="academy-grid">
        {QUESTS.map((quest) => (
          <Link
            key={quest.id}
            href={`/academy/quests/${quest.id}`}
            className="academy-card"
          >
            <span className="academy-card-id">{quest.id}</span>
            <h2>{quest.title}</h2>
            <p>{quest.summary}</p>
            {quest.tour && (
              <span className="academy-card-meta">
                Code tour: {quest.tour.replace(/-/g, ' ')}
              </span>
            )}
            <span className="academy-card-cta">
              Start quest <ArrowRight size={14} />
            </span>
          </Link>
        ))}
      </section>

      <section className="academy-footer-cards">
        <Link href="/academy/contract" className="academy-card academy-card-wide">
          <Layers size={24} aria-hidden />
          <div>
            <h2>Architecture Contract</h2>
            <p>Ten questions you must answer without docs before Infinito Sprint 01.</p>
          </div>
          <ArrowRight size={18} />
        </Link>
      </section>
    </div>
  );
}
