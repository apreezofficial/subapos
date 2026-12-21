import Link from "next/link";

/** The 404 page: a sleepy pot on top of the zero, and a line that wakes up word by word. */
export default function NotFound() {
  const line = "The link may be broken, or the page has moved. Let's not wake it.".split(" ");
  return (
    <main className="nf flex min-h-dvh flex-col items-center justify-center bg-cream px-6 py-12 text-center text-ink">
      <div className="flex flex-col items-center">
        <svg viewBox="0 0 200 120" aria-hidden="true" className="nf-pot -mb-6 w-40 sm:-mb-9 sm:w-52">
          <g fill="none" stroke="#0b130f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M52 56c0-10 8-18 18-18h60c10 0 18 8 18 18v28c0 18-14 30-32 30H84c-18 0-32-12-32-30z" fill="#fff" />
            <path d="M40 60h20M140 60h20" />
            <path d="M78 36c-2-9 4-12 6-18M100 34c-2-9 4-12 6-18" className="nf-steam" />
            <path d="M82 74c4 4 10 4 14 0M110 74c4 4 10 4 14 0" />
            <path d="M99 86c2 2 4 2 6 0" />
          </g>
          <text x="150" y="24" fontSize="14" fontWeight="800" fill="#0b130f" className="nf-z">z</text>
          <text x="162" y="12" fontSize="10" fontWeight="800" fill="#0b130f" className="nf-z nf-z2">z</text>
        </svg>
        <h1 className="select-none text-[8.5rem] font-semibold leading-none tracking-tighter sm:text-[13rem]" aria-label="404">404</h1>
      </div>
      <h2 className="mt-6 text-2xl font-semibold tracking-tight sm:text-4xl">This page is fast asleep</h2>
      <p className="mt-3 max-w-md text-base font-medium text-ink/75" aria-label={line.join(" ")}>
        {line.map((w, i) => <span key={i} aria-hidden="true" className="nf-word mr-[0.28em]" style={{ animationDelay: `${0.5 + i * 0.07}s` }}>{w}</span>)}
      </p>
      <Link href="/" className="mt-8 inline-flex h-12 items-center rounded-md bg-forest px-6 text-sm font-medium text-white transition-colors hover:bg-forest-deep">Take me home</Link>
      <style>{`
        @keyframes nf-in { from { opacity: 0; transform: translateY(0.6em); filter: blur(4px); } }
        @keyframes nf-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
        @keyframes nf-steam { 0%, 100% { opacity: .25; transform: translateY(2px); } 50% { opacity: 1; transform: translateY(-3px); } }
        @keyframes nf-zz { 0% { opacity: 0; transform: translate(0, 6px); } 40% { opacity: 1; } 100% { opacity: 0; transform: translate(6px, -10px); } }
        @media (prefers-reduced-motion: no-preference) {
          .nf-word { display: inline-block; animation: nf-in .7s cubic-bezier(.16,1,.3,1) both; }
          .nf-pot { animation: nf-float 4.5s ease-in-out infinite; }
          .nf-steam { animation: nf-steam 3s ease-in-out infinite; }
          .nf-z { animation: nf-zz 3.2s ease-in-out infinite; }
          .nf-z2 { animation-delay: 1.1s; }
        }
      `}</style>
    </main>
  );
}
