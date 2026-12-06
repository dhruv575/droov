import React from 'react';
import Shell, { PageHead } from '../Components/Site/Shell';

export default function NewsletterPage() {
  return (
    <Shell>
      <PageHead title="Newsletter">Get the quarterly updates by email.</PageHead>
      <iframe src="https://forms.gle/pEcKx5htVBfrv2UQ8" title="Newsletter signup" style={{ width: '100%', height: 900, border: 0 }}>Loading…</iframe>
    </Shell>
  );
}
