import React from 'react';
import { useParams, Link } from 'react-router-dom';
import Shell, { PageHead } from '../Components/Site/Shell';
import demosData from '../Data/demos.json';

export default function DemoPage() {
  const { title } = useParams();
  const demo = demosData.find((d) => d.name.replace(/\s+/g, '-').toLowerCase() === title);
  return (
    <Shell>
      <Link to="/demos" className="site-back">← Demos</Link>
      {demo ? (
        <>
          <PageHead title={demo.name} />
          <video className="site-figure" controls preload="metadata" src={demo.video} />
          <p className="site-prose">{demo.description}</p>
        </>
      ) : (
        <PageHead title="Demo not found">There is no demo at this address.</PageHead>
      )}
    </Shell>
  );
}
