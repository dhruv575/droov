import React, { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import Shell, { PageHead } from '../Components/Site/Shell';
import updatesData from '../Data/updates.json';

export default function UpdatePage() {
  const { title } = useParams();
  const update = updatesData.find((u) => u.title.replace(/\s+/g, '-').toLowerCase() === title);
  const [html, setHtml] = useState('');
  const frame = useRef(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (update?.file) fetch(update.file).then((r) => r.text()).then(setHtml).catch(() => setHtml(''));
  }, [update]);

  // The update is a standalone HTML file; write it into a frame that grows to fit.
  useEffect(() => {
    if (!frame.current || !html) return;
    const doc = frame.current.contentDocument;
    doc.open(); doc.write(html); doc.close();
    const fit = () => { if (frame.current && doc.body) frame.current.style.height = `${doc.documentElement.scrollHeight}px`; };
    doc.querySelectorAll('img').forEach((img) => img.addEventListener('load', fit));
    const ro = new ResizeObserver(fit);
    if (doc.body) ro.observe(doc.body);
    fit();
    return () => ro.disconnect();
  }, [html]);

  return (
    <Shell>
      <Link to="/updates" className="site-back">← Updates</Link>
      {update ? (
        <>
          <PageHead title={update.title}>{update.date}</PageHead>
          <iframe ref={frame} title={update.title} scrolling="no" style={{ width: '100%', border: 0, display: 'block', minHeight: 400 }} />
        </>
      ) : (
        <PageHead title="Update not found">There is no update at this address.</PageHead>
      )}
    </Shell>
  );
}
