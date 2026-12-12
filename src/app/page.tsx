import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  Bot,
  CheckCircle2,
  ChevronRight,
  Compass,
  Globe2,
  Layers3,
  Lightbulb,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  WandSparkles,
} from "lucide-react";

const modules = [
  { icon: Compass, title: "Visibility audit", description: "Understand how discoverable your business is across the web.", tag: "Start here" },
  { icon: WandSparkles, title: "AI brand studio", description: "Build clear positioning, descriptions and search-friendly messaging.", tag: "AI assisted" },
  { icon: Search, title: "SEO optimiser", description: "Improve keywords, page titles, descriptions and content structure.", tag: "Optimisation" },
  { icon: Store, title: "Google visibility", description: "Prepare and improve your Google Business Profile with your approval.", tag: "Optional connection" },
  { icon: Layers3, title: "Content studio", description: "Create practical social posts, bios and promotional content.", tag: "Create" },
  { icon: BarChart3, title: "Performance insights", description: "Track measurable activity and connected-platform insights.", tag: "Measure" },
];

const steps = [
  ["01", "Tell us about your business", "Add your business details, services and the customers you want to reach."],
  ["02", "See your visibility gaps", "Get an evidence-based review and a prioritised action plan."],
  ["03", "Approve improvements", "Review recommendations and choose what should be updated or published."],
];

export default function Home() {
  return (
    <main className="site-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Ekhaya Elevate home">
          <span className="brand-mark" aria-hidden="true"><BarChart3 size={20} strokeWidth={2.4} /></span>
          <span>ekhaya<span className="brand-light">elevate</span></span>
        </Link>
        <nav className="nav-links" aria-label="Main navigation">
          <a href="#platform">Platform</a>
          <a href="#how-it-works">How it works</a>
          <a href="#pricing">Pricing</a>
        </nav>
        <a className="button button-dark button-small" href="#get-started">Get started <ArrowUpRight size={15} /></a>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> THE BUSINESS VISIBILITY PLATFORM</div>
          <h1>Make your brand <span>impossible to ignore.</span></h1>
          <p className="hero-intro">Your business deserves to be found. Ekhaya Elevate brings your online presence, brand messaging and practical marketing actions into one focused workspace.</p>
          <div className="hero-actions">
            <a className="button button-primary" href="#get-started">Start your free 14-day trial <ChevronRight size={17} /></a>
            <a className="text-link" href="#platform">Explore the platform <ArrowUpRight size={15} /></a>
          </div>
          <div className="hero-proof"><ShieldCheck size={17} /> No payment details to start your trial</div>
        </div>
        <div className="hero-visual" aria-label="Ekhaya Elevate platform preview">
          <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
          <div className="preview-card">
            <div className="preview-top"><div><span className="preview-kicker">YOUR VISIBILITY SNAPSHOT</span><h3>Business overview</h3></div><span className="preview-icon"><Globe2 size={18} /></span></div>
            <div className="score-row"><div className="score-ring"><div><strong>--</strong><small>not audited</small></div></div><div className="score-copy"><strong>Your next growth move starts here.</strong><span>Complete your business profile to generate your first visibility audit.</span></div></div>
            <div className="preview-divider" />
            <div className="preview-metrics"><div><span>Profile strength</span><strong>Awaiting setup</strong></div><div><span>Action plan</span><strong>Ready to build</strong></div></div>
            <div className="preview-footer"><span><span className="live-dot" /> Your workspace is ready</span><ArrowUpRight size={16} /></div>
          </div>
          <div className="floating-note note-one"><span className="note-icon"><Lightbulb size={16} /></span><span><strong>Clear next steps</strong><small>Know what to improve first</small></span></div>
          <div className="floating-note note-two"><span className="note-icon note-purple"><Bot size={16} /></span><span><strong>AI, with your approval</strong><small>You stay in control</small></span></div>
        </div>
      </section>

      <section className="trust-strip">
        <span>BUILT FOR REAL BUSINESSES</span><i /> <span>WITH OR WITHOUT A WEBSITE</span><i /> <span>GOOGLE PROFILE OPTIONAL</span><i /> <span>YOU APPROVE WHAT GOES LIVE</span>
      </section>

      <section className="section platform-section" id="platform">
        <div className="section-heading">
          <div><div className="eyebrow">ONE WORKSPACE. PRACTICAL GROWTH.</div><h2>Everything working together<br /><span>to grow your visibility.</span></h2></div>
          <p>Not another directory to maintain. A practical toolkit that helps you improve the digital presence you already have — or build the foundations from scratch.</p>
        </div>
        <div className="module-grid">
          {modules.map((module) => {
            const Icon = module.icon;
            return <article className="module-card" key={module.title}><div className="module-icon"><Icon size={20} /></div><span className="module-tag">{module.tag}</span><h3>{module.title}</h3><p>{module.description}</p><span className="module-arrow"><ArrowUpRight size={17} /></span></article>;
          })}
        </div>
      </section>

      <section className="section process-section" id="how-it-works">
        <div className="process-intro"><div className="eyebrow">SIMPLE BY DESIGN</div><h2>From overlooked<br />to <span>easier to find.</span></h2><p>Start with what you have. Elevate helps you make the next best move without needing a marketing department.</p></div>
        <div className="steps-list">{steps.map(([number, title, description]) => <div className="step" key={number}><span className="step-number">{number}</span><div><h3>{title}</h3><p>{description}</p></div><CheckCircle2 size={20} /></div>)}</div>
      </section>

      <section className="pricing-band" id="pricing">
        <div><div className="eyebrow eyebrow-light">STRAIGHTFORWARD PRICING</div><h2>Start free. Grow with clarity.</h2><p>Explore your visibility for 14 days before deciding to activate your workspace.</p></div>
        <div className="price-card"><span>AFTER YOUR FREE TRIAL</span><div><strong>R199</strong><small>once-off activation</small></div><div><strong>R99</strong><small>per month · billed on the 1st</small></div><small className="price-footnote">5-day payment grace period. No payment details required to begin the trial.</small></div>
      </section>

      <section className="closing-cta" id="get-started"><div className="closing-icon"><Sparkles size={22} /></div><div><div className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</div><h2>Give your business the visibility it deserves.</h2><p>Build a stronger digital presence, one clear action at a time.</p></div><a className="button button-dark" href="mailto:hello@ekhayatech.co.za?subject=Ekhaya%20Elevate%20early%20access">Request early access <ArrowUpRight size={16} /></a></section>

      <footer className="footer"><Link className="brand footer-brand" href="/"><span className="brand-mark" aria-hidden="true"><BarChart3 size={17} strokeWidth={2.4} /></span><span>ekhaya<span className="brand-light">elevate</span></span></Link><span>Part of Ekhaya Technologies</span><span>© {new Date().getFullYear()} Ekhaya Technologies</span></footer>
    </main>
  );
}
