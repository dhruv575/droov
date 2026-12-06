import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import Shell, { PageHead } from '../Components/Site/Shell';

export default function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <Shell>
      <PageHead title="Nothing here">There's no page at {pathname}.</PageHead>
      <p className="site-prose">Try the <Link to="/">homepage</Link>, <Link to="/projects">projects</Link> or <Link to="/chats">writing</Link>.</p>
    </Shell>
  );
}
