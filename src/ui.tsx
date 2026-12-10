import { useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode, type RefObject } from 'react';
import { CalendarClock, Check, ChevronDown, ChevronRight, CreditCard, Globe, ListChecks, ReceiptText, Smartphone, UsersRound, type LucideIcon } from 'lucide-react';
import { billingPeriod, count, dateLabel, methodLabel, money, paymentGroup, payerLabel, type Subscription } from './model';

const logos: Record<string, string> = {
  'Disney+': '/figma/9c261.svg', Exxen: '/figma/de845.svg', YouTube: '/figma/63c58.png',
  Netflix: '/logos/netflix.png', Spotify: '/logos/spotify.png', iCloud: '/logos/icloud.png',
  Papara: '/logos/papara.png', 'App Store': '/logos/app-store.png', 'Google Play': '/logos/google-play.png',
};

export function ScrollIndicator({ scroller }: { scroller: RefObject<HTMLElement | null> }) {
  const [thumb, setThumb] = useState<{ top: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const viewport = scroller.current;
    if (!viewport) return;
    const measure = () => {
      const { clientHeight, scrollHeight, scrollTop } = viewport;
      const overflow = scrollHeight - clientHeight;
      if (clientHeight === 0 || overflow <= 1) {
        setThumb(null);
        return;
      }
      const height = Math.max(0.06, clientHeight / scrollHeight) * 100;
      const progress = Math.min(1, Math.max(0, scrollTop / overflow));
      setThumb({ height, top: progress * (100 - height) });
    };
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(viewport);
    if (viewport.firstElementChild) resizeObserver.observe(viewport.firstElementChild);
    viewport.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => {
      viewport.removeEventListener('scroll', measure);
      resizeObserver.disconnect();
    };
  }, [scroller]);

  return thumb && <div className="scroll-indicator" aria-hidden="true">
    <span style={{ top: thumb.top + '%', height: thumb.height + '%' }} />
  </div>;
}

export function Asset({ file }: { file: string }) {
  return <img className="figma-icon" src={import.meta.env.BASE_URL + 'figma/' + file} alt="" />;
}

export function Logo({ name, large = false, icon }: { name: string; large?: boolean; icon?: LucideIcon }) {
  const defaultIcons: Record<string, LucideIcon> = { 'Card A': CreditCard, 'Shared Subscriptions': UsersRound, Website: Globe, 'Phone Bill': Smartphone };
  const Icon = icon ?? (Object.hasOwn(defaultIcons, name) ? defaultIcons[name] : ReceiptText);
  const logo = !icon && Object.hasOwn(logos, name) ? logos[name] : undefined;
  return <span aria-hidden="true" className={'logo' + (large ? ' logo-large' : '')}>
    {logo ? <img src={import.meta.env.BASE_URL + logo.slice(1)} alt="" /> : <Icon size={32} strokeWidth={1.5} />}
  </span>;
}

export function Header({ title, back, action, home = false }: { title?: string; back?: () => void; action?: ReactNode; home?: boolean }) {
  return <header className={'page-header' + (home ? ' home-header' : '')}>
    {home ? <h1>{title}</h1> : back ? <button type="button" className="icon-button back" aria-label="Back" onClick={back}><Asset file="9ce86.svg" /></button> : <span />}
    {action ?? (!home && <h1>{title}</h1>)}
  </header>;
}

export function Button({ children, kind = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'outline' | 'soft' | 'text' }) {
  return <button type="button" {...props} className={`button ${kind} ${className}`}>{children}</button>;
}

const methodBadgeStyles: Record<string, string> = { 'Card A': 'card', Papara: 'papara', 'App Store': 'store', 'Shared Subscriptions': 'shared' };

export function Badge({ method, emptyLabel }: { method: string | null; emptyLabel?: string }) {
  const style = method ? (Object.hasOwn(methodBadgeStyles, method) ? methodBadgeStyles[method] : 'store') : 'unset';
  return <span className={'badge method-' + style}>{method === null && emptyLabel ? emptyLabel : methodLabel(method)}</span>;
}

export function Banner({ children }: { children: ReactNode }) {
  return <div role="status" className="banner"><Check size={24}/>{children}</div>;
}

export function Identity({ item, children, large, icon }: { item: Pick<Subscription, 'name' | 'logo'>; children?: ReactNode; large?: boolean; icon?: LucideIcon }) {
  return <div className="identity"><Logo name={item.logo} large={large} icon={icon} /><div className="identity-text"><strong>{item.name || 'Subscription Details'}</strong>{children}</div></div>;
}

export function SubscriptionCard({ item, open, addDate, compact = false, showShares = false }: {
  item: Subscription; open: () => void; addDate: () => void; compact?: boolean; showShares?: boolean;
}) {
  return <article className="card sub-card">
    <button className="row-button" onClick={open}>
      <Identity item={item}>
        {!compact && !item.next && <small className="danger">Missing Payment Date</small>}
        {!compact && item.cancelled && <small className="danger">Cancelled</small>}
        {!compact && !item.cancelled && item.cancelDays !== undefined && <><small className="warning">Cancellation Planned</small><small className="tiny">Reminder: {item.cancelDays} {item.cancelDays === 1 ? 'day' : 'days'} before renewal</small></>}
        <SharedPaymentInfo item={item} showPayer={showShares}/>
        <span className="subscription-badges">
          <Badge method={paymentGroup(item)} emptyLabel={item.shared ? 'Not specified' : undefined} />
          {!compact && !showShares && item.shared && <span className="shared-mark" title="Shared subscription"><UsersRound size={15}/><span className="sr-only">Shared subscription</span></span>}
        </span>
      </Identity>
      {(item.next || compact) && <ChevronRight className="chevron" size={20} />}
    </button>
    {!item.next && !compact && <button className="add-date" onClick={addDate}>Add Date <ChevronRight className="chevron" size={17} /></button>}
  </article>;
}

export function GroupRow({ name, length, detail, open, description, icon }: { name: string; length: number; detail?: string; open: () => void; description?: string; icon?: LucideIcon }) {
  return <button className="card row-button group-row" onClick={open}>
    <Identity item={{ name, logo: name }} icon={icon}>
      {description && <small className="group-description">{description}</small>}
      <small className={length ? 'warning' : ''}>{count(length)}{length > 0 && detail ? ' - ' + detail : ''}</small>
    </Identity>
    <ChevronRight className="chevron" size={20}/>
  </button>;
}

export { Select } from './select';

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <button type="button" className="toggle" role="switch" aria-label={label} aria-checked={checked} onClick={() => onChange(!checked)}><span /></button>;
}

export function Progress({ done, total, unit, boxed = false }: { done: number; total: number; unit: 'done' | 'checked'; boxed?: boolean }) {
  const label = unit === 'done' ? `${done} of ${total} done` : `${done}/${total} checked`;
  return <div className={'progress ' + (boxed ? 'card boxed-progress' : '')}>
    <strong>{label}</strong>
    <span role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total || 1} aria-valuenow={done}><i style={{ width: (total ? done / total * 100 : 0) + '%' }} /></span>
  </div>;
}

export function Modal({ heading, children, dismiss, descriptionId, sheet = false, className = '' }: { heading: string; children: ReactNode; dismiss: () => void; descriptionId?: string; sheet?: boolean; className?: string }) {
  const title = useId();
  const ref = useRef<HTMLDivElement>(null);
  const action = useRef(dismiss);
  action.current = dismiss;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, []);
  return <div className={'overlay' + (sheet ? ' sheet-overlay' : '')} onClick={event => { if (sheet && event.target === event.currentTarget) action.current(); }}>
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={title} aria-describedby={descriptionId} className={`${sheet ? 'sheet' : 'dialog'} ${className}`} onKeyDown={event => {
      if (event.key === 'Escape') { event.stopPropagation(); action.current(); }
      if (event.key !== 'Tab') return;
      const items = Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href]') ?? []);
      const first = items[0], last = items.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}>
      {sheet && <div className="handle" />}
      <h2 className="sr-only" id={title}>{heading}</h2>
      {children}
    </div>
  </div>;
}

const slides = [
  { title: 'Manage your subscriptions', description: 'Track your subscriptions, upcoming payments, and reminders in one place.', Icon: CalendarClock },
  { title: 'Stay in control', description: 'Find cancellation steps and manage payment changes more easily.', Icon: ListChecks },
  { title: 'Check your payments', description: 'Compare your statements manually or automatically and spot missing subscriptions.', Icon: ReceiptText },
];

export function Onboarding({ step, advance, finish }: { step: number; advance: () => void; finish: () => void }) {
  const slide = slides[step];
  return <Modal heading={slide.title} dismiss={finish} className="onboarding">
    <button className="link skip" onClick={finish}>Skip</button>
    <slide.Icon size={64} strokeWidth={1.65} className="onboarding-icon"/>
    <h2>{slide.title}</h2><p>{slide.description}</p>
    <div className="dots" role="group" aria-label={`Step ${step + 1} of 3`}>{slides.map(({ title }, index) => <span key={title} aria-current={index === step ? 'step' : undefined}/>)}</div>
    <Button onClick={step === 2 ? finish : advance}>{step === 2 ? 'Get started' : 'Continue'}</Button>
  </Modal>;
}

export function SharedPaymentInfo({ item, showPayer = true }: { item: Subscription; showPayer?: boolean }) {
  if (!item.shared) return null;
  return <>
    <small>Your share: {money(item.shared.share, item.currency)} / {billingPeriod[item.billing]}</small>
    {showPayer && <small className="payer"><UsersRound size={16}/> {payerLabel(item.shared)}</small>}
  </>;
}

export function SharedInfo({ item }: { item: Subscription }) {
  if (!item.shared) return <>No</>;
  return <span className="shared-info"><strong>{item.shared.people} people</strong><small>Your share: {money(item.shared.share, item.currency)}</small>
    <span className="badge method-papara">{payerLabel(item.shared)}</span>
  </span>;
}

export function DateInput({ label, value, onChange, unknown = '—', icon = 'calendar' }: { label: string; value: string; onChange: (date: string) => void; unknown?: string; icon?: 'calendar' | 'chevron' }) {
  return <span className="date-input">
    <span aria-hidden="true" className={value || unknown === "—" ? "" : "unknown-date"}>{value ? dateLabel(value) : unknown}{icon === "calendar" ? <Asset file="d2bb4.svg" /> : <ChevronDown size={20}/>}</span>
    <input aria-label={label} type="date" value={value} onChange={event => onChange(event.target.value)} />
  </span>;
}

export function BellLink({ onClick }: { onClick: () => void }) {
  return <button className="link notification-link" onClick={onClick}><Asset file="29515.svg" />Notification Settings</button>;
}
