# Abonelik Pusulası

A mobile-first subscription management app implemented in React, TypeScript, and Vite from the supplied 390 × 844 Figma exports. It includes onboarding, subscription forms and cancellation guidance, grouped payment methods and purchase channels, statement comparison, and per-subscription notification preferences.

[Open the published app](https://perente.github.io/abonelik-pusulasi/). It starts on the Lock Screen. GitHub Actions deploys the production build to GitHub Pages on pushes to `main`.

## Run locally

Use Node.js 20.19+ or 22.12+ and npm. In this project root, run:

```sh
npm install
npm run dev
```

Open the localhost URL Vite prints. It normally starts at port 5173 and picks another port if that one is occupied. To build and check the production bundle:

```sh
npm run build
npm run preview
```

The app stores subscriptions, checked statement rows, notification settings, and onboarding completion in localStorage per browser origin. No backend or API keys are required.

## Demonstration

- **G1 and first use** use `/?demo=pre-g1`. This resets the dev-server origin to four subscriptions, without Exxen. Open the app from the Lock Screen and continue through first-visit onboarding. Add Exxen for ₺160 monthly through Website and Card A. Leave the date at “I don’t know.”
- **G2–G5** use `/?demo=post-g1` before each independent task. This resets the dev-server origin to five subscriptions, including Exxen. The starting personal total is ₺652 monthly and ₺7,824 annualized. Home includes YouTube’s ₺53 share, while Papara and the statement comparison use the full ₺159 charge. Netflix contributes its ₺60 share once. Its externally managed purchase channel is unspecified.
- **Lock Screen** appears when you open the main address. Tap a notification to open Home. Onboarding appears on the first visit. Use `/?demo=post-g1` on the dev server to reset the data and replay the flow. The preview uses **9 December 2026** with the illustrative 9:41 clock and enabled reminders from the saved data. It previews upcoming reminders.
- **Automatic comparison** starts under Statement → Card A → November → Automatic. Choose **Use sample PDF**, or download the [bundled sample in the project root](card_a_november.pdf) and select it with **Upload PDF file**. Continue with **Save & process**. The sample contains Exxen ₺160, Disney+ ₺249, and GOOGLE* ₺79. Start again from the post-G1 fixture to compare manually from the original amounts.
- **Replay onboarding only** by setting `onboarded` to `false` in the `abonelik-pusulasi-v4` localStorage record from your browser devtools and reloading. The reset URLs replace that origin’s demo data and work only on the Vite development server.

## Payment methods and purchase channels

- In **Cards**, choose **Add payment method** and enter a name and type. The supported types are Card, Digital wallet, App Store, Phone bill, and Other. The form stores a label and type only.
- In **Channels**, choose **Add purchase channel** and enter its name. New entries appear with an initial count of zero and can be selected when adding, editing, or moving a subscription.
- Both lists are saved in localStorage. Blank names and duplicates are rejected, including capitalization and spacing variants. Existing subscriptions, defaults, payment history, and preferences are preserved when the saved data format is upgraded.
- Custom payment methods participate in manual statement comparison and use the management options for their type. Automatic comparison continues to use the bundled Card A November statement.

## Adding and editing subscriptions

A regular subscription needs a name and a valid amount. The Billing menu offers Monthly and Yearly and defaults to Monthly. Existing Weekly and Quarterly subscriptions keep their saved frequency until you choose a new one. Next payment date, trial end date, purchase channel, payment method, and custom reminders are optional. Unspecified payment methods and channels stay blank and can be added later in Edit. Use Add Date to complete a missing renewal date. Reminders use the app defaults until you customize them.

## Shared subscriptions and payment settings

- In Add or Edit, turn on **Shared subscription** and enter at least two people, your individual share, and who pays. Your share can be zero or any amount up to the total. Shares can be unequal. **You** saves the record as **Paid by you**, with a payment method if known. **Someone else** requires a payer name and places the record in **Cards → Shared Subscriptions**. When editing an existing subscription paid by someone else, choosing a method in **Paid with** immediately previews **Paid by you**. Save the edit to take over the payment with that method. Leaving the form without saving keeps the previous payer and method.
- Use **Subscriptions → Show shared only** to see both kinds of shared subscriptions with their personal share, payer, and payment label. The Shared category in Cards covers subscriptions paid by others. Its **View all shared subscriptions** action opens the main list with the filter enabled. In the management sheet, choose a subscription to **Take over payment** through the existing payment checklist. Its Add action starts a shared record. You can also change the payer in Edit. Changing the payer retains the shared status, number of people, and personal share.
- Home counts your share for shared subscriptions and the full amount for regular subscriptions. Yearly totals use 12 monthly or 1 yearly payment. Existing Weekly and Quarterly subscriptions still count as 52 or 4 payments per year. Monthly averages are the yearly total divided by 12. Summaries exclude cancelled records and display each currency separately. Cards uses the full charge for subscriptions assigned to a payment method and the personal share for the Paid by others group. Statement comparison expects the full amount per charge. For example, YouTube contributes ₺53 per month to Home and ₺159 to Papara. Upcoming payments show the expected outgoing charge or the contribution owed to someone else.
- From **Card settings**, **Payment settings**, or **Account settings**, pick a scenario and select a replacement payment method for each subscription you want to move. Mark the changes you completed and save. The purchase channel and sharing details stay with the subscription. The checklist supports the payment methods listed in the app.
- Use **Edit Subscription → Delete subscription** and confirm to remove the local record and its saved reminder and statement-check entries. The app opens Subscriptions with a success message. Deletion has no effect on the provider.

Stored V4 data upgrades in place under the same localStorage key. Saved subscriptions, notification preferences, and statement checks are retained. The app never guesses an absent payment method for a self-paid legacy record.

## Prototype limitations

- Automatic comparison verifies the uploaded bytes against the bundled PDF, then uses the local sample dataset. Other PDFs, methods, and months can be checked manually. No financial document parsing or bank connection is used.
- Card and channel changes save local records. Cancellation guidance covers YouTube, Netflix, Spotify, Disney+, iCloud+, and Exxen. It follows the recorded purchase channel for Google Play and App Store billing. Shared Netflix shows guidance for contacting the account owner. The app opens official guidance or account pages and records cancellation status locally. Account settings and migration checklists record changes locally. Shared records paid by someone else have no statement comparison.
- Notifications are an in-app demonstration. There are no OS notification permissions, background delivery, live account invitations, synchronization, or money transfers.
- The V4 exports determined layout where Figma and the brief’s example values differed. The app computes yearly cost and counts, corrects active navigation, carries the selected card and month through automatic upload, and uses expandable editors and overflow-safe scrolling. The notification list includes all records and a reachable Save settings action, and each custom reminder page offers Reset to default settings. The app keeps dropdown menus inside its scrolling viewport. Native date pickers vary by platform.
- The project includes the runtime icons, logos, and demo PDF. The reference archive and extracted design screenshots are kept locally.

## Verification

Run `npm run build` followed by `npm run test:browser`. The browser suite uses locally installed Chrome on Windows or Playwright Chromium if installed. It runs the dev app on loopback with independent browser contexts and also smoke-tests the production bundle. See [the verification and screen map](qa/VERIFICATION.md) and [browser results](qa/browser-results.json).
