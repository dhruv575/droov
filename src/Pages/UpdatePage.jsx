import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import Shell, { PageHead } from '../Components/Site/Shell';
import updatesData from '../Data/updates.json';

/** Updates are written as emails. Keep the body, and leave the page's own title as its only h1. */
const inner = (html) => (/<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] || html)
  .replace(/<!--[\s\S]*?-->/g, '').replace(/<(\/?)h1\b/gi, '<$1h2').replace(/<img /gi, '<img loading="lazy" ');

export default function UpdatePage() {
  const { title } = useParams();
  const update = updatesData.find((u) => u.title.replace(/\s+/g, '-').toLowerCase() === title);
  const [html, setHtml] = useState(() => globalThis.__TEXT__?.[update?.file] || '');

  useEffect(() => {
    window.scrollTo(0, 0);
    if (update?.file && !globalThis.__TEXT__?.[update.file]) fetch(update.file).then((r) => r.text()).then(setHtml).catch(() => setHtml(''));
  }, [update]);

  return (
    <Shell>
      <Link to="/updates" className="site-back">← Updates</Link>
      {update ? (
        <>
          <PageHead title={update.title}>{update.date}</PageHead>
          <div className="site-mail" dangerouslySetInnerHTML={{ __html: inner(html) }} />
        </>
      ) : (
        <PageHead title="Update not found">There is no update at this address.</PageHead>
      )}
    </Shell>
  );
}
