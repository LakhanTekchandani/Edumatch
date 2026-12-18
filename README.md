# EduMatch

EduMatch helps students discover verified coaching institutes, compare shortlisted options, and publish structured reviews after confirming their enrolment and email address.

## Run locally

Use Node.js 24 and MongoDB Atlas or a MongoDB replica set. Verification decisions and review submissions use MongoDB transactions.

1. Copy `backend/.env.example` to `backend/.env`. Set `MONGO_URI`, a random `JWT_SECRET` of at least 32 bytes, `CLOUDINARY_URL`, and the email variables below.
2. Run `npm ci --prefix backend` and `npm ci --prefix frontend` from the repository root.
3. In separate terminals, run `npm run dev --prefix backend` and `npm run dev --prefix frontend`. Open the Vite URL. The API health path is `/api/health`.

## Configure email delivery

Set `RESEND_API_KEY` to use Resend. The default sender is `onboarding@resend.dev`, which can deliver test emails to your Resend account email. For signup, login, password reset and review verification with other recipients, verify a sender domain in Resend and set `RESEND_FROM_EMAIL` to an address at that domain.

You can also configure Brevo using `BREVO_API_KEY` and `BREVO_SENDER_EMAIL`. When a Resend API key is configured, EduMatch sends through Resend.

For Vercel, set these variables on the backend project in the Production environment and redeploy.

## Verify institutes

Institute representatives submit three proof documents from their verification dashboard. Proofs use authenticated delivery in Cloudinary. An operator with backend environment access can inspect a submission and record the decision.

```sh
cd backend
npm run verification -- list
npm run verification -- inspect INSTITUTE_ID
npm run verification -- approve INSTITUTE_ID
npm run verification -- reject INSTITUTE_ID "Reason shown to the representative"
```

The inspection command prints download links valid for ten minutes. Keep those links within the review team. Rejected applicants can resubmit from their dashboard. A verified institute appears in discovery immediately, including when it has zero reviews.

## Hosted configuration

Deploy the backend using `npm start` from `backend/`. Set `FRONTEND_ORIGINS` to the allowed frontend origins, separated by commas. Set the frontend build variable `VITE_API_URL` to the deployed backend URL including `/api`, then rebuild the frontend.

For a demo, register an institute, approve its submission using the operator command, add a student's registered email in the institute dashboard, and sign in as that student to complete the review OTP flow.
