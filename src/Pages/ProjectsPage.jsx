import React from 'react';
import Shell, { PageHead } from '../Components/Site/Shell';
import projectsData from '../Data/projects.json';

const PINNED = ['Cosign', 'MTS', 'CONDITIONAL', 'Uncertainty Labs', 'The Spread', '877UNMPLYD'];
const host = (u) => (u || '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
const ordered = [
  ...PINNED.map((n) => projectsData.find((p) => p.name === n)).filter(Boolean),
  ...projectsData.filter((p) => !PINNED.includes(p.name)),
];

export default function ProjectsPage() {
  return (
    <Shell>
      <PageHead title="Projects">
        Prediction-market tools, AI products and interactive data stories. Every square on the homepage is here or on GitHub.
      </PageHead>
      <div className="site-list">
        {ordered.map((p) => (
          <a key={p.name} className="site-row" href={p.link} target="_blank" rel="noreferrer">
            <span className="site-row-meta">{host(p.link)}</span>
            <div>
              <div className="site-row-title">{p.name}</div>
              <p className="site-row-text">{p.desc}</p>
              {p.tech?.length > 0 && <p className="site-row-tags">{p.tech.join(', ')}</p>}
            </div>
          </a>
        ))}
      </div>
    </Shell>
  );
}
