import { useState } from 'react';
import { Bell, ChevronRight, Check, CircleEllipsis, CreditCard, ExternalLink, Plus, ReceiptText, Settings, Smartphone, SquarePen, Store, Wallet, type LucideIcon } from 'lucide-react';
import { billingPeriod, catalogName, count, defaultChannels, hasCatalogName, money, paymentGroup, paymentMethodTypes, sharedCategory, sites, totals, type Data, type PaymentMethodType, type Reminders, type Subscription } from './model';
import { Asset, Banner, BellLink, Button, GroupRow, Header, Identity, Modal, Progress, Select, SharedPaymentInfo, SubscriptionCard, Toggle } from './ui';
import { dateLabel, daysFromDemo, upcomingPayment } from './model';
import { timingOptions } from './subscriptions';

export function Home({ data, open, detail, addDate }: {
  data: Data; open: (page: 'list' | 'cards' | 'channels' | 'notifications') => void;
  detail: (item: Subscription) => void; addDate: (item: Subscription) => void;
}) {
  const upcoming = data.subscriptions.filter(item => !item.cancelled && daysFromDemo(item.next) >= 0 && daysFromDemo(item.next) <= 30)
    .sort((a, b) => a.next.localeCompare(b.next));
  const ordered = [...data.subscriptions].sort((a, b) => (a.next || '9999').localeCompare(b.next || '9999'));
  return <><Header title="Home" home action={<BellLink onClick={() => open('notifications')} />} />
    <div className="card summary"><div className="line"><h2>This month</h2><small>Personal cost</small></div><strong>{totals(data.subscriptions, 'personal')}</strong><p>Yearly {totals(data.subscriptions, 'personal', true)}</p></div>
    <section className="card upcoming">
      <div className="line"><h2>Upcoming payments</h2><small>Next 30 days</small></div>
      {upcoming.map((item, index) => <button className="upcoming-row" key={item.id} onClick={() => detail(item)}><span className={'pill upcoming-' + index % 2}>{dateLabel(item.next)}</span><strong>{item.name}</strong><span className={'pill upcoming-' + index % 2}>{money(upcomingPayment(item), item.currency)}</span></button>)}
      {!upcoming.length && <p className="muted">No upcoming payments.</p>}
    </section>
    <div className="home-links">{([
      ['list', 'Subscriptions', 'Manage your subscriptions', 'a7a16.svg'],
      ['cards', 'Cards', 'Manage payment methods', '0ac53.svg'],
      ['channels', 'Channels', 'Manage purchase channels', 'ef2ff.svg'],
    ] as const).map(([page, name, description, icon]) => <button key={page} onClick={() => open(page)}>
      <Asset file={icon}/><span>{name}<small>{description}</small></span><Asset file="19685.svg" />
    </button>)}</div>
    <h2 className="home-list-title">Your Subscriptions ({data.subscriptions.length})</h2>
    <div className="stack">{ordered.map(item => <SubscriptionCard key={item.id} item={item} compact open={() => detail(item)} addDate={() => addDate(item)}/>)}</div>
  </>;
}

const paymentIcons: Record<PaymentMethodType, LucideIcon> = {
  Card: CreditCard, 'Digital wallet': Wallet, 'App Store': Store, 'Phone bill': Smartphone, Other: CircleEllipsis,
};

export function Groups({ kind, data, back, open, add, success }: {
  kind: 'cards' | 'channels'; data: Data; back: () => void; open: (name: string) => void; add: () => void; success?: string;
}) {
  const isCards = kind === 'cards';
  const groups = isCards ? [
    ...data.paymentMethods.map(({ name, type }) => ({
      name, icon: name === 'Papara' || name === 'App Store' ? undefined : paymentIcons[type],
    })),
    { name: sharedCategory, icon: undefined },
  ] : data.channels.map(name => ({ name, icon: defaultChannels.includes(name) ? undefined : Store }));
  return <><Header title={isCards ? 'Cards' : 'Channels'} back={back}/>
    {success && <Banner>{success}</Banner>}
    <div className="stack group-stack">{groups.map(({ name, icon }) => {
      const items = data.subscriptions.filter(item => isCards ? paymentGroup(item) === name : item.channel === name);
      return <GroupRow key={name} name={name} length={items.length} icon={icon}
        description={isCards && name === sharedCategory ? 'Paid by others' : undefined}
        detail={isCards ? totals(items, name === sharedCategory ? 'personal' : 'charges') : undefined} open={() => open(name)}/>;
    })}</div>
    <Button kind="outline" className="add-catalog-entry" onClick={add}><Plus size={22}/> {isCards ? 'Add payment method' : 'Add purchase channel'}</Button>
  </>;
}

export function AddCatalogEntry({ kind, names, add, dismiss }: {
  kind: 'cards' | 'channels'; names: readonly string[]; add: (name: string, type: PaymentMethodType) => void; dismiss: () => void;
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState<PaymentMethodType>('Card');
  const [error, setError] = useState('');
  const isPayment = kind === 'cards';
  const title = isPayment ? 'Add payment method' : 'Add purchase channel';
  const nameLabel = isPayment ? 'Payment method name' : 'Channel name';

  return <Modal heading={title} dismiss={dismiss} sheet>
    <h2>{title}</h2>
    <form className="catalog-form" onSubmit={event => {
      event.preventDefault();
      const cleaned = catalogName(name);
      if (!cleaned) return;
      if (hasCatalogName(names, cleaned)) {
        setError(isPayment ? 'This payment method already exists.' : 'This channel already exists.');
        return;
      }
      add(cleaned, type);
    }}>
      <label>{nameLabel}<input autoComplete="off" value={name} onChange={event => { setName(event.target.value); setError(''); }} /></label>
      {isPayment && <label>Payment method type<Select label="Payment method type" value={type} options={paymentMethodTypes} onChange={value => setType(value as PaymentMethodType)} /></label>}
      {error && <p className="danger form-error" role="alert">{error}</p>}
      <Button type="submit" disabled={!catalogName(name)}>{isPayment ? 'Add payment method' : 'Add channel'}</Button>
    </form>
    <button className="link sheet-cancel" onClick={dismiss}>Cancel</button>
  </Modal>;
}

const accountSettings = { title: 'Account settings', actions: ['Account changed', 'Account closed'] };
const standardPaymentSettings = { title: 'Payment settings', actions: ['Payment method changed', 'Account closed'] };
export const paymentSettings: Record<PaymentMethodType, { title: string; actions: string[] }> = {
  Card: { title: 'Card settings', actions: ['Card changed / renewed', 'Card limit reached', 'Card closed'] },
  'Digital wallet': standardPaymentSettings,
  'App Store': accountSettings,
  'Phone bill': accountSettings,
  Other: standardPaymentSettings,
};
export const sharedSettingsTitle = 'Manage shared subscriptions';

export function MethodDetails({ method, settingsTitle, items, back, manage, detail, add, check, viewShared }: {
  method: string; settingsTitle: string; items: Subscription[]; back: () => void; manage: () => void; detail: (item: Subscription) => void; add: () => void; check?: () => void; viewShared?: () => void;
}) {
  const shared = method === sharedCategory;
  return <><Header back={back} action={<Button kind="outline" className="manage-button" onClick={manage}><Settings size={17}/> {settingsTitle}</Button>}/>
    <div className="section-intro method-intro"><h2>{shared ? method : 'Subscriptions using ' + method}</h2><p>{count(items.length)} · {totals(items, shared ? 'personal' : 'charges')}/month</p></div>
    <div className="stack">{items.map(item => <button key={item.id} className="card row-button" onClick={() => detail(item)}>
      <Identity item={item}>
        {!shared && <small>{money(item.amount, item.currency)} / {billingPeriod[item.billing]}</small>}
        <SharedPaymentInfo item={item}/>
      </Identity>
    </button>)}</div>
    {viewShared && <div className="shared-list-info">
      <p className="muted">Only subscriptions paid by others are shown here.</p>
      <button type="button" className="link" onClick={viewShared}>View all shared subscriptions <ChevronRight size={16} aria-hidden="true"/></button>
    </div>}
    <div className={'method-actions' + (shared ? ' shared-actions' : '')}><Button kind="outline" onClick={add}><Plus size={22}/> Add to {method}</Button>{check && <Button onClick={check}><ReceiptText size={22}/> Check statement</Button>}</div>
  </>;
}

function ChangeIdentity({ item, external }: { item: Subscription; external: boolean }) {
  const domain = sites[item.logo];
  return <Identity item={item}>{external && domain && <small><a className="link" href={'https://' + domain} target="_blank" rel="noreferrer">{domain} <ExternalLink size={14}/></a></small>}</Identity>;
}

export function CardChange({ method, operation, items, methods, back, save }: { method?: string; operation: string; items: Subscription[]; methods: readonly string[]; back: () => void; save: (selected: Record<string, string>) => void }) {
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Record<string, boolean>>({});
  const completed = items.filter(item => done[item.id] && chosen[item.id]);
  return <><Header back={back} title={method && operation === 'Card changed / renewed' ? method + ' changed' : operation}/>
    <h2 className="management-title">{method ? 'Update payment details' : 'Select your payment method'}</h2>
    <div className="note compact">
      {method
        ? <><strong>For each subscription:</strong><ol><li>Update payment method where you subscribed.</li><li>Come back, select new payment method and tick Done.</li></ol></>
        : <p>Update the payment with the service provider first. Then select your payment method here and tick Done.</p>}
      <p>These changes only update your records in this app.</p>
    </div>
    <Progress done={completed.length} total={items.length} unit="done"/>
    <div className="stack">{items.map(item => <article className="card change-card" key={item.id}>
      <div className="line"><ChangeIdentity item={item} external/>{done[item.id] && <Check size={24} className="positive"/>}</div>
      <div className="change-row"><span>Move to</span><Select label={'Move ' + item.name + ' to'} value={chosen[item.id] ?? ''} placeholder="Select method"
        options={methods.filter(value => value !== method)} onChange={value => {
          setChosen({ ...chosen, [item.id]: value });
          setDone({ ...done, [item.id]: false });
        }}/></div>
      <label className={'done ' + (done[item.id] ? 'positive' : '')}><input type="checkbox" aria-label={'Mark ' + item.name + ' as done'} checked={!!done[item.id]} disabled={!chosen[item.id]} onChange={event => setDone({ ...done, [item.id]: event.target.checked })}/> {done[item.id] ? 'Marked as done' : 'Mark as done'}</label>
    </article>)}</div>
    {!items.length && <p className="muted">No subscriptions to move.</p>}
    <Button className="change-save" disabled={!completed.length} onClick={() => save(Object.fromEntries(completed.map(item => [item.id, chosen[item.id]])))}>Save changes</Button>
  </>;
}

export function ChannelDetails({ channel, items, channels, back, save }: { channel: string; items: Subscription[]; channels: readonly string[]; back: () => void; save: (selected: Record<string, string>) => void }) {
  const [chosen, setChosen] = useState<Record<string, string>>({});
  return <><Header back={back}/>
    <div className="section-intro channel-intro"><h2>Subscriptions via {channel}</h2><p>Change the channel if you subscribed elsewhere.</p></div>
    <div className="stack">{items.map(item => <article className="card change-card" key={item.id}>
      <ChangeIdentity item={item} external={channel === 'Website'} />
      <div className="change-row"><span>Change to</span><Select label={'Change channel for ' + item.name} value={chosen[item.id] ?? ''} placeholder="Select channel" options={channels.filter(value => value !== channel)} onChange={value => setChosen({ ...chosen, [item.id]: value })}/></div>
    </article>)}</div>
    {!items.length && <p className="muted">0 subscriptions</p>}
    <Button className="channel-save" disabled={!Object.keys(chosen).length} onClick={() => save(chosen)}>Save changes</Button>
    <p className="helper">This changes only your app record, not the subscription itself.</p>
  </>;
}

function ReminderFields({ settings, change, item }: { settings: Reminders; change: (next: Reminders) => void; item?: Subscription }) {
  const check = (key: 'renewal' | 'trial' | 'price' | 'cancel', label: string) => <input type="checkbox" aria-label={label} checked={settings[key]} onChange={event => change({ ...settings, [key]: event.target.checked })}/>;
  return <div className="card fields reminder-fields">
    <div className="field"><span>Before renewal</span><div className="field-value">{check('renewal', 'Before renewal')}<Select label="Before renewal timing" value={String(settings.renewalDays)} options={timingOptions} onChange={value => change({ ...settings, renewalDays: Number(value) })}/></div></div>
    <div className="field"><span>Free trial /<br/> promo ends{item && !item.trial && <small>No active trial now</small>}</span><div className="field-value">{check('trial', 'Free trial / promo ends')}<Select label="Trial reminder timing" value={String(settings.trialDays)} options={timingOptions} onChange={value => change({ ...settings, trialDays: Number(value) })}/></div></div>
    <label className="field"><span>Price changes<small>After statement comparison</small></span>{check('price', 'Price changes')}</label>
    <label className="field"><span>Cancellation reminders<small>For planned cancellations</small></span>{check('cancel', 'Cancellation reminders')}</label>
  </div>;
}

export function Notifications({ data, back, customize, toggle, save }: { data: Data; back: () => void; customize: (item: Subscription) => void; toggle: (item: Subscription, checked: boolean) => void; save: (settings: Reminders) => void }) {
  const [settings, setSettings] = useState(data.defaults);
  const [saved, setSaved] = useState(false);
  return <><Header title="Notification Settings" back={back}/>
    <section aria-label="Default Reminder Settings" className="notification-defaults">
      <div className="note">These settings apply to all subscriptions unless you set custom reminders for a specific subscription.</div>
      <ReminderFields settings={settings} change={value => { setSaved(false); setSettings(value); }}/>
    </section>
    <div className="section-intro notification-intro"><h2>Subscription Notifications</h2><p>Enable or disable notifications for each subscription, or customize its reminder settings.</p></div>
    <div className="stack">{data.subscriptions.map(item => <article key={item.id} className="card notification-row">
      <button className="row-button" onClick={() => customize(item)}><Identity item={item}><small>{!item.notify ? 'Notifications off' : item.reminders ? 'Custom settings' : 'Using default settings'}</small></Identity></button>
      <Toggle label={item.name + ' notifications'} checked={item.notify} onChange={checked => toggle(item, checked)}/>
      <button className="icon-button" aria-label={'Customize ' + item.name + ' reminders'} onClick={() => customize(item)}><ChevronRight className="chevron" size={20}/></button>
    </article>)}</div>
    {saved && <Banner>Settings Saved</Banner>}
    <Button className="notification-save" onClick={() => { save(settings); setSaved(true); }}>Save settings</Button>
  </>;
}

export function CustomReminders({ item, defaults, back, save }: { item: Subscription; defaults: Reminders; back: () => void; save: (value?: Reminders) => void }) {
  const [settings, setSettings] = useState(item.reminders ?? defaults);
  const [override, setOverride] = useState(!!item.reminders);
  return <><Header back={back} action={<h1 className="blue-title">Edit Reminder Settings <SquarePen size={21}/></h1>}/>
    <div className="detail-identity"><Identity item={item} large><small>Reminders for this subscription</small></Identity></div>
    <ReminderFields settings={settings} item={item} change={value => { setSettings(value); setOverride(true); }}/>
    <button className="link reset-reminders" onClick={() => { setSettings(defaults); setOverride(false); }}>Reset to default settings</button>
    <Button className="reminder-save" onClick={() => save(override ? settings : undefined)}>Save settings</Button>
  </>;
}

export function UnderDevelopment({ back }: { back: () => void }) {
  return <><Header back={back}/><section className="unsupported"><span><Bell size={44} strokeWidth={1.3}/></span><h2>Under Development</h2><p>This screen is under development</p></section></>;
}
