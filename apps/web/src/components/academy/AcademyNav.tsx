'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, Gauge, FileQuestion, Map } from 'lucide-react';

const LINKS = [
  { href: '/academy', label: 'Quests', Icon: Map },
  { href: '/academy/contract', label: 'Contract', Icon: FileQuestion },
  { href: '/academy/ops', label: 'Ops', Icon: Gauge },
];

export default function AcademyNav() {
  const pathname = usePathname();

  return (
    <nav className="academy-subnav" aria-label="Academy sections">
      {LINKS.map(({ href, label, Icon }) => {
        const active =
          href === '/academy'
            ? pathname === '/academy' || pathname.startsWith('/academy/quests') || pathname.startsWith('/academy/tours')
            : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`academy-subnav-link${active ? ' active' : ''}`}
          >
            <Icon size={16} aria-hidden />
            {label}
          </Link>
        );
      })}
      <Link href="/academy/playbook" className="academy-subnav-link">
        <BookOpen size={16} aria-hidden />
        Playbook
      </Link>
    </nav>
  );
}
