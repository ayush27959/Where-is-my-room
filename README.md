# Where Is My Room

A web platform for finding and listing PGs, rooms, and flats. Renters can search by city, locality, property type, and monthly budget, save places, and contact owners. Owners can publish and manage listings and respond to enquiries. Administrators can manually review owner profiles; they do not verify individual listings.

## Features

- Public property search with city/locality, type, and rent filters
- Property detail pages with amenities, furnishing, deposit, availability, and map links
- Tenant and owner accounts
- Signup verification by phone OTP (Firebase) or email OTP
- Optional email and password sign-in alongside phone OTP; no email-verification step
- Password-reset email for accounts that use email and password
- Owner account completion checklist with a consent-based camera-captured profile photo
- Owner ID submission for PAN, Aadhaar, or Voter ID, with encrypted storage and an admin-only review screen
- Public Help & Support form for suspected fraud, safety concerns, and crime reports; admins review and manage report status
- Saved properties and owner enquiries
- Simple booking requests with no payment required; owners review and accept or decline
- Room visit requests with owner confirmation or decline and in-app status updates
- Notifications for incoming enquiries and owner responses
- Enquiries are delivered to the owner account that created the listing. Owners see renter requests near the top of **Dashboard → Enquiries received**; an open owner dashboard refreshes every 10 seconds and on returning to the tab. Renters can track requests under **Dashboard → Enquiries sent**. Notifications are in-app only (no email, WhatsApp, or push delivery yet).
- Renters can also open a prefilled WhatsApp message to the listing contact after sending an enquiry or booking request. WhatsApp requires the renter to review and send the message; the app cannot send it silently. During an enquiry or booking request, sharing a one-time approximate GPS pin is optional and requires the renter’s permission; the location is not stored by the app.
- Reviews from renters after an owner accepts their enquiry
- Owner listing management and enquiry responses
- Owner room-photo uploads with server-side AI-generated image screening
- When an owner accepts a booking request or marks a room as rented, the room is removed from renter search and its details become unavailable. Open search pages refresh availability automatically.
- PIN-code lookup, automatic browser GPS search, and nearby room discovery
- Free room-finding assistant that matches messages against current listings without an AI API key
- Admin controls for owner-profile review, listing availability/removal, user roles/status, enquiries, and reviews
- Responsive marketplace UI

## Technology

- Frontend: React, Vite, Tailwind CSS, Ant Design
- Backend: Node.js, Express
- Database: MongoDB with Mongoose
- Authentication: Google sign-in for renters, Firebase Phone Authentication or email OTP for signup verification, and JWTs in HTTP-only cookies

## Run locally

Prerequisites: Node.js 18+, a MongoDB connection string, and a Firebase project with Phone and Google Authentication enabled.

1. In Firebase Console, enable **Authentication → Phone** and **Authentication → Google**, add your local and deployed frontend domains to the authorized domains list, and configure the SMS region policy. Create a Firebase web app and set these values in `frontend/.env`: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID`. Firebase phone SMS has quotas and may incur charges depending on region and usage; confirm current Firebase pricing and quotas before deployment. Firebase test phone numbers can be used during development.
2. Configure `Backend/.env` with `DB_URL` and `AUTH_SECRETE`. Firebase token verification also needs `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` from a Firebase service account for the same project. Keep the private key server-side; when stored with escaped newlines, it should contain `\\n`. Never put service-account credentials in frontend variables or source control. Email OTP and password-reset mail need `SENDER_EMAIL` and either `RESEND_API_KEY` or a Gmail app password in `SENDER_PASSWORD`. Password-reset links additionally need `FORGOT_TOKEN_SECRET` and `DOMAIN`. `DB_URL` should point to your Atlas cluster; this app explicitly uses the `where-is-my-room` database so its collections stay separate from the Crypto Tracker and Expense Tracker databases. The API starts only after MongoDB connects; if startup reports a database connection failure, check `DB_URL`, database availability, and (for Atlas) the network access/IP allowlist.
3. Set `frontend/.env` so `VITE_BASE_URL` points to the backend, for example `http://localhost:3030`.
   - For local development, open both the frontend and API with the same host (`localhost` or `127.0.0.1`) so the browser sends the login cookie correctly. The frontend automatically matches loopback API URLs to the current page host.
4. Start the backend:

   ```powershell
   cd Backend
   npm install
   npm run dev
   ```

5. In another terminal, start the frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

Open the Vite URL printed in the frontend terminal (normally `http://localhost:5173`).

Renters can continue with Google from signup or sign-in; Google email verification is checked by the backend, and new Google accounts are created as renters. Google accounts do not require a phone number to register. Other users can choose phone verification with Firebase OTP or email verification with an emailed OTP. Email addresses are trimmed and stored in lowercase, and duplicate checks ignore case across signup methods. A phone signup that supplies an email reserves that address too, even if email/password sign-in is not enabled. Email verification requires an email and a password of at least 8 characters; its emailed OTP expires after five minutes. Phone verification allows email and password as optional sign-in details. There is no email verification link. Email/password sign-in and password reset are available for accounts that have a password. Existing accounts are not automatically linked to Firebase; use the original sign-in method for an existing email, or ask support to migrate before using phone OTP with it or attempting to create another account with its phone number. This applies to administrator accounts too.

## Android app (APK)

The Android app wraps the same React frontend using Capacitor. Install Android Studio with the Android SDK and a supported JDK, then configure `frontend/.env` with the deployed backend URL in `VITE_BASE_URL` before building. The Android WebView origin (`https://localhost`) is allowed by the backend CORS configuration.

From `frontend`, run:

```powershell
npm install
npm run android:sync
npm run android:open
```

In Android Studio, build a debug APK with **Build → Build Bundle(s) / APK(s) → Build APK(s)**. The generated APK is at `frontend/android/app/build/outputs/apk/debug/app-debug.apk`. To enable the **Download Android app** button on the deployed website, publish that APK at `frontend/public/downloads/where-is-my-room.apk` and deploy the frontend. Debug APKs are for testing; sign a release APK with a privately managed release key before public distribution or Play Store publishing.

For an existing deployment, migrate the email index before deploying the optional-email schema. The old unique index allows only one missing email. In the `where-is-my-room` database, replace it with a sparse unique index:

```javascript
db.users.dropIndex("email_1")
db.users.createIndex({ email: 1 }, { unique: true, sparse: true })
```

An administrator/support operator must manually migrate existing accounts after verifying the phone with Firebase: set that user's `firebaseUid` to the Firebase Authentication UID, `phoneNumber` and `mobile` to the verified E.164 number, and `phoneVerified` to `true`. Do not attach a Firebase UID based only on an unverified phone claim. Existing records keep their role and listings.

## Room photo uploads

Owners can upload up to five JPEG, PNG, or WebP photos (5 MB each) instead of entering image URLs. Photos are checked by Sightengine's `genai` model before they are saved. A score of 0.80 or higher is rejected with a request to upload a genuine room photo. AI detectors can make mistakes and cannot prove a photo is authentic; this threshold is a best-effort filter, not a guarantee.

The upload form discloses that photos are sent to Sightengine and saved with the configured storage provider; it requires the owner's consent before upload. Create a Sightengine account and configure `SIGHTENGINE_API_USER` and `SIGHTENGINE_API_SECRET` in `Backend/.env`; never put these credentials in the frontend. Sightengine documents a free tier for testing and personal use, while production usage may require a paid plan. If credentials are not configured or its service is unavailable, uploads fail rather than bypassing the check.

For durable, cross-device photos on Render, create a Cloudinary account and set `PROPERTY_IMAGE_STORAGE=cloudinary`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the backend environment (locally in `Backend/.env`, and in the Render service's environment settings for deployment). Keep these credentials private and never put them in the frontend. Cloudinary's free plan has usage limits. Uploads fail explicitly if Cloudinary is selected but its credentials are missing or its service is unavailable.

For local development, `PROPERTY_IMAGE_STORAGE` can be `local` (the default), which saves photos under `Backend/uploads`; local-disk storage is not durable across ephemeral deployments or shared across different backend instances. `PUBLIC_API_URL` should be `http://localhost:3030` only for local development; for local storage in deployment, set it to the public backend origin, never `localhost`. Cloudinary storage does not require `PUBLIC_API_URL` for new uploads. Existing local `/uploads` photos are not moved automatically; re-upload any photo whose local file is already missing.

## Owner account completion and ID review

The owner dashboard includes a profile-completion checklist for contact details, a verified phone or email, profile photo, and ID submission. Owners can select PAN, Aadhaar, or Voter ID, then take a photo with a mobile camera or choose a JPEG, PNG, or WebP image up to 8 MB. Submission requires consent. The camera-captured profile photo remains a separate feature and is not compared to the ID.

The backend validates the image type and encrypts the image with AES-256-GCM before saving it in the owner's MongoDB record. The encryption key must be kept secret and backed up securely; losing or changing it makes stored images unreadable. Only admin-authenticated routes can list submissions, view decrypted images, and mark them reviewed or request a new ID. Owners and renters cannot retrieve submitted ID images. The encrypted image remains with the owner record and is removed when that record is deleted.

Configure `OWNER_ID_ENCRYPTION_KEY` in `Backend/.env` as a base64-encoded 32-byte key. Generate one locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"` and keep a secure backup. Never put it in frontend variables, source control, or chat. This feature stores highly sensitive identity images; confirm applicable privacy/legal requirements and secure MongoDB access/backups before production use. Admin review does not prove legal ownership of a room.

## Location search and sample listings

Search supports Indian 6-digit PIN codes, and owners can use a PIN code to suggest the city, state, and post office when creating a listing. When a renter selects **Find near me**, the browser requests GPS permission and the backend uses OpenStreetMap Nominatim reverse geocoding to look up and fill the approximate Indian PIN code. Search includes listings in that PIN code **or** within 10 km of the renter's coordinates; nearby listings are sorted by distance. If reverse lookup cannot find a PIN code, the GPS-radius search still runs. This search is not saved to the user's profile, and exact listing coordinates are not returned by public listing APIs.

The **Help & Support** form appears below the search results and accepts reports of suspected fraud, safety concerns, or crime. Reports can be submitted without signing in; reporter contact details and the reported account/listing are optional. Only admins can see reports and update their status. Reports do not automatically disable accounts; only an admin can disable one from the **People** tab after review. The form is not an emergency service and does not contact law enforcement.

The PIN lookup tries the free Zippopotam.us service, then the free India Post PIN-code API, and includes an offline directory for common Mathura PIN codes. No API key is required. PIN lookup only suggests an address; owners can edit the city, state, and locality and should capture GPS separately for accurate distance calculations. The free in-app assistant uses current listing data and simple matching rules; it does not send chat messages to a paid AI provider.

Mathura examples are opt-in and visibly labeled as sample data. To seed a local development database, configure `DEMO_OWNER_PASSWORD` (at least 8 characters) in `Backend/.env`, then run:

```powershell
cd Backend
$env:SEED_MATHURA = "true"
npm run seed:mathura
Remove-Item Env:SEED_MATHURA
```

The script only creates/updates the `demo-owner@whereismyroom.local` owner and eight `DEMO` listings; sample listings clearly state they are not real offers. Remote databases require the additional `CONFIRM_REMOTE_SEED=true` environment variable. Never run the seed command against a production database.

## Roles

Select **Find a place to rent** or **List a place for rent** during signup. New listings are visible in search without a listing-verification step. Administrators can update availability or remove listings from `/admin`.

Room owners can request an admin review of their account from the owner dashboard. Admins can mark the request reviewed or needing follow-up from **Owner review** in `/admin`. Submitted ID images are handled separately under **Owner IDs** in the admin dashboard and are visible only to admins. Neither an ID review nor the separate camera-captured profile photo proves legal ownership of a room; the photo is not compared to the ID.

To grant administrator access to an account you control, update that account in MongoDB:

```javascript
db.users.updateOne(
  { phoneNumber: "+919876543210" },
  { $set: { role: "admin", status: true } }
)
```

Only assign the admin role to an account whose phone was verified and whose identity you have confirmed.

## API overview

- `GET /api/properties` — search available listings
- `GET /api/location/pincode/:pincode` — free Indian PIN-code lookup
- `GET /api/location/pincode?latitude=...&longitude=...` — reverse lookup of the Indian PIN code for GPS coordinates
- `POST /api/assistant/chat` — free listing-aware room-finding assistant
- `POST /api/support/reports` — submit a public fraud, safety, or crime report
- `GET /api/properties/:id` — listing details
- `POST /api/properties` — create an owner listing
- `POST /api/properties/images` — upload and AI-screen an owner photo (multipart field `image`, consent field `consent=true`)
- `DELETE /api/properties/images` — remove an unused owner-uploaded photo (JSON body with its `url`)
- `GET /api/properties/mine` — owner listings
- `PUT` / `DELETE /api/properties/:id` — update or remove an owned listing
- `GET /api/user/favorites` and `PUT /api/user/favorites/:propertyId` — saved listings
- `POST /api/user/phone/signup` and `POST /api/user/phone/login` — create an account or sign in with a Firebase-verified phone ID token
- `POST /api/user/google/auth` — create a renter account or sign in with a Firebase-verified Google ID token
- `POST /api/user/email/signup/request-otp` and `POST /api/user/email/signup` — request and confirm an email signup OTP
- `POST /api/user/email/login` — optional email/password sign-in for accounts with a password
- `POST /api/user/verification/request` — request a manual owner-profile review
- `POST /api/bookings` — send a booking request with an optional message; no payment is required
- `POST /api/visits` — request a future room visit; owners can confirm or decline from their dashboard
- `GET /api/bookings/mine` and `GET /api/bookings/received` — renter and owner booking requests
- `PATCH /api/bookings/:id` — owner accepts or declines a booking request
- `POST /api/inquiries` — contact a listing owner
- `GET /api/inquiries/mine` and `GET /api/inquiries/received` — renter and owner enquiries
- `GET /api/notifications` — current user's notifications
- `GET /api/reviews/:id` and `POST /api/reviews/:id` — listing reviews (a renter needs an accepted enquiry)
- `GET /api/admin/overview` — marketplace statistics
- `/api/admin/properties`, `/api/admin/inquiries`, `/api/admin/reviews`, `/api/admin/owner-verification` — admin tools, including manual owner-profile review
- `GET /api/admin/support/reports` and `PATCH /api/admin/support/reports/:id` — admin-only support report queue and status updates
- `GET /api/bookings/admin` — admin view of booking requests

## Booking requests

Renters can send a booking request with an optional note without entering payment details. An optional checkbox can add a one-time approximate GPS pin to the WhatsApp draft; it is not stored by the app. The owner can accept or decline the request; accepting it marks the listing as rented. Existing records from the former demo-payment flow remain visible in dashboards.

WhatsApp contact uses the listing’s `contactPhone`. For Indian 10-digit numbers, the site adds the `+91` country code when creating the WhatsApp draft. While sending an enquiry or booking request, a renter may separately opt in to share a rounded, one-time approximate GPS pin. The site cannot get a person’s location from their phone number and does not provide live location tracking.

Owners upload listing photos through the app. The backend checks photos with Sightengine when credentials are configured; see [Room photo uploads](#room-photo-uploads) for setup and limitations.
