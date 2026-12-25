# WhatsApp login (no SMS cost)

Two ways in, both keep the same Firebase account as OTP login for that number. SMS OTP stays as the fallback.

## 1. Owner login link (works with no Meta setup)
Admin → Properties → **💬 Link** on an assisted listing.
- Finds or creates the owner's account from the listing's contact phone (role `lender` if new).
- Moves that listing into the owner's account (`userId`), so it shows on their `/lender` page.
- Makes a one-time link `/l/<token>` (7 days). "Send on WhatsApp" opens the owner's chat with the message ready.
- Tapping the link logs the owner in and opens `/lender`. Link preview robots can't use it up (it is used from the page's script).

## 2. "Login with WhatsApp" for anyone (needs Meta WhatsApp Cloud API)
Login page shows a green button when `NEXT_PUBLIC_WA_LOGIN_NUMBER` is set.
User gets a 6-digit code → WhatsApp opens with "Vaadagaiku login code: 123456" → they press Send → our
webhook sees the code from their number → the waiting page logs them in. Incoming messages are free.
Optional reply with a backup login link (`WHATSAPP_SEND_REPLY=true`): Meta gives 1,000 free service
messages per number per month; after that each reply is charged (Meta pricing since Oct 1, 2026).

### Vercel env vars
| Name | What |
|---|---|
| `NEXT_PUBLIC_WA_LOGIN_NUMBER` | Cloud API number with country code, digits only, e.g. `919876543210` |
| `META_APP_SECRET` | Meta app → App settings → Basic → App secret (checks webhook signatures) |
| `WHATSAPP_VERIFY_TOKEN` | Any long random text; same text goes in Meta's webhook setup |
| `WHATSAPP_ACCESS_TOKEN` | Optional, only for replies: permanent System User token |
| `WHATSAPP_PHONE_NUMBER_ID` | Optional, only for replies: from WhatsApp → API setup |
| `WHATSAPP_SEND_REPLY` | Optional: `true` to send the backup link reply |

### Meta webhook
Callback URL `https://vaadagaiku.vercel.app/api/whatsapp/webhook`, verify token = `WHATSAPP_VERIFY_TOKEN`,
subscribe to the `messages` field.

### Data
`loginLinks/{sha256(token)}` and `waLogins/{code}` are server-only (catch-all rule denies the browser).
No Firestore rule change needed.

## Return to the listing
"Contact owner" sends guests to `/login?role=tenant&next=/tenant?open=<propertyId>`. After OTP or WhatsApp
login (and the name step for new users) they land back on `/tenant`, which reopens that listing. The backup
WhatsApp reply link carries the same path, so it works even if WhatsApp opens the link in Chrome instead of
the Facebook/Instagram in-app browser. SMS OTP stays visible under the WhatsApp button (desktop users).
