const Split = ({ text, cls, base }: { text: string; cls: string; base: number }) =>
  <span className={'word ' + cls} aria-hidden>{[...text].map((c, i) => <i key={i} style={{ ['--i' as string]: base + i }}>{c}</i>)}</span>;

export default function Banner({ entered }: { entered: boolean }) {
  return (
    <header className={'hero' + (entered ? ' on' : '')}>
      <span className="kicker">STP · 2026</span>
      <h1 aria-label="Secret Santa"><Split text="Secret" cls="tan" base={0} /> <Split text="Santa" cls="cream" base={6} /></h1>
      <span className="tag">Bu il möcüzəni sən yarat</span>
    </header>
  );
}
