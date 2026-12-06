import React from 'react';
import { Link } from 'react-router-dom';
import Shell, { PageHead } from '../Components/Site/Shell';
import demosData from '../Data/demos.json';

export default function DemosPage() {
  return (
    <Shell>
      <PageHead title="Demos">Short videos of tools I've built, running.</PageHead>
      {demosData.map((d) => (
        <section key={d.name} className="site-section">
          <h2><Link to={`/demos/${d.name.replace(/\s+/g, '-').toLowerCase()}`}>{d.name}</Link></h2>
          <video className="site-figure" controls preload="metadata" src={d.video} />
          <p className="site-row-text">{d.description}</p>
        </section>
      ))}
    </Shell>
  );
}
