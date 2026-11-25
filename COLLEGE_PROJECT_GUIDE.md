# Where Is My Room — College Project Guide

This guide explains the project in presentation-friendly language. It describes what the current code does and clearly separates real integrations from demo features.

## 1. Project summary

**Where Is My Room** is a web marketplace for people looking for a room, paying guest accommodation (PG), or flat. Renters can search listings, view details, contact owners, request room visits, and request a booking. Owners can publish listings and manage renter requests. Administrators can manage accounts and listings and review owner profiles.

The application has a React frontend, an Express backend API, and a MongoDB database. It is designed as a responsive website. It is not yet a published Android application.

## 2. Problem and solution

Finding a room often involves checking several sources and contacting owners separately. This project brings listings, search, location, enquiries, booking requests, and account dashboards into one application.

The website helps:

- **Renters** find places using location, type, budget, and other listing details.
- **Owners** publish and manage places and respond to enquiries and booking requests.
- **Administrators** manage accounts and listing availability, remove listings, and review owner profiles.

## 3. Technology used

| Part | Technology | Purpose |
|---|---|---|
| Frontend | React, JavaScript, Vite | Interactive website and page routing |
| UI | Ant Design, Tailwind CSS, CSS | Forms, tables, icons, responsive layout |
| HTTP client | Axios | Frontend-to-backend API requests |
| Backend | Node.js, Express | REST API and application rules |
| Database | MongoDB, Mongoose | Store accounts, listings, enquiries, bookings, reviews, and notifications |
| Authentication | JSON Web Token (JWT), HTTP-only cookie | Keep authenticated sessions |
| Password storage | bcrypt | Hash passwords before storing them |
| Photo upload | Multer | Receive image files in the backend |

## 4. Application architecture

```text
Renter / Owner / Admin
          |
          v
React website (Vite)
          |
          | HTTP requests through Axios
          v
Express REST API
          |
          | Authentication and role checks
          v
Controllers and application rules
          |
          | Mongoose models
          v
MongoDB
```

Some tasks also call external services:

```text
Backend -- PIN lookup --------------------> Zippopotam.us / India Post
Backend -- room-photo AI estimate --------> Sightengine
Backend -- password reset email ----------> Resend or Gmail SMTP
Browser -- directions link ----------------> Google Maps
Browser -- WhatsApp message draft ---------> WhatsApp Click-to-Chat
Browser -- optional current location ------> Device/browser geolocation
```

The backend waits for MongoDB to connect before starting its HTTP server.

## 5. User roles

### Renter

- Search available rooms, PGs, and flats.
- Filter by city/locality, PIN code, type, furnishing, rent, or nearby distance.
- View listing details and open map directions.
- Save available listings.
- Send an in-app enquiry or booking request.
- Track enquiries, booking and visit-request statuses, and in-app notifications.
- Submit a review after the owner accepts the renter's enquiry.

### Owner

- Create an owner account and publish a room, PG, or flat.
- Add address details, rent, deposit, furnishing, amenities, availability, contact phone, and GPS coordinates.
- Upload up to five room photos, subject to the configured AI-image check.
- View renter enquiries and booking requests in the owner dashboard.
- Review room visit requests and confirm or decline the requested time.
- Accept or decline an enquiry or booking request.
- Mark a listing as rented or available.
- Request a manual review of the owner profile.
- Complete the owner-account checklist, take a consent-based camera profile photo, and submit a PAN, Aadhaar, or Voter ID image for admin review.
- Submit an optional public Help & Support report about suspected fraud, safety concerns, or crime.

### Administrator

- View marketplace statistics and listings.
- Change listing availability or remove listings.
- View user accounts, change account roles, and enable/disable accounts.
- Review owner-profile requests as approved/reviewed or needing follow-up.
- View or moderate enquiries and reviews.
- View booking records.
- Review Help & Support reports and update their status. Only admins can disable an account.

**Important:** Admin review applies to the owner profile, not to the room or listing. The separate ID-image review does not compare faces or prove that a person legally owns a listed property.

For account completion, the owner chooses PAN, Aadhaar, or Voter ID and takes or uploads one image. The backend encrypts the image with AES-256-GCM before storing it with the owner record in MongoDB. Only authenticated administrators can view it or update the review status. The image is retained while the owner record exists and is removed with that record. The profile photo is separate and is not matched with the ID.

## 6. Main feature flows

### Email verification and password reset

1. During signup, the backend creates a renter or owner account in an unverified state and emails a one-time verification link.
2. The link expires after 24 hours. The user opens it and presses **Verify email address**; the backend checks the securely hashed token and activates email verification.
3. Login is blocked until the email is verified. A user can request another link from the signup confirmation page or the login page.
4. **Forgot password** remains a separate flow: the user requests a reset email, opens its 15-minute link, and chooses a new password.

Email delivery uses the configured Resend API or Gmail SMTP. Configure the provider and sender credentials in the backend environment; signup does not silently treat an undelivered verification email as success.

### Finding a room

1. The renter searches by location or chooses **Find near me** and grants device location permission.
2. For nearby search, the backend reverse-geocodes the coordinates to an Indian PIN code using OpenStreetMap Nominatim; the PIN is filled into the search form.
3. The browser sends the PIN and GPS coordinates to `GET /api/properties`, which returns listings matching that PIN or within 10 km.
4. The backend queries MongoDB for listings whose status is `Available` and sorts geolocated nearby results by approximate distance.
5. If reverse lookup cannot find a PIN code, the GPS-radius search still runs. Public search responses do not expose the owner's exact saved listing coordinates.
6. The renter opens a detail page and can use Google Maps to navigate to the listing's address.

Search results refresh when the page becomes active and periodically while it remains open. A room marked rented is excluded from public search.

### Publishing a listing

1. The owner fills out the listing form.
2. The owner can look up a PIN code to suggest locality, district, and state, then edit those fields.
3. The owner can separately grant browser permission to save GPS coordinates with the listing for nearby search.
4. The owner uploads room photos. The app requires consent before sending each image to Sightengine for an AI-generated-image estimate.
5. The listing is saved through `POST /api/properties`.

### Enquiry and WhatsApp

1. The renter submits an enquiry in the app.
2. The backend saves it and creates an in-app notification for the listing owner.
3. The renter may then open a prefilled WhatsApp Click-to-Chat message.
4. The renter must review and press **Send** in WhatsApp.

The website does not send a WhatsApp message silently and cannot confirm WhatsApp delivery. A renter may separately opt in to include a rounded, one-time approximate location in the message draft. A phone number cannot be used by this app to discover someone's location.

### Booking and availability

1. A signed-in renter selects a demo payment method and sends a booking request.
2. The backend stores a booking request with a fixed **₹500 simulated** amount.
3. The owner sees the request in the dashboard and can accept or decline it.
4. When accepted, the backend changes the listing status to `Rented`.
5. The listing disappears from search; an already-open detail page refreshes and reports that it is no longer available.

The payment is only a visual/test simulation. The app does not connect to a payment gateway, collect card/UPI credentials, charge money, or transfer funds.

### Room visit scheduling

1. A signed-in renter chooses a future date and time on an available listing and submits an optional note.
2. The visit request is saved with `Pending` status and appears in the owner's dashboard.
3. The owner confirms or declines the requested time.
4. The renter sees the updated status in their dashboard and receives an in-app notification.

This is a request/confirmation workflow, not a calendar integration. The owner and renter should use the provided owner contact details to coordinate any changes.

### Owner profile review

1. An owner requests profile review from the owner dashboard.
2. An administrator reviews the request and marks it reviewed/approved or needing follow-up.
3. This manual status refers only to the owner profile; the ID-image review below is separate and neither establishes property ownership.

### Owner account completion and ID-image review

1. The owner dashboard shows completion items for name/mobile, email, a private profile photo, and ID submission status.
2. The owner grants camera permission and consent, then captures one new profile photo. The screen does not provide a photo-file picker for this profile photo; it is served only to that signed-in owner.
3. For ID review, the owner selects PAN, Aadhaar, or Voter ID and takes an image with a mobile camera or uploads a JPEG, PNG, or WebP image up to 8 MB.
4. The backend validates the image signature and encrypts its bytes with AES-256-GCM using `OWNER_ID_ENCRYPTION_KEY` before storage in the owner's MongoDB record.
5. Admin-only API routes list document metadata, decrypt the image for in-dashboard viewing, and record the admin review outcome. Other owners and renters cannot fetch the ID image.

The ID image remains stored while its owner record exists; deleting the user record deletes the embedded encrypted image. Keep the encryption key secret, stable, and backed up securely. The profile photo is not compared to the ID and camera capture is not a liveness test. Admin review does not establish legal ownership of a rental listing.

### Help and support reports

1. A visitor can report suspected fraud, safety concerns, or crime using the Help & Support section below the public search results; signing in is not required.
2. The report includes a category and a description, with optional suspected-account contact, listing link, and reporter contact details.
3. The report is visible only in the admin dashboard. Admins can mark it new, reviewing, resolved, or no action.
4. Submitting a report never disables an account. If an admin determines action is appropriate, the admin can disable an account from the dashboard's People tab. A report is an allegation, not proof.

The report form is not an emergency service and does not notify police or guarantee a response. People facing immediate danger should contact local emergency services.

## 7. APIs and services used

### Internal backend API

The website calls the Express API. In local development, it normally runs at `http://localhost:3030`; the frontend base URL is configured with `VITE_BASE_URL`.

`{id}` and `{propertyId}` below are MongoDB document IDs. Routes marked **Signed in** require an authenticated account. Routes marked **Admin** require an administrator account.

#### Accounts and authentication — `/api/user`

| Method and route | Access | Purpose |
|---|---|---|
| `POST /api/user/signup` | Public | Create a renter or owner account |
| `POST /api/user/login` | Public | Check credentials and issue an HTTP-only login cookie |
| `POST /api/user/verification/resend` | Public | Resend a verification email by email address |
| `POST /api/user/verification/confirm` | Public | Confirm an email using the one-time link token |
| `POST /api/support/reports` | Public | Submit a fraud, safety, or crime report; contact details are optional |
| `POST /api/user/identity-document` | Signed-in owner | Submit a consented PAN, Aadhaar, or Voter ID image for admin review |
| `POST /api/user/profile/photo` | Signed-in owner | Save a consented JPEG captured by the browser camera |
| `GET /api/user/profile/photo` | Signed-in owner | Read the current owner's private profile photo |
| `GET /api/admin/owner-identity-documents` | Admin | List ID submission metadata |
| `GET /api/admin/owner-identity-documents/{id}/image` | Admin | Decrypt and view one owner's submitted ID image |
| `PATCH /api/admin/owner-identity-documents/{id}` | Admin | Set the ID review status |
| `GET /api/user/logout` | Public | Clear the login cookie |
| `GET /api/user/session` | Signed in | Check session and return the current profile |
| `GET /api/user/profile` | Signed in | Get the current profile |
| `PUT /api/user/profile` | Signed in | Update name, mobile number, and renter preferences |
| `POST /api/user/forgot-password` | Public | Request a password-reset email with a 15-minute link |
| `POST /api/user/verify-token` | Bearer reset token | Validate a password-reset token |
| `PUT /api/user/change-password` | Bearer reset token | Change password using the reset token |
| `GET /api/user/favorites` | Signed in | List saved, currently available places |
| `PUT /api/user/favorites/{propertyId}` | Signed in | Save or unsave an available place |
| `POST /api/user/verification/request` | Signed-in owner | Request manual owner-profile review |
| `GET /api/user/get` | Admin | List user accounts |
| `PUT /api/user/role/{id}` | Admin | Change an account role |
| `PUT /api/user/status/{id}` | Admin | Enable or disable an account |
| `GET /api/admin/support/reports` | Admin | List support reports |
| `PATCH /api/admin/support/reports/{id}` | Admin | Update a support report status |

#### Property listings — `/api/properties`

| Method and route | Access | Purpose |
|---|---|---|
| `GET /api/properties` | Public | Search available listings |
| `GET /api/properties/{id}` | Public | Get details for an available listing |
| `POST /api/properties` | Signed-in owner | Create a listing |
| `GET /api/properties/mine` | Signed in | Get listings owned by the current account |
| `PUT /api/properties/{id}` | Signed in; owner of listing or admin | Update listing details or availability |
| `DELETE /api/properties/{id}` | Signed in; owner of listing or admin | Remove a listing and related enquiry/review/saved references |
| `POST /api/properties/images` | Signed in as owner/admin | Upload and AI-screen one image; multipart fields are `image` and `consent=true` |
| `DELETE /api/properties/images` | Signed in as owner/admin | Remove an unused uploaded image; JSON body contains its `url` |
| `GET /uploads/{filename}` | Public static file | Display an uploaded listing photo |

Search query parameters include:

- `q`, `city`, `locality`, `postalCode`
- `type` (`PG`, `Room`, or `Flat`)
- `furnishing`, `minRent`, `maxRent`
- `latitude`, `longitude`, `radiusKm` for nearby search
- `page`, `limit` for pagination

#### Enquiries — `/api/inquiries`

| Method and route | Access | Purpose |
|---|---|---|
| `POST /api/inquiries` | Signed in | Send an enquiry with `propertyId` and message |
| `GET /api/inquiries/mine` | Signed in | List enquiries sent by the current renter |
| `GET /api/inquiries/received` | Signed-in owner | List enquiries for the current owner's listings |
| `PATCH /api/inquiries/{id}` | Owner of enquiry or admin | Set status to `Responded`, `Accepted`, or `Declined` |

#### Booking requests — `/api/bookings`

| Method and route | Access | Purpose |
|---|---|---|
| `POST /api/bookings` | Signed-in renter | Request a booking with message and demo method (`upi`, `card`, or `net_banking`) |
| `GET /api/bookings/mine` | Signed-in renter | List the renter's booking requests |
| `GET /api/bookings/received` | Signed-in owner | List booking requests for the owner's listings |
| `PATCH /api/bookings/{id}` | Signed-in owner | Accept or decline a pending request |
| `GET /api/bookings/admin` | Admin | View booking records |

#### Room visit requests — `/api/visits`

| Method and route | Access | Purpose |
|---|---|---|
| `POST /api/visits` | Signed-in renter | Request a future visit with `propertyId`, `scheduledAt` (ISO date/time), and optional message |
| `GET /api/visits/mine` | Signed in | List visit requests created by the current renter |
| `GET /api/visits/received` | Signed-in owner | List visit requests for the current owner's listings |
| `PATCH /api/visits/{id}` | Signed-in owner | Confirm or decline a pending visit request |

#### Reviews, notifications, location, assistant

| Method and route | Access | Purpose |
|---|---|---|
| `GET /api/reviews/{id}` | Public | Get listing reviews and rating summary |
| `POST /api/reviews/{id}` | Signed-in renter | Submit a rating/comment after an accepted enquiry |
| `GET /api/notifications` | Signed in | Get recent in-app notifications and unread count, including visit updates |
| `PATCH /api/notifications/{id}/read` | Signed in | Mark one notification read |
| `PATCH /api/notifications/read-all` | Signed in | Mark all notifications read |
| `GET /api/location/pincode/{pincode}` | Public | Look up an Indian six-digit PIN code |
| `POST /api/assistant/chat` | Public | Ask the free rules-based listing assistant for matches |

#### Administrator tools — `/api/admin`

All `/api/admin` routes require an administrator account.

| Method and route | Purpose |
|---|---|
| `GET /api/admin/overview` | Get dashboard totals and popular-city listing/rent summaries |
| `GET /api/admin/properties` | List marketplace listings |
| `PATCH /api/admin/properties/{id}` | Change listing fields, such as availability |
| `DELETE /api/admin/properties/{id}` | Remove a listing |
| `GET /api/admin/inquiries` | List marketplace enquiries |
| `PATCH /api/admin/inquiries/{id}` | Update an enquiry status |
| `DELETE /api/admin/inquiries/{id}` | Remove an enquiry |
| `GET /api/admin/reviews` | List reviews |
| `DELETE /api/admin/reviews/{id}` | Remove a review |
| `GET /api/admin/owner-verification` | List owner-profile review requests |
| `PATCH /api/admin/owner-verification/{id}` | Set owner review status to `approved`, `rejected`, or `pending` |

There is intentionally no room/listing-verification endpoint. Administrators manage listing availability and removal, but profile review applies to owners.

### External APIs and browser integrations

| Service | How the project uses it | Important note |
|---|---|---|
| Zippopotam.us | First attempt at Indian PIN-code lookup | Free public lookup; availability is not guaranteed |
| India Post PIN-code service | Fallback PIN-code lookup | Used if the first lookup cannot return data |
| OpenStreetMap Nominatim | Reverse-geocodes nearby-search coordinates to an Indian PIN code | Public service; lookup can fail or lack a PIN for some locations |
| Offline Mathura PIN directory | Fallback for several Mathura PIN codes | Small built-in sample, not a full postal database |
| Sightengine `genai` model | Estimates whether an uploaded photo may be AI-generated | Requires backend credentials; free testing/personal use is documented, production may be paid |
| Google Maps directions URL | Opens directions to a listing address | Uses a URL; no Google Maps API key or route calculation by this app |
| WhatsApp Click-to-Chat (`wa.me`) | Opens a prefilled message to the listing phone | Renter must press Send; no delivery receipt |
| Browser Geolocation API | Optional renter nearby search and owner listing GPS capture | Requires browser permission; owner listing coordinates are not exposed in public listing APIs |
| Resend API or Gmail SMTP | Sends password-reset emails | Resend is used if configured; Gmail SMTP is the fallback |

The in-app assistant is **not a generative AI chatbot**. It uses simple rules and current available listing data to identify likely matches. It does not call an LLM API.

## 8. Data stored in MongoDB

The main collections/models are:

- **User:** name, mobile, email and verification status, password hash, role, account status, saved listing IDs, preferences, and owner-profile review status.
- **Property:** owner, title/description, type, city/state/locality/PIN, private GPS point, address, rent/deposit, bedrooms, furnishing, availability, amenities, photo URLs, contact phone, and listing status.
- **Inquiry:** listing, renter, owner, message, and enquiry status.
- **Booking:** listing, renter, owner, message, pending/accepted/declined status, and demo payment metadata.
- **Visit:** listing, renter, owner, requested date/time, optional message, and pending/confirmed/declined status.
- **Review:** listing, renter, owner, rating, comment, and verified-enquiry marker.
- **Notification:** recipient, actor, message, type, read status, and dashboard link.

Passwords are hashed with bcrypt. Email-verification tokens are random, expire after 24 hours, and only their SHA-256 hashes are stored in MongoDB. Existing accounts created before this verification feature remain usable; newly registered accounts must verify their email before login. Public listing responses omit the exact GPS point. Listing photo files are stored on the backend's local disk in `Backend/uploads` during local development; the database stores the photo URL. Owner profile photos are stored separately under `Backend/private_uploads` and served only through the authenticated owner route.

## 9. Environment configuration

Do not commit `.env` files or paste secret values into reports, screenshots, or chat. If a Sightengine secret was exposed in an earlier screenshot and has not been rotated yet, revoke it and generate a new one before the demo.

| Variable | Where | Purpose |
|---|---|---|
| `DB_URL` | `Backend/.env` | MongoDB connection string |
| `AUTH_SECRETE` | `Backend/.env` | Secret used to sign login JWTs (the existing code spells this variable with this exact name) |
| `FORGOT_TOKEN_SECRET` | `Backend/.env` | Secret used for password-reset tokens |
| `ENVIRONMENT` | `Backend/.env` | Cookie behavior; use `DEV` for local development |
| `DOMAIN` | `Backend/.env` | Frontend base URL for email-verification and password-reset links |
| `SENDER_EMAIL` | `Backend/.env` | Sender address for verification and password-reset emails |
| `RESEND_API_KEY` | `Backend/.env`, optional | Selects Resend for sending email when configured |
| `SENDER_PASSWORD` | `Backend/.env`, Gmail fallback | Gmail SMTP app password when Resend is not configured |
| `SIGHTENGINE_API_USER` | `Backend/.env` | Sightengine API user for the image check |
| `SIGHTENGINE_API_SECRET` | `Backend/.env` | Sightengine API secret; backend only |
| `OWNER_ID_ENCRYPTION_KEY` | `Backend/.env` | Base64-encoded 32-byte AES key for identity images; backend only |
| `PUBLIC_API_URL` | `Backend/.env`, deployment | Public backend origin used to create photo URLs behind a proxy |
| `VITE_BASE_URL` | `frontend/.env` | Backend API URL, for example `http://localhost:3030` |
| `DEMO_OWNER_PASSWORD` | `Backend/.env`, only when seeding | Password for the local demo owner account; at least 8 characters |
| `DEMO_OWNER_EMAIL` | `Backend/.env`, optional seed setting | Demo owner email override |
| `SEED_MATHURA` | Shell environment, only when seeding | Must equal `true` to run the sample seed script |
| `CONFIRM_REMOTE_SEED` | Shell environment, only for deliberate remote seeding | Must equal `true` to allow the seed script on a non-local MongoDB URL |

Photo uploads require valid Sightengine credentials and user consent. If the service is not configured or unavailable, uploads fail rather than skipping the check. Local-disk image storage must be replaced with persistent/cloud storage before deploying to an ephemeral serverless platform.

## 10. Run locally

Prerequisites: Node.js 18 or newer and access to MongoDB.

1. Add the backend variables above to `Backend/.env`. Do not include real credentials in your college submission or source control.
2. Add `VITE_BASE_URL=http://localhost:3030` to `frontend/.env`.
3. In PowerShell terminal 1:

   ```powershell
   cd Backend
   npm install
   npm run dev
   ```

4. In PowerShell terminal 2:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

5. Open the Vite URL, normally `http://localhost:5173`. For cookie authentication during local development, use the same loopback hostname for frontend and backend (`localhost`, or `127.0.0.1`) consistently.

Useful frontend checks:

```powershell
cd frontend
npm run lint
npm run build
```

### Optional Mathura sample data

The sample seed is opt-in. It creates/updates a demo owner and clearly labeled sample listings; it does not create real offers.

```powershell
cd Backend
$env:SEED_MATHURA = "true"
npm run seed:mathura
Remove-Item Env:SEED_MATHURA
```

Configure `DEMO_OWNER_PASSWORD` first. Do not seed a remote/production database unless it is intentional and `CONFIRM_REMOTE_SEED=true` is set.

## 11. What this project does not do

- No real Razorpay/UPI/card payment processing. The ₹500 amount is simulated.
- No silent WhatsApp delivery, automated WhatsApp sending, or WhatsApp delivery confirmation.
- No location lookup from a phone number and no live location tracking.
- The app stores encrypted PAN, Aadhaar, or Voter ID images for owners who consent and submit them. Only administrators can view those images. Configure secure MongoDB access, backups, and encryption-key handling before production use.
- The ID review is manual; it does not compare the ID photo to the separate profile photo, establish liveness, or prove property ownership.
- No guaranteed AI-image authenticity. Sightengine returns a probability estimate; the current rule rejects scores at or above `0.80`, but both false positives and false negatives are possible.
- No independent verification of each property listing. Admin review is for owner profiles, not listing verification.
- No real LLM-based assistant. Room recommendations use basic matching rules.
- No Android app package yet. The current deliverable is a responsive web application.
- No connected calendar, automatic appointment reminders, or rescheduling workflow for visits.
- Local photo storage is not production-ready for ephemeral/serverless hosting.

## 12. Presentation notes

### Short presentation script

> “My project is Where Is My Room, a room-rental marketplace for renters, owners, and administrators. I built the frontend with React and the backend with Node.js and Express. MongoDB stores user accounts, listings, enquiries, visit requests, booking requests, reviews, and notifications. Renters can search by location and budget, contact owners, request room visits, and request bookings. Owners manage listings and respond to requests. When a booking is accepted, the room becomes unavailable in search. The app also supports PIN lookup, Google Maps directions, optional WhatsApp handoff, and an optional Sightengine image check. Payments are simulated only, and the AI photo detector gives an estimate rather than proof.”

### Likely viva questions

**Q: What is the main purpose of the project?**  
A: To connect people looking for a room, PG, or flat with owners who have a place to rent, using a single searchable marketplace.

**Q: Why did you use React?**  
A: React lets the interface be built from reusable components and update the page when search results or dashboard data changes.

**Q: Why Express and Node.js?**  
A: Express provides API routes and middleware for processing requests, checking login roles, and applying marketplace rules.

**Q: Why MongoDB and Mongoose?**  
A: MongoDB stores flexible listing and account documents. Mongoose defines their schemas, validation, and relationships between records.

**Q: How does authentication work?**  
A: Passwords are hashed with bcrypt. After successful login, the server issues a JWT in an HTTP-only cookie. Protected routes validate the token and, where needed, the account role.

**Q: How do you calculate nearby listings?**  
A: The browser requests permission for its coordinates. The API filters listings with saved coordinates within the selected radius and calculates approximate distance. The renter's location is not saved to their profile.

**Q: How does a booking affect availability?**  
A: The booking starts as pending. When its owner accepts it, the backend changes the listing status to `Rented`; public search only returns `Available` listings.

**Q: Is the booking payment real?**  
A: No. The ₹500 amount and payment-method choice are a visual simulation. The app does not take or transfer money.

**Q: Is the assistant generative AI?**  
A: No. It extracts simple filters such as place type, PIN code, and budget, then matches those against available listings.

**Q: Does the photo checker prove an image is real?**  
A: No. It estimates whether a photo is AI-generated. The app rejects scores of 0.80 or higher, but the result can be wrong.

**Q: Who can see an owner ID image?**  
A: Only authenticated admins can view it through the admin dashboard. The app encrypts the image in MongoDB and retains it while the owner record exists. It does not perform face matching or prove property ownership.

**Q: Does the app send WhatsApp messages automatically?**  
A: No. It opens a prefilled WhatsApp message. The renter reviews it and presses Send.

**Q: What would you improve next?**  
A: Use durable cloud storage for uploaded photos, add visit reminders and reporting, improve automated testing, and integrate a real payment provider only after production requirements and security are reviewed.

## 13. Suggested live demo

1. Show the public search and apply a city/type/rent filter.
2. Open a listing, inspect its details, and demonstrate Google Maps directions.
3. Sign in as an owner, create or show a listing, and demonstrate the photo-upload consent/check flow if Sightengine is configured.
4. Sign in as a renter and send an enquiry or demo booking request.
5. Show the request in the owner's dashboard and accept it.
6. Request a room visit as a renter, then confirm it as the owner and show the renter's updated visit status.
7. Return to renter search and show that the rented listing is no longer available.
8. Show the admin dashboard's **Owner review** tab and clarify that it reviews owners, not rooms.
9. State clearly that demo payment, WhatsApp handoff, AI photo score, and manual owner review each have the limitations described above.
