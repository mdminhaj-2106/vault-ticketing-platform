'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CONTRACT_QUESTIONS } from '@/lib/academy-data';
import { ChevronDown, ChevronUp, ArrowLeft } from 'lucide-react';

export default function ContractPage() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div className="academy-page animate-slide-up">
      <Link href="/academy" className="academy-back">
        <ArrowLeft size={16} /> Quest board
      </Link>

      <header className="academy-header compact">
        <h1>Architecture Contract</h1>
        <p>Answer each question without looking at docs. Reveal hints only after you try.</p>
      </header>

      <ul className="academy-contract-list">
        {CONTRACT_QUESTIONS.map((q) => {
          const isOpen = open === q.n;
          return (
            <li key={q.n} className="academy-contract-item">
              <button
                type="button"
                className="academy-contract-q"
                onClick={() => setOpen(isOpen ? null : q.n)}
                aria-expanded={isOpen}
              >
                <span className="academy-contract-num">{q.n}</span>
                <span>{q.question}</span>
                {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>
              {isOpen && (
                <div className="academy-contract-a">
                  <p>
                    <strong>Hint:</strong> {q.hint}
                  </p>
                  <p>
                    <strong>Code:</strong> <code>{q.code}</code>
                  </p>
                  {q.quest && (
                    <Link href={`/academy/quests/${q.quest}`} className="academy-inline-link">
                      Quest {q.quest}
                    </Link>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <p className="academy-muted">
        Full reference: <code>docs/academy/architecture-contract.md</code>
      </p>
    </div>
  );
}
