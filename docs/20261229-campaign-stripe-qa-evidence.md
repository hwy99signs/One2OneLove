# 2026-12-29 O2OL / 52 Dates Stripe QA evidence

Source: owner-supplied external test report, 04:23–04:28 CT. Not independently retrieved from Stripe in this session. Supporting JSON files were referenced but not available here.

- Erant Property Services organization sandbox (account suffix Sbbm): reported all test objects livemode=false. One-time $10 API and hosted Checkout payment succeeded, decline handled cleanly, both purchases refunded. $5.99 monthly Premier API and hosted Checkout subscriptions succeeded, first invoice paid, both canceled. Test product archived and synthetic customer deleted.
- External mechanics evidence: reported PASS; application checkout/webhook/entitlement evidence: NOT VERIFIED. Dedicated O2OL sandbox not connected; archived external QA price must not be used as an active price.
- Existing all-free application and retired routes remain unchanged. New QA routes require a prelaunch-only flag, separate test credential, expected sandbox account and active recurring $5.99 test price, verified EPSCIE owner device/MFA/step-up, and successful administrative audit. Public checkout remains disabled. No entitlement activation.
- Prior CI run 52498198527: four simulated safety checks passed; real provider stage blocked by missing sandbox configuration.
- Remaining: configure dedicated sandbox and owner/audit bindings, test through prelaunch browser, verify signed webhook and subscription lifecycle, reconcile membership without activating public billing, refund/cancel isolated test transactions, document cleanup. No live mode use.
