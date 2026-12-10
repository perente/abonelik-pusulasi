# Verification and V4 screen map

All 48 individual PNG exports were visually inspected before Figma design reads. V4 is the visual baseline. Browser captures use 390 × 844 unless the filename indicates another viewport. The Playwright suite also checks 320 × 568, 430 × 932, and a centered 390 px shell on desktop. [Machine-readable browser results](browser-results.json)

| Task | Browser checks |
|---|---|
| G1 Add a subscription | Added Exxen without a date and selected Website and Card A from the four-subscription fixture. Checked success, the missing-date indicator, Card A’s two subscriptions and ₺399, Website’s three subscriptions, duplicate confirmation, refresh persistence, and Add Date. |
| G2 Find cancellation steps | Opened YouTube guidance and the reminder sheet. Saved two days before renewal and checked Cancellation Planned and Reminder Saved. |
| G3 Change cards | Transferred two Card A subscriptions to Papara. Checked independent selection and completion, unchecking, dismissal via Cancel and Back, 0 Card A subscriptions, and Papara’s three subscriptions and ₺558. Also exercised a partial transfer and the Papara and App Store migration flows. |
| G4 Check statements | Used fresh fixtures for manual and automatic. Checked progress, amount persistence, inline expansion and cancellation, context-preserving switching, GOOGLE* import and duplicate prevention, and rejection of unsupported files and contexts. |
| G5 Change the purchase channel | Changed Exxen directly to Google Play, verified both channel counts, and exercised an additional change from the grouped screen and a reload. |

| Screen or state | V4 reference export | Browser captures |
|---|---|---|
| Home and onboarding | A1 and A1 Onboarding 1–3 | `A1.png`, `A1-Onboarding-*.png` |
| Add, subscription form, subscription list | A2, A3, A4, A4 With notification | `A2.png`, `A3.png`, `A4.png`, `A4-With-notification.png` |
| Details and edit | A5, A5 Edit | `A5.png`, `A5-Edit.png` |
| Cancellation and reminder | A6, A7, A8 | `A6.png`, `A7.png`, `A8.png` |
| Payment groups and shared details | A9, A10, A10 Shared | `A9.png`, `A10.png`, `A10-Shared.png` |
| Card management and checklist | A11, A12, A12 Dropdown Open, A12 Checkbox 1/2 and 2/2, A12 Success | `A11.png`, `A12*.png`. The application renders the dropdown inside the scrolling screen. |
| Statement setup | A13, A13 Manual, A13 Automatic | `A13.png`, `A13-Manual.png`, `A13-Automatic.png`, `A13-Manual-Card-context.png`. |
| Manual comparison | A14, A15 Checkbox 1/2 and 2/2, A15 Different, A15 Different Dropdown | `A14.png`, `A15*.png`. These are states of one comparison screen. |
| Automatic upload, results, inline difference, success | A13 Automatic Compare, Results, Difference, Difference-1 | `A13-Automatic-Compare*.png` |
| Missing payment and saved subscription | A16, A4 Update after statement check | `A16.png`, `A4-Update-after-statement.png` |
| Lock screen and unsupported action | A17, Under Development | `A17-large.png`. The main URL opens on the Lock Screen. A notification opens Home and first-visit onboarding. The Shared Subscriptions category has its own management action. |
| Notification defaults and overrides | A18-1, A18 | `A18-1.png`, `A18.png`, `A18-1-small-scroll.png` |
| Purchase channels and change states | A19, A19 Updated, A19 Updated with Success, A20, A20 Dropdown Open, A20 Dropdown Closed, A20 Website Updated, A20 Google Play | `A19*.png`, `A20*.png`. The application renders the dropdown inside the scrolling screen. |

Catalog coverage checks blank and duplicate names, initial counts, generic icons, type-specific settings, setup and migration of subscriptions, shared takeover, statement filtering, and refresh persistence. Additional cases check self-paid and externally paid sharing, the shared-only filter, full charges in comparisons, payer changes, legacy migration, the shared category, taking over payment through its management sheet, changing the payer back to someone else, and preserving purchase channels across payment method changes. Deletion coverage checks Cancel, deleting regular and shared subscriptions, dependent statement checks, notification lists, totals, and refresh persistence. Relevant captures include `Shared-filter.png` and `Delete-dialog.png`.

Targeted checks cover the 30 px space above both Add buttons and scroll reachability above fixed navigation. The Shared Subscriptions shortcut opens the main list with the shared-only filter on. Additional form checks cover name-and-amount saves, clearing optional values in Edit, missing-information indicators, field-specific shared validation, and zero or unequal shares. Mixed weekly, monthly, quarterly, and yearly cases verify personal costs, full payment method totals, per-charge statement amounts, and refresh persistence. Updating a statement amount preserves the recorded share.

Browser coverage also includes keyboard focus in onboarding, first-visit persistence, shared payer and share fields, renewal-date input, trial date input, currency and billing frequency, normalized totals, global defaults versus custom overrides, the one-subscription notification toggle, and scroll reachability above fixed navigation. The tests validate the local cancellation flow and link destination; they do not sign into YouTube or make changes there. Chrome was used for verification.
