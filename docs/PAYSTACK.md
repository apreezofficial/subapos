# Paystack setup

PastaPOS takes payments through Paystack (Ghana: GHS, mobile money and card). The same rules apply in the Next.js app and in the Laravel API: **an order is created only after the server has verified the payment with Paystack.**

## How a payment flows
1. The customer (or a cashier, for mobile money and card) creates a checkout. The server prices it in pesewas.
2. The server calls Paystack `POST /transaction/initialize` and gets a hosted checkout link (`authorization_url`). The customer pays by mobile money or card there. At the terminal the link is shown as a QR code.
3. Paystack sends the customer back to the app with `?reference=...`, and sends a `charge.success` webhook.
4. Either one triggers `GET /transaction/verify/:reference`. The order is released only if `data.status` is `success` **and** the amount, currency, reference and our checkout metadata match. The webhook body is never trusted.
5. If Paystack can't be reached, nothing is released and the webhook answers 503 so Paystack redelivers (for up to 72 hours).

Paystack only sends webhooks for **successful** payments, so failed and abandoned payments are found by the return-page verify and (Laravel) the scheduled `payments:reconcile`.

## Next.js app
Set in `.env.local` (never commit keys):
```
PAYSTACK_SECRET_KEY=sk_test_...          # use sk_live_... only when you go live
APP_URL=https://your-public-address      # where Paystack sends customers back
PAYSTACK_WEBHOOK_SECRET=                 # optional whsec_... for the timestamped signature
```
In the Paystack dashboard (test mode first, live is separate) set the webhook URL to `https://your-public-address/api/webhooks/payments/paystack`. It must be reachable from the internet, so use a tunnel for local testing.

Without `PAYSTACK_SECRET_KEY` the app uses the local sandbox provider, so it still runs with no account.

## Laravel API
See `backend/README.md` (`PAYMENTS_PROVIDER=paystack`, `PAYSTACK_SECRET_KEY`, webhook URL `https://<api-host>/api/webhooks/payments/paystack`).

## Before going live
- Confirm GHS and the mobile money and card channels are enabled for your Paystack business, and run real test payments in test mode. **This integration has been tested against a faked Paystack API only, not against Paystack itself.**
- Paystack requires a customer email. Checkout asks for an optional one; otherwise a placeholder address is used. Set `PAYSTACK_PLACEHOLDER_EMAIL_DOMAIN` to a domain you own, or make email required. A placeholder on `.invalid` may be rejected by Paystack.
- Add the webhook URL for live mode too, and switch to the `sk_live_` key.
- Decide how to handle Paystack refund webhooks (not handled yet: refunds are recorded as `pending` when requested).
- Webhook signature checks accept the legacy `x-paystack-signature`. Turn on the timestamped `Paystack-Signature` in the dashboard and set `PAYSTACK_WEBHOOK_SECRET` when you can.
