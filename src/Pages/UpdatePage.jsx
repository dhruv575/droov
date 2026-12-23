import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import Shell, { PageHead } from '../Components/Site/Shell';
import updatesData from '../Data/updates.json';

/** The first update was written as an email. Keep the body, and leave the page's own title as its only h1. */
const inner = (html) => (/<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] || html)
  .replace(/<!--[\s\S]*?-->/g, '').replace(/<(\/?)h1\b/gi, '<$1h2').replace(/<img /gi, '<img loading="lazy" ');

/** Drafts live in /updates, which git ignores. They open only on the dev server, never on the site. */
const drafts = import.meta.env.DEV ? import.meta.glob('/updates/*.md', { query: '?raw', import: 'default' }) : {};

export default function UpdatePage() {
  const { title } = useParams();
  const update = updatesData.find((u) => u.title.replace(/\s+/g, '-').toLowerCase() === title);
  const draft = !update && drafts[`/updates/${title}.md`];
  const [text, setText] = useState(() => globalThis.__TEXT__?.[update?.file] || '');

  useEffect(() => {
    window.scrollTo(0, 0);
    if (draft) draft().then(setText);
    else if (update?.file && !globalThis.__TEXT__?.[update.file]) fetch(update.file).then((r) => r.text()).then(setText).catch(() => setText(''));
  }, [update, draft]);

  const name = update?.title || (draft && title.toUpperCase().replace('-', ' '));
  return (
    <Shell>
      <Link to="/updates" className="site-back">← Updates</Link>
      {name ? (
        <>
          <PageHead title={name}>{update ? update.date : 'Private draft, only on this computer'}</PageHead>
          {draft || update.file.endsWith('.md')
            ? <div className="site-prose"><ReactMarkdown>{text}</ReactMarkdown></div>
            : <div className="site-mail" dangerouslySetInnerHTML={{ __html: inner(text) }} />}
        </>
      ) : (
        <PageHead title="Update not found">There is no update at this address.</PageHead>
      )}
    </Shell>
  );
}
