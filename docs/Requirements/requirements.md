# Functional and Non-Functional Requirements

## Overview

This document defines the functional and non-functional requirements for TopSend.

The functional requirements explain what TopSend must do. The non‑functional requirements explain how well TopSend should work, in areas such as performance, security, reliability, usability and maintainability. I believe this covers all aspects.

Each functional requirement links to one or more user stories from user_stories markdown file. The requirements can be traced back to the original user needs. Feel free to refer to the user stories for details.

TopSend has:

- 14 Functional Requirements
- 6 Non-Functional Requirements

The requirements cover the TopSend features: authentication, gym onboarding, system administration, competition management, competition discovery, Google Maps, registration, scoring, live results, statistics, AI assistance, final results downloads, and calendars. These features will guide our development.

---

# Functional Requirements

## Feature Area 1: Authentication and User Onboarding

This feature area covers login, Climber account creation, and the process for a gym representative to request Gym Administrator access.

| ID | Requirement | Related User Stories | Acceptance Conditions |
|----|-------------|----------------------|-----------------------|
| FR-001 | The system shall provide one shared authentication process for ADMIN, GYM_ADMIN, and CLIMBER accounts and shall provide access based on the user's assigned role. | US-001 | 1. Registered users can log in using valid credentials. 2. Invalid credentials do not allow access. 3. After login, the system identifies the user's role. 4. Users can only access features allowed for their role. 5. The first time a user opens TopSend, a step-by-step onboarding tutorial for their role opens and spotlights each feature it explains; once finished or skipped, it opens again only from Onboarding tips. |
| FR-002 | The system shall allow a Guest to create a CLIMBER account or submit a request to register a gym or receive GYM_ADMIN access. Gym Administrator access shall only become active after approval by an ADMIN. | US-002, US-034, US-035, US-036 | 1. A Guest can create a CLIMBER account while Climber sign-up is on. 2. A Guest can submit a gym or Gym Administrator access request. 3. A submitted Gym Admin request is stored as pending. 4. An ADMIN can approve or reject the request. 5. Approval allows the user to complete GYM_ADMIN account setup. 6. Rejected requests do not receive GYM_ADMIN access. |

---

## Feature Area 2: System Administration

This feature area covers platform-level management performed by the System Administrator.

| ID | Requirement | Related User Stories | Acceptance Conditions |
|----|-------------|----------------------|-----------------------|
| FR-003 | The system shall allow an ADMIN to manage registered gyms, Gym Administrator accounts, platform users, access permissions, and available system settings. | US-003, US-004, US-005, US-006, US-007, US-008, US-009, US-010, US-035 | 
1. ADMIN can view registered gyms and users. 
2. ADMIN can manage Gym Administrators connected to a gym. 
3. ADMIN can view and update permitted gym and user information. 
4. ADMIN can deactivate accounts when permitted. 
5. Non-ADMIN users cannot access System Administration features. 
6. ADMIN can change the platform's name and turn Climber sign-up on or off. |

---

## Feature Area 3: Competition Management

This feature area allows Gym Administrators to create and manage bouldering competitions for their assigned gym.

| ID | Requirement | Related User Stories | Acceptance Conditions |
|----|-------------|----------------------|-----------------------|
| FR-004 | The system shall allow a GYM_ADMIN to create and manage bouldering competitions for their assigned gym, including the event name, date, start and end times, description, participant capacity, scoring settings, starting divisions, and registration status. A competition is held at its gym's location. | US-011, US-012, US-013, US-014 | 1. GYM_ADMIN can create a competition for their assigned gym. 2. Required competition information can be saved. 3. The competition is connected to the correct gym. 4. The maximum participant capacity can be stored. 5. Registration can be opened or closed when supported by the competition settings. |
| FR-005 | The system shall allow a GYM_ADMIN to create competition divisions, each chosen from Open, Beginner, Youth, and Advanced, and manage Climbers registered for the selected event. | US-014, US-015 | 1. GYM_ADMIN can create divisions by choosing a name from the four division names. 2. Registered Climbers can be viewed for the selected competition. 3. A registered Climber can be assigned to a division. 4. A Climber's division can be changed when permitted. 5. Division and Climber information remains connected to the correct competition. |
| FR-006 | The system shall allow a GYM_ADMIN to create and manage boulder problems for a competition, including route name or number, official V-grade, point value, and route notes. | US-016, US-017 | 1. GYM_ADMIN can create a boulder problem. 2. The route is connected to the selected competition. 3. An official V-grade can be assigned. 4. A point value is entered for each boulder problem. 5. Authorized Gym Administrators can update permitted route information. 6. AI does not automatically change the official route grade. |

---

## Feature Area 4: Competition Discovery

This feature area allows Climbers to find upcoming competitions using either a normal list or a map.

| ID | Requirement | Related User Stories | Acceptance Conditions |
|----|-------------|----------------------|-----------------------|
| FR-007 | The system shall allow a CLIMBER to discover available competitions and view them in a list containing basic event information, measure their distance from a chosen starting point, and choose their order. | US-025, US-026 | 1. Upcoming competitions can be displayed. 2. Each event shows its competition name, gym, date, and location. 3. Available search or filtering options can be applied. 4. Selecting a competition opens its Event Details page. 5. A starting point can be the Climber's current location, a place they search for, or their saved location, and each event then shows its distance. 6. The list can keep only the events within a chosen distance. 7. The list can be ordered soonest first, closest first, by most Climbers joined, by most spaces left, or randomly. |
| FR-008 | The system shall integrate with the Google Maps API to provide a Competition Map View that displays available competition locations and allows Climbers to open the related event information. | US-027 | 1. A Climber can open the Competition Map View. 2. Available competitions appear as map markers. 3. Each marker represents the location connected to the correct competition. 4. Selecting a marker displays basic competition information. 5. The Climber can continue from the selected marker to the Event Details page. 6. With a starting point, the map shows it and the chosen distance around it. |

---

## Feature Area 5: Competition Registration

This feature area manages event registration and the relationship between a Climber and a specific competition.

| ID | Requirement | Related User Stories | Acceptance Conditions |
|----|-------------|----------------------|-----------------------|
| FR-009 | The system shall allow a logged-in CLIMBER to view event registration information and register for an available competition while respecting participant capacity and registration rules. | US-028, US-029, US-030 | 1. The Climber can view the event date, location, divisions, capacity, and remaining spaces. 2. The Climber can select an available division. 3. Registration is allowed only while registration is open and space is available. 4. Confirmed registrations cannot exceed the maximum participant capacity. 5. The Climber can view their registration status. 6. Registered competitions can be associated with the Climber's account. |

---

## Feature Area 6: Scoring and Live Results

This feature area handles official competition scoring, result entry, leaderboard information, and Climber scorecards.

| ID | Requirement | Related User Stories | Acceptance Conditions |
|----|-------------|----------------------|-----------------------|
| FR-010 | The system shall allow a GYM_ADMIN to configure a competition's scoring settings and record official Climber results including attempts, sends, and flashes where supported, and allow a CLIMBER to record their own attempts and sends on their scorecard while the competition is on. | US-018, US-019, US-031 | 1. The deduction per failed attempt and the maximum number of attempts can be set for the competition. 2. GYM_ADMIN can select a registered Climber and competition route. 3. Attempts and successful sends can be recorded. 4. Flash results can be recorded when supported. 5. The system calculates the official score using the competition's scoring settings. 6. AI cannot create or modify official results. 7. A Climber can record only their own results, from the competition's start until its end time, and a GYM_ADMIN can correct them. |
| FR-011 | The system shall display official competition results through a live leaderboard and individual Climber scorecards, which open to Climbers at the competition's start time. | US-020, US-021, US-030, US-031, US-032 | 1. The leaderboard displays rankings using official scores. 2. Rankings update after official results change. 3. Climbers can view their own scorecard. 4. Scorecards display completed and unfinished routes and recorded results. 5. Guests can view a public leaderboard when public viewing is enabled. 6. Public users cannot modify competition results. 7. The scorecard is a scrollable scorecard sheet over the competition's background, and each problem shows its attempts against the attempt limit, such as 2/6. 8. A Climber's leaderboard shows their own division, and a Gym Administrator can choose which division to view. 9. Until the competition's start time, a Climber's event shows a countdown to the start, and only the registration status can be opened. 10. The Climber can set the opacity of the scorecard sheet's white background from 10% to 100%. 11. While the competition is on, a Climber's event, scorecard, and leaderboard show a countdown to its end time, and Climbers can't record results after it. 12. A Climber gets a warning 15 minutes and 5 minutes before the end time. 13. From the end time, the Climber's scorecard is closed, and their final leaderboard shows every division, with their own place highlighted. 14. While scoring is open, a Climber marks their attempts on circles, one for each attempt the competition allows: red for a failed attempt, green for the top, and empty when unused, and tapping the last marked circle again clears it. 15. The scorecard sheet shows 10 problems at a time, with a button for each range of 10 problems, and printing prints every problem. 16. The scorecard and the leaderboard have no refresh button, because they update live, and they offer to reconnect when live updates stop. |

---

## Feature Area 7: Analytics and AI

This feature area uses competition results to calculate route statistics and provide AI-supported explanations and recommendations.

| ID | Requirement | Related User Stories | Acceptance Conditions |
|----|-------------|----------------------|-----------------------|
| FR-012 | The system shall calculate route statistics from official competition results and allow Gym Administrators and Climbers to use AI-assisted features that explain available competition data and provide route recommendations, through a chatbot inside the scorecard, leaderboard, Route statistics, and Result entry pages. | US-022, US-023, US-024, US-033 | 1. The system can calculate completion rate, average attempts, and flash rate from recorded results. 2. Gym Administrators can ask questions about route performance. 3. Climbers can ask for route recommendations based on available competition data. 4. Climbers can ask about the current point difference between their score and a target ranking. 5. AI responses use available official competition information. 6. AI cannot change official scores, results, rankings, winners, or route grades. 7. The chatbot opens on My scorecard and the leaderboard for Climbers, and on Route statistics, Result entry, and the Live leaderboard for Gym Administrators, and already knows the competition, the page, and the user's role. 8. A first-time welcome and clickable suggested questions show what can be asked. 9. AI cannot reveal another user's private information, another gym's data, passwords, tokens, API keys, or server settings, and none of them is sent to it. |

---

## Feature Area 8: Final Results Downloads

This feature area lets a gym keep and share a competition's official final rankings outside TopSend.

| ID | Requirement | Related User Stories | Acceptance Conditions |
|----|-------------|----------------------|-----------------------|
| FR-013 | The system shall allow a GYM_ADMIN to download the final rankings of a competition at their gym, and a CLIMBER to download them from their final leaderboard, once it has ended, as a PDF document, a CSV spreadsheet, or a PNG image. | US-037 | 1. Download results is offered on the leaderboard and in Competition History once a published competition has ended, and on a CLIMBER's final leaderboard. 2. The GYM_ADMIN can choose the format and every division or one division, and sees a preview first. 3. The positions, shared places, and totals match the final leaderboard. 4. The file is named after the competition. 5. Final results are refused before the end and for a draft or a cancelled competition. 6. Only the competition's own GYM_ADMIN users, and CLIMBER users who registered for it or can see its public leaderboard, can download them, and the files contain no email addresses or account IDs. 7. Downloading does not change any official result. |

---

## Feature Area 9: Calendars

This feature area lets Climbers keep the competitions they registered for in their own calendar.

| ID | Requirement | Related User Stories | Acceptance Conditions |
|----|-------------|----------------------|-----------------------|
| FR-014 | The system shall allow a CLIMBER to add the upcoming competitions they registered for to a personal calendar, one at a time or all at once, through Google Calendar, Outlook, a calendar file, or a private calendar link that stays in sync with TopSend. | US-038 | 1. Each upcoming competition in My Events and its event page offers Google Calendar, Apple Calendar, Outlook, and a calendar file. 2. The entry has the name, the date with the start and end time in Toronto time, the gym and its address, the registration status and division, and a link back to the event. 3. Add all to calendar adds every chosen upcoming competition, with reminders 1 day before, 2 hours before, both, or none. 4. A private calendar link keeps the calendar in sync with changes, cancellations, and new registrations. 5. The link shows only the Climber's own competitions, can be replaced, and stops working when the account is deactivated. 6. Ended, draft, and cancelled competitions aren't offered to add. |

---

# Non-Functional Requirements

## Performance

These requirements define how quickly important TopSend features should respond during normal use.

| ID | Requirement | Related User Stories | Measurable Criteria |
|----|-------------|----------------------|---------------------|
| NR-001 | Standard TopSend pages and common user actions shall respond within an acceptable amount of time during normal use. | US-001, US-012, US-019, US-025, US-028, US-031, US-032 | During testing, at least 95% of normal page loads and standard user actions shall complete within 3 seconds, excluding delays caused by unavailable third-party services. |

---

## Security

This requirement protects authenticated accounts and role-based features.

| ID | Requirement | Related User Stories | Measurable Criteria |
|----|-------------|----------------------|---------------------|
| NR-002 | TopSend shall protect authenticated features and user credentials from unauthorized access. | US-001, US-002, US-003, US-006, US-011, US-025, US-034, US-035 | 1. 100% of protected-page authorization tests shall reject users without the required role. 2. User passwords shall not be stored as plain text. 3. An unauthenticated Guest shall not be able to access protected ADMIN, GYM_ADMIN, or CLIMBER pages. 4. A Climber's current location shall only be used for the search that asks for it, and shall never be stored, logged, or put in the page address. |

---

## Google Maps API Performance and Reliability

This requirement specifically covers the quality and reliability of the Google Maps-based competition-discovery feature.

| ID | Requirement | Related User Stories | Measurable Criteria |
|----|-------------|----------------------|---------------------|
| NR-003 | The Competition Map View shall provide usable feedback when Google Maps data is loading or when the Google Maps service cannot be reached. | US-027 | 1. Under normal network conditions, the Map View shall display the map and available markers or show a loading/error state within 5 seconds. 2. If Google Maps cannot load, TopSend shall display a clear error message instead of a blank or broken page. 3. A Google Maps failure shall not prevent the user from accessing the Competition List View. |

---

## Reliability and Data Integrity

This requirement makes sure important competition data remains correct when results, registrations, or other records are saved.

| ID | Requirement | Related User Stories | Measurable Criteria |
|----|-------------|----------------------|---------------------|
| NR-004 | TopSend shall maintain the integrity of competition registrations, official results, scores, and rankings when data is saved or an operation fails, and every logged-in page shall show the latest saved data without a refresh button. | US-003 to US-011, US-013 to US-022, US-024 to US-032, US-035 | 1. A successfully saved registration or official result shall still be present after the page is refreshed. 2. A failed save shall not create a partial or duplicate result. 3. Leaderboard and scorecard values shall match the latest successfully saved official results during testing. 4. After a save, every open page that shows the changed data, for a user allowed to see it, shall reload it by itself within 3 seconds, keep showing what it had while it reloads, and never reload over input that isn't saved. |

---

## Usability and Responsiveness

TopSend is intended to work on desktop, tablet, and mobile devices.

| ID | Requirement | Related User Stories | Measurable Criteria |
|----|-------------|----------------------|---------------------|
| NR-005 | TopSend shall provide a responsive interface that keeps the main user workflows usable on common desktop, tablet, and mobile screen sizes. | All User Stories | 1. Core pages shall be tested at approximately 360px mobile, 768px tablet, and 1440px desktop widths. 2. Primary controls and content shall remain accessible at each tested width. 3. Core pages shall not require horizontal page scrolling at the tested screen sizes. 4. On phones (screens under 768px wide), the logged-in pages show their text and controls 15% smaller than on larger screens, with no text under 11px and form fields at 16px. 5. On screens 768px wide and wider, logged-in users can collapse the sidebar to a slim strip and open it again, and the browser keeps that choice until they log out. 6. On phones, the sections above the scorecard sheet's problems, above a leaderboard's standings, and above the Manage users list fold into a bar that opens and closes. They start folded, the browser keeps each choice until the user logs out, and nothing folds on screens 768px wide and wider. |

---

## Maintainability and Error Handling

This requirement helps the development team identify and fix problems during development and testing.

| ID | Requirement | Related User Stories | Measurable Criteria |
|----|-------------|----------------------|---------------------|
| NR-006 | TopSend shall handle application errors in a consistent way and provide enough information for the development team to identify failed operations without exposing technical details to normal users. | All User Stories | 1. Application errors shall display a user-readable error message when an operation fails. 2. Server-side errors shall be logged with a timestamp and enough context to identify the failed operation. 3. Internal stack traces or sensitive technical information shall not be displayed to normal users. |

---

# Requirements Summary

TopSend contains a total of:

**14 Functional Requirements**

- FR-001: Authentication and Role Access
- FR-002: Account Creation and Gym Administrator Onboarding
- FR-003: System Administration
- FR-004: Competition Management
- FR-005: Divisions and Climbers
- FR-006: Boulder Problem Management
- FR-007: Competition Discovery and List View
- FR-008: Google Maps Competition Discovery
- FR-009: Competition Registration
- FR-010: Competition Scoring and Result Entry
- FR-011: Live Competition Experience
- FR-012: Statistics and AI Route Assistant
- FR-013: Final Results Downloads
- FR-014: Calendars

**6 Non-Functional Requirements**

- NR-001: Performance
- NR-002: Security
- NR-003: Google Maps API Performance and Reliability
- NR-004: Reliability and Data Integrity
- NR-005: Usability and Responsiveness
- NR-006: Maintainability and Error Handling

The requirements maintain traceability to the TopSend User Stories and include the Google Maps functional and non-functional requirements requested during professor feedback.
