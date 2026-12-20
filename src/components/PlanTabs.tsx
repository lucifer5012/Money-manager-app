'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/budgets', label: 'Monthly Budget' },
  { href: '/goals', label: 'Savings Goals' },
  { href: '/recurring', label: 'Recurring Bills' },
];

export default function PlanTabs() {
  const pathname = usePathname();
  return (
    <div className="mb-6 inline-flex rounded-xl bg-white border border-slate-200 p-1">
      {TABS.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
