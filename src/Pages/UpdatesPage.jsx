import React from 'react';
import { Link } from 'react-router-dom';
import Shell, { PageHead } from '../Components/Site/Shell';
import updatesData from '../Data/updates.json';

const slug = (s) => s.replace(/\s+/g, '-').toLowerCase();

export default function UpdatesPage() {
  const updates = updatesData.filter((u) => !/draft/i.test(u.description || ''));
  return (
    <Shell>
      <PageHead title="Updates">Quarterly notes on what I'm building and learning.</PageHead>
      <div className="site-list">
        {updates.map((u) => (
          <Link key={u.title} to={`/updates/${slug(u.title)}`} className="site-row">
            <span className="site-row-meta">{u.date}</span>
            <div>
              <div className="site-row-title">{u.title}</div>
              <p className="site-row-text">{u.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </Shell>
  );
}
