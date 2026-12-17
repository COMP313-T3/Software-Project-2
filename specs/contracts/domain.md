# TopSend Domain Model

## 1. Domain overview

The TopSend domain focuses on competition management, role-based access, scoring, and route intelligence. It is based on the user stories, requirements, and MVP definition in the documentation and intentionally separates official competition data from AI guidance.

Every entity is a MongoDB document, except LeaderboardEntry and RouteStatistics, which are calculated from official results when they're asked for. An entity's ID is `_id`, an ObjectId that the API sends as a 24-character string, and a field that refers to another entity holds that entity's `_id`. Dates are sent as ISO 8601 strings. The database sets `createdAt` and `updatedAt`.

## 2. Core entities

### User

```ts
interface User {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  passwordHash: string;
  role: 'ADMIN' | 'GYM_ADMIN' | 'CLIMBER';
  isActive: boolean;
  dateOfBirth?: string;
  gender?: 'MALE' | 'FEMALE' | 'PREFER_NOT_TO_SAY';
  phone?: string;
  address?: string;
  postalCode?: string;
  country?: string;
  location?: { type: 'Point'; coordinates: [number, number] };
  termsAcceptedAt?: string;
  termsVersion?: string;
  onboardingSeenAt?: string;
  createdAt: string;
  updatedAt: string;
}
```

**Invariants**
- A User must have exactly one active role at a time.
- A VISITOR is someone without an account, so VISITOR is never stored as a role.
- Passwords must not be stored in plain text. `passwordHash` is an argon2id hash and is never sent to the client.
- Emails are stored in lowercase and are unique.
- `dateOfBirth`, `gender`, `phone`, `address`, `postalCode`, `country`, `termsAcceptedAt`, and `termsVersion` are required for CLIMBER accounts and come from sign-up. `country` is an ISO 3166-1 alpha-2 code. `location` is the optional map pin, a GeoJSON point in `[longitude, latitude]` order. Competition discovery can start from it (US-025).
- `onboardingSeenAt` is when the user first finished or skipped the onboarding tutorial (AC-023). It's set once, by the user themselves, and never cleared. Until it's set, the tutorial opens by itself when they open TopSend.
- Visitors cannot access protected resources without authentication.

### Gym

```ts
interface Gym {
  _id: string;
  name: string;
  location: string;
  status: 'PENDING' | 'ACTIVE' | 'INACTIVE';
  adminIds: string[];
  mapPoint?: { type: 'Point'; coordinates: [number, number] };
  createdAt: string;
  updatedAt: string;
}
```

**Invariants**
- The name and location together are unique, ignoring case. Each must include a letter, not only numbers or symbols.
- `adminIds` lists the Users who administer the gym. A gym can have none, one, or many. A User can be added only while their account is an active GYM_ADMIN with an APPROVED GymAdminRequest for this gym. One GYM_ADMIN account manages one gym, the one its request was approved for.
- `mapPoint` is the gym's optional map pin, a GeoJSON point in `[longitude, latitude]` order, which a System Administrator chooses on Add gym or Gym details. The API sends it as `coordinates: { lat, lng }`, or `null` when no pin is set. The gym's competitions are pinned there on the Map View, and distance searches measure from it, so the competitions of a gym without a pin don't show in distance searches.
- The gym's competitions dated today or later always have its location. Changing the gym's location changes theirs, saving one of them gives it the gym's location, and so does starting the API, for any that missed a change. Past competitions keep the location they were held at, unless one is moved to a new date.
- A Gym Administrator can manage a gym's competitions only while the gym is ACTIVE.
- A competition can be created only for an ACTIVE gym. Deactivating a gym keeps its competitions but takes them out of competition discovery and Event Details, stops new registrations, and stops its Gym Administrators from managing them until the gym is activated again. A Climber who registered can still check their registration status.

### GymAdminRequest

```ts
interface GymAdminRequest {
  _id: string;
  requestType: 'NEW_GYM' | 'EXISTING_GYM';
  contact: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    jobTitle?: string;
  };
  proposedGym?: { name: string; location: string };
  gymId?: string;
  details?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  setupTokenHash?: string;
  setupLinkExpiresAt?: string;
  setupCompletedAt?: string;
  userId?: string;
  createdAt: string;
  updatedAt: string;
}
```

**Invariants**
- A Visitor sends a request without an account (US-034). `contact` is how a System Administrator reaches them: the first and last name, the email (stored in lowercase), and the phone are required, and the job title is optional. `details` is optional, up to 1000 characters.
- A NEW_GYM request carries `proposedGym`, the gym's name and location. No Gym exists until the request is approved, which registers the gym as ACTIVE and sets `gymId` to it. An EXISTING_GYM request carries the `gymId` of a registered gym.
- A new request is refused while its email has a TopSend account, a PENDING request, or an APPROVED request whose account setup isn't done.
- A request cannot grant admin access without System Administrator approval. Only an ADMIN reviews a request, and only once: `reviewedBy`, `reviewedAt`, and for a rejection an optional `rejectionReason` of up to 500 characters, which the applicant's email includes.
- Approval is refused when the email already has a TopSend account, when the proposed gym has been registered since the request was sent, or when the selected gym no longer exists.
- Approval emails a setup link that works once and expires after 7 days. Until setup is done, an ADMIN can send a new link, which replaces the old one and also lasts 7 days. Only a SHA-256 hash of its token is stored (`setupTokenHash`), and it is never sent to the client. Completing setup creates the applicant's GYM_ADMIN account, adds it to the gym's `adminIds`, sets `userId` and `setupCompletedAt`, and removes the link.
- Rejected requests must not create GYM_ADMIN privileges.
- An APPROVED request for a gym is what allows a User to be assigned to that gym, whether by account setup or by an ADMIN.
- Requests saved before `contact` was collected have none. They can't be approved, rejected, or sent a setup link.
- An ADMIN can delete a REJECTED request, and a PENDING one without contact details. APPROVED requests are kept, since the applicant's account and gym depend on them.
- A request still PENDING 30 days after `submittedAt` is deleted automatically.

### Competition

```ts
interface Competition {
  _id: string;
  gymId: string;
  name: string;
  date: string;
  startTime?: string;
  endTime?: string;
  location: string;
  description?: string;
  capacity: number;
  registrationStatus: 'OPEN' | 'CLOSED';
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED';
  createdBy: string;
  scoring?: {
    deductionPercent: number;
    maxAttempts: number;
    updatedBy: string;
    updatedAt: string;
  };
  mapPoint?: { type: 'Point'; coordinates: [number, number] };
  registrationVersion: number;
  publicLeaderboard: boolean;
  displaySettings?: {
    logo: string | null;
    background: 'mountains' | 'sea' | 'jungle' | 'forest' | 'desert' | 'night' | null;
    sponsors: string[];
  };
  createdAt: string;
  updatedAt: string;
}
```

**Invariants**
- A competition belongs to exactly one gym.
- The competition must remain associated with the gym that created it.
- A gym cannot have two competitions with the same name on the same date, ignoring case.
- `date` is a calendar date in Toronto, sent as `YYYY-MM-DD`. When a competition is created, or its date is changed, the date must be from today up to two years ahead.
- `startTime` is the time the competition starts on its date, in Toronto time, as 24-hour `HH:mm`, such as `10:00`. Every new competition has one, and a Gym Administrator can change it. A competition saved before start times existed has none, and counts as starting at 12:00 a.m. on its date until one is set. The API also sends `startsAt`, the same moment as an ISO-8601 timestamp, so a browser in any time zone counts down to the right moment. The clocks changing in spring or fall never moves a competition's start: it stays at the time the Gym Administrator chose.
- `endTime` is the time the competition ends on its date, in Toronto time, as 24-hour `HH:mm`, such as `18:00`, and it always comes after `startTime`. Every new competition has one, and a Gym Administrator can change it. A competition saved before end times existed has none, and counts as ending at the end of its date, 12:00 a.m. the next day, until one is set. The API also sends `endsAt`, the same moment as an ISO-8601 timestamp.
- Until a PUBLISHED competition's start, a Climber can see its details and their registration status, and nothing else of it: their scorecard, the leaderboard, live updates, and the AI Route Assistant are refused with 409 `COMPETITION_NOT_STARTED`, and so is the public leaderboard for a Visitor. A Gym Administrator of its gym is never held back. A Climber records their own results from the start until the end time, and the server refuses them after it. From the end time their scorecard is closed too: the scorecard, its live updates, and its chatbot are refused with 409 `SCORECARD_CLOSED`, and the leaderboard shows them the final standings of every division. A CANCELLED competition's scorecard stays readable.
- `capacity` is the maximum number of participants: a whole number from 1 to 1000, and never below the number of CONFIRMED registrations.
- A new competition is a DRAFT with registration CLOSED. It's held at its gym, so `location` is always its gym's location, and a Gym Administrator can't change it. `createdBy` is the Gym Administrator who created it.
- Opening registration on a DRAFT makes it PUBLISHED, so climbers can find it. Closing registration later keeps it PUBLISHED and stops new registrations.
- Registration can be opened only once the competition has at least one division, since a Climber chooses one to register.
- Registration closes for good at the competition's start time: from then on every page shows it CLOSED, whatever is saved, a Climber's registration is refused, and a Gym Administrator can't open it again unless they move the start later.
- A competition is upcoming until its end time in Toronto, and past from then on, so it moves to Competition history as soon as it ends. Its final leaderboard and its route statistics, with the AI Route Assistant, stay open from there.
- Capacity and registration state are enforced for event registration.
- `name` is up to 100 characters, `location` up to 200, and `description` up to 2000.
- `scoring` is set when the competition is created, to 20% and 5 attempts unless the Gym Administrator chooses other values, and can be changed on the Scoring page (US-018). The same settings apply to every problem and every division. A top scores the problem's `pointValue`, less `deductionPercent` percent of it for each failed attempt before the top, and a problem not topped within `maxAttempts` attempts scores 0. With 100 points, 20%, and 5 attempts, a top scores 100, 80, 60, 40, or 20. A Climber's total is the sum of their problem scores, equal totals share a place, and time never counts (the team's Week 3 model).
- `deductionPercent` is a whole number from 0 to 99, and `maxAttempts` a whole number from 1 to 20. The deduction times one less than the maximum attempts must stay below 100, so a top on the last attempt still scores. The scoring can't be changed once the competition is CANCELLED or its date has passed. A stored value without valid settings, such as `{ format, flashBonus }`, counts as not set. How a score that isn't a whole number is rounded is decided with result entry (US-019).
- `mapPoint` is a map pin saved with the competition itself, from before competitions used their gym's pin. New competitions don't get one. The Map View uses the gym's pin, and a competition's own pin only when its gym has none.
- `publicLeaderboard` lets anyone open the competition's leaderboard without logging in, and any Climber, from its start time, while it's PUBLISHED and its gym is ACTIVE (US-020). It's false until a Gym Administrator turns it on. Registered Climbers and the gym's Gym Administrators can always open the leaderboard.
- `displaySettings` is the competition's display customization (US-021): a logo, one of TopSend's six backgrounds or none for plain white, and sponsor images, each image an http or https address or an asset reference. A Gym Administrator replaces it whole, and anyone can read it for a PUBLISHED competition of an ACTIVE gym, since the scorecard sheet and the leaderboard use it.
- `registrationVersion` is an internal counter that is never sent to the client. Each registration advances it inside its transaction, and a capacity change is saved only when it hasn't moved, so capacity never drops below the CONFIRMED registrations even when both happen at once.

### Division

```ts
interface Division {
  _id: string;
  competitionId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}
```

**Invariants**
- A division belongs only to the selected competition.
- A competition can't have two divisions with the same name, ignoring case.
- A division's name is one of Open, Beginner, Youth, or Advanced, on Create competition and on Divisions and climbers alike (US-012, US-014), so a competition has at most four divisions. A division only shows who the category is meant for, so Open suits a competition for everyone, and any Climber can enter any of them.
- A division saved earlier under another name, such as Intermediate, keeps working: Climbers stay in it and can be moved into or out of it. No new division can be created with such a name.
- Division assignment must be valid for that competition: a Climber is only placed in a division of the competition they registered for.

### Route

```ts
interface Route {
  _id: string;
  competitionId: string;
  routeNumber: string;
  name?: string;
  grade: string;
  pointValue?: number;
  notes?: string;
  official: boolean;
  createdAt: string;
  updatedAt: string;
}
```

**Invariants**
- Route grade is an official setter-assigned value and cannot be automatically rewritten by AI.
- A route must belong to a valid competition, and it stays in that competition.
- A competition can't have two routes with the same number, ignoring case. The number identifies the route and is required, up to 40 characters. The name is optional, up to 50 characters.
- `grade` is an official V-grade from V0 to V17, such as V4. Every saved route is official.
- `pointValue` is a whole number from 0 to 10,000: what a top on the first attempt scores (US-018). A new route needs one. Routes saved before it was required may have none, and the Scoring page warns about them. `notes` are up to 2000 characters.

### Registration

```ts
interface Registration {
  _id: string;
  competitionId: string;
  climberId: string;
  divisionId: string;
  status: 'PENDING' | 'CONFIRMED' | 'WAITLIST';
  registeredAt: string;
  createdAt: string;
  updatedAt: string;
}
```

**Invariants**
- A climber cannot exceed the competition capacity.
- Duplicate registrations for the same competition and climber are rejected.
- A Climber chooses one of the competition's divisions to register (US-028). Any Climber can choose any division: a division shows how hard the competition is, and has no age, gender, or level rules.
- Only CONFIRMED registrations count as registered Climbers.
- A Gym Administrator can change a registration's division or remove the registration. The Climber's account and their other registrations stay.

### OfficialResult

A Climber's official result on one boulder problem of a competition (US-019, US-031).

```ts
interface OfficialResult {
  _id: string;
  competitionId: string;
  climberId: string;
  routeId: string;
  attempts: number;
  sends: 0 | 1;
  flash: boolean;
  officialScore: number;
  scoredWith: {
    pointValue: number;
    deductionPercent: number;
    maxAttempts: number;
  };
  source: 'CLIMBER' | 'GYM_ADMIN';
  createdBy: string;
  updatedBy: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}
```

**Invariants**
- A Climber has at most one result per problem: `competitionId`, `climberId`, and `routeId` are unique together, and they never change once the result is saved.
- `attempts` counts the attempts up to and including the top: a whole number from 0, and never above the competition's `maxAttempts`. `sends` is 1 for a top and 0 otherwise, and `flash` is a send on the first attempt.
- TopSend calculates `officialScore`, a whole number, from `scoredWith`: the problem's point value less `deductionPercent` of it for each failed attempt before the top. A flash keeps the full points, and a problem not topped within `maxAttempts` scores 0. A client never sends a score.
- `scoredWith` keeps the point value and scoring settings the score was calculated with. When the competition's scoring or a problem's point value changes, its results are scored again.
- `source` says where the result was first saved: `CLIMBER` on the Climber's scorecard, or `GYM_ADMIN` in Result entry. It never changes, so a result a Gym Administrator corrects keeps its source. `createdBy` is whoever saved it first, and `updatedBy` whoever changed it last.
- A Climber records only their own results, from a PUBLISHED competition's start until its end time, with scoring set, while their place is CONFIRMED, and only on problems with a point value. A Gym Administrator of the competition's gym records or corrects any confirmed Climber's result from the competition's date, unless it's cancelled.
- `version` goes up by one on every change, and a save only lands on the version it read, so two saves at once never lose an attempt. A save never leaves a partial or a second result behind.
- Results are authoritative, and AI features never create, change, or delete one.

### LeaderboardEntry

One Climber's place in their division's standings (US-020, US-032). Standings aren't stored: they're calculated from the official results each time a leaderboard is asked for, or a live update is sent.

```ts
interface LeaderboardEntry {
  entryId: string;
  rank: number;
  tied: boolean;
  climber: { firstName: string; lastName: string };
  totalScore: number;
  sends: number;
  flashes: number;
  attemptsToTops: number;
  problemsRecorded: number;
}
```

**Invariants**
- Only CONFIRMED registrations are ranked, each against the Climbers of its own division. `entryId` is the registration's ID, and a confirmed Climber without results has 0 points.
- Climbers are ranked by total score, highest first. Equal totals share a place, such as 1, 2, 2, 4, and are listed by last name, then first name. Sends, flashes, and attempts are shown but never break a tie.
- Leaderboard values come from official results only, so the same results always give the same standings.

### RouteStatistics

One route's statistics (US-022). They aren't stored: they're calculated from the route's official results each time Route statistics or the AI Route Assistant asks for them.

```ts
interface RouteStatistics {
  routeId: string;
  completionRate: number;
  averageAttempts: number;
  flashRate: number;
  calculatedAt: string;
}
```

**Invariants**
- Among the Climbers with a result on the route, `completionRate` is the share who topped it and `flashRate` the share who flashed it, from 0 to 1, and `averageAttempts` is their average number of attempts.
- A route without results has no statistics, and the page says so.
- Statistics never change a route's official grade.

### CalendarLink

A Climber's private calendar link (US-038): the token in the address their calendar app reads My Events from. The calendar itself isn't stored: it's built from the Climber's registrations each time the link is read.

```ts
interface CalendarLink {
  _id: string;
  userId: string;
  token: string;
  createdAt: string;
  updatedAt: string;
}
```

**Invariants**
- A Climber has at most one link, made the first time they ask for it. `userId` and `token` are each unique.
- `token` is 24 random bytes, written as 32 base64url characters. Replacing it makes a new one, and the old one stops working at once.
- The link reads only its own Climber's registrations, and nothing while their account is deactivated. Draft competitions are left out, and a cancelled one is marked cancelled.

### SystemSettings

The platform settings a System Administrator manages (US-010). There's one record, and until an ADMIN saves a setting, the defaults apply.

```ts
interface SystemSettings {
  _id: 'topsend';
  platformName: string;
  climberRegistrationEnabled: boolean;
  accessRequestEmails: boolean;
  failedLoginsBeforeLock: number;
  loginLockMinutes: number;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  createdAt: string;
  updatedAt: string;
}
```

**Invariants**
- `platformName` is up to 100 characters, `TopSend` by default.
- `climberRegistrationEnabled` is true by default. While it's false, Climber sign-up is refused.
- `accessRequestEmails` is false by default. While it's true, every active System Administrator is emailed about each new gym request.
- `failedLoginsBeforeLock` is a whole number from 3 to 20, 10 by default, and `loginLockMinutes` from 5 to 120, 15 by default. That many failed logins within 15 minutes lock an email for that many minutes.
- `maintenanceMode` is false by default. While it's true, only an ADMIN can log in or keep a session, and Climber sign-up and gym requests are refused.
- `maintenanceMessage` is up to 200 characters, empty by default. Every logged-in page shows it while it's set, and the maintenance refusals use it.
- A record saved before a setting existed reads that setting's default.

### Supporting records for login

These records support US-001 and are not part of the competition domain.

```ts
interface RefreshToken {
  _id: string;
  user: string;
  tokenHash: string;
  previousTokenHashes: string[];
  rotatedAt?: string;
  lastActiveAt: string;
  absoluteExpiresAt: string;
  expiresAt: string;
  createdAt: string;
}

interface PasswordResetToken {
  _id: string;
  user: string;
  tokenHash: string;
  expiresAt: string;
  createdAt: string;
}

interface LoginThrottle {
  _id: string;
  emailHash: string;
  attempts: number;
  windowStartedAt: string;
  lockedUntil?: string;
  expiresAt: string;
}
```

**Invariants**
- A RefreshToken is one login session on one device. Only hashes of its secrets are stored, and the secret changes on every refresh.
- A PasswordResetToken is one unused reset link. Only a hash of the link's token is stored, and using a link deletes every link of that account.
- A LoginThrottle counts failed logins for one email, stored as a SHA-256 hash. It has no link to a User, so a lock works the same way for an email without an account.
- MongoDB deletes each of these records after its `expiresAt`.

## 3. Aggregates and lifecycle

### User aggregate
- contains user profile and role metadata
- lifecycle: Visitor -> CLIMBER through sign-up (US-002), or Visitor -> GYM_ADMIN after a System Administrator approves their request and they complete account setup (US-034, US-035). The first time any user opens TopSend they see the onboarding tutorial, and their account then remembers it (AC-023).

### Gym aggregate
- contains gym metadata and assigned admins
- lifecycle: a gym an ADMIN adds is ACTIVE unless another status is chosen, and a gym registered by approving a NEW_GYM request is ACTIVE. An ADMIN can deactivate a gym, and can activate a PENDING or INACTIVE one.

### Competition aggregate
- contains competition metadata, divisions, route list, and registrations
- lifecycle: DRAFT -> PUBLISHED when its registration first opens. While PUBLISHED, registration can be OPEN or CLOSED. CANCELLED is kept for cancelled competitions; no story cancels one yet.

### Result aggregate
- contains the official results of a competition. Standings and route statistics are derived from them when asked for, and aren't stored
- lifecycle: recorded by the Climber on their scorecard or by a Gym Administrator in Result entry -> scored by TopSend -> sent to the live leaderboards and the Climber's live scorecard -> scored again when the scoring or a problem's points change -> final at the competition's end time, when the Climber's scorecard closes

## 4. Policy rules

- Only administrators or authorized gym staff may change official competition data. The one exception is a Climber's own results, which they record on their scorecard while the competition is on.
- AI can explain route difficulty, completion, and ranking difference but cannot update route grades, scores, or winners.
- A non-authorized user must never observe private scorecards or competition management functions.
- A competition with registration CLOSED, or one that is full, stays closed to further valid registrations.
- A Climber's current location is only used for the competition search that asks for it. It's never stored, so it isn't part of any entity.
- Before a competition's start time, a Climber sees a countdown to it, and only their registration status. The server applies the same rule to every request and live connection. While the competition is on, a Climber sees a countdown to its end time, when their scoring closes. They're warned 15 minutes and 5 minutes before it, and at the end time their scorecard closes for good and they see the final leaderboard.
- The AI Route Assistant is a chatbot inside the scorecard, leaderboard, Route statistics, and Result entry pages. It receives the least data a page's questions need, taken from the entities above after the role and access check, and it never receives a name, an email, an ID, a credential, or anything from another gym. Its conversations are not stored, so they aren't part of any entity.
- A Climber's calendar link only ever reads their own registrations, never another Climber's or anything a Gym Administrator manages (US-038).
- A competition's final results can be downloaded from its end time by its Gym Administrators, and by the Climbers who can see its final leaderboard: those who registered for it, or any Climber when its leaderboard is public (US-037). The file is made from the same standings as the leaderboard, so a download is never stored and never changes an official result.

## 5. Key domain decisions

- The system models official results as a trusted source of truth.
- AI-generated guidance is derived, not authoritative.
- Role and gym authorization are encoded as first-class invariants.
- Registration and scoring workflows remain separate to preserve data integrity.
- Opening a draft's registration also publishes it, so a Gym Administrator needs no separate publish step. Competition discovery (US-025) shows only PUBLISHED competitions.

## 6. Entity relationship diagram

The diagram follows the models in server/src/models and the entities above. LeaderboardEntry and RouteStatistics are calculated, not stored, so they aren't in it. PK marks an entity's `_id`, FK a field that holds another entity's `_id`, and UK a value that must be unique. A dotted line is a match that isn't stored as a reference.

```mermaid
erDiagram
    USER |o--o{ GYM_ADMIN_REQUEST : "is set up from"
    USER |o--o{ GYM_ADMIN_REQUEST : reviews
    GYM |o--o{ GYM_ADMIN_REQUEST : "is requested for or registered from"
    USER }o--o| GYM : administers
    GYM ||--o{ COMPETITION : hosts
    USER ||--o{ COMPETITION : creates
    USER |o--o{ COMPETITION : "sets scoring for"
    COMPETITION ||--o{ DIVISION : has
    COMPETITION ||--o{ ROUTE : has
    COMPETITION ||--o{ REGISTRATION : receives
    USER ||--o{ REGISTRATION : "registers as climber"
    DIVISION ||--o{ REGISTRATION : groups
    COMPETITION ||--o{ OFFICIAL_RESULT : records
    USER ||--o{ OFFICIAL_RESULT : "earns as climber"
    ROUTE ||--o{ OFFICIAL_RESULT : "is scored in"
    USER ||--o{ OFFICIAL_RESULT : "first saves"
    USER ||--o{ OFFICIAL_RESULT : "last changes"
    USER ||--o{ REFRESH_TOKEN : "logs in with"
    USER ||--o{ PASSWORD_RESET_TOKEN : "resets with"
    USER |o..o| LOGIN_THROTTLE : "matched by email hash"
    USER ||--o| CALENDAR_LINK : "reads My Events through"

    USER {
        string _id PK
        string firstName
        string lastName
        string email UK "lowercase"
        string passwordHash "argon2id, never sent"
        string role "ADMIN, GYM_ADMIN, CLIMBER"
        boolean isActive
        date dateOfBirth "required for climbers"
        string gender "required for climbers"
        string phone "required for climbers"
        string address "required for climbers"
        string postalCode "required for climbers"
        string country "required for climbers, ISO 3166-1"
        point location "optional map pin"
        date termsAcceptedAt "required for climbers"
        string termsVersion "required for climbers"
        date onboardingSeenAt "tutorial finished or skipped"
        date createdAt
        date updatedAt
    }
    GYM {
        string _id PK
        string name UK "unique with location, ignoring case"
        string location UK
        string status "PENDING, ACTIVE, INACTIVE"
        string_list adminIds FK "USER ids"
        point mapPoint "optional map pin, used by its competitions"
        date createdAt
        date updatedAt
    }
    GYM_ADMIN_REQUEST {
        string _id PK
        string requestType "NEW_GYM, EXISTING_GYM"
        string contact_firstName
        string contact_lastName
        string contact_email UK "lowercase, one PENDING request per email"
        string contact_phone
        string contact_jobTitle "optional"
        string proposedGym_name "NEW_GYM only"
        string proposedGym_location "NEW_GYM only"
        string gymId FK "EXISTING_GYM, or the gym registered on approval"
        string details "optional, up to 1000 characters"
        string status "PENDING, APPROVED, REJECTED"
        date submittedAt
        string reviewedBy FK "optional"
        date reviewedAt "optional"
        string rejectionReason "optional, up to 500 characters"
        string setupTokenHash UK "SHA-256, never sent"
        date setupLinkExpiresAt "7 days after the link is sent"
        date setupCompletedAt "optional"
        string userId FK "set when account setup is done"
        date createdAt
        date updatedAt
    }
    COMPETITION {
        string _id PK
        string gymId FK, UK
        string name UK "unique with gymId and date, ignoring case"
        date date UK "YYYY-MM-DD, Toronto"
        string startTime "HH:mm, Toronto, optional for older competitions"
        string endTime "HH:mm, Toronto, after startTime, optional for older competitions"
        string location "its gym's location"
        string description "optional"
        number capacity "1 to 1000"
        string registrationStatus "OPEN, CLOSED"
        string status "DRAFT, PUBLISHED, CANCELLED"
        string createdBy FK
        number scoring_deductionPercent "0 to 99, per failed attempt"
        number scoring_maxAttempts "1 to 20"
        string scoring_updatedBy FK
        date scoring_updatedAt
        point mapPoint "optional, saved before gym pins"
        number registrationVersion "internal, never sent"
        boolean publicLeaderboard "false until a Gym Admin turns it on"
        string displaySettings_logo "optional image address"
        string displaySettings_background "one of six backgrounds, or none"
        string_list displaySettings_sponsors "image addresses"
        date createdAt
        date updatedAt
    }
    DIVISION {
        string _id PK
        string competitionId FK, UK
        string name UK "Open, Beginner, Youth, or Advanced, unique with competitionId"
        date createdAt
        date updatedAt
    }
    ROUTE {
        string _id PK
        string competitionId FK, UK
        string routeNumber UK "unique with competitionId, ignoring case, up to 40 characters"
        string name "optional, up to 50 characters"
        string grade "official V-grade, V0 to V17"
        number pointValue "whole number from 0 to 10000, required for new routes"
        string notes "optional, up to 2000 characters"
        boolean official
        date createdAt
        date updatedAt
    }
    REGISTRATION {
        string _id PK
        string competitionId FK, UK "unique with climberId"
        string climberId FK, UK
        string divisionId FK "one of the same competition's divisions"
        string status "PENDING, CONFIRMED, WAITLIST"
        date registeredAt
        date createdAt
        date updatedAt
    }
    OFFICIAL_RESULT {
        string _id PK
        string competitionId FK, UK "unique with climberId and routeId"
        string climberId FK, UK
        string routeId FK, UK
        number attempts "up to the competition's maxAttempts"
        number sends "1 for a top, 0 otherwise"
        boolean flash "a send on the first attempt"
        number officialScore "calculated by TopSend"
        number scoredWith_pointValue
        number scoredWith_deductionPercent
        number scoredWith_maxAttempts
        string source "CLIMBER, GYM_ADMIN"
        string createdBy FK
        string updatedBy FK
        number version "goes up on every change"
        date createdAt
        date updatedAt
    }
    SYSTEM_SETTINGS {
        string _id PK "always topsend"
        string platformName "up to 100 characters"
        boolean climberRegistrationEnabled "false turns Climber sign-up off"
        boolean accessRequestEmails "emails Admins about new gym requests"
        number failedLoginsBeforeLock "3 to 20, 10 by default"
        number loginLockMinutes "5 to 120, 15 by default"
        boolean maintenanceMode "only ADMIN can log in while true"
        string maintenanceMessage "up to 200 characters, shown on every logged-in page"
        date createdAt
        date updatedAt
    }
    REFRESH_TOKEN {
        string _id PK
        string user FK
        string tokenHash "SHA-256"
        string_list previousTokenHashes
        date rotatedAt "optional"
        date lastActiveAt
        date absoluteExpiresAt
        date expiresAt "deleted once passed"
        date createdAt
    }
    PASSWORD_RESET_TOKEN {
        string _id PK
        string user FK
        string tokenHash UK "SHA-256"
        date expiresAt "deleted once passed"
        date createdAt
    }
    CALENDAR_LINK {
        string _id PK
        string userId FK, UK "USER id, a CLIMBER"
        string token UK "32 base64url characters"
        date createdAt
        date updatedAt
    }
    LOGIN_THROTTLE {
        string _id PK
        string emailHash UK "SHA-256 of the email"
        number attempts
        date windowStartedAt
        date lockedUntil "optional"
        date expiresAt "deleted once passed"
    }
```
