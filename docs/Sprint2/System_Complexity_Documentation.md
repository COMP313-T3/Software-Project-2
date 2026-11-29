# System Complexity Documentation

## Overview

For Iteration 2, one of the goals is to make sure TopSend is more than just a basic web application and includes features that are closer to a real production system.

Based on the complexity requirements, we reviewed TopSend in the following areas:

- Web accessibility
- Mobile web accessibility
- Native mobile implementation
- Cloud data and computation
- Unique implementation challenges

The table below shows which requirements are currently supported by TopSend.

| **Complexity Requirement** | **TopSend** |
| --- | --- |
| System/app is web accessible | Yes |
| System/app is mobile web accessible | Yes |
| At least one native mobile implementation | No |
| Accesses cloud data and/or performs computation using a cloud service | Yes |
| Includes unique implementation challenges | Yes |

---

## 1. Web Accessibility

**Status: Yes**

TopSend is a web-based application that users can access through a web browser.

The system has different features depending on the user's role:

- System Administrator
- Gym Administrator
- Climber
- Visitor

Users do not need to install TopSend on their computer to use the web application.

Some of the main web features include:

- User login and registration
- Competition management
- Competition discovery
- Competition registration
- Result entry
- Digital scorecards
- Live leaderboards
- Route statistics
- Competition history
- AI Route Assistant

Because the main application can be accessed through a web browser, TopSend meets the web accessibility requirement.

---

## 2. Mobile Web Accessibility

**Status: Yes**

TopSend is also designed to work through a mobile web browser.

We worked on responsive layouts so that the application can still be used properly on smaller screens.

Some examples include:

- Responsive navigation
- Mobile competition pages
- Mobile scorecard layout
- Collapsible information sections
- Larger attempt circles that are easier to tap
- Mobile leaderboard layout
- Mobile competition discovery
- Visitor Landing Page support for mobile screens

For example, on the Climber scorecard, some information can be folded into smaller sections so that more screen space can be used for the routes and attempt controls.

The application does not need to be downloaded from an app store for this. Users can access the same TopSend web application using their phone browser.

Because of this, TopSend meets the mobile web accessibility requirement.

---

## 3. Native Mobile Implementation

**Status: No**

TopSend currently does not have a native mobile application.

The project is a web-based application and does not include a separate Android or iOS application.

Although TopSend has a responsive mobile layout and can be used through a phone browser, this is still considered mobile web accessibility and not a native mobile implementation.

For example, we did not create:

- A separate Android application
- A separate iOS application
- An application that needs to be installed from the Play Store or App Store

Because of this, TopSend does not currently meet the native mobile implementation requirement.

---

## 4. Cloud Data and Computation

**Status: Yes**

TopSend uses cloud services for both application data and deployed services.

### MongoDB Atlas

TopSend uses MongoDB Atlas as the cloud database.

Information stored in the database includes things such as:

- User accounts
- Gyms
- Competitions
- Divisions
- Registrations
- Routes
- Competition results
- Scores and other competition information

This allows the application to access the same data from different devices instead of depending on a database stored on one local computer.

### Cloud Deployment

The TopSend application also uses cloud hosting for the deployed system.

The frontend and backend can communicate with the cloud database through the deployed application.

### AI Route Assistant

TopSend also uses an external AI service for the AI Route Assistant.

The AI processing is not performed directly inside the user's browser.

Instead, competition information is sent through the backend to the AI service, which performs the AI processing and returns a response.

The AI Route Assistant is used by both Gym Administrators and Climbers for things such as:

- Understanding route performance
- Comparing routes
- Looking at completion rates
- Looking at average attempts
- Looking at flash rates
- Suggesting unfinished routes to Climbers
- Explaining the Climber's current competition position

Because TopSend uses cloud data and cloud-based services, this requirement is met.

---

## 5. Unique Implementation Challenges

**Status: Yes**

TopSend includes several features that required more than basic create, read, update, and delete operations.

### Geolocation and Competition Map

TopSend includes a Competition Map View that helps Climbers find competitions based on location.

The system uses mapping and location features to:

- Display competition locations on a map
- Show competition map pins
- Allow the user to choose a starting location
- Show the distance between the user and competitions
- Filter competitions based on distance

This required us to work with location information and a map service instead of only displaying normal database records.

---

### Search, Filter, and Sorting

TopSend also includes search, filtering, and sorting in different parts of the application.

For example, Climbers can search and filter available competitions.

Competition results can also be organized using options such as:

- Soonest competition
- Closest competition
- Most Climbers joined
- Most spaces available

Admin pages also use search and filtering to help manage registered users.

---

### Live Updates

TopSend includes live updates for competition features.

This is important because competition information can change while multiple people are using the application.

Some examples include:

- Live Leaderboard
- My Scorecard
- Competition results

When official results change, the leaderboard and related competition information can update without the user manually refreshing the page.

If the live connection is lost, the application can also provide an option to reconnect.

---

### Competition Timing

The competition system also has behaviour based on the start and end time of an event.

For example:

- Before the event starts, the Climber sees a countdown.
- When the competition starts, the scorecard and leaderboard become available.
- During the competition, the system shows the remaining time.
- Warnings can appear 15 minutes and 5 minutes before the end.
- When the event ends, scoring closes and the results become final.

This required the application to react to the current state and time of the competition.

---

### AI Integration

Another challenge was adding AI into the actual competition workflow instead of using AI only as a separate chatbot.

TopSend has AI Route Assistants for:

- Gym Administrators
- Climbers

The AI uses information from the selected competition to answer questions.

For Gym Administrators, it can help explain route performance.

For Climbers, it can help explain which unfinished route may be useful to attempt next based on the available competition information.

We also had to make sure the AI cannot modify official information such as:

- Competition scores
- Results
- Route grades
- Rankings
- Competition winners

This made the AI feature more connected to the application while still keeping official competition data controlled by TopSend.

---

## Onboarding Tips

We also added onboarding tips as a UI improvement.

The onboarding tips are not treated as a separate User Story, but they help new users understand how to use the system.

The onboarding can show different information depending on whether the user is:

- A System Administrator
- A Gym Administrator
- A Climber

For example, the Climber onboarding can explain how the attempt circles on My Scorecard are used.

This helps make some of the more complex TopSend features easier for a new user to understand.

---

## Complexity Summary

Based on the project complexity checklist, TopSend currently meets four of the five areas.

| **Requirement** | **Status** | **TopSend Implementation** |
| --- | --- | --- |
| Web accessible | Yes | TopSend can be accessed through a web browser |
| Mobile web accessible | Yes | Responsive layout works through mobile browsers |
| Native mobile implementation | No | No separate Android or iOS application was created |
| Cloud data/computation | Yes | MongoDB Atlas, deployed services, and cloud-based AI |
| Unique implementation challenges | Yes | Maps/geolocation, search/filter/sort, live updates, competition timing, and AI |

The only requirement TopSend currently does not have is a native mobile implementation.

Since TopSend was designed as a web application, our focus was on making the web version work properly on both desktop and mobile instead of developing a separate native application.
