import React, { useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import Shell, { PageHead } from '../Components/Site/Shell';

const mdLink = ({ node, children, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer">{children}</a>;
const dedent = (s) => s.replace(/^ {2}/gm, '');

export default function ResumePage() {
  useEffect(() => { window.scrollTo(0, 0); }, []);

  const educationContent = `Dhruv will be graduating from the **University of Pennsylvania** in May 2027 with a Bachelor of Science in Engineering in **Artificial Intelligence**. He has a 3.96 GPA, and his coursework runs through Data Structures and Algorithms, Big Data Analytics, Linear Algebra for ML & AI, and Optimization.`;

  const workExperienceContent = `His current work is at **a16z** on **[Cosign](https://cosign.co/)**, a professional reputation network, where he is the core engineer on the three-person team that built and launched it. Within three months it had **50,000+ signups** and **250,000+ weekly page visits**. He builds across the web product and iOS client: profiles and endorsements, company pages, feeds, messaging, and job search over **800,000+ open roles** that has driven **24,000+ apply clicks**.

  That work also includes **Ask Cosign**, an AI network search agent answering **4,500+ questions a month**, **MCP and developer API integrations**, private memory for agents, interactive ecosystem dashboards with shareable charts, and product launch videos.

  He spent the summer of 2026 at **Jane Street** in New York as a **Strategy and Product** Intern, where he built the **Generalized Metric Alert System**, which detects spikes in financial metrics, attributes them to specific trading strategies, and alerts the relevant team members.

  In the month before Jane Street, he built out all of the technology behind **[MTS](https://www.mts.now/)**, a livestreamed news and talk show. That included coming up with the **[Drops](https://drops.mts.now/)** paradigm — one-off, high-craft interactive briefings, each made for a specific audience — which led directly to sponsorships from **NVIDIA** and **Lovable**.

  Before that he was at **[Polymarket](https://news.polymarket.com/)** on **growth engineering**, from November 2025 to April 2026. He led automation and design across their newsletters — including the daily insights newsletter that reaches **1,000,000+ readers** and drives **$1,000,000+ in daily deposits** — built the news aggregator behind their partner X accounts and newsletters, and wrote four research articles for Polymarket's Substack that pulled **100k+ views**.

  His sophomore summer was spent at **Morgan Stanley** in New York as a **Fixed Income Quant Intern** on the mortgage backed securities desk. He developed highly interpretable XGBoost models for predicting month-by-month mortgage prepayment and default on a loan level and wrote a script using the model to calculate cashflows for loan pools. This model is now in production for **billion+ in annual lending**. He loves talking about this project if you have any questions.

  Alongside all of it, he was a **Teaching Assistant** at the **University of Pennsylvania** from January 2025 to May 2026 — office hours and recitations for 120 students in ESE 2030, Linear Algebra for ML & AI, then helping students through LING 0500, Introduction to Formal Linguistics.
`;

  const leadershipContent = `His main commitment at Penn has been **[Hack4Impact](https://upenn.hack4impact.org/)**, where he is co-director. He manages ~40 student developers building software for 6 nonprofit organizations over the course of a year, and led the move from 3 projects a semester to 6 — including two he ran himself, for [Fulfill NJ](https://fulfillnj.org/) and [Baldwin School](https://www.baldwinschool.org/).

  He was also **Innovation Lab Manager** at the **Daily Pennsylvanian** from December 2023 to December 2024, and a **University Fellow** at **[Comma Capital](https://comma.vc/)**.
  `;

  const projectsContent = `**[Takeover](https://takeover.droov.info/)** (May to November 2026) — a model that ranks Russell 3000 companies by takeover likelihood from SEC filings. In backtests on 2020–2024 private equity buyouts it reached **0.79 AUC**, with its top decile acquired at **4.1x** the average rate.

  **[CONDITIONAL](https://forecast.conditional-markets.com/viz?code=XDMLWHH3J)** (January 2026) — infrastructure to decompose, research, and price the probability of events occurring.

  **[Uncertainty Labs](https://uncertainty-labs.com/brief?code=RLLP378D)** (January 2026) — a Rust implementation of the WALNUTS MCMC sampler that runs 200,000 draws of Neal's Funnel in **0.5s vs. 154s** for PyMC, used to forecast Polymarket prices from order book data.

  **[Musk-Altman Trial Evidence Explorer](https://evidence.mts.now/)** (May 2026) — an explorer and visualizer for the trial documents, plus live transcription of court hearings. It drove **3,000,000+ views on X**, and ChatGPT recommended it as the "official source for evidence on the OpenAI trial".

  Outside of code: 4x AIME qualifier, top 20% at the Chicago Trading Competition, and a standing interest in Arsenal, the Celtics, jewelry design, and cooking.
  `;


  const sections = [
    ['Education', educationContent],
    ['Work', workExperienceContent],
    ['On campus', leadershipContent],
    ['On my own', projectsContent],
  ];

  return (
    <Shell>
      <PageHead title="Resume">AI at Penn, now building Cosign at a16z.</PageHead>
      <a className="site-button" href="/ResumeDhruvGupta.pdf" target="_blank" rel="noreferrer">Download PDF</a>
      {sections.map(([title, md]) => (
        <section key={title} className="site-section">
          <h2>{title}</h2>
          <div className="site-prose"><ReactMarkdown components={{ a: mdLink }}>{dedent(md)}</ReactMarkdown></div>
        </section>
      ))}
    </Shell>
  );
}
