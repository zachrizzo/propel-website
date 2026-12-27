import Logo from "./Logo";

const marks = {
  Stripe: <svg viewBox="0 0 36 36"><rect width="36" height="36" rx="10" fill="#635bff"/><path fill="white" d="M16 13.5c0-1 1-1.4 2.3-1.4 1.8 0 4.1.6 6 1.6V8.2a15 15 0 0 0-6.1-1.1c-5 0-8.1 2.6-8.1 6.9 0 6.7 9.3 5.7 9.3 8.6 0 1-1 1.5-2.4 1.5-2 0-4.6-.9-6.7-2v5.6a16 16 0 0 0 6.7 1.4c5.2 0 8.4-2.6 8.4-7 0-7.2-9.4-5.9-9.4-8.6Z"/></svg>,
  Linear: <svg viewBox="0 0 36 36"><rect width="36" height="36" rx="10" fill="#171923"/><circle cx="18" cy="18" r="11" fill="white"/><path d="M7 12l17 17M6 17l13 13M10 9l17 17" stroke="#171923" strokeWidth="1.8"/></svg>,
  Figma: <svg viewBox="0 0 36 36"><rect width="36" height="36" rx="10" fill="#202123"/><path fill="#f24e1e" d="M18 6h-4a4 4 0 0 0 0 8h4Z"/><path fill="#ff7262" d="M18 6h4a4 4 0 0 1 0 8h-4Z"/><path fill="#a259ff" d="M18 14h-4a4 4 0 0 0 0 8h4Z"/><circle cx="22" cy="18" r="4" fill="#1abcfe"/><path fill="#0acf83" d="M18 22h-4a4 4 0 1 0 4 4Z"/></svg>,
};

function Job({ company, title, active = false }: { company: keyof typeof marks; title: string; active?: boolean }) {
  return (
    <div className="demo-job">
      <span className="job-icon" aria-hidden>{marks[company]}</span>
      <div className="flex-1"><strong>{title}</strong><span>{company}</span></div>
      {active ? <span className="status moving"><i/>Applying</span> :
        <span className="status success"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="m3 8 3 3 7-7"/></svg>Sent</span>}
    </div>
  );
}

export default function HeroFlow() {
  return (
    <figure aria-label="Example of the Propel side panel during a job search" className="demo-wrap">
      <div className="demo-panel">
        <div className="mb-5 flex items-center justify-between">
          <Logo size={32} /><span className="avatar">JD</span>
        </div>
        <div className="demo-label">Applying now <span>1</span></div>
        <div className="portal-card">
          <Job title="Product Designer" company="Stripe" active/>
          <div className="px-4 pb-4">
            <div className="demo-progress"><i /></div>
            <div className="flex items-center gap-2 text-[13px] text-mist">
              <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="#2386e7" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d="M4 2h8l4 4v12H4zM11 2v5h5M7 10h6M7 13h4"/></svg>
              Attaching resume…
            </div>
          </div>
        </div>
        <div className="demo-label mt-5">History</div>
        <div className="portal-card divide-y divide-ink-600">
          <Job title="Senior Product Designer" company="Figma"/>
          <Job title="Design Engineer" company="Linear"/>
        </div>
      </div>
      <figcaption className="absolute inset-x-0 -bottom-7 text-center text-xs font-medium text-mist">New side panel preview · Example jobs</figcaption>
      <img className="paper-plane" src="/flight.svg" width="344" height="106" alt=""/>
    </figure>
  );
}
