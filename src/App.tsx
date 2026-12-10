import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Bell, ChevronRight, Lock } from 'lucide-react';
import { blank, changeSharedPayer, dateLabel, daysFromDemo, demoDate, hasCatalogName, loadData, methodMembers, missingPayment, money, paymentGroup, putSubscription, removeSubscription, sharedCategory, statementKey, storageKey, upcomingPayment, type Data, type FormMode, type PaymentMethodType, type StatementEntry, type Subscription } from './model';
import { Asset, Banner, Button, Header, Modal, Onboarding, ScrollIndicator, Select, SubscriptionCard } from './ui';
import { AddScreen, Cancellation, Details, SubscriptionForm, timingOptions, type SubscriptionDraft } from './subscriptions';
import { AddCatalogEntry, CardChange, ChannelDetails, CustomReminders, Groups, Home, MethodDetails, Notifications, paymentSettings, sharedSettingsTitle, UnderDevelopment } from './management';
import { AutomaticResults, ManualComparison, StatementSetup, StatementUpload, type StatementContext, type StatementSelection } from './statements';

type Route =
  | { page: 'home' | 'lock' | 'notifications' | 'unsupported' }
  | { page: 'list' | 'cards' | 'channels'; success?: string }
  | { page: 'add'; method?: string }
  | { page: 'detail' | 'cancel' | 'reminders'; id: string }
  | { page: 'form'; mode: FormMode; item: Subscription; draft?: SubscriptionDraft }
  | { page: 'method'; method: string }
  | { page: 'card-change'; method: string; operation: string }
  | { page: 'take-over'; id: string }
  | { page: 'channel'; channel: string }
  | { page: 'statement'; method?: string }
  | { page: 'manual' | 'upload' | 'results'; context: StatementContext };
type Sheet = { kind: 'card' | 'shared' | 'cancel' | 'delete' | 'add-method' | 'add-channel' };
type Nav = { route: Route; sheet?: Sheet; depth: number };

const appBase = import.meta.env.BASE_URL;
const subscriptionList: Route = { page: 'list' };
const sharedSubscriptions: Route = { page: 'method', method: sharedCategory };
const reservedMethodNames = [sharedCategory, 'Shared'];
const takeoverTitle = 'Take over payment';
const initialNav = (): Nav => ({
  route: { page: location.hash === '#home' ? 'home' : 'lock' },
  depth: 0,
});

export function App() {
  const [data, setData] = useState(loadData);
  const [nav, setNav] = useState(initialNav);
  const [step, setStep] = useState(0);
  const [reminderDays, setReminderDays] = useState(2);
  const [selection, setSelection] = useState<StatementSelection>({ method: '', month: '', comparison: '' });
  const [storeError, setStoreError] = useState(false);
  const [sharedOnly, setSharedOnly] = useState(false);
  const scroller = useRef<HTMLElement>(null);
  const requestedRoute = nav.route;
  const itemId = 'id' in requestedRoute ? requestedRoute.id
    : requestedRoute.page === 'form' && requestedRoute.mode === 'edit' ? requestedRoute.item.id : undefined;
  const item = data.subscriptions.find(sub => sub.id === itemId);
  const route = itemId && !item ? subscriptionList
    : requestedRoute.page === 'take-over' && item?.shared?.paidBy !== 'other' ? sharedSubscriptions
    : requestedRoute;
  const activeSheet = route === requestedRoute ? nav.sheet : undefined;
  const page = route.page;
  const onboarding = page === 'home' && !data.onboarded;
  const overlay = onboarding || !!activeSheet;
  const activePaymentMethod = route.page === 'method' ? data.paymentMethods.find(method => method.name === route.method) : undefined;
  const activePaymentSettings = activePaymentMethod && paymentSettings[activePaymentMethod.type];
  const methodChoices = data.paymentMethods.map(method => method.name);
  const addingCatalog = activeSheet?.kind === 'add-method' ? 'cards' : activeSheet?.kind === 'add-channel' ? 'channels' : null;

  useEffect(() => {
    history.replaceState(initialNav(), '', location.href);
    const handlePop = (event: PopStateEvent) => setNav(event.state?.route ? event.state : initialNav());
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);
  useLayoutEffect(() => { scroller.current?.scrollTo(0, 0); }, [route]);
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(data)); setStoreError(false); }
    catch { setStoreError(true); }
  }, [data]);

  const updateNav = (next: Nav, replace = false) => {
    const address = next.route.page === 'lock' ? appBase : appBase + '#home';
    if (replace) history.replaceState(next, '', address);
    else history.pushState(next, '', address);
    setNav(next);
  };
  const go = (next: Route, replace = false) => updateNav({ route: next, depth: nav.depth + (replace ? 0 : 1) }, replace);
  const back = () => { if (nav.depth > 0) history.back(); else go({ page: 'home' }, true); };
  const sheet = (kind: Sheet['kind']) => updateNav({ ...nav, sheet: { kind }, depth: nav.depth + 1 });
  const update = (value: Subscription) => setData(current => putSubscription(current, value));
  const detail = (sub: Subscription) => go({ page: 'detail', id: sub.id });
  const edit = (sub: Subscription) => go({ page: 'form', mode: 'edit', item: sub });
  const missing = (method: string, entry?: StatementEntry) => go({ page: 'form', mode: 'missing', item: missingPayment(method, entry) });
  const startStatement = (method?: string) => {
    setSelection({ method: method ?? '', month: '', comparison: '' });
    go({ page: 'statement', method });
  };
  const addCatalogEntry = (kind: 'cards' | 'channels', name: string, type: PaymentMethodType) => {
    setData(current => {
      if (kind === 'cards') {
        const names = [...current.paymentMethods.map(method => method.name), ...reservedMethodNames];
        return hasCatalogName(names, name) ? current : { ...current, paymentMethods: [...current.paymentMethods, { name, type }] };
      }
      return hasCatalogName(current.channels, name) ? current : { ...current, channels: [...current.channels, name] };
    });
    go({ page: kind, success: kind === 'cards' ? 'Payment method added' : 'Purchase channel added' }, true);
  };
  const finishOnboarding = () => setData(current => ({ ...current, onboarded: true }));
  const changeAmount = (sub: Subscription, amount: number) => sub.amount === amount ? sub : { ...sub, amount, previousAmount: sub.amount };

  function render() {
    switch (route.page) {
      case 'home': return <Home data={data} open={page => go({ page })} detail={detail} addDate={edit}/>;
      case 'lock': return <LockScreen data={data} open={() => go({ page: 'home' })}/>;
      case 'add': return <AddScreen method={route.method} back={back} pick={item => go({ page: 'form', mode: 'add', item })}/>;
      case 'form': {
        const editing = route.mode === 'edit';
        const original = editing ? item ?? route.item : route.item;
        return <SubscriptionForm original={original} mode={route.mode} defaults={data.defaults} methods={methodChoices} channels={data.channels} draft={route.draft} back={back}
          remove={editing ? () => sheet('delete') : undefined}
          openReminders={editing ? draft => {
            updateNav({ ...nav, route: { ...route, draft } }, true);
            go({ page: 'reminders', id: route.item.id });
          } : undefined}
          save={value => {
            if (data.subscriptions.some(sub => (sub.id === value.id && route.mode !== 'edit') || (value.statementId && sub.id !== value.id && sub.statementId === value.statementId))) return 'This payment is already in your subscriptions.';
            const duplicate = data.subscriptions.some(sub => sub.id !== value.id && sub.name.toLowerCase() === value.name.toLowerCase());
            const samePayment = data.subscriptions.some(sub => sub.id !== value.id && sub.name.toLowerCase() === value.name.toLowerCase() && paymentGroup(sub) === paymentGroup(value) && sub.amount === value.amount);
            if (route.mode === 'missing' && samePayment) return 'This payment is already in your subscriptions.';
            const originalName = route.item.name.toLowerCase();
            if (duplicate && (route.mode !== 'edit' || originalName !== value.name.toLowerCase()) && !window.confirm(value.name + ' is already in your list. Save a separate subscription?')) return;
            update(value);
            if (route.mode === 'edit') back();
            else go({ page: 'list', success: route.mode === 'missing' ? 'Subscription added successfully' : value.name + ' Added' }, true);
          }}/>
      }
      case 'list': {
        const visible = sharedOnly ? data.subscriptions.filter(sub => sub.shared) : data.subscriptions;
        return <><Header title="Subscriptions" back={back}/>{route.success && <Banner>{route.success}</Banner>}
          <label className="shared-filter"><input type="checkbox" checked={sharedOnly} onChange={event => setSharedOnly(event.target.checked)}/>Show shared only</label>
          <div className={'stack list-stack' + (route.success ? ' after-banner' : '')}>
            {visible.map(sub => <SubscriptionCard key={sub.id} item={sub} showShares={sharedOnly} open={() => detail(sub)} addDate={() => edit(sub)}/>)}
            {!visible.length && <p className="muted">{sharedOnly ? 'No shared subscriptions yet.' : 'No subscriptions yet.'}</p>}
          </div>
        </>;
      }
      case 'detail': return item && <Details item={item} defaults={data.defaults} back={back} edit={() => edit(item)} cancel={() => go({ page: 'cancel', id: item.id })}/>;
      case 'cancel': return item && <Cancellation item={item} back={back} update={update} remind={() => { setReminderDays(item.cancelDays ?? 2); sheet('cancel'); }}/>;
      case 'cards':
      case 'channels': return <Groups kind={route.page} data={data} back={back} success={route.success}
        add={() => sheet(route.page === 'cards' ? 'add-method' : 'add-channel')}
        open={name => route.page === 'cards' ? go({ page: 'method', method: name }) : go({ page: 'channel', channel: name })}/>;
      case 'method': {
        const method = route.method;
        return <MethodDetails method={method} settingsTitle={activePaymentSettings?.title ?? sharedSettingsTitle} items={methodMembers(data.subscriptions, method)} back={back}
          manage={() => sheet(method === sharedCategory ? 'shared' : 'card')}
          detail={detail} add={() => method === sharedCategory ? go({ page: 'form', mode: 'add', item: blank('', method) }) : go({ page: 'add', method })}
          check={method === sharedCategory ? undefined : () => startStatement(method)}
          viewShared={method === sharedCategory ? () => { setSharedOnly(true); go(subscriptionList); } : undefined}/>;
      }
      case 'card-change': return <CardChange method={route.method} methods={methodChoices} operation={route.operation} items={methodMembers(data.subscriptions, route.method)} back={back} save={chosen => {
        setData(current => ({ ...current, subscriptions: current.subscriptions.map(sub => chosen[sub.id] && paymentGroup(sub) === route.method ? { ...sub, method: chosen[sub.id] } : sub) }));
        go({ page: 'cards', success: 'Changes Saved' }, true);
      }}/>;
      case 'take-over': return item && <CardChange methods={methodChoices} operation={takeoverTitle} items={[item]} back={back} save={chosen => {
        const method = chosen[item.id];
        if (!method) return;
        setData(current => ({
          ...current,
          subscriptions: current.subscriptions.map(sub => sub.id === item.id && sub.shared?.paidBy === 'other'
            ? { ...sub, method, shared: changeSharedPayer(sub.shared, 'me') } : sub),
        }));
        go({ page: 'cards', success: 'Payment taken over' }, true);
      }}/>;
      case 'channel': return <ChannelDetails channels={data.channels} channel={route.channel} items={data.subscriptions.filter(sub => sub.channel === route.channel)} back={back} save={chosen => {
        setData(current => ({ ...current, subscriptions: current.subscriptions.map(sub => chosen[sub.id] ? { ...sub, channel: chosen[sub.id] } : sub) }));
        go({ page: 'channels', success: 'Changes Saved' }, true);
      }}/>;
      case 'statement': {
        const key = selection.method ? statementKey(selection.method, selection.month) : '';
        return <StatementSetup methods={methodChoices} selection={route.method ? { ...selection, method: route.method } : selection} change={setSelection} back={back} locked={!!route.method}
          checked={!!key && !!Object.keys(data.comparisons[key] ?? {}).length} proceed={(context, choice) => go({ page: choice === 'manual' ? 'manual' : 'upload', context })}/>;
      }
      case 'manual': {
        const key = statementKey(route.context.method, route.context.month);
        return <ManualComparison context={route.context} items={methodMembers(data.subscriptions, route.context.method)}
          records={data.comparisons[key] ?? {}} back={back} missing={() => missing(route.context.method)} save={(sub, amount, different) => setData(current => ({
            ...putSubscription(current, different ? changeAmount(sub, amount) : sub),
            comparisons: { ...current.comparisons, [key]: { ...current.comparisons[key], [sub.id]: { amount, different } } },
          }))}/>;
      }
      case 'upload': return <StatementUpload context={route.context} back={back} manual={() => go({ page: 'manual', context: route.context })}
        results={() => go({ page: 'results', context: route.context })}/>;
      case 'results': return <AutomaticResults context={route.context} items={data.subscriptions} back={back}
        manual={() => go({ page: 'manual', context: route.context })} add={entry => missing(route.context.method, entry)} save={(sub, amount) => update(changeAmount(sub, amount))}/>;
      case 'notifications': return <Notifications data={data} back={back} customize={sub => go({ page: 'reminders', id: sub.id })}
        toggle={(sub, notify) => update({ ...sub, notify })} save={defaults => setData(current => ({ ...current, defaults }))}/>;
      case 'reminders': return item && <CustomReminders item={item} defaults={data.defaults} back={back}
        save={reminders => { update({ ...item, reminders }); back(); }}/>;
      case 'unsupported': return <UnderDevelopment back={back}/>;
    }
  }

  const active = page === 'statement' || page === 'manual' || page === 'upload' || page === 'results' || (route.page === 'form' && route.mode === 'missing')
    ? 'statement' : page === 'add' || (route.page === 'form' && route.mode === 'add') ? 'add' : 'home';

  return <div className={'shell' + (page === 'home' ? ' home-shell' : '')}>
    <div className="content-area">
      <main ref={scroller} inert={overlay} id="screen" className={'content' + (page === 'lock' ? ' lock-content' : '')}>
        <div className="screen-content">
          {storeError && <p className="danger" role="alert">Local storage is unavailable. Changes will last until you close this page.</p>}
          {render()}
        </div>
      </main>
      <ScrollIndicator scroller={scroller} />
    </div>
    {page !== 'lock' && <nav aria-label="Bottom navigation" className="bottom-nav" inert={overlay}>
      <button aria-current={active === 'home' ? 'page' : undefined} onClick={() => go({ page: 'home' })}><Asset file={active === 'home' ? '3a060.svg' : '0f333.svg'}/>Home</button>
      <button aria-current={active === 'add' ? 'page' : undefined} onClick={() => go({ page: 'add' })}><span className="add-circle"><Asset file="ba08c.svg"/></span>Add</button>
      <button aria-current={active === 'statement' ? 'page' : undefined} onClick={() => startStatement()}><Asset file={active === 'statement' ? 'ee006.svg' : '7848f.svg'}/>Statement</button>
    </nav>}
    {onboarding && <Onboarding step={step} advance={() => setStep(step + 1)} finish={finishOnboarding}/>}
    {activeSheet?.kind === 'cancel' && item && <Modal heading="Remind me to cancel" dismiss={back} sheet>
      <h2>Remind me to cancel</h2>
      <Select label="Cancellation reminder timing" value={String(reminderDays)} options={timingOptions.map(option => ({ ...option, label: option.label + ' renewal' + (item.next ? ' (' + dateLabel(item.next) + ')' : '') }))} onChange={value => setReminderDays(Number(value))}/>
      <Button onClick={() => { update({ ...item, cancelled: false, cancelDays: reminderDays }); go({ page: 'list', success: 'Reminder Saved' }, true); }}>Save Reminder</Button>
    </Modal>}
    {addingCatalog && <AddCatalogEntry kind={addingCatalog} dismiss={back}
      names={addingCatalog === 'cards' ? [...methodChoices, ...reservedMethodNames] : data.channels}
      add={(name, type) => addCatalogEntry(addingCatalog, name, type)} />}
    {activePaymentMethod && activePaymentSettings && activeSheet?.kind === 'card' && <Modal heading={activePaymentSettings.title} dismiss={back} sheet>
      <h2>{activePaymentSettings.title}</h2>
      <div className="sheet-options">
        {activePaymentSettings.actions.map(operation => <Button key={operation} kind="outline" onClick={() => go({ page: 'card-change', method: activePaymentMethod.name, operation }, true)}>{operation} <ChevronRight size={19}/></Button>)}
      </div>
      <button className="link sheet-cancel" onClick={back}>Cancel</button>
    </Modal>}
    {route.page === 'method' && activeSheet?.kind === 'shared' && <Modal heading={sharedSettingsTitle} dismiss={back} sheet>
      <h2>{sharedSettingsTitle}</h2>
      <div className="sheet-options">{methodMembers(data.subscriptions, route.method).map(sub => <Button key={sub.id} kind="outline"
        onClick={() => go({ page: 'take-over', id: sub.id }, true)}>
        <span className="sheet-option-label">{sub.name}<small>{takeoverTitle}</small></span><ChevronRight size={19}/>
      </Button>)}</div>
      {!methodMembers(data.subscriptions, route.method).length && <p>No shared subscriptions yet.</p>}
      <button className="link sheet-cancel" onClick={back}>Cancel</button>
    </Modal>}
    {activeSheet?.kind === 'delete' && item && <Modal heading="Delete subscription?" descriptionId="delete-subscription-description" dismiss={back} className="delete-dialog">
      <h2>Delete subscription?</h2>
      <p id="delete-subscription-description">This will remove the subscription from your list. It will not cancel your subscription with the service provider.</p>
      <div className="delete-actions">
        <Button kind="outline" onClick={back}>Cancel</Button>
        <Button className="delete-confirm" onClick={() => {
          setData(current => removeSubscription(current, item.id));
          go({ page: 'list', success: 'Subscription deleted' }, true);
        }}>Delete</Button>
      </div>
    </Modal>}
  </div>;
}

function LockScreen({ data, open }: { data: Data; open: () => void }) {
  const notifications = data.subscriptions.flatMap(sub => {
    if (!sub.notify || sub.cancelled) return [];
    const effective = sub.reminders ?? data.defaults;
    if (effective.cancel && sub.cancelDays !== undefined && daysFromDemo(sub.next) >= 0 && daysFromDemo(sub.next) - sub.cancelDays <= 30) {
      return [{ id: sub.id, title: sub.name + ' cancellation reminder', summary: 'You planned to cancel before ' + dateLabel(sub.next) + '.' }];
    }
    if (effective.trial && daysFromDemo(sub.trial) >= 0 && daysFromDemo(sub.trial) <= effective.trialDays) {
      return [{ id: sub.id, title: sub.name + ' trial ends soon', summary: 'Trial or promotion ends ' + dateLabel(sub.trial) + '.' }];
    }
    if (effective.renewal && daysFromDemo(sub.next) >= 0 && daysFromDemo(sub.next) - effective.renewalDays <= 30) {
      return [{ id: sub.id, title: sub.name + ' renews ' + dateLabel(sub.next), summary: 'Expected payment: ' + money(upcomingPayment(sub), sub.currency) + '.' }];
    }
    if (effective.price && sub.previousAmount !== undefined && sub.previousAmount !== sub.amount) {
      return [{ id: sub.id, title: sub.name + ' amount changed', summary: 'Recorded payment: ' + money(sub.amount, sub.currency) + '.' }];
    }
    return [];
  });
  const date = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(demoDate));
  return <div className="lock-screen"><Lock size={22}/><p>{date}</p><h1>9:41</h1>
    <div className="stack">{notifications.map(note => <button className="card lock-notification" key={note.id} onClick={open}>
      <span className="lock-bell"><Bell size={24}/></span><span><strong>Abonelik Pusulası</strong><span>{note.title}</span><small>{note.summary}</small></span><small>now</small>
    </button>)}
    {!notifications.length && <Button onClick={open}>Open Abonelik Pusulası</Button>}</div>
  </div>;
}
