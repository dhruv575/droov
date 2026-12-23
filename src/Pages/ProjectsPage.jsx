import React from 'react';
import Shell, { PageHead } from '../Components/Site/Shell';
import ProjectCard from '../Components/Site/ProjectCard';
import { GROUPS, items } from '../Components/Sky/projects';
import projectsData from '../Data/projects.json';

const more = Object.fromEntries(projectsData.map((p) => [p.name, p]));

export default function ProjectsPage() {
  return (
    <Shell>
      <PageHead title="Projects">These are the real sites, so go ahead and use them.</PageHead>
      {GROUPS.map((g) => (
        <section key={g.key} className="pc-group" id={g.key}>
          <h2>{g.title}</h2>
          <div className="pc-grid">
            {g.items.map((it, k) => (
              <ProjectCard key={it.name} big={k === 0} index={items.findIndex((x) => x.name === it.name)} it={it} tech={more[it.name]?.tech} />
            ))}
          </div>
        </section>
      ))}
    </Shell>
  );
}
