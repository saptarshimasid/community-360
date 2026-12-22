# External Integrations Guide

Community360 never hardcodes API keys, secrets, or provider credentials. Configure integrations via environment variables (see `.env.example`).

1. **Payment Gateways (Phase 3 — Razorpay / Cashfree)**
   - Set `PAYMENT_PROVIDER`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (or Cashfree equivalents).
   - Always verify webhook HMAC signatures before marking any invoice `PAID`. Persist raw payloads in `PaymentWebhook` with unique `eventId` idempotency. Never mark invoices paid from client redirects or screenshots.

2. **SMS / OTP Provider**
   - `src/app/api/v1/auth/otp/send/route.ts` stores SHA-256 hashed 6-digit OTPs in `OtpToken`.
   - Plug in MSG91 / Twilio / AWS SNS using `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SENDER_ID`.
   - Set `ENABLE_DEV_OTP_PREVIEW=false` in production.

3. **Email Provider**
   - Configure `EMAIL_PROVIDER`, `RESEND_API_KEY`, `EMAIL_FROM` for password reset links, invoices, receipts, and AGM notices.

4. **Push Notifications (Firebase Cloud Messaging)**
   - Configure `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY` for real-time visitor arrival and SOS alerts.

5. **WhatsApp Business API**
   - Configure `WHATSAPP_API_URL`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` for opted-in notifications.

6. **File Storage (Local Private / S3 / Cloudinary)**
   - Phase 1 defaults to `STORAGE_PROVIDER=local` writing into `.uploads/` (gitignored, path-traversal protected, MIME & 5 MB validated).
   - Swap `src/lib/storage.ts` to S3-compatible object storage (`S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`) or Cloudinary with short-lived signed URLs for production.
