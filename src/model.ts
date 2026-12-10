export const paymentMethodTypes = ['Card', 'Digital wallet', 'App Store', 'Phone bill', 'Other'] as const;
export type PaymentMethodType = typeof paymentMethodTypes[number];
export type PaymentMethod = { name: string; type: PaymentMethodType };
export const defaultChannels: readonly string[] = ['Website', 'App Store', 'Google Play', 'Phone Bill'];
const defaultPaymentMethods: readonly PaymentMethod[] = [
  { name: 'Card A', type: 'Card' },
  { name: 'Papara', type: 'Digital wallet' },
  { name: 'App Store', type: 'App Store' },
];
export const sharedCategory = 'Shared Subscriptions';
export const frequencies = ['Monthly', 'Yearly'] as const;
export const currencies = ['TRY', 'USD', 'EUR', 'GBP'] as const;
export const services = ['Netflix', 'Spotify', 'Disney+', 'YouTube', 'iCloud', 'Exxen'] as const;
export const months = Array.from({ length: 12 }, (_, month) => new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(Date.UTC(2026, month, 1)));
export type Frequency = typeof frequencies[number] | 'Weekly' | 'Quarterly';
export const billingPeriod: Record<Frequency, string> = { Weekly: 'week', Monthly: 'month', Quarterly: 'quarter', Yearly: 'year' };
export type Currency = typeof currencies[number];
export type Reminders = { renewal: boolean; renewalDays: number; trial: boolean; trialDays: number; price: boolean; cancel: boolean };
export type Sharing = { people: number; share: number } & ({ paidBy: 'me' } | { paidBy: 'other'; payer: string });
export type Subscription = {
  id: string; name: string; logo: string; amount: number; currency: Currency;
  billing: Frequency; next: string; trial: string; channel: string; method: string | null;
  shared?: Sharing; cancelled: boolean; cancelDays?: number; previousAmount?: number;
  notify: boolean; reminders?: Reminders; statementId?: string;
};
export type StatementRecord = { amount: number; different: boolean };
export type Data = {
  version: 3; subscriptions: Subscription[]; defaults: Reminders; onboarded: boolean;
  comparisons: Record<string, Record<string, StatementRecord>>;
  paymentMethods: PaymentMethod[]; channels: string[];
};
type DataV2 = Omit<Data, 'version' | 'paymentMethods' | 'channels'> & { version: 2 };

export const storageKey = 'abonelik-pusulasi-v4';
export const demoDate = '2026-12-09';
export const defaultReminders: Reminders = { renewal: true, renewalDays: 3, trial: true, trialDays: 3, price: true, cancel: true };
type LegacySubscription = Omit<Subscription, 'method' | 'shared'> & {
  method: string;
  shared?: { people: number; share: number; payer: string };
};
type LegacyData = Omit<DataV2, 'version' | 'subscriptions'> & { version: 1; subscriptions: LegacySubscription[] };

function migrateLegacy(data: LegacyData): DataV2 {
  const subscriptions = data.subscriptions.map(({ method, shared, ...item }): Subscription => ({
    ...item,
    method: method === sharedCategory ? null : method,
    shared: shared ? (shared.payer === 'You'
      ? { people: shared.people, share: shared.share, paidBy: 'me' }
      : { people: shared.people, share: shared.share, paidBy: 'other', payer: shared.payer }) : undefined,
  }));
  return { ...data, version: 2, subscriptions };
}
function addCatalogs(data: DataV2): Data {
  const paymentMethods = [...defaultPaymentMethods];
  const channels = [...defaultChannels];
  for (const { method, channel } of data.subscriptions) {
    if (method && method !== sharedCategory && !paymentMethods.some(entry => entry.name === method)) {
      paymentMethods.push({ name: method, type: 'Other' });
    }
    if (channel && !channels.includes(channel)) channels.push(channel);
  }
  return { ...data, version: 3, paymentMethods, channels };
}

export function catalogName(name: string) {
  return name.trim().replace(/\s+/g, ' ');
}

export function hasCatalogName(names: readonly string[], name: string) {
  const key = catalogName(name).normalize('NFKC').toLowerCase();
  return names.some(existing => catalogName(existing).normalize('NFKC').toLowerCase() === key);
}

export const sites: Record<string, string> = { 'Disney+': 'disneyplus.com', YouTube: 'youtube.com', Exxen: 'exxen.com', Spotify: 'spotify.com', Netflix: 'netflix.com', iCloud: 'icloud.com' };

export function blank(name = '', method: string | null = null): Subscription {
  return {
    id: crypto.randomUUID(), name, logo: services.find(service => service === name) ?? '', amount: 0, currency: 'TRY',
    billing: 'Monthly', next: '', trial: '', channel: '', method: method === sharedCategory ? null : method,
    shared: method === sharedCategory ? { people: 0, share: 0, paidBy: 'other', payer: '' } : undefined,
    cancelled: false, notify: true,
  };
}

export function fixture(postG1 = false): Data {
  const sample = (name: string, amount: number, extra: Partial<Subscription>): Subscription => ({
    ...blank(name, 'Card A'), channel: 'Website', id: name.toLowerCase().replace('+', '-plus'), amount: amount * 100, ...extra,
  });
  const list = [
    sample('Disney+', 239, { next: '2026-12-14', cancelDays: 3 }),
    sample('YouTube', 159, { next: '2026-12-26', method: 'Papara', previousAmount: 13900, shared: { people: 3, share: 5300, paidBy: 'me' }, reminders: { ...defaultReminders, renewalDays: 2, trial: false, price: false } }),
    sample('Spotify', 140, { next: '2027-01-12', channel: 'App Store', method: 'App Store' }),
    sample('Netflix', 229, { next: '2027-01-16', channel: '', method: null, shared: { people: 4, share: 6000, paidBy: 'other', payer: 'Ayşe Yılmaz' } }),
  ];
  if (postG1) list.unshift(sample('Exxen', 160, {}));
  return addCatalogs({ version: 2, subscriptions: list, defaults: { ...defaultReminders }, onboarded: false, comparisons: {} });
}

export function loadData(): Data {
  if (import.meta.env.DEV) {
    const url = new URL(location.href);
    const reset = url.searchParams.get('demo');
    if (reset === 'pre-g1' || reset === 'post-g1') {
      const data = fixture(reset === 'post-g1');
      url.searchParams.delete('demo');
      history.replaceState(null, '', url);
      localStorage.setItem(storageKey, JSON.stringify(data));
      return data;
    }
  }
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Data | DataV2 | LegacyData | null;
    if (data && Array.isArray(data.subscriptions) && data.defaults && data.comparisons) {
      if (data.version === 3 && Array.isArray(data.paymentMethods) && Array.isArray(data.channels)) return data;
      if (data.version === 2) return addCatalogs(data);
      if (data.version === 1) return addCatalogs(migrateLegacy(data));
    }
  } catch { /* Invalid local demo data can be replaced by a clean fixture. */ }
  return fixture();
}

export function putSubscription(data: Data, value: Subscription): Data {
  const existing = data.subscriptions.some(item => item.id === value.id);
  return { ...data, subscriptions: existing ? data.subscriptions.map(item => item.id === value.id ? value : item) : [value, ...data.subscriptions] };
}

export function removeSubscription(data: Data, id: string): Data {
  const comparisons = Object.fromEntries(Object.entries(data.comparisons).flatMap(([key, records]) => {
    const remaining = Object.fromEntries(Object.entries(records).filter(([subscriptionId]) => subscriptionId !== id));
    return Object.keys(remaining).length ? [[key, remaining]] : [];
  }));
  return { ...data, subscriptions: data.subscriptions.filter(item => item.id !== id), comparisons };
}

export function money(amount: number, currency: Currency = 'TRY') {
  const symbol = { TRY: '₺', USD: '$', EUR: '€', GBP: '£' }[currency];
  return symbol + new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, minimumFractionDigits: amount % 100 ? 2 : 0 }).format(amount / 100);
}

export function fromAmount(raw: string) {
  if (!/^\d{1,8}(?:[.,]\d{1,2})?$/.test(raw.trim())) return NaN;
  const [whole, fraction = ''] = raw.trim().split(/[.,]/);
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export function dateLabel(date: string) {
  if (!date) return 'I don’t know';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(date));
}

export function daysFromDemo(date: string) {
  return (Date.parse(date) - Date.parse(demoDate)) / 86_400_000;
}

export function paymentGroup(item: Subscription): string | null {
  if (item.shared?.paidBy === 'other') return sharedCategory;
  return item.method && item.method !== sharedCategory ? item.method : null;
}

export function methodMembers(items: Subscription[], method: string) {
  return items.filter(item => paymentGroup(item) === method);
}

export function personalCost(item: Subscription) {
  return item.shared?.share ?? item.amount;
}

export function upcomingPayment(item: Subscription) {
  return item.shared?.paidBy === 'other' ? personalCost(item) : item.amount;
}

export function changeSharedPayer(shared: Sharing, paidBy: Sharing['paidBy']): Sharing {
  if (shared.paidBy === paidBy) return shared;
  const { people, share } = shared;
  return paidBy === 'me' ? { people, share, paidBy } : { people, share, paidBy, payer: '' };
}

export function payerLabel(shared: Sharing) {
  return shared.paidBy === 'me' ? 'Paid by you' : 'Paid by ' + (shared.payer || 'someone else');
}

const yearlyCharges: Record<Frequency, number> = { Weekly: 52, Monthly: 12, Quarterly: 4, Yearly: 1 };
export function totals(items: Subscription[], kind: 'personal' | 'charges', annual = false) {
  const result = currencies.flatMap(currency => {
    const members = items.filter(item => {
      if (item.currency !== currency || item.cancelled) return false;
      if (kind === 'personal') return true;
      const group = paymentGroup(item);
      return group !== null && group !== sharedCategory;
    });
    if (members.length === 0) return [];
    const yearly = members.reduce((sum, item) => {
      const amount = kind === 'personal' ? personalCost(item) : item.amount;
      return sum + amount * yearlyCharges[item.billing];
    }, 0);
    return [money(annual ? yearly : Math.round(yearly / 12), currency)];
  });
  return result.join(' + ') || '₺0';
}

export const count = (length: number) => length + ' subscription' + (length === 1 ? '' : 's');
export const methodLabel = (method: string | null) => method === sharedCategory ? 'Shared' : method ?? 'No payment method';
export const statementKey = (method: string, month: string) => method + '|' + month;
export const sampleName = 'card_a_november.pdf';
export const sampleEntries = [
  { id: 'card-a:2026-11:exxen', name: 'Exxen', amount: 16000 },
  { id: 'card-a:2026-11:disney', name: 'Disney+', amount: 24900 },
  { id: 'card-a:2026-11:google', name: 'GOOGLE*', amount: 7900 },
];
export type StatementEntry = typeof sampleEntries[number];
export type FormMode = 'add' | 'edit' | 'missing';

export function missingPayment(method: string, entry?: StatementEntry) {
  return { ...blank(entry?.name ?? '', method), amount: entry?.amount ?? 0, next: entry ? '2026-12-12' : '', statementId: entry?.id };
}

export function statementMatch(items: Subscription[], method: string, entry: StatementEntry) {
  const candidates = methodMembers(items, method).filter(item => item.currency === 'TRY');
  return candidates.find(item => item.statementId === entry.id)
    ?? candidates.find(item => item.name.toLowerCase() === entry.name.toLowerCase() && item.amount === entry.amount)
    ?? candidates.find(item => item.name.toLowerCase() === entry.name.toLowerCase());
}
