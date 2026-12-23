import React from 'react';
import Shell, { PageHead } from '../Components/Site/Shell';
import ProjectCard from '../Components/Site/ProjectCard';
import { items } from '../Components/Sky/projects';
import projectsData from '../Data/projects.json';

const more = Object.fromEntries(projectsData.map((p) => [p.name, p]));

export default function ProjectsPage() {
  return (
    <Shell>
      <PageHead title="Projects">Prediction-market tools, AI products, games and data stories. These are the real sites, so go ahead and use them.</PageHead>
      <div className="pc-grid lead">
        {items.map((it, i) => <ProjectCard key={it.name} index={i} it={{ ...it, desc: more[it.name]?.desc || it.desc }} tech={more[it.name]?.tech} />)}
      </div>
    </Shell>
  );
}
