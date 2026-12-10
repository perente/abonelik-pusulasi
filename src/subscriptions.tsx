import { useState, type ReactNode } from 'react';
import { Bell, CalendarDays, ChevronRight, CircleCheck, ExternalLink, Search, SquarePen } from 'lucide-react';
import { billingPeriod, blank, changeSharedPayer, currencies, dateLabel, frequencies, fromAmount, money, paymentGroup, services, sharedCategory, type Currency, type FormMode, type Frequency, type Reminders, type Sharing, type Subscription } from './model';
import { Badge, Button, DateInput, Header, Identity, Logo, Select, SharedInfo, Toggle } from './ui';

import { cancellationGuide } from './cancellation';

export function AddScreen({ method, pick, back }: { method?: string; pick: (item: Subscription) => void; back: () => void }) {
  const [search, setSearch] = useState('');
  const visible = services.filter(name => name.toLowerCase().includes(search.trim().toLowerCase()));
  return <><Header title="Add Subscription" back={back} />
    <label className="search card"><Search size={22}/><input type="search" aria-label="Search services" placeholder="Search services" value={search} onChange={event => setSearch(event.target.value)} /></label>
    <h2 className="popular-title">Popular</h2>
    <div className="popular">{visible.map(name => <button key={name} className="card" onClick={() => pick(blank(name, method))}><Logo name={name} />{name}</button>)}</div>
    {!visible.length && <p className="muted" role="status">No matching services.</p>}
    <Button kind="outline" className="manual-entry" onClick={() => pick(blank('', method))}>Not listed? Enter manually <ChevronRight size={20} /></Button>
  </>;
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return <div className={'field ' + className}><span className="field-label">{label}</span><div className="field-value">{children}</div></div>;
}

export type SubscriptionDraft = {
  item: Subscription; amount: string; share: string; shareOpen: boolean; payerChosen: boolean; currencyOpen: boolean;
};

export function SubscriptionForm({ original, mode, defaults, methods, channels, draft, openReminders, remove, save, back }: {
  original: Subscription; mode: FormMode; defaults: Reminders; methods: readonly string[]; channels: readonly string[]; draft?: SubscriptionDraft;
  openReminders?: (draft: SubscriptionDraft) => void; remove?: () => void; save: (value: Subscription) => string | void; back: () => void;
}) {
  const [item, setItem] = useState(() => ({ ...(draft?.item ?? original), reminders: original.reminders }));
  const [amount, setAmount] = useState(draft?.amount ?? (original.amount || mode === 'edit' ? String(original.amount / 100) : ''));
  const [share, setShare] = useState(draft?.share ?? (mode === 'edit' && original.shared ? String(original.shared.share / 100) : ''));
  const [shareOpen, setShareOpen] = useState(draft?.shareOpen ?? (mode !== 'edit' && !!original.shared));
  const [payerChosen, setPayerChosen] = useState(draft?.payerChosen ?? !!original.shared);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(draft?.currencyOpen ?? false);
  const [error, setError] = useState('');
  const missing = mode === 'missing';
  const edit = mode === 'edit';
  const patch = (value: Partial<Subscription>) => { setError(''); setItem(current => ({ ...current, ...value })); };
  const shared = item.shared;
  const notSpecified = { value: '', label: 'Not specified' };
  const paidByOther = shared?.paidBy === 'other';
  const paymentLabel = paymentGroup(item);
  const paymentSelect = <Select label="Payment method" value={paymentLabel ?? ''}
    className={paymentLabel ? 'bare badge-select' + (edit || paidByOther ? ' show-chevron' : '') : 'bare'}
    displayValue={paymentLabel ? <Badge method={paymentLabel}/> : undefined}
    options={[paidByOther ? { value: sharedCategory, label: 'Shared' } : notSpecified, ...methods]}
    onChange={value => {
      const method = value && value !== sharedCategory ? value : null;
      patch({ method, shared: paidByOther && method ? changeSharedPayer(shared, 'me') : shared });
    }}/>;
  const changeAmount = (value: string) => { setError(''); setAmount(value); };
  const changeShare = (value: string) => { setError(''); setShare(value); };

  const timing = item.reminders?.renewalDays ?? defaults.renewalDays;
  const promptTitle = missing ? 'Not in my list' : edit ? 'Edit Subscription' : '';
  return <><Header title={promptTitle} back={back} />
    {missing
      ? <div className="section-intro missing-intro"><h2>Payment not in my list</h2><p>Enter the payment you found on your bank statement</p></div>
      : <div className="form-identity"><Identity item={item} large><small>Subscription Details</small></Identity></div>}
    <form noValidate className={edit ? "edit-form" : "subscription-form"} onSubmit={event => {
      event.preventDefault();
      const name = item.name.trim();
      if (!name) { setError('Enter a subscription name.'); return; }
      const cents = fromAmount(amount);
      if (!Number.isFinite(cents)) { setError('Enter a valid subscription amount.'); return; }
      let sharing: Sharing | undefined;
      if (shared) {
        setShareOpen(true);
        if (!Number.isInteger(shared.people) || shared.people < 2) {
          setError('Enter a whole number of at least two people.'); return;
        }
        const individual = fromAmount(share);
        if (!Number.isFinite(individual)) { setError('Enter a valid, non-negative share.'); return; }
        if (individual > cents) { setError('Your share cannot exceed the total subscription amount.'); return; }
        if (!payerChosen) { setError('Choose who pays for this subscription.'); return; }
        if (shared.paidBy === 'other' && !shared.payer.trim()) {
          setError('Enter the name of the person who pays for this subscription.'); return;
        }
        sharing = shared.paidBy === 'other'
          ? { ...shared, share: individual, payer: shared.payer.trim() }
          : { ...shared, share: individual };
      }
      const value = { ...item, name, amount: cents, shared: sharing,
        method: sharing?.paidBy === 'other' ? null : item.method,
        previousAmount: edit && cents !== original.amount ? original.amount : item.previousAmount };
      setError(save(value) || '');
    }}>
      <div className="card fields">
        <Field label="Subscription name"><label className="field-input"><input aria-label="Subscription name" maxLength={70} value={item.name} placeholder="Name" onChange={event => patch({ name: event.target.value })}/><SquarePen size={19}/></label></Field>
        <Field label={shared ? "Total amount" : "Amount"}><span className="amount-field"><button type="button" className="currency-symbol" aria-label="Change currency" onClick={() => setCurrencyOpen(!currencyOpen)}>{money(0, item.currency)[0]}</button><input aria-label="Amount" inputMode="decimal" style={{ width: Math.max(amount.length, 1) + "ch" }} value={amount} placeholder="0" onChange={event => changeAmount(event.target.value)} /><SquarePen size={19}/></span></Field>
        {currencyOpen && <Field label="Currency"><Select label="Currency" value={item.currency} options={currencies} onChange={value => patch({ currency: value as Currency })}/></Field>}
        <Field label="Billing"><Select className="bare" label="Billing frequency" value={item.billing} options={frequencies}
          displayValue={frequencies.some(frequency => frequency === item.billing) ? undefined : item.billing}
          onChange={value => patch({ billing: value as Frequency })}/></Field>
        <Field label="Next Payment"><DateInput label="Next payment date" value={item.next} unknown="I don’t know" onChange={next => patch({ next })}/>
        {item.next && <button type="button" className="icon-button clear-date" aria-label="Set next payment date as unknown" title="Set next payment date as unknown" onClick={() => patch({ next: '' })}>&#215;</button>}</Field>
        {!missing && <Field label="Free Trial / Promo ends"><DateInput label="Free trial / promo end date" value={item.trial} onChange={trial => patch({ trial })} icon="chevron"/></Field>}
        <Field label="Purchased via"><Select className="bare" label="Purchase channel" value={item.channel} options={[notSpecified, ...channels]} onChange={value => patch({ channel: value })}/></Field>
        <Field label="Paid with">{paymentSelect}</Field>
        <Field label={shared && edit ? 'Shared' : 'Shared?'}>
          {shared ? <button type="button" className="field-action" onClick={() => setShareOpen(!shareOpen)} aria-expanded={shareOpen}>
              {payerChosen && shared.people >= 2 ? <SharedInfo item={item}/> : 'Shared details'}<ChevronRight size={20}/>
            </button>
            : <>No <Toggle label="Shared subscription" checked={false} onChange={() => {
                patch({ shared: { people: 0, share: 0, paidBy: 'me' } });
                setShare(''); setPayerChosen(false); setShareOpen(true);
              }}/></>}
        </Field>
        {shared && shareOpen && <div className="form-subsection">
          <Field label="Shared subscription"><Toggle label="Shared subscription" checked onChange={() => { patch({ shared: undefined, method: shared.paidBy === 'other' ? null : item.method }); setShareOpen(false); }}/></Field>
          <Field label="People"><input className="short" aria-label="Number of people" type="number" min="2" value={shared.people || ''} onChange={event => patch({ shared: { ...shared, people: Number(event.target.value) } })}/></Field>
          <Field label="Your share"><input className="short" aria-label="Your share" inputMode="decimal" value={share} onChange={event => changeShare(event.target.value)}/></Field>
          <Field label="Paid by"><Select className="bare" label="Paid by" value={payerChosen ? shared.paidBy : ''} placeholder="Choose payer"
            options={[{ value: 'me', label: 'You' }, { value: 'other', label: 'Someone else' }]}
            onChange={value => {
              setPayerChosen(true);
              patch({ method: value === shared.paidBy ? item.method : null, shared: changeSharedPayer(shared, value as Sharing['paidBy']) });
            }}/></Field>
          {shared.paidBy === 'other' && <Field label="Payer name"><input className="short" aria-label="Payer name" value={shared.payer} onChange={event => patch({ shared: { ...shared, payer: event.target.value } })}/></Field>}
        </div>}
        <Field label="Reminder"><button type="button" className="field-action"
          aria-expanded={openReminders ? undefined : reminderOpen}
          onClick={() => openReminders ? openReminders({ item, amount, share, shareOpen, payerChosen, currencyOpen }) : setReminderOpen(!reminderOpen)}>
          {timing} {timing === 1 ? 'day' : 'days'} before <ChevronRight size={20}/>
        </button></Field>
        {reminderOpen && <Field label="Before renewal"><Select label="Reminder timing" value={String(timing)} options={timingOptions} onChange={days => patch({ reminders: { ...defaults, ...item.reminders, renewal: true, renewalDays: Number(days) } })}/></Field>}
      </div>
      {error && <p className="danger form-error" role="alert">{error}</p>}
      <Button type="submit" className={edit ? 'edit-save' : missing ? 'missing-save' : 'form-save'}>{missing ? 'Turn into subscription' : edit ? 'Save changes' : 'Save subscription'}</Button>
    </form>
    {remove && <button type="button" className="delete-subscription" onClick={remove}>Delete subscription</button>}
  </>;
}

export const timingOptions = [1, 2, 3, 5, 7, 14].map(days => ({ value: String(days), label: days + (days === 1 ? ' day before' : ' days before') }));

export function Details({ item, edit, cancel, defaults, back }: {
  item: Subscription; edit: () => void; cancel: () => void; defaults: Reminders; back: () => void;
}) {
  const timing = (item.reminders ?? defaults).renewalDays;
  return <><Header back={back} action={<button className="link action-top" onClick={edit}>Edit <SquarePen size={20}/></button>} />
    <div className="detail-identity"><Identity item={item} large><small>Subscription Details</small></Identity></div>
    <div className="card fields details">
      <Field label="Subscription name"><strong>{item.name}</strong></Field>
      <Field label="Amount"><span><strong>{money(item.amount, item.currency)} / {billingPeriod[item.billing]}</strong>{item.previousAmount !== undefined && <small className="tiny">Was {money(item.previousAmount, item.currency)}</small>}</span></Field>
      <Field label="Next Payment">{item.next ? <strong>{dateLabel(item.next)}</strong> : <button className="link" onClick={edit}>Add Date <CalendarDays size={16}/></button>}</Field>
      <Field label="Purchased via">{item.channel ? <strong>{item.channel}</strong> : <span className="muted">Not specified</span>}</Field>
      <Field label="Paid with"><Badge method={paymentGroup(item)} emptyLabel={item.shared ? 'Not specified' : undefined}/></Field>
      <Field label="Shared"><SharedInfo item={item}/></Field>
      <Field label="Reminder">{item.notify ? timing + (timing === 1 ? ' day before' : ' days before') : 'Notifications off'}</Field>
    </div>
    <Button kind="outline" className="detail-action" onClick={cancel}>How to cancel <ChevronRight size={20}/></Button>
  </>;
}

export function Cancellation({ item, back, remind, update }: { item: Subscription; back: () => void; remind: () => void; update: (value: Subscription) => void }) {
  const guide = cancellationGuide(item);
  const cancelledLabel = guide.ownerNotice ? 'Cancellation confirmed by account owner'
    : guide.where === 'youtube.com (website)' ? 'I cancelled it on YouTube' : 'I cancelled this subscription';
  return <><Header title="How to Cancel" back={back}/>
    <div className="cancel-identity"><Identity item={item} large/></div>
    {guide.ownerNotice && <div className="note cancel-notice"><strong>Shared subscription</strong><p>{guide.ownerNotice}</p></div>}
    <div className="card fields guidance"><Field label="Where"><strong>{guide.where}</strong></Field></div>
    <ol className="card guidance steps">{guide.steps.map(step => <li key={step}>{step}</li>)}</ol>
    <div className="card fields guidance"><div className="cancel-fee"><span>Cancellation fee<small>Check your plan terms</small></span><strong>Check plan</strong></div></div>
    {guide.action && <a className="button primary cancel-open" href={guide.action.url} target="_blank" rel="noreferrer">{guide.action.label} <ExternalLink size={20}/></a>}
    {guide.support && <a className="link support" href={guide.support} target="_blank" rel="noreferrer">Can’t cancel? Contact support</a>}
    <div className="cancel-track"><strong>TRACK IN THE APP</strong><p>{guide.ownerNotice ? 'Confirm the cancellation with the account owner.' : 'Follow the steps above to cancel.'} We only help you track the status.</p></div>
    <div className="card fields cancel-tracking">
      <button className="field-action full" onClick={remind}><Bell size={20}/>Remind me to cancel <ChevronRight size={20}/></button>
      <div className="field"><CircleCheck size={20}/><span>{cancelledLabel}</span><span className="push">{item.cancelled ? 'Yes' : 'No'}</span><Toggle label={cancelledLabel} checked={item.cancelled} onChange={cancelled => update({ ...item, cancelled })}/></div>
    </div>
  </>;
}
