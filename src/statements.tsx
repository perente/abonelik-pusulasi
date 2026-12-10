import { useRef, useState } from 'react';
import { ArrowLeftRight, ArrowRight, BookOpen, Check, ChevronRight, Circle, CircleCheck, CloudUpload, File, Plus, SquarePen, Upload } from 'lucide-react';
import { fromAmount, money, months, sampleEntries, sampleName, statementMatch, type StatementEntry, type StatementRecord, type Subscription } from './model';
import { Button, Header, Identity, Progress, Select } from './ui';

export type ComparisonMethod = 'manual' | 'automatic';
export type StatementSelection = { method: string; month: string; comparison: ComparisonMethod | '' };
export type StatementContext = { method: string; month: string };

export function StatementSetup({ selection, methods, change, back, proceed, locked, checked }: {
  selection: StatementSelection; methods: readonly string[]; change: (value: StatementSelection) => void; back: () => void; proceed: (context: StatementContext, choice: ComparisonMethod) => void;
  locked: boolean; checked: boolean;
}) {
  const patch = (value: Partial<StatementSelection>) => change({ ...selection, ...value });
  const valid = selection.method && selection.month && selection.comparison;
  return <><Header title="Statements" back={back}/>
    <h2 className="statement-title">Statement check</h2>
    <div className="stack setup-stack">
      <section className="card setup-card"><h3><span>1</span>Select payment method</h3>
        {locked ? <div className="preselected">{selection.method}</div> : <Select label="Select payment method" value={selection.method} options={methods} placeholder="Choose a payment method" onChange={value => patch({ method: value })}/>}
      </section>
      <section className="card setup-card"><h3><span>2</span>Select month</h3>
        <div className={selection.month ? 'month-selected' : ''}><Select label="Select month" value={selection.month} options={months} placeholder="Choose a month" onChange={month => patch({ month })}/>
        {selection.month && <small>{checked ? 'Checked' : 'Not checked yet'}</small>}</div>
      </section>
      <section className="card setup-card"><h3><span>3</span>Select comparison method</h3>
        <div role="radiogroup" aria-label="Select comparison method" className="comparison-methods">
          {([
            ['manual', 'Manual', 'Open your statement and check each payment yourself', BookOpen],
            ['automatic', 'Automatic', 'Upload a statement to compare it with your subscriptions', Upload],
          ] as const).map(([value, label, note, Icon]) => <label className="card comparison-option" key={value}>
            <span className="logo"><Icon size={27}/></span><span><strong>{label}</strong><small>{note}</small></span>
            <input type="radio" name="comparison" value={value} checked={selection.comparison === value} onChange={() => patch({ comparison: value })}/>
            {selection.comparison === value ? <CircleCheck size={20} className="radio-icon selected"/> : <Circle size={20} className="radio-icon"/>}
          </label>)}
        </div>
      </section>
    </div>
    <Button className="statement-continue" disabled={!valid} onClick={() => {
      if (selection.method && selection.month && selection.comparison) proceed({ method: selection.method, month: selection.month }, selection.comparison);
    }}>Continue <ArrowRight size={22}/></Button>
  </>;
}

function SwitchManual({ onClick }: { onClick: () => void }) {
  return <Button kind="soft" className="switch-manual" onClick={onClick}><ArrowLeftRight size={24}/>Switch to manual comparison</Button>;
}

function contextTitle(context: StatementContext) { return context.method + ' · ' + context.month; }

function AmountEditor({ initial, label, subscription, onSave, cancel }: {
  initial: number | null; label: string; subscription: Subscription; onSave: (value: number) => void; cancel?: () => void;
}) {
  const [value, setValue] = useState(initial === null ? '' : String(initial / 100));
  const [error, setError] = useState('');
  return <form className={'amount-editor' + (cancel ? ' editor-bordered' : '')} onSubmit={event => {
    event.preventDefault();
    const amount = fromAmount(value);
    if (!Number.isFinite(amount)) setError('Enter a valid amount.');
    else if (subscription.shared && amount < subscription.shared.share) setError('The total cannot be below your recorded share.');
    else onSave(amount);
  }}>
    <label><span>{label}</span><span className="editor-input">{money(0, subscription.currency)[0]}<input autoFocus aria-label={label + ' for ' + subscription.name} inputMode="decimal" value={value} onChange={event => { setValue(event.target.value); setError(''); }} /><SquarePen size={20}/></span></label>
    {error && <small role="alert" className="danger">{error}</small>}
    <div className="editor-actions"><Button type="submit">Save amount</Button>{cancel && <Button kind="soft" onClick={cancel}>Cancel</Button>}</div>
  </form>;
}

export function ManualComparison({ context, items, records, back, save, missing }: {
  context: StatementContext; items: Subscription[]; records: Record<string, StatementRecord>; back: () => void;
  save: (item: Subscription, amount: number, different: boolean) => void; missing: () => void;
}) {
  const [expanded, setExpanded] = useState<string>();
  const checked = items.filter(item => !!records[item.id]).length;
  return <><Header back={back} title={contextTitle(context)}/>
    <h2 className="comparison-title">Check payments manually</h2>
    <div className="note compact manual-note">Open your bank statement and check each payment.<div><strong>Matches:</strong> Same amount.<br/><strong>Different:</strong> Enter the paid amount.</div></div>
    <div className="stack">
      {items.map(item => {
        const record = records[item.id];
        const editing = expanded === item.id;
        const expected = item.amount;
        return <article className="card compare-card" key={item.id}>
          <Identity item={item}><small>Expected {money(expected, item.currency)}</small></Identity>
          <div className="compare-actions">
            <Button kind="outline" className={'matches ' + (record && !record.different ? 'marked' : '')} aria-label={item.name + ' Matches'} aria-pressed={!!record && !record.different} onClick={() => { save(item, expected, false); setExpanded(undefined); }}><Check size={20}/>Matches</Button>
            <Button kind="outline" className={editing || record?.different ? 'different active' : 'different'} aria-label={item.name + ' Different'} aria-expanded={editing} onClick={() => setExpanded(editing ? undefined : item.id)}>Different</Button>
          </div>
          {editing && <AmountEditor key={item.id} initial={record?.amount ?? null} label="Amount on statement" subscription={item} onSave={amount => { save(item, amount, true); setExpanded(undefined); }}/>}
        </article>;
      })}
    </div>
    {!items.length && <p className="muted empty">No expected payments for this method.</p>}
    <Progress done={checked} total={items.length} unit="checked" boxed/>
    <Button kind="outline" className="manual-missing" onClick={missing}><Plus size={22}/>Payment not in my list</Button>
  </>;
}

export function StatementUpload({ context, back, manual, results }: { context: StatementContext; back: () => void; manual: () => void; results: () => void }) {
  const [file, setFile] = useState<File>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const demoUrl = import.meta.env.BASE_URL + sampleName;
  const supportedContext = context.method === 'Card A' && context.month === 'November';
  const eligible = supportedContext && file?.name.toLowerCase().endsWith('.pdf') && (!file.type || file.type === 'application/pdf') && file.size > 0 && file.size <= 5_000_000;
  const choose = (value?: File) => {
    setFile(value);
    setError(value && (!value.name.toLowerCase().endsWith('.pdf') || (value.type && value.type !== 'application/pdf') || !value.size || value.size > 5_000_000) ? 'Choose a valid PDF up to 5 MB.' : '');
  };
  async function sampleBytes() {
    const response = await fetch(demoUrl);
    if (!response.ok) throw new Error('Sample unavailable');
    return response.arrayBuffer();
  }
  return <><Header title={contextTitle(context)} back={back}/>
    <div className="section-intro upload-intro"><h2>Automatic Comparison</h2><p>Upload a statement to compare with your saved subscriptions.</p></div>
    <div className="upload-area" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (!busy) choose(event.dataTransfer.files[0]); }}>
      <input ref={input} type="file" accept=".pdf,application/pdf" aria-label="Upload PDF file" className="sr-only" tabIndex={-1} onChange={event => choose(event.target.files?.[0])}/>
      <button className="link upload-trigger" onClick={() => input.current?.click()} disabled={busy}><CloudUpload size={45} strokeWidth={1.3}/>Upload PDF file</button>
      {file && <div className="upload-file"><File size={23}/><span>{file.name}</span>{eligible && <CircleCheck size={21} className="positive" aria-label="File selected"/>}</div>}
    </div>
    <Button className="process" disabled={!eligible || busy} onClick={async () => {
      if (!file || !eligible || busy) return;
      setBusy(true);
      setError('');
      try {
        const [uploaded, sample] = await Promise.all([file.arrayBuffer(), sampleBytes()]);
        const a = new Uint8Array(uploaded), b = new Uint8Array(sample);
        if (a.length === b.length && a.every((byte, index) => byte === b[index])) results();
        else setError('Automatic comparison supports only the bundled demo statement. Check this file manually.');
      } catch { setError('This statement could not be processed. Try manual comparison.'); }
      finally { setBusy(false); }
    }}>{busy ? 'Processing…' : 'Save & process'}</Button>
    <p className="helper">Compares only with the subscriptions saved in your app.</p>
    <p className="helper demo-note">{supportedContext ? <>Demo only · Card A, November. <button className="link" disabled={busy} onClick={async () => {
      setBusy(true);
      try { choose(new globalThis.File([await sampleBytes()], sampleName, { type: 'application/pdf' })); }
      catch { setError('The demo PDF is unavailable. Try manual comparison.'); }
      finally { setBusy(false); }
    }}>Use sample PDF</button></> : 'Automatic comparison is available only for the Card A November demo.'}</p>
    {error && <p className="form-error danger" role="alert">{error}</p>}
    <SwitchManual onClick={manual}/>
  </>;
}

export function AutomaticResults({ context, items, back, manual, add, save }: {
  context: StatementContext; items: Subscription[]; back: () => void; manual: () => void; add: (entry: StatementEntry) => void; save: (item: Subscription, amount: number) => void;
}) {
  const [expanded, setExpanded] = useState<string>();
  const [updated, setUpdated] = useState<Record<string, number>>({});
  return <><Header title={contextTitle(context)} back={back}/>
    <div className="section-intro results-intro"><h2>Comparison Results</h2><p>{sampleEntries.length} payments found on your statement</p></div>
    <div className="stack">{sampleEntries.map(entry => {
      const item = statementMatch(items, context.method, entry);
      const expected = item?.amount ?? 0;
      const matches = expected === entry.amount;
      const wasUpdated = item && updated[entry.id] === expected && matches;
      return <article className="card compare-card result-card" key={entry.id} data-updated={wasUpdated || undefined}>
        <Identity item={item ?? { name: entry.name, logo: '' }}>
          <small>{item ? 'Expected ' + money(expected, item.currency) + ' · ' : ''}Paid {money(entry.amount)}</small>
          <span className={'result-status ' + (item ? (matches || wasUpdated ? 'positive' : 'diff-status') : 'missing-status')}>
            {item && (matches || wasUpdated) ? <><Check size={17}/>{wasUpdated ? 'Amount Updated' : 'Matches'}</> : item ? 'Different' : 'Not in my list'}
          </span>
        </Identity>
        {!item && <div className="result-action"><Button kind="outline" onClick={() => add(entry)}><Plus size={19}/>Add as subscription<ChevronRight size={20}/></Button></div>}
        {item && !matches && !wasUpdated && <div className="result-action">{expanded === entry.id
          ? <AmountEditor key={entry.id} label="Amount on statement" initial={entry.amount} subscription={item} cancel={() => setExpanded(undefined)} onSave={amount => {
            save(item, amount); setUpdated({ ...updated, [entry.id]: amount }); setExpanded(undefined);
          }}/>
          : <Button kind="outline" onClick={() => setExpanded(entry.id)}><SquarePen size={18}/>Update amount<ChevronRight size={20}/></Button>}
        </div>}
      </article>;
    })}</div>
    <SwitchManual onClick={manual}/>
  </>;
}
