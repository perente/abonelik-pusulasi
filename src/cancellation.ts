import { defaultChannels, services, type Subscription } from './model';

type Guide = {
  where: string;
  steps: readonly string[];
  action?: { label: string; url: string };
  support?: string;
  ownerNotice?: string;
};

const appleSupport = 'https://getsupport.apple.com/';
const netflixSupport = 'https://help.netflix.com/tr/contactus';
const webGuides: Partial<Record<typeof services[number], Guide>> = {
  YouTube: {
    where: 'youtube.com (website)',
    steps: ['Sign in to the YouTube account with Premium.', 'Open Paid memberships and choose Manage membership.', 'Select Deactivate and follow the prompts to confirm cancellation.'],
    action: { label: 'Open cancel page', url: 'https://www.youtube.com/paid_memberships' },
    support: 'https://support.google.com/youtube/',
  },
  Netflix: {
    where: 'netflix.com (website)',
    steps: ['Sign in as the Netflix account owner and open your membership settings.', 'Find the option to cancel your membership.', 'Confirm the cancellation. If a billing partner manages your plan, follow the instructions in your Netflix account.'],
    action: { label: 'Open cancel page', url: 'https://www.netflix.com/cancelplan' },
    support: netflixSupport,
  },
  'Disney+': {
    where: 'disneyplus.com (website)',
    steps: ['Sign in on DisneyPlus.com and open your profile menu.', 'Choose Account and select your plan under Subscription.', 'Choose Cancel Subscription and confirm. If a partner bills you, contact that partner.'],
    action: { label: 'Open cancel page', url: 'https://www.disneyplus.com/account' },
    support: 'https://help.disneyplus.com/tr/contact-us',
  },
  Spotify: {
    where: 'spotify.com (website)',
    steps: ['Sign in to your Spotify account and open your plan settings.', 'Choose the option to cancel Premium and follow the prompts.', 'If a partner bills you, look under Payment for their contact details.'],
    action: { label: 'Open cancel page', url: 'https://www.spotify.com/account/' },
    support: 'https://support.spotify.com/tr-tr/article/contact-us/',
  },
  Exxen: {
    where: 'exxen.com (website)',
    steps: ['Sign in to Exxen in a web browser.', 'Open Hesap ve Ayarlar, then Abonelik Bilgilerim.', 'Under Abonelik Durumu, select Aboneliğimi iptal et. If you have Exxenspor, cancel the main package and add-on separately.'],
    action: { label: 'Open cancel page', url: 'https://www.exxen.com/tr' },
    support: 'https://yardim-exxen.ortusdesk.com/',
  },
  iCloud: {
    where: 'Apple Account (iCloud+)',
    steps: ['On a recent iPhone, open Settings and tap your name.', 'Go to Subscriptions and select iCloud+ to cancel. On older versions, use iCloud settings and look for Downgrade Options.', 'Check Apple’s device-specific instructions and free up storage if needed before downgrading.'],
    action: { label: 'Open Apple instructions', url: 'https://support.apple.com/tr-tr/108318' },
    support: appleSupport,
  },
};

function googlePlayGuide(name: string): Guide {
  return {
    where: 'Google Play Subscriptions',
    steps: [
      'Sign in to Google Play with the Google Account that was billed.',
      'Open Subscriptions in Google Play or in your browser and find ' + name + '.',
      'Open its subscription settings, choose Cancel subscription and follow the confirmation prompts.',
    ],
    action: { label: 'Open Google Play Subscriptions', url: 'https://play.google.com/store/account/subscriptions' },
    support: 'https://support.google.com/googleplay/gethelp',
  };
}

function appStoreGuide(name: string): Guide {
  return {
    where: 'Apple Account (App Store)',
    steps: [
      'On an iPhone or iPad, open Settings and tap the name of the Apple Account that was billed.',
      'Open Subscriptions and choose ' + name + '. You can also check subscriptions in your Apple Account online.',
      'Choose Cancel Subscription. If the subscription is missing, check the billing provider on your receipt.',
    ],
    action: { label: 'Open Apple Subscriptions', url: 'https://account.apple.com/account/manage/section/subscriptions' },
    support: appleSupport,
  };
}

export function cancellationGuide(item: Subscription): Guide {
  const service = services.find(name => name === item.logo)
    ?? services.find(name => name.toLowerCase() === item.name.trim().toLowerCase());
  const direct = service && webGuides[service];

  if (service === 'Netflix' && item.shared?.paidBy === 'other') {
    const payer = item.shared.payer || 'the account owner';
    return {
      where: 'Netflix account owner',
      ownerNotice: 'If another person owns the account, you may not be able to cancel the main subscription yourself. Ask ' + payer + ' to check who manages the membership.',
      steps: [
        'Ask the account owner to confirm which membership or extra member slot is being billed.',
        'The account owner can manage the membership or remove a paid extra member slot.',
        'If you have your own Extra Member account, you can leave it. The account owner may still need to cancel the paid slot.',
      ],
      action: { label: 'Open Netflix sharing help', url: 'https://help.netflix.com/tr/node/123279' },
      support: netflixSupport,
    };
  }
  if (service === 'iCloud' && direct) return direct;
  if (item.channel === 'Google Play') return googlePlayGuide(service === 'YouTube' ? 'YouTube Premium' : item.name);
  if (item.channel === 'App Store') return appStoreGuide(item.name);
  if (item.channel === 'Phone Bill' || (item.channel && !defaultChannels.includes(item.channel))) return {
    where: item.channel === 'Phone Bill' ? 'Mobile carrier (Phone Bill)' : item.channel,
    steps: ['Check the receipt or phone bill for the company that manages the subscription.', 'Use that provider’s account or support channel to cancel and confirm the end date.'],
    support: direct ? direct.support : undefined,
  };
  if (direct) return direct;
  return {
    where: item.channel || 'Check your receipt',
    steps: ['Check your receipt to see who bills you.', 'Open that provider’s account settings, find the subscription, and follow its cancellation steps.'],
  };
}
