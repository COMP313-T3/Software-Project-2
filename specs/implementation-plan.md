# TopSend Implementation Plan

## 1. Objective

This implementation plan converts the accepted TopSend specification into a dependency-ordered execution sequence. It follows the MVP and preserves the documented constraints from the project proposal, user stories, and requirements documents, including the approved role names, story IDs, and the rule that AI remains advisory and never writes official competition data.

## 2. Wave Structure

| Wave | Name | Scope | Gate |
|---|---|---|---|
| 0 | Foundations | Project scaffolding, shared types, auth contracts, env config, DB schema contracts | Contracts reviewed; no business logic implemented |
| 1 | Domain Core | User roles, gym records, competition, division, route models, scoring rules | Domain invariants reviewed; unit tests green |
| 2 | Application Layer | Auth service, gym onboarding, competition management, registration service | Business logic unit tests green |
| 3 | API Layer | REST endpoints, request validation, auth middleware, error mapping | API contract tests pass |
| 4 | Real-Time and Integration | Socket.IO leaderboard and scorecard updates, Google Maps adapter, result event handling | Integration tests against stubs pass |
| 5 | Analytics and AI | Route statistics, scorecard aggregation, AI route assistant adapter | Data inference tests and fallbacks verified |
| 6 | Verification | E2E flows, edge-case tests, performance checks | All ACs pass |
| 7 | Production Readiness | CI pipeline, deployment configuration, runbooks, alerting | Pre-release checklist passes |

## 3. Dependency Graph

```mermaid
flowchart TD
    subgraph W0["Wave 0: Foundations"]
        T001["T-001<br/>Project scaffolding and shared contracts"]
    end
    subgraph W1["Wave 1: Domain Core"]
        T002["T-002<br/>Role and user domain model"]
        T003["T-003<br/>Competition, division and route domain"]
    end
    subgraph W2["Wave 2: Application Layer"]
        T004["T-004<br/>Authentication and authorization service"]
        T005["T-005<br/>Gym onboarding and admin approval flow"]
        T006["T-006<br/>Competition management and registrations"]
    end
    subgraph W3["Wave 3: API Layer"]
        T007["T-007<br/>API layer and request validation"]
    end
    subgraph W4["Wave 4: Real-Time and Integration"]
        T008["T-008<br/>Real-time live leaderboard"]
        T009["T-009<br/>Google Maps competition discovery adapter"]
        T010["T-010<br/>Score entry and official result pipeline"]
    end
    subgraph W5["Wave 5: Analytics and AI"]
        T011["T-011<br/>Route statistics and AI explanations"]
        T012["T-012<br/>Scorecard and competition discovery UX"]
    end
    subgraph W6["Wave 6: Verification"]
        T013["T-013<br/>End-to-end verification and QA"]
    end
    subgraph W7["Wave 7: Production Readiness"]
        T014["T-014<br/>Production readiness"]
    end
    T001 --> T002
    T001 --> T003
    T002 --> T004
    T002 --> T005
    T003 --> T006
    T004 --> T006
    T004 --> T007
    T005 --> T007
    T006 --> T007
    T003 --> T008
    T007 --> T008
    T007 --> T009
    T003 --> T010
    T006 --> T010
    T007 --> T010
    T008 --> T011
    T010 --> T011
    T007 --> T012
    T008 --> T012
    T011 --> T012
    T009 --> T013
    T012 --> T013
    T013 --> T014
```

## 4. Per-Task Briefs

### T-001: Project scaffolding and shared contracts
- Wave: 0
- Objective: establish repository, toolchain, and shared API/domain contracts
- Implements: FR-001, FR-002, FR-004, FR-009
- Authorized files: package config, app bootstrap, shared DTOs, auth constants, environment files
- Inputs from prior waves: none
- Outputs/contracts: app structure, auth contract, user-role enum, competition DTO contract
- Definition of done: app boots locally; shared contracts documented and reviewed
- Tests required: build passes, contract validation checks pass

### T-002: Role and user domain model
- Wave: 1
- Objective: define user, role, and gym onboarding domain objects
- Implements: FR-001, FR-002, FR-003, US-001, US-002, US-034, US-035
- Authorized files: user model, role model, admin request model, gym model
- Inputs from prior waves: T-001 contracts
- Outputs/contracts: user entity schema, role assignment rules, approval state model
- Definition of done: role invariants and validation rules defined and unit tested
- Tests required: domain tests for user creation and approval states

### T-003: Competition, division and route domain
- Wave: 1
- Objective: model competitions, divisions, route data, and score metadata
- Implements: FR-004, FR-005, FR-006, FR-010
- Authorized files: competition model, division model, route model, score format model
- Inputs from prior waves: T-001
- Outputs/contracts: competition schema, division assignment schema, official route schema
- Definition of done: core invariants validated; competition cannot exist without proper gym linkage
- Tests required: unit tests for model integrity and validation rules

### T-004: Authentication and authorization service
- Wave: 2
- Objective: implement login, session creation, and role enforcement
- Implements: FR-001, NR-002
- Authorized files: auth controller, auth service, role guard, session persistence
- Inputs from prior waves: T-002
- Outputs/contracts: login endpoint, role guard behavior, session payload
- Definition of done: valid credentials login successfully; unauthorized users are blocked
- Tests required: auth tests, RBAC tests, negative path tests

### T-005: Gym onboarding and admin approval flow
- Wave: 2
- Objective: enable visitor gym requests and admin review/approval
- Implements: FR-002, FR-003, US-034, US-035
- Authorized files: request controller, approval logic, admin review pages or modules
- Inputs from prior waves: T-002
- Outputs/contracts: request submission contract, approval state transitions
- Definition of done: pending request created; admin can approve or reject; no unauthorized access granted
- Tests required: approval workflow tests and role validation

### T-006: Competition management and registrations
- Wave: 2
- Objective: let GYM_ADMIN create events and let CLIMBER register for available events
- Implements: FR-004, FR-005, FR-009, NR-004
- Authorized files: competition service, registration service, division service
- Inputs from prior waves: T-003, T-004
- Outputs/contracts: competition creation response, registration result, capacity validation
- Definition of done: event is linked to the correct gym, registration respects open/closed state and capacity
- Tests required: registration logic and capacity tests

### T-007: API layer and request validation
- Wave: 3
- Objective: expose CRUD and action endpoints with validation and consistent error mapping
- Implements: FR-003, FR-004, FR-005, FR-006, FR-009, FR-010
- Authorized files: route handlers, DTO validation, middleware, error serializer
- Inputs from prior waves: T-004, T-005, T-006
- Outputs/contracts: REST endpoint contract, standardized API errors
- Definition of done: endpoints align with documented contract and consent to role restrictions
- Tests required: contract tests, validation tests, 400/401/403/404 scenarios

### T-008: Real-time live leaderboard
- Wave: 4
- Objective: push official rankings, and each Climber's own scorecard, to live clients through Socket.IO
- Implements: FR-011, NR-001
- Authorized files: socket server, leaderboard publisher, client subscription logic
- Inputs from prior waves: T-007, T-003
- Outputs/contracts: live leaderboard event schema, subscription flow
- Definition of done: standings update when result data changes; public and private visibility rules hold
- Tests required: socket integration tests and leaderboard consistency tests

### T-009: Google Maps competition discovery adapter
- Wave: 4
- Objective: provide map-based competition view with graceful failure handling
- Implements: FR-008, NR-003
- Authorized files: map adapter service, fallback component, marker model
- Inputs from prior waves: T-007
- Outputs/contracts: map service contract, error fallback state
- Definition of done: map loads under normal conditions and fails gracefully under outage
- Tests required: success and failure simulation tests

### T-010: Score entry and official result pipeline
- Wave: 4
- Objective: support attempts, sends, flashes, and score recalculation, for the results a Gym Administrator records in Result entry and each Climber records on their scorecard
- Implements: FR-010, NR-004, US-019, US-031
- Authorized files: scoring service, result controller, result validation logic
- Inputs from prior waves: T-003, T-006, T-007
- Outputs/contracts: official result record, score calculation output
- Definition of done: valid results persist, invalid or partial submissions are rejected, winner calculations are consistent
- Tests required: scoring tests, duplicate and partial-save tests

### T-011: Route statistics and AI explanations
- Wave: 5
- Objective: compute completion rate, average attempts, flash rate, and recommend route actions
- Implements: FR-012, AC-018, AC-019
- Authorized files: analytics service, recommendation engine, AI adapter, route stats query service
- Inputs from prior waves: T-010, T-008
- Outputs/contracts: route-statistics output, AI prompt context for each page the chatbot opens on, recommendation response model
- Definition of done: AI uses official competition data only; no direct mutation of official results or grades; the chatbot opens inside the scorecard, leaderboard, Route statistics, and Result entry pages
- Tests required: route stats tests, AI guardrail tests, prompt-injection tests, recommendation tests

### T-012: Scorecard and competition discovery UX
- Wave: 5
- Objective: present user-facing discovery, event details, scorecards, and competition state
- Implements: FR-007, FR-011, US-025, US-028, US-031
- Authorized files: competition detail pages, list view, scorecard screens
- Inputs from prior waves: T-007, T-008, T-011
- Outputs/contracts: event detail data with the start and end times, scorecard sheet format, filter state
- Definition of done: discovered events and scorecards match official records and role visibility rules; the scorecard and leaderboard open to Climbers at the start time
- Tests required: UI and API integration tests

### T-013: End-to-end verification and QA
- Wave: 6
- Objective: validate entire MVP workflows and edge cases
- Implements: all FRs and acceptance criteria
- Authorized files: integration tests, regression suites, load/performance scripts
- Inputs from prior waves: all outputs and contracts
- Outputs/contracts: validation evidence and pass/fail results per AC
- Definition of done: all critical ACs and NFRs pass
- Tests required: full regression suite, responsive checks, auth checks, data integrity checks

### T-014: Production readiness
- Wave: 7
- Objective: ensure deployable, observable, and recoverable release
- Implements: NFR-001 through NFR-006 and release tooling
- Authorized files: CI pipeline, environment configs, runbooks, alerts, monitoring rules
- Inputs from prior waves: T-013 results
- Outputs/contracts: deployment checklist, observability configuration, release runbook
- Definition of done: release evidence approved and deployment configuration validated
- Tests required: infrastructure smoke tests, deployment validation, alert checks

## 5. Wave Gates

### Wave 0 gate
- Shared contracts approved
- No production logic yet
- App scaffold and environment documented

### Wave 1 gate
- Domain invariants approved
- Unit tests for user, gym, competition, and route models pass

### Wave 2 gate
- Auth, admin approval, and registration logic verified
- No unauthorized access to protected features

### Wave 3 gate
- API contract tests pass
- Request validation and error mapping consistent

### Wave 4 gate
- Live leaderboard and result pipeline verified by integration tests
- Google Maps fallback tested

### Wave 5 gate
- AI recommendations are grounded in official competition data
- No mutation of official result sources or grades

### Wave 6 gate
- Full scenario catalog passes
- All critical acceptance criteria are green

### Wave 7 gate
- Release config and runbooks approved
- Deployment checklist passes before production go-live

## 6. Critical Path

The critical path for the MVP is:

Authentication -> Gym onboarding approval -> Competition setup -> Divisions and routes -> Result entry -> Leaderboard and scorecards -> AI route assistant

This path matches the dependency order in the project MVP documentation and ensures that AI recommendations are based on real, official competition data rather than speculative or pre-competition state.

## 7. Final fixes from the team's review

These changes come from the team's review of the built system on 2026-11-09 (specs.md, Section 16). Changes 1 to 7 and 9 to 12 change existing stories and requirements, so they add no task to the graph above. Change 8 is the onboarding tips, a UI/UX addition rather than a user story, which needs only login (T-001) and the shared layout. Each is built with its tests, and the specs and contracts are updated first.

| Order | Change | Implements | Depends on | Tests required |
|---|---|---|---|---|
| 1 | Division names come from Open, Beginner, Youth, and Advanced | FR-005, US-012, US-014 | T-003 | Division API tests for each name, another name, and a duplicate; form tests for the list |
| 2 | Competition start time, set on Create competition and Competition details | FR-004, US-012, US-013 | T-003, T-006 | Validation tests for the time; create and update tests; time zone tests across a clock change |
| 3 | Countdown to the start, and the scorecard, leaderboard, and AI Route Assistant open at the start time | FR-011, FR-012, US-020, US-028, US-030, US-031, US-032, US-033 | 2, T-008 | API tests for before and after the start, for each role; live update tests; countdown and unlock tests in the web app |
| 4 | Scorecard as a scrollable scorecard sheet with attempts against the limit | FR-011, US-031 | T-012 | Sheet tests for every result state, recording, and filters; checks at 360px, 768px, and 1440px |
| 5 | A Climber's leaderboard shows their own division | FR-011, US-020, US-032 | T-008 | Leaderboard page tests for a ranked, a waitlisted, and an unregistered Climber, and for a Gym Administrator |
| 6 | AI Route Assistant as a chatbot inside pages, with a welcome and suggested questions | FR-012, US-023, US-033 | 3, T-011 | API tests for the page, the earlier messages, and every refusal; prompt-injection and injection-style input tests; chatbot tests for opening, sending, loading, errors, and the first-time welcome |
| 7 | Text and controls 15% smaller on phones | NR-005 | All pages | Checks of every logged-in page at 360px and 390px for overflow, text size, and tap targets |
| 8 | Step-by-step onboarding tutorial for each role, opened once per account and again from Onboarding tips | FR-001, AC-023 | T-001 | API tests for reading and saving the tutorial's state, for each role and without a login; tutorial tests for each role's steps, the spotlight, Next, Back, Skip, reopening, phone screens, and the keyboard |
| 9 | Opacity setting for the scorecard sheet's white background, from 10% to 100% | FR-011, US-031 | 4 | Sheet tests for the setting, keeping it in the browser, storage that can't be used, and the filters over the rows; checks at 360px, 768px, and 1440px, and of the printed sheet |
| 10 | Collapsible sidebar on desktop for every role | NR-005 | All pages | Layout tests for collapsing and opening it for each role, the focus, keeping the choice until logout, and storage that can't be used; checks at 768px and 1440px, and that phones keep their menu |
| 11 | Competition end time, set on Create competition and Competition details, with Climbers' scoring closing then and a countdown to it during the competition | FR-004, FR-011, US-012, US-013, US-028, US-030, US-031, US-032 | 2, 3 | Validation tests for the time and its order; create and update tests; scoring tests before, during, and after the competition, with and without an end time; countdown tests in the web app |
| 12 | Warnings 15 and 5 minutes before the end, the scorecard closing at the end, and the final leaderboard with every division | FR-011, US-030, US-031, US-032 | 11 | API and live update tests for the scorecard before and after the end, and for the AI's pages; warning tests for each threshold, once each, and for a page opened late; page tests for moving to the final leaderboard, going back, and the final standings |

## 8. Mobile scorecard layout and attempt tracking

These changes come from the team's review of the scorecard on phones on 2026-11-11, and the decision that day to drop every refresh button and keep every page current by itself (specs.md, Section 16, Version 1.3). They change existing stories and requirements, so they add no task to the graph above. Each is built with its tests, and the specs and contracts are updated first.

| Order | Change | Implements | Depends on | Tests required |
|---|---|---|---|---|
| 1 | Attempt circles on the scorecard sheet, one for each allowed attempt, in place of the Add attempt and Undo buttons | FR-011, US-031 | Section 7, change 4 | Tests of the circle rules for every result state; sheet tests for marking, sending, clearing, the attempt limit, a save in progress, and a failed save; checks of the tap size at 360px and 390px |
| 2 | The sheet shows 10 problems at a time, with a button for each range of 10 problems | FR-011, US-031 | 1 | Tests of the page rules; sheet tests for the ranges, Previous and Next, the filters with the pages, and a live update on another page; a check that the printed sheet has every problem |
| 3 | Sections above the scorecard's problems, the leaderboard's standings, and the Manage users list fold into a bar on phones | FR-011, NR-005, US-008, US-020, US-031, US-032 | 1 | Tests for opening and closing each bar, keeping the choice until logout, and storage that can't be used; checks at 360px, 390px, 768px, and 1440px that nothing folds on larger screens |
| 4 | The scorecard and the leaderboard have no refresh button | FR-011, US-020, US-031, US-032 | Section 7, change 3 | Page tests that the button is gone and that reconnecting is still offered when live updates stop |
| 5 | Onboarding steps for the circles, and on phones for the sections that fold | FR-001, AC-023 | 1, 3 | Tests of each role's steps on a phone and on a larger screen; tutorial tests for the new steps |
| 6 | The API announces what each successful write changed, and the `/updates` Socket.IO namespace tells the roles whose pages show it, without the data | NR-004 | None | Tests of the announcement rule for every write path; namespace tests for each role, the competition, the 300 ms grouping, a refused or ended login, and a database problem during the login check |
| 7 | A read a page makes by itself doesn't count as the user's activity | NR-004, US-001 | 6 | API tests that an automatic read keeps the session's timing, and that a write or another header value still counts; client tests that only the reads after a live update carry the header |
| 8 | Every other logged-in page reloads by itself and has no refresh button, never over input that isn't saved | NR-004, US-003 to US-011, US-013 to US-022, US-024 to US-030, US-035 | 6, 7 | Page tests for each page: the button is gone, a change it shows reloads it, other changes and other competitions don't, a failed reload keeps what it shows, lost access hides it, and unsaved input, a confirmation, or a save in progress makes it wait |

## 9. Fixes from the Iteration 2 acceptance testing

These changes come from the team's acceptance testing of Iteration 2 on 2026-11-19 (specs.md, Section 16, Version 1.4). They change existing stories and requirements, so they add no task to the graph above.

| Order | Change | Implements | Depends on | Tests required |
|---|---|---|---|---|
| 1 | Registration closes at the competition's start time: the API refuses it, every page shows it closed, and a Gym Administrator can't reopen it unless the start moves later | FR-009, US-013, US-028 | None | API tests for registering before, at, and after the start and the end; list, event, status, and My Events tests for the closed status; form tests for reopening after the start |
| 2 | Competitions move from upcoming to past, and into Competition history, at their end time | FR-004, US-011, US-024, US-025, US-030 | None | Tests of the upcoming and past filters at today's end times, and of the discovery filters; tests that a page left open reloads at a start or end |
| 3 | Competition history links to the final leaderboard and to route statistics with the AI Route Assistant | US-024 | 2 | Page tests for the links |
| 4 | System settings for access request emails, the login lock, maintenance mode, and the maintenance message | FR-003, US-010 | None | API tests for saving and checking each setting; login, refresh, sign-up, and gym request tests in maintenance mode; email tests for the setting on, off, and failing; page tests for the new settings and the notice on every logged-in page |

## 10. Final release features

These stories were added for the final release on 2026-12-15 (specs.md, Section 16, Version 1.5). Each is built on its own branch with its tests, and the specs and contracts are updated first.

| Order | Change | Implements | Depends on | Tests required |
|---|---|---|---|---|
| 1 | The final results API: the final rankings of an ended, published competition for its own Gym Administrators | FR-013, US-037 | US-020, US-024 | API tests for the rankings and their order, shared places, the fields left out, the end time, a draft, a cancelled competition, and another gym's competition |
| 2 | The PDF, CSV, and PNG files made in the browser, and their file names | FR-013, US-037 | 1 | Tests of the CSV rows, quoting, and cells kept from running as formulas; the PDF's pages, text, and structure; the picture's layout; and the file names |
| 3 | Download results on the leaderboard and in Competition History, with the format, the divisions, what to include, and a preview | FR-013, US-037 | 1, 2 | Page tests that it appears only after the end, that each format downloads the right file and says so, and that a refusal from the server is explained |
| 4 | The private calendar link: making and replacing it, and the calendar it answers to a calendar app | FR-014, US-038 | US-030 | API tests for the link, its replacement, the calendar's events, reminders, a chosen few competitions, a download, cancelled and draft competitions, a deactivated account, another Climber's link, and the request limit |
| 5 | Add to calendar for one competition, with Google Calendar, Apple Calendar, Outlook, and a calendar file | FR-014, US-038 | 4 | Tests of the Google Calendar and Outlook addresses, and page tests that only upcoming competitions offer it, in the list and on the event page |
| 6 | Add all to calendar, as one calendar file or a calendar kept in sync | FR-014, US-038 | 4, 5 | Dialog tests for the competitions, the reminders, the file, the link, copying it, replacing it, and a failed read |
| 7 | Download results on a Climber's final leaderboard, with the Climber's final results API (specs.md, Section 16, Version 1.6) | FR-013, US-037 | 1, 3 | API tests for a registered Climber, every registration status, a public leaderboard, a Climber who isn't registered, the end time, a draft, a cancelled competition, and another role; page tests that it appears only on the final leaderboard and downloads the Climber's final results |
