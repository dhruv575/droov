import React, { useEffect, useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import Shell, { PageHead } from '../Components/Site/Shell';
import chatsData from '../Data/chats.json';
import researchData from '../Data/research.json';

const mdLink = ({ node, children, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer">{children}</a>;

export default function ChatPage() {
  const { title } = useParams();
  const isResearch = useLocation().pathname.startsWith('/research/');
  const item = (isResearch ? researchData : chatsData)
    .find((c) => (c.chatTitle || c.title).replace(/\s+/g, '-').toLowerCase() === title);
  const [md, setMd] = useState(() => globalThis.__TEXT__?.[item?.file] || '');

  useEffect(() => {
    window.scrollTo(0, 0);
    const ready = globalThis.__TEXT__?.[item?.file];
    if (ready) setMd(ready);
    else if (item?.file) fetch(item.file).then((r) => r.text()).then(setMd).catch(() => setMd(''));
  }, [item]);

  const heading = item ? item.title.split(/<br\s*\/?>|\n/i).join(' ') : '';

  return (
    <Shell>
      <Link to="/chats" className="site-back">← Writing</Link>
      {item ? (
        <article>
          <PageHead title={heading}>{item.description}</PageHead>
          <p className="site-meta">{item.date}</p>
          {item.image && <img className="site-figure" src={item.image} alt="" />}
          <div className="site-prose">
            <ReactMarkdown rehypePlugins={[rehypeRaw]} components={{ a: mdLink }}>{md}</ReactMarkdown>
          </div>
        </article>
      ) : (
        <PageHead title="Not found">There is nothing at this address.</PageHead>
      )}
    </Shell>
  );
}
