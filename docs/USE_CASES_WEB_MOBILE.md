# FuRescue Use Case Descriptions — Web Application and Mobile App

## About this document

This document describes the services FuRescue offers, separated into the website and the mobile app. Each entry follows the same layout: the actors involved, what starts the use case, the normal path, the alternatives and exceptions, and the result.

Actors: Resident, Rescuer, Administrator, and Public visitor (not signed in). Codes shown in parentheses (RPT-, FR-, ADO-) are the reference numbers FuRescue gives to reports, animals, and adoption requests.

Not covered in this document: administrator functions on mobile, donations, fostering, payments, and account deletion.

---

# Web application

## W-UC-01 Log In

| Field | Content |
| --- | --- |
| Use case ID | W-UC-01 |
| Use case name | Log In |
| Primary actor | Resident, Rescuer, Administrator |
| Secondary actor | Google identity provider |
| Description | Signs an approved user in to the website and sends them to the desk for their role. |
| Preconditions | The user has a FuRescue account with status Active. |
| Trigger | The user opens the FuRescue website and chooses to sign in. |
| Main flow | 1. The system shows the sign-in page.<br>2. The user enters an email address and password.<br>3. The system checks the credentials and the account status.<br>4. The system reads the account role and starts a secure session.<br>5. The system opens the home page for the role: the administrator console, the rescuer dashboard, or the resident feed. |
| Alternative flows | 2a. The user chooses Continue with Google: the Google account is verified, the matching FuRescue account is found, and the user is signed in (W-UC-04).<br>2b. The user forgot the password: the user follows Forgot password (W-UC-05). |
| Exception flows | 3a. The email or password is wrong: the system shows "Invalid email or password" and does not sign the user in.<br>3b. The account is pending: the system explains that the rescuer account is waiting for administrator approval.<br>3c. The account is suspended or deactivated: the system shows "This account is not active. Contact an administrator." |
| Postconditions | The user is signed in and sees only the pages allowed for the role. |
| Includes / extends | Extends W-UC-04 when Google is used. |

## W-UC-02 Administrator Sign In

| Field | Content |
| --- | --- |
| Use case ID | W-UC-02 |
| Use case name | Administrator Sign In |
| Primary actor | Administrator |
| Secondary actor | None |
| Description | Signs an administrator in through the restricted administrator portal rather than the public sign-in page. |
| Preconditions | The administrator has an Active account with the Administrator role. |
| Trigger | The administrator opens the restricted administrator sign-in page. |
| Main flow | 1. The system shows the restricted portal page with its "restricted access" notice.<br>2. The administrator enters an email address and password.<br>3. The system verifies the credentials and the Active status.<br>4. The system opens the administrator console. |
| Alternative flows | 1a. An administrator session already exists: the system opens the administrator console directly. |
| Exception flows | 3a. The credentials are wrong or the account is not active: the system returns the portal with an error and does not open the console. |
| Postconditions | The administrator is signed in with the console landing page open. |
| Includes / extends | None |

## W-UC-03 Register a Resident or Rescuer Account

| Field | Content |
| --- | --- |
| Use case ID | W-UC-03 |
| Use case name | Register a Resident or Rescuer Account |
| Primary actor | Public visitor |
| Secondary actor | Administrator (for rescuer approval) |
| Description | Creates a self-service account. The visitor chooses Resident or Rescuer volunteer, verifies the email with a six-digit code, and supplies personal details. A resident account becomes Active immediately; a rescuer account stays Pending until an administrator approves it. |
| Preconditions | The visitor does not already have an account with the email address. |
| Trigger | The visitor chooses Sign up on the sign-in page. |
| Main flow | 1. The system shows the sign-up form with the role choice, Resident or Rescuer volunteer.<br>2. The visitor enters first, middle and last name, email, password and confirmation, an optional PH contact number, a barangay, and accepts the community guidelines.<br>3. The system validates the password against the five rules (length, lowercase, uppercase, number, symbol) and the phone format +639XXXXXXXXX.<br>4. The system emails a six-digit code; the visitor enters the code to confirm the address.<br>5. The system creates the account: Active for a Resident, Pending for a Rescuer.<br>6. The system signs a Resident in, and tells a Rescuer that the account is waiting for approval. |
| Alternative flows | 2a. The visitor uses a Google account instead of a password: see W-UC-04.<br>6a. A pending rescuer is told to wait while an administrator reviews the request. |
| Exception flows | 3a. A required field is empty, the email is invalid, or the password does not meet a rule: the system highlights the field and asks again.<br>3b. The email is already registered: the system rejects the request with "An account with this email already exists".<br>4a. The code is wrong or expired: the system rejects it and allows the code to be resent. |
| Postconditions | A resident account is Active and signed in. A rescuer account is Pending and queued for approval (W-UC-47), and administrators receive a notification. |
| Includes / extends | Extends W-UC-04 when Google is used. |

## W-UC-04 Continue with Google

| Field | Content |
| --- | --- |
| Use case ID | W-UC-04 |
| Use case name | Continue with Google |
| Primary actor | Public visitor, Resident, Rescuer, Administrator |
| Secondary actor | Google identity provider, Supabase Auth |
| Description | Signs a user in, or completes a sign-up, using a Google account. Google sign-in never creates an account on its own; an unknown Google email is sent to the sign-up form. |
| Preconditions | The visitor has a Google account. |
| Trigger | The user chooses Continue with Google on the sign-in page or Sign up with Google on the sign-up page. |
| Main flow | 1. The system starts the Google authorization flow.<br>2. Google returns the verified email address to the callback.<br>3. The system looks up an existing FuRescue account with that email.<br>4. If the account exists and is Active, the system signs the user in and opens the role landing page.<br>5. If the account does not exist, the system sends the visitor to the sign-up form with the email filled in. |
| Alternative flows | 5a. A manual sign-up is confirmed by Google: the system trusts the verified email, finishes creating the account, and applies the same role rules as W-UC-03.<br>3a. The matching account is a pending rescuer: the system reports that approval is still needed. |
| Exception flows | 2a. Google reports the sign-in was cancelled or failed: the system returns to the sign-in page with an error and creates nothing. |
| Postconditions | The user is signed in, or a completed account is created with the role chosen in the sign-up form. Google sign-in never creates a new account silently. |
| Includes / extends | None |

## W-UC-05 Reset a Forgotten Password

| Field | Content |
| --- | --- |
| Use case ID | W-UC-05 |
| Use case name | Reset a Forgotten Password |
| Primary actor | Resident, Rescuer, Administrator |
| Secondary actor | Email delivery service |
| Description | Lets a user who cannot sign in receive a six-digit code by email and set a new password. |
| Preconditions | The user has an existing FuRescue account. |
| Trigger | The user chooses Forgot password on the sign-in page. |
| Main flow | 1. The system asks for the email address.<br>2. The system finds the account and emails a six-digit reset code.<br>3. The user enters the code and a new password with its confirmation.<br>4. The system checks the code and the password rules.<br>5. The system saves the new password and writes the reset to the audit log. |
| Alternative flows | 2a. The code does not arrive: the user requests a new code from the same page.<br>3a. The user returns to the form and re-enters the address. |
| Exception flows | 2b. The email is unknown: the system gives the same neutral response and sends nothing, so accounts cannot be discovered.<br>4a. The code is wrong or expired, or the password does not meet a rule: the system rejects the attempt and asks again. |
| Postconditions | The password is replaced and the user can sign in with the new password. |
| Includes / extends | None |

## W-UC-06 Log Out

| Field | Content |
| --- | --- |
| Use case ID | W-UC-06 |
| Use case name | Log Out |
| Primary actor | Resident, Rescuer, Administrator |
| Secondary actor | None |
| Description | Ends the session so the account cannot be used on that browser until the user signs in again. |
| Preconditions | The user is signed in. |
| Trigger | The user chooses Sign out in the navigation bar. |
| Main flow | 1. The system asks the user to confirm signing out.<br>2. The user confirms.<br>3. The system ends the session and clears the stored sign-in.<br>4. The system returns the user to the sign-in page. |
| Alternative flows | 2a. The user cancels: the session stays open and nothing changes. |
| Exception flows | 3a. The server cannot be reached: the browser clears the local sign-in and returns to the sign-in page; the session is closed the next time a request reaches FuRescue. |
| Postconditions | The session is closed and the user must sign in again. |
| Includes / extends | None |

### Residents

## W-UC-07 View the Community Feed

| Field | Content |
| --- | --- |
| Use case ID | W-UC-07 |
| Use case name | View the Community Feed |
| Primary actor | Resident |
| Secondary actor | None |
| Description | Shows the adoption animals shared by the community and published by FuRescue, with the resident's own activity alongside. |
| Preconditions | The resident is signed in. |
| Trigger | The resident opens the feed. |
| Main flow | 1. The system loads published community posts with the animal's photo, name or code, species, breed, age, sex, size, temperament, colour and markings, description, barangay, poster, and posting date.<br>2. The system marks each animal as for adoption.<br>3. The side panel shows the resident's report and application counts, animals available for adoption, and recent chats.<br>4. The resident opens a post, opens the poster's chat, or jumps to an available animal. |
| Alternative flows | 4a. The resident opens the public community page (W-UC-18).<br>4b. The resident opens a recent chat from the side panel (W-UC-15). |
| Exception flows | 1a. No posts are published: the page shows its empty state.<br>1b. The feed cannot be loaded: the page shows an error and keeps the retry action. |
| Postconditions | The resident has reviewed the published community animals. |
| Includes / extends | None |

## W-UC-08 Browse Adoptable Animals and Health Records

| Field | Content |
| --- | --- |
| Use case ID | W-UC-08 |
| Use case name | Browse Adoptable Animals and Health Records |
| Primary actor | Resident |
| Secondary actor | None |
| Description | Lists the animals the City Vet team has listed for adoption and lets the resident inspect an animal's medical history before applying. |
| Preconditions | The resident is signed in. |
| Trigger | The resident opens the Adopt page. |
| Main flow | 1. The system loads animals whose listing is published and whose lifecycle is available or adoption pending.<br>2. The system shows a card per animal with photo, name, code, species, breed, age, sex, size, temperament, description, intake date, and adoption status.<br>3. The resident chooses View health to read the animal's medical records and vaccinations.<br>4. The resident chooses Apply to adopt (W-UC-09). |
| Alternative flows | 2a. The resident already has an open application for an animal: the button shows Applied instead of Apply. |
| Exception flows | 1a. No animal is listed: the page shows its empty state.<br>3a. The animal has no health entries: the health view shows an empty state. |
| Postconditions | The resident knows which animals are open for adoption and what their health history contains. |
| Includes / extends | None |

## W-UC-09 Apply to Adopt an Animal

| Field | Content |
| --- | --- |
| Use case ID | W-UC-09 |
| Use case name | Apply to Adopt an Animal |
| Primary actor | Resident |
| Secondary actor | Administrator (review) |
| Description | Submits an adoption application for one listed animal, with the adopter's housing, household, experience, reason, valid ID, and home photo. |
| Preconditions | The resident is signed in. The animal's listing is published and its lifecycle is available or adoption pending. The resident has no open application for that animal. |
| Trigger | The resident chooses Apply to adopt on an animal card. |
| Main flow | 1. The system opens the application form.<br>2. The resident enters the housing type, whether the property is owned and fenced, the number of household members, other pets and their details, prior pet experience, and the reason for adopting.<br>3. The resident attaches a valid ID photo and a photo of the home.<br>4. The system validates the entries and uploads the images.<br>5. The system creates the application with status Submitted and returns a request code (ADO-).<br>6. The system changes the animal button to Applied. |
| Alternative flows | 3a. The resident leaves the optional document fields empty: the application is still submitted. |
| Exception flows | 2a. A required field is missing or the reason is empty: the system highlights it and does not submit.<br>5a. The resident already has an open application for this animal: the system rejects the duplicate with "You already have an open application for this animal".<br>5b. The animal stopped being available before submission: the system rejects the application with "This animal is not currently open for adoption". |
| Postconditions | An application exists with status Submitted, and the resident can track it in My applications (W-UC-10). |
| Includes / extends | Includes W-UC-08. |

## W-UC-10 Track My Adoption Applications

| Field | Content |
| --- | --- |
| Use case ID | W-UC-10 |
| Use case name | Track My Adoption Applications |
| Primary actor | Resident |
| Secondary actor | None |
| Description | Shows every adoption application the resident has sent and where each one stands, including the interview schedule and the reviewer's remarks. |
| Preconditions | The resident is signed in. |
| Trigger | The resident opens My applications. |
| Main flow | 1. The system counts the resident's applications in review, at interview, approved, and closed.<br>2. The system lists each application with the animal, request code, status, housing type, submission date, interview schedule, and decision remarks.<br>3. The resident filters by status and opens a card for full details. |
| Alternative flows | 3a. The resident opens an approved application to read the follow-up information recorded after the adoption. |
| Exception flows | 1a. The resident has no applications: the page shows its empty state and a link to the adoption page. |
| Postconditions | The resident knows the current status of every application. |
| Includes / extends | None |

## W-UC-11 Report an Animal

| Field | Content |
| --- | --- |
| Use case ID | W-UC-11 |
| Use case name | Report an Animal |
| Primary actor | Resident, Rescuer |
| Secondary actor | Administrator (verification) |
| Description | Files a stray, injured, or abandoned animal report with a pinned location, classification, urgency, description, landmark, and photos. |
| Preconditions | The user is signed in. |
| Trigger | The user opens the Report an animal form. |
| Main flow | 1. The system shows the report form with a map and the barangay list.<br>2. The user pins the exact location; the barangay defaults to the user's own barangay and can be changed.<br>3. The user chooses the report type (stray, injured, abandoned), species (dog, cat, not sure), urgency (low, medium, high, critical), and an optional animal count.<br>4. The user writes a description of at least ten characters and an optional landmark.<br>5. The user attaches up to four photos.<br>6. The system checks for a possible duplicate (same area within 50 metres in the last 24 hours), records it with status Submitted, and returns a report code (RPT-). |
| Alternative flows | 6a. A nearby report exists: the new report is still saved and is linked to the earlier report as a possible duplicate. |
| Exception flows | 2a. No location is pinned or a required classification is missing: the system asks for it and does not submit.<br>4a. The description is shorter than ten characters: the system rejects it with "Please describe the situation". |
| Postconditions | A report exists with status Submitted, visible to administrators for verification (W-UC-29) and to the reporter in My reports (W-UC-12). |
| Includes / extends | None |

## W-UC-12 Track My Reports

| Field | Content |
| --- | --- |
| Use case ID | W-UC-12 |
| Use case name | Track My Reports |
| Primary actor | Resident, Rescuer |
| Secondary actor | None |
| Description | Follows every animal report the user submitted, from verification through rescue, with the full status timeline. |
| Preconditions | The user is signed in and has submitted at least one report. |
| Trigger | The user opens My reports. |
| Main flow | 1. The system summarises the user's open, rescued, and closed reports.<br>2. The system lists each report with photo, report code, status, urgency, barangay, date, and description.<br>3. The user searches or filters the list.<br>4. The user opens a report to see the landmark, coordinates, verifier, assigned rescuer, rescue notes, and the timeline of status changes. |
| Alternative flows | 4a. The user chooses New report to file another one (W-UC-11). |
| Exception flows | 1a. The user has no reports: the page shows its empty state.<br>3a. No report matches the search: the list shows its empty state. |
| Postconditions | The user has reviewed the progress of their reports. |
| Includes / extends | None |

## W-UC-13 Browse E-Learning Courses

| Field | Content |
| --- | --- |
| Use case ID | W-UC-13 |
| Use case name | Browse E-Learning Courses |
| Primary actor | Resident |
| Secondary actor | None |
| Description | Lists the free courses published by FuRescue on responsible pet ownership, animal behaviour, and basic training, with the resident's progress. |
| Preconditions | The resident is signed in. |
| Trigger | The resident opens Learn. |
| Main flow | 1. The system loads published courses only.<br>2. The system shows each course with cover image, category, title, description, lesson count, total time, and the resident's progress.<br>3. A header shows total courses, total lessons, and completed courses.<br>4. The resident opens a course to read its lessons (W-UC-14). |
| Alternative flows | 4a. The resident has already completed lessons: the course card shows the saved progress. |
| Exception flows | 1a. No course is published: the page shows its empty state. |
| Postconditions | The resident sees the published catalogue and their progress. |
| Includes / extends | None |

## W-UC-14 Complete a Lesson

| Field | Content |
| --- | --- |
| Use case ID | W-UC-14 |
| Use case name | Complete a Lesson |
| Primary actor | Resident |
| Secondary actor | None |
| Description | Opens a published lesson, reads or watches it, and marks it complete so the course progress is saved to the account. |
| Preconditions | The resident is signed in and the course is published. |
| Trigger | The resident opens a lesson in a course. |
| Main flow | 1. The system shows the lesson content and media.<br>2. The resident reads or watches the lesson.<br>3. The resident marks the lesson complete.<br>4. The system saves the completion and updates the course progress and the completed-course counts. |
| Alternative flows | 3a. A lesson is already complete: the system keeps it complete and the resident moves on. |
| Exception flows | 4a. Saving fails: the system reports the failure and the lesson is not marked complete. |
| Postconditions | The lesson completion is stored and the course progress reflects it. |
| Includes / extends | Includes W-UC-13. |

## W-UC-15 Chat with Rescuers and the City Vet

| Field | Content |
| --- | --- |
| Use case ID | W-UC-15 |
| Use case name | Chat with Rescuers and the City Vet |
| Primary actor | Resident, Rescuer |
| Secondary actor | Administrator (City Vet team) |
| Description | Two-pane inbox for conversations with rescuers and the City Vet team, filtered by Rescuers, City Vet, or All. |
| Preconditions | The user is signed in and has at least one contact to message. |
| Trigger | The user opens Chat. |
| Main flow | 1. The system lists conversations with the participant, last message, and unread count.<br>2. The user switches between the Rescuers, City Vet, and All tabs.<br>3. The user opens a conversation and reads the messages.<br>4. The user types and sends a reply.<br>5. The system shows the message and updates the unread counts. |
| Alternative flows | 2a. The user starts a new conversation with an eligible person from the contact list.<br>4a. The user sends from a feed post or report to the right person. |
| Exception flows | 4b. The conversation is closed: the system refuses the reply with "This conversation is closed" until the City Vet team reopens it.<br>2b. The person is not eligible for this role: the system refuses the new conversation with "Choose someone else to message". |
| Postconditions | The message is stored and both sides see the conversation. |
| Includes / extends | None |

## W-UC-16 View My Profile

| Field | Content |
| --- | --- |
| Use case ID | W-UC-16 |
| Use case name | View My Profile |
| Primary actor | Resident |
| Secondary actor | None |
| Description | Shows the resident's account summary, activity counts, recent reports, and recent adoption applications. |
| Preconditions | The resident is signed in. |
| Trigger | The resident opens Profile. |
| Main flow | 1. The system shows the name, photo, barangay, email, member-since date, and role.<br>2. The system shows counts of reports, applications, and interviews.<br>3. The system lists recent reports and recent applications with links to each record.<br>4. The email is shown as locked because FuRescue manages it. |
| Alternative flows | 3a. The resident follows a link to My reports (W-UC-12) or the adoption page (W-UC-08). |
| Exception flows | 1a. The profile cannot be loaded: the page shows an error state. |
| Postconditions | The resident has reviewed their account and activity. |
| Includes / extends | None |

## W-UC-17 View Notifications

| Field | Content |
| --- | --- |
| Use case ID | W-UC-17 |
| Use case name | View Notifications |
| Primary actor | Resident, Rescuer, Administrator |
| Secondary actor | None |
| Description | Shows the user's in-app notifications with an unread badge and lets the user read them and clear the badge. |
| Preconditions | The user is signed in. |
| Trigger | The user opens the notification bell in the navigation bar. |
| Main flow | 1. The bell shows the unread count.<br>2. The user opens the notification list.<br>3. The system lists the notifications newest first with title, body, and time.<br>4. The user opens a notification, which marks it read and follows its reference (report, animal, account, or conversation).<br>5. The user can mark all notifications read. |
| Alternative flows | 5a. The user marks all read: the badge clears and the list reloads. |
| Exception flows | 3a. The list cannot be loaded: the panel shows an error and a retry action. |
| Postconditions | The opened notifications are read and the unread count matches. |
| Includes / extends | None |

## W-UC-18 Browse the Public Community Page

| Field | Content |
| --- | --- |
| Use case ID | W-UC-18 |
| Use case name | Browse the Public Community Page |
| Primary actor | Public visitor |
| Secondary actor | None |
| Description | Shows the published community adoption posts across Mati City without signing in. |
| Preconditions | None. |
| Trigger | The visitor opens the public community page. |
| Main flow | 1. The system loads published community posts only.<br>2. The visitor browses the posts and their animal details.<br>3. The visitor opens a post for full details. |
| Alternative flows | 3a. The visitor chooses to sign in or sign up to report an animal or apply to adopt. |
| Exception flows | 2a. Nothing is published: the page shows its empty state. |
| Postconditions | The visitor has viewed the public adoption listings. |
| Includes / extends | None |

### Rescuers

## W-UC-19 View the Rescuer Dashboard

| Field | Content |
| --- | --- |
| Use case ID | W-UC-19 |
| Use case name | View the Rescuer Dashboard |
| Primary actor | Rescuer |
| Secondary actor | None |
| Description | Summarises the rescuer's workload and the reports waiting for a rescuer. |
| Preconditions | The rescuer is signed in and Active. |
| Trigger | The rescuer signs in or opens the rescuer dashboard. |
| Main flow | 1. The system shows counts of open assignments, pending offers, cases completed today, and the verified queue.<br>2. The system shows an assignment activity chart for the last 30 days and a workload breakdown by assignment status.<br>3. The system previews the verified queue with urgency, report code, description, location, and time submitted, and breaks the queue down by urgency.<br>4. The system lists the rescuer's open assignments with their next action. |
| Alternative flows | 4a. The rescuer accepts or declines a pending offer from the card (W-UC-20).<br>4b. The rescuer opens the full queue, history, chat, or profile from the quick links. |
| Exception flows | 1a. The rescuer has no assignments: the dashboard shows its empty states and the queue count. |
| Postconditions | The rescuer sees the current workload and the waiting reports. |
| Includes / extends | None |

## W-UC-20 Work the Assignment Queue

| Field | Content |
| --- | --- |
| Use case ID | W-UC-20 |
| Use case name | Work the Assignment Queue |
| Primary actor | Rescuer |
| Secondary actor | Administrator (dispatch) |
| Description | Shows the reports dispatched to the rescuer and lets the rescuer accept or decline an offer. |
| Preconditions | The rescuer is signed in. At least one assignment exists, or a verified report is waiting. |
| Trigger | The rescuer opens Assigned reports. |
| Main flow | 1. The system shows the assignment board with the animal or incident, report code, species, urgency, location and map pin, current status, and reporter details.<br>2. The rescuer searches or filters the assignments.<br>3. The rescuer opens an assignment and its map.<br>4. The rescuer accepts or declines a pending offer.<br>5. On accept, the assignment becomes Accepted and the report becomes In progress; the reporter is notified.<br>6. On decline, the assignment becomes Declined, the report returns to Verified, and the dispatch team is notified. |
| Alternative flows | 2a. The rescuer opens the location on the map or messages the reporter (W-UC-15). |
| Exception flows | 4a. The assignment is no longer pending: the system explains that this assignment can no longer be accepted.<br>4b. The assignment belongs to another rescuer: access is refused. |
| Postconditions | The assignment has a new status, the report mirrors it, and the audit log records the action. |
| Includes / extends | None |

## W-UC-21 Update Field Progress

| Field | Content |
| --- | --- |
| Use case ID | W-UC-21 |
| Use case name | Update Field Progress |
| Primary actor | Rescuer |
| Secondary actor | None |
| Description | Marks the rescuer en route and then on site while the case is open. |
| Preconditions | The rescuer owns an assignment with status Accepted or En route. |
| Trigger | The rescuer chooses En route or On site on the assignment. |
| Main flow | 1. The rescuer chooses En route.<br>2. The system sets the assignment to En route, keeps the report In progress, and notifies the reporter that the rescuer is on the way.<br>3. The rescuer chooses On site.<br>4. The system sets the assignment to On site, records the arrival time, and notifies the reporter that the rescuer has arrived.<br>5. The system writes the change to the audit log. |
| Alternative flows | 2a. The rescuer can complete or fail the case directly from On site (W-UC-22). |
| Exception flows | 1a. The case is not at a stage that allows this step: the system explains why and keeps the current state.<br>1b. The assignment belongs to another rescuer: access is refused. |
| Postconditions | The assignment and the reporter see the updated field progress. |
| Includes / extends | Includes W-UC-20. |

## W-UC-22 Complete or Close Out a Rescue

| Field | Content |
| --- | --- |
| Use case ID | W-UC-22 |
| Use case name | Complete or Close Out a Rescue |
| Primary actor | Rescuer |
| Secondary actor | Administrator (dispatch) |
| Description | Ends a field assignment as completed or as failed when the animal cannot be located. |
| Preconditions | The rescuer owns the assignment and it is not already completed, declined, or failed. |
| Trigger | The rescuer chooses Complete or Report a problem. |
| Main flow | 1. The rescuer enters the outcome notes and, for a completion, the number of animals rescued.<br>2. On Complete, the system sets the assignment to Completed, records the completion time, sets the report to Rescued, and notifies the reporter.<br>3. On Report a problem, the rescuer must give a reason; the system sets the assignment to Failed, sets the report to Unable to locate, and notifies the dispatch team.<br>4. The system writes the action to the audit log. |
| Alternative flows | 3a. The dispatch team may later create an animal intake from a completed rescue (W-UC-34). |
| Exception flows | 1a. A failure is submitted without a note: the system requires a failure reason.<br>2a. The assignment is already completed: the system refuses the change. |
| Postconditions | The assignment is closed, the report status matches, and the report history records the outcome. |
| Includes / extends | Includes W-UC-21. |

## W-UC-23 Review Rescue History

| Field | Content |
| --- | --- |
| Use case ID | W-UC-23 |
| Use case name | Review Rescue History |
| Primary actor | Rescuer |
| Secondary actor | None |
| Description | Lists every assignment the rescuer has closed out, including completed rescues, declined offers, and failed cases. |
| Preconditions | The rescuer is signed in. |
| Trigger | The rescuer opens Rescue history. |
| Main flow | 1. The system lists completed, declined, and failed assignments with the same details as the queue.<br>2. The system shows a count of completed cases.<br>3. The rescuer searches or filters the list and opens an assignment to review its details. |
| Alternative flows | 2a. The rescuer opens an assignment to read its outcome notes and timeline. |
| Exception flows | 1a. The rescuer has no closed assignments: the page shows its empty state. |
| Postconditions | The rescuer has reviewed past work. |
| Includes / extends | None |

## W-UC-24 Explore the Report Map

| Field | Content |
| --- | --- |
| Use case ID | W-UC-24 |
| Use case name | Explore the Report Map |
| Primary actor | Rescuer |
| Secondary actor | None |
| Description | Shows every submitted report across Mati City on an interactive map or heat map, with status filters and search. |
| Preconditions | The rescuer is signed in. |
| Trigger | The rescuer opens Explore map. |
| Main flow | 1. The system shows report pins, a heat-map option, a status filter, a search box, and a report count.<br>2. The rescuer switches between the map and heat map and filters by status.<br>3. The rescuer searches by report, barangay, or landmark.<br>4. The rescuer selects a pin to read the report's details and status. |
| Alternative flows | 4a. The rescuer opens the report detail for the full timeline. |
| Exception flows | 1a. No report exists for the current filter: the map shows its empty state. |
| Postconditions | The rescuer has reviewed report locations and status. |
| Includes / extends | None |

## W-UC-25 Review Personal Performance

| Field | Content |
| --- | --- |
| Use case ID | W-UC-25 |
| Use case name | Review Personal Performance |
| Primary actor | Rescuer |
| Secondary actor | None |
| Description | Shows the rescuer's personal assignment and response performance over a chosen period. |
| Preconditions | The rescuer is signed in. |
| Trigger | The rescuer opens Reports and analytics. |
| Main flow | 1. The system shows counts and charts for the rescuer's assignments and response activity.<br>2. The rescuer chooses a range: 7 days, 30 days, 90 days, 12 months, all time, or custom dates.<br>3. The system shows case outcomes, response and completion times, status, urgency and species mixes, a barangay table, and recent assignments. |
| Alternative flows | 2a. The rescuer sets custom dates to review a specific period. |
| Exception flows | 3a. The range has no assignments: the panels show zero values or their empty states. |
| Postconditions | The rescuer has reviewed personal performance for the selected range. |
| Includes / extends | None |

## W-UC-26 Chat as a Rescuer

| Field | Content |
| --- | --- |
| Use case ID | W-UC-26 |
| Use case name | Chat as a Rescuer |
| Primary actor | Rescuer |
| Secondary actor | Resident (reporter), Administrator |
| Description | Two-pane inbox for the rescuer's conversations with reporters and the City Vet team. |
| Preconditions | The rescuer is signed in. |
| Trigger | The rescuer opens Chat. |
| Main flow | 1. The system lists conversations with unread counts.<br>2. The rescuer switches between Reporters, City Vet, and All tabs.<br>3. The rescuer opens a conversation and reads it.<br>4. The rescuer sends a reply and the system delivers it. |
| Alternative flows | 4a. The rescuer contacts the reporter of a specific assignment from the assignment card. |
| Exception flows | 3a. The conversation is closed: the system refuses the reply until the City Vet team reopens it. |
| Postconditions | The message is stored and the unread counts update. |
| Includes / extends | None |

## W-UC-27 View the Rescuer Profile

| Field | Content |
| --- | --- |
| Use case ID | W-UC-27 |
| Use case name | View the Rescuer Profile |
| Primary actor | Rescuer |
| Secondary actor | None |
| Description | Shows the rescuer's account summary, field record, and assignment list. |
| Preconditions | The rescuer is signed in. |
| Trigger | The rescuer opens Profile. |
| Main flow | 1. The system shows the name, photo, barangay, email, member-since date, and Rescuer badge.<br>2. The system shows open, active, and completed assignment counts and the account details.<br>3. The system lists the rescuer's assignments with statuses.<br>4. The email is shown locked because FuRescue manages it. |
| Alternative flows | 3a. The rescuer follows the link back to the queue (W-UC-20). |
| Exception flows | 1a. The profile cannot be loaded: the page shows an error state. |
| Postconditions | The rescuer has reviewed their record. |
| Includes / extends | None |

### Administrator

## W-UC-28 View the Admin Dashboard

| Field | Content |
| --- | --- |
| Use case ID | W-UC-28 |
| Use case name | View the Admin Dashboard |
| Primary actor | Administrator |
| Secondary actor | None |
| Description | Gives a daily overview of the whole animal welfare programme: key counts, trends, pipeline, lifecycle, approvals, and coverage. |
| Preconditions | The administrator is signed in. |
| Trigger | The administrator signs in or opens Dashboard. |
| Main flow | 1. The system shows counts of pending rescuer applications, open reports, animals in care, and pending adoption requests.<br>2. The system shows a reports activity chart for 30 days, an animal population card, the report pipeline, and the animal lifecycle breakdown.<br>3. The system shows quick actions, the latest pending rescuer applications, and team coverage by role and barangay.<br>4. The system refreshes live counts as records change.<br>5. The administrator follows a card or quick action to its module. |
| Alternative flows | 3a. The administrator approves a pending rescuer directly from the approvals list (W-UC-47). |
| Exception flows | 1a. A metric has no data: its card shows zero or an empty state.<br>4a. The live connection drops: the page keeps the last counts and reloads on the next refresh. |
| Postconditions | The administrator sees the current state of the programme. |
| Includes / extends | None |

## W-UC-29 Verify a Report

| Field | Content |
| --- | --- |
| Use case ID | W-UC-29 |
| Use case name | Verify a Report |
| Primary actor | Administrator |
| Secondary actor | Resident (reporter) |
| Description | Confirms that a submitted animal report is genuine and ready for rescue dispatch. |
| Preconditions | The administrator is signed in. The report status is Submitted. |
| Trigger | The administrator opens Reports and selects Verify on a report. |
| Main flow | 1. The system shows the report's code, reporter, location, description, photos, status, and history.<br>2. The administrator reviews the evidence and may add verification remarks.<br>3. The administrator confirms in the confirmation dialog.<br>4. The system sets the status to Verified, records the verifier and the verification time, and writes the status history.<br>5. The system notifies the reporter and writes the action to the audit log. |
| Alternative flows | 4a. The verified report appears in the ready-to-assign queue and can be assigned (W-UC-31). |
| Exception flows | 2a. The report is not Submitted: the system refuses it because only Submitted reports can be verified.<br>4b. The request fails: the dialog closes, the change is undone, and an alert explains the failure. |
| Postconditions | The report is Verified with a recorded verifier and the reporter has been notified. |
| Includes / extends | None |

## W-UC-30 Reject a Report

| Field | Content |
| --- | --- |
| Use case ID | W-UC-30 |
| Use case name | Reject a Report |
| Primary actor | Administrator |
| Secondary actor | Resident (reporter) |
| Description | Closes a report that should not enter the rescue pipeline, with a stated reason. |
| Preconditions | The administrator is signed in. The report status is Submitted or Verified. |
| Trigger | The administrator selects Reject on a report. |
| Main flow | 1. The system opens the rejection dialog and asks for a reason.<br>2. The administrator chooses duplicate, insufficient information, not an emergency, or false or spam, and may add remarks.<br>3. The administrator confirms.<br>4. The system sets the status to Rejected, stores the rejection reason, and writes the status history.<br>5. The system notifies the reporter with the reason and writes the action to the audit log. |
| Alternative flows | 2a. The administrator cancels the dialog: nothing changes. |
| Exception flows | 1a. No reason is given: the system does not submit the rejection.<br>3a. The report is already Rejected or Closed: the system shows the current status and does not decide it twice. |
| Postconditions | The report is Rejected with a recorded reason, the reporter is notified, and the audit log has the decision. |
| Includes / extends | None |

## W-UC-31 Assign a Report to a Rescuer

| Field | Content |
| --- | --- |
| Use case ID | W-UC-31 |
| Use case name | Assign a Report to a Rescuer |
| Primary actor | Administrator |
| Secondary actor | Rescuer, Resident (reporter) |
| Description | Dispatches a verified report to an active rescuer, creating the rescue assignment the rescuer works. |
| Preconditions | The administrator is signed in. The report is Verified, or already Assigned when it is being reassigned. At least one Active rescuer exists. |
| Trigger | The administrator selects Assign on a verified report. |
| Main flow | 1. The system lists the active rescuers with their open workload.<br>2. The administrator chooses a rescuer and may add dispatch notes.<br>3. The system creates the rescue operation with status Assigned, sets the report to Assigned, and records the assignment time.<br>4. The system notifies the rescuer and the reporter.<br>5. The system writes the action to the audit log. |
| Alternative flows | 3a. The report detail lists the new assignment and its status history. |
| Exception flows | 2a. The report is still Submitted or otherwise not assignable: the system refuses with "Only verified reports can be assigned".<br>2b. The chosen rescuer is not Active: the system refuses because no active rescuer was found.<br>3b. The request fails: the assignment is reverted and an alert explains why. |
| Postconditions | An assignment exists and is visible to the rescuer (W-UC-20) and on the rescue console (W-UC-32). |
| Includes / extends | None |

## W-UC-32 Monitor Rescue Operations

| Field | Content |
| --- | --- |
| Use case ID | W-UC-32 |
| Use case name | Monitor Rescue Operations |
| Primary actor | Administrator |
| Secondary actor | Rescuer |
| Description | Gives the dispatch team a live view of where reports are happening and how field work is progressing. |
| Preconditions | The administrator is signed in. |
| Trigger | The administrator opens Rescue operations. |
| Main flow | 1. The system shows a map and heat map of all reports with status filters, a search box, and a side list.<br>2. The system shows console counts for unassigned, pending, in-field, completed, issues, completed today, and total.<br>3. The system lists unassigned verified reports and the workload of each rescuer.<br>4. The system shows a live activity feed of assignments, acceptances, arrivals, completions, failures, and declines.<br>5. The administrator selects a report to see its location, assigned rescuer, assignment status, and recent status history. |
| Alternative flows | 5a. The administrator opens the report detail for verification or reassignment. |
| Exception flows | 1a. No report matches the filter: the side list shows its empty state.<br>4a. The live feed cannot refresh: the page keeps the last entries and retries. |
| Postconditions | The administrator has an up-to-date picture of field operations. |
| Includes / extends | None |

## W-UC-33 Cancel or Fail a Dispatch

| Field | Content |
| --- | --- |
| Use case ID | W-UC-33 |
| Use case name | Cancel or Fail a Dispatch |
| Primary actor | Administrator |
| Secondary actor | Rescuer |
| Description | Withdraws a dispatch that should not continue, or records that an assignment failed in the field. |
| Preconditions | The administrator is signed in. The assignment is not completed. |
| Trigger | The administrator selects Cancel or Mark as failed on an assignment. |
| Main flow | 1. The system asks for a cancellation reason or a failure note.<br>2. The administrator confirms in the dialog.<br>3. On cancel, the system ends the assignment and returns the report to the Verified queue so it can be dispatched again.<br>4. On failure, the system sets the assignment to Failed, sets the report to Unable to locate, and keeps the reason on the record.<br>5. The system writes the action to the audit log. |
| Alternative flows | 3a. The administrator reassigns the returned report to another rescuer (W-UC-31). |
| Exception flows | 3b. The assignment is already completed: the system refuses with "Completed rescues cannot be cancelled".<br>4a. A failure is submitted without a note: the system requires a failure reason. |
| Postconditions | The dispatch is closed and the report status reflects the decision. |
| Includes / extends | None |

## W-UC-34 Create an Intake from a Completed Rescue

| Field | Content |
| --- | --- |
| Use case ID | W-UC-34 |
| Use case name | Create an Intake from a Completed Rescue |
| Primary actor | Administrator |
| Secondary actor | Resident (reporter) |
| Description | Admits the animal from a completed rescue into the animal registry, carrying the report's description and photos. |
| Preconditions | The administrator is signed in. The rescue assignment is Completed. |
| Trigger | The administrator selects Create intake on a completed rescue. |
| Main flow | 1. The system confirms that the assignment is completed and that the report still exists.<br>2. The system creates an animal with its source set to the rescue, the report's species (dog or cat), mixed breed, unknown sex, intake date today, the report's description, and the report's photos.<br>3. The system links the animal to the source report and gives it an animal code (FR-).<br>4. The system adds an intake entry to the report history.<br>5. The system notifies the reporter that the animal is safe and admitted, and writes the action to the audit log. |
| Alternative flows | 2a. The rescue already produced an animal: the system returns the existing animal instead of creating a duplicate. |
| Exception flows | 1a. The assignment is not completed: the system refuses with "Only completed rescues can create an intake".<br>1b. The source report was removed: the system refuses with "Report no longer exists". |
| Postconditions | An animal record exists in the registry (W-UC-35) and the reporter has been notified. |
| Includes / extends | None |

## W-UC-35 Add and Edit Animal Records

| Field | Content |
| --- | --- |
| Use case ID | W-UC-35 |
| Use case name | Add and Edit Animal Records |
| Primary actor | Administrator |
| Secondary actor | None |
| Description | Creates and maintains an animal's profile, photos, listing state, and identifying details. |
| Preconditions | The administrator is signed in. |
| Trigger | The administrator opens Animals and chooses Add animal or opens an existing record. |
| Main flow | 1. The system shows summary counts, sidebar presets, search, filters, and the animal table with photos, codes, species, health readiness, and status.<br>2. For a new animal, the administrator enters the name, species, breed type, sex, age, size, colour and markings, temperament, weight, neutering, microchip, source, intake date, description, and photos.<br>3. The system validates the entries and creates the record with an animal code.<br>4. For an existing animal, the administrator edits the profile, photos, and primary photo.<br>5. The system saves the changes and writes them to the audit log. |
| Alternative flows | 2a. The animal is created from a rescued report: see W-UC-34.<br>4a. The administrator opens the Health tab to record medical entries (W-UC-40). |
| Exception flows | 2b. A required field is missing or invalid: the system rejects the save and highlights it.<br>4b. A non-administrator tries to change listing visibility: the system refuses with "Only administrators can change listing visibility". |
| Postconditions | The animal record and its edits are stored. |
| Includes / extends | None |

## W-UC-36 Move an Animal Through Its Lifecycle

| Field | Content |
| --- | --- |
| Use case ID | W-UC-36 |
| Use case name | Move an Animal Through Its Lifecycle |
| Primary actor | Administrator |
| Secondary actor | None |
| Description | Moves an animal between reported, rescued, under care, available, adoption pending, adopted, returned to owner, and deceased, following the allowed transitions. |
| Preconditions | The administrator is signed in and the animal exists. |
| Trigger | The user selects Change lifecycle on an animal. |
| Main flow | 1. The system shows only the lifecycle statuses allowed from the current one.<br>2. The user chooses the next status and may add remarks.<br>3. For Available, the system first checks that the animal has at least one medical note, one vaccination record, and one heart rate reading.<br>4. The system saves the new status and writes the change to the audit log.<br>5. When the status becomes Adopted, the system also records the adopted date and archives the listing. |
| Alternative flows | 5a. The administrator marks the animal ready for adoption and publishes the listing (W-UC-37). |
| Exception flows | 3a. A health requirement is missing: the system refuses with "Add a medical note, a vaccination record, a heart rate reading before marking this animal ready for adoption", naming what is missing.<br>2a. The chosen status is not reachable from the current one: the system refuses with "Cannot move animal from ... to ...". |
| Postconditions | The animal's lifecycle status and history are updated. |
| Includes / extends | None |

## W-UC-37 Moderate Community Posts and Listings

| Field | Content |
| --- | --- |
| Use case ID | W-UC-37 |
| Use case name | Moderate Community Posts and Listings |
| Primary actor | Administrator |
| Secondary actor | Resident (poster) |
| Description | Reviews animals posted by residents for adoption and publishes, rejects, or hides them from the public feed. |
| Preconditions | The administrator is signed in. At least one post is waiting for review. |
| Trigger | The administrator opens Community feed. |
| Main flow | 1. The system shows counts of posts awaiting review and tabs for all, pending, published, rejected, and hidden posts.<br>2. The system lists each post with the animal details, the poster, and the barangay, and previews what residents see.<br>3. The administrator opens a post and publishes it, rejects it with a reason, or hides an already published post.<br>4. The system changes the listing state, notifies the poster, and writes the action to the audit log. |
| Alternative flows | 4a. The system makes a published animal visible in the community feed (W-UC-07) and in the adoption pool. |
| Exception flows | 2a. No post needs review: the queue shows its empty state.<br>3a. The request fails: the listing state is restored and an alert explains why. |
| Postconditions | The listing state matches the decision and the poster has been notified. |
| Includes / extends | None |

## W-UC-38 Generate a 3D Model

| Field | Content |
| --- | --- |
| Use case ID | W-UC-38 |
| Use case name | Generate a 3D Model |
| Primary actor | Administrator |
| Secondary actor | 3D model service |
| Description | Turns one of an animal's photos into a 3D model that adoption listings and the community feed can show. |
| Preconditions | The administrator is signed in. The animal is available, adoption pending, or a community post, and has at least one photo. |
| Trigger | The administrator chooses Generate 3D model on an animal or community post. |
| Main flow | 1. The system offers the animal's photos and the administrator picks one.<br>2. The system sends the photo to the 3D model service.<br>3. The system shows the generation progress.<br>4. When the model is ready, the system saves it with the animal and adds its preview image.<br>5. The animal profile and the community feed can now show the 3D model. |
| Alternative flows | 4a. The thumbnail cannot be stored: the model is saved without it.<br>4b. The model view opens the saved file from storage. |
| Exception flows | 1a. The 3D model service is unavailable: the system explains that 3D generation is not available right now and asks the administrator to try again later.<br>1b. The animal is not available, adoption pending, or a community post: the system refuses the request.<br>1c. The animal has no photo: the system asks for a photo first.<br>4a. The finished model cannot be saved: the system reports that it was generated but not saved and asks to generate it again. |
| Postconditions | The animal has a stored model URL and thumbnail, or a clear error explaining what to fix. |
| Includes / extends | None |

## W-UC-39 Archive an Animal

| Field | Content |
| --- | --- |
| Use case ID | W-UC-39 |
| Use case name | Archive an Animal |
| Primary actor | Administrator |
| Secondary actor | None |
| Description | Removes an animal record from active lists without deleting its history. |
| Preconditions | The administrator is signed in and the animal exists. |
| Trigger | The administrator selects Archive on an animal. |
| Main flow | 1. The system asks for confirmation and states that archived records leave the active lists.<br>2. The administrator confirms.<br>3. The system archives the record without deleting its history, records the date, and writes the action to the audit log.<br>4. The animal disappears from the animal list and from public views. |
| Alternative flows | 3a. The animal's health history and adoption history remain available to staff. |
| Exception flows | 2a. The administrator cancels: nothing changes.<br>3b. The request fails: the record stays visible and an alert explains why. |
| Postconditions | The animal is archived and its history is preserved. |
| Includes / extends | None |

## W-UC-40 Manage Health Records and Vaccinations

| Field | Content |
| --- | --- |
| Use case ID | W-UC-40 |
| Use case name | Manage Health Records and Vaccinations |
| Primary actor | Administrator |
| Secondary actor | Animal owner or adopter (indirectly) |
| Description | Records medical visits and vaccinations for animals under care, and surfaces due and overdue vaccinations on a watchlist. |
| Preconditions | The administrator is signed in and the animal exists. |
| Trigger | The administrator opens Health records. |
| Main flow | 1. The system shows the Watchlist, Vaccinations, Records, and Heart rate tabs with filters by species, record type, and vaccination status.<br>2. The administrator adds a health record with the record type, dates, diagnosis or treatment, medication, weight, and status.<br>3. The administrator adds a vaccination with its dates and next due date.<br>4. The system computes the vaccination status as completed, due, or overdue from the next due date.<br>5. The system updates the watchlist and notifies when a vaccination is due or overdue.<br>6. The administrator may edit or delete a record or vaccination; the system writes each change to the audit log. |
| Alternative flows | 6a. The administrator opens an animal for its full medical history. |
| Exception flows | 2a. A required field is missing: the system rejects the record.<br>6b. The record no longer exists: the system reports it was not found. |
| Postconditions | The health record or vaccination is stored, the watchlist is current, and due vaccinations have produced notifications. |
| Includes / extends | None |

## W-UC-41 Manage Heart Rate Readings

| Field | Content |
| --- | --- |
| Use case ID | W-UC-41 |
| Use case name | Manage Heart Rate Readings |
| Primary actor | Administrator |
| Secondary actor | None |
| Description | Records and maintains heart rate readings for an animal and shows the latest reading and its flags. |
| Preconditions | The administrator is signed in and the animal exists. |
| Trigger | The administrator opens the Heart rate tab of Health records or of an animal. |
| Main flow | 1. The system lists heart rate readings with the animal, time, and value, and flags abnormal readings.<br>2. The administrator adds a reading with its measured time and value.<br>3. The system saves the reading and updates the animal's latest reading.<br>4. The administrator may edit or delete a reading; the system writes each change to the audit log. |
| Alternative flows | 4a. The administrator opens the animal to compare the reading with its health history. |
| Exception flows | 2a. A required value is missing or invalid: the system rejects it.<br>3a. Saving fails: the system reports it and the reading is not stored. |
| Postconditions | The reading is stored and the animal's latest heart rate is current. |
| Includes / extends | None |

## W-UC-42 Start Review and Schedule an Interview

| Field | Content |
| --- | --- |
| Use case ID | W-UC-42 |
| Use case name | Start Review and Schedule an Interview |
| Primary actor | Administrator |
| Secondary actor | Resident (applicant) |
| Description | Moves a submitted adoption application into review and books the meet-and-greet interview. |
| Preconditions | The administrator is signed in. The application status is Submitted or Interview scheduled. |
| Trigger | The administrator opens Adoption applications and selects an application. |
| Main flow | 1. The system shows the adopter, animal, housing details, reason for adopting, documents, and status.<br>2. The administrator chooses Start review, which moves the application to Under review.<br>3. The administrator schedules or reschedules the interview with a date, time, and the fixed venue, City Vet Building.<br>4. The system validates that the interview is in the future, saves the schedule, and moves the application to Interview scheduled.<br>5. The system writes the change to the audit log. |
| Alternative flows | 3a. The administrator reschedules an existing interview while keeping the application at Interview scheduled. |
| Exception flows | 3b. No interview schedule is supplied: the system refuses with "An interview schedule is required".<br>3c. The chosen date is in the past: the system refuses with "The interview must be scheduled in the future". |
| Postconditions | The application is in review or at interview, with the interview recorded. |
| Includes / extends | None |

## W-UC-43 Approve or Reject an Application

| Field | Content |
| --- | --- |
| Use case ID | W-UC-43 |
| Use case name | Approve or Reject an Application |
| Primary actor | Administrator |
| Secondary actor | Resident (applicant) |
| Description | Decides an adoption application after the interview, approving one applicant per animal or rejecting an application with remarks. |
| Preconditions | The administrator is signed in. The application is Under review or Interview scheduled, and the interview has taken place before approval. |
| Trigger | The administrator selects Approve or Reject on an application. |
| Main flow | 1. The system checks the current application status and the interview.<br>2. On approve, the system sets the application to Approved, stores the decision remarks, and moves the animal to Adoption pending.<br>3. The system automatically rejects the other open applications for the same animal.<br>4. On reject, the system sets the application to Rejected with the decision remarks.<br>5. The system notifies the applicant and writes the decision to the audit log. |
| Alternative flows | 3a. The approved applicant later completes the adoption (W-UC-44). |
| Exception flows | 2a. The interview is not scheduled or has not taken place: the system refuses with "Schedule and complete the interview before approving" or "The interview has not taken place yet".<br>2b. Another application is already approved for the animal: the system refuses with "Another application is already approved for this animal". |
| Postconditions | Exactly one application is approved for the animal (or the application is rejected) and the animal is adoption pending when approved. |
| Includes / extends | Includes W-UC-42. |

## W-UC-44 Complete an Adoption

| Field | Content |
| --- | --- |
| Use case ID | W-UC-44 |
| Use case name | Complete an Adoption |
| Primary actor | Administrator |
| Secondary actor | Resident (adopter) |
| Description | Closes an approved adoption by recording the release date, marking the animal adopted, and archiving its listing. |
| Preconditions | The administrator is signed in. The application status is Approved. |
| Trigger | The administrator selects Complete on an approved application. |
| Main flow | 1. The system asks for the release date and optional decision remarks.<br>2. The administrator confirms.<br>3. The system sets the application to Completed and the animal to Adopted with the adopted date.<br>4. The system archives the animal's listing so it leaves the adoption pool.<br>5. The system notifies the adopter and writes the action to the audit log. |
| Alternative flows | 4a. The adopter appears in Follow-ups so post-adoption checks can be recorded (W-UC-45). |
| Exception flows | 2a. The application is not Approved: the system refuses it because only approved applications can be completed. |
| Postconditions | The application is Completed and the animal is Adopted and no longer listed. |
| Includes / extends | Includes W-UC-43. |

## W-UC-45 Record a Follow-up Check

| Field | Content |
| --- | --- |
| Use case ID | W-UC-45 |
| Use case name | Record a Follow-up Check |
| Primary actor | Administrator |
| Secondary actor | Resident (adopter) |
| Description | Records a post-adoption welfare check with its method, date, condition, and remarks. |
| Preconditions | The administrator is signed in. The application has been approved. |
| Trigger | The administrator opens an approved adoption and chooses Record follow-up. |
| Main flow | 1. The system shows the existing follow-up history for the application.<br>2. The administrator enters the follow-up date, method, animal condition, and remarks.<br>3. The system saves the follow-up and writes the action to the audit log.<br>4. The follow-up appears in the application's history and in the follow-up health reporting. |
| Alternative flows | 1a. Multiple follow-ups can be recorded over time and are ordered newest first. |
| Exception flows | 2a. The application is not approved yet: the system refuses with "Follow-ups are only available after approval".<br>2b. A required field is missing: the system rejects the follow-up. |
| Postconditions | The follow-up is stored on the adoption record. |
| Includes / extends | None |

## W-UC-46 View Adoption Animals

| Field | Content |
| --- | --- |
| Use case ID | W-UC-46 |
| Use case name | View Adoption Animals |
| Primary actor | Administrator |
| Secondary actor | None |
| Description | Shows which animals are available, pending, or adopted, and how many open applications each one has. |
| Preconditions | The administrator is signed in. |
| Trigger | The administrator opens Adoption animals. |
| Main flow | 1. The system lists adoption candidates with photo, code, name, species, readiness, listing state, and open application count.<br>2. The administrator searches and filters the list.<br>3. The administrator opens an animal for its full profile. |
| Alternative flows | 3a. The administrator publishes or hides the animal's listing (W-UC-37). |
| Exception flows | 1a. No animal matches: the table shows its empty state. |
| Postconditions | The administrator has reviewed the adoption pool. |
| Includes / extends | None |

## W-UC-47 Approve a Rescuer Application

| Field | Content |
| --- | --- |
| Use case ID | W-UC-47 |
| Use case name | Approve a Rescuer Application |
| Primary actor | Administrator |
| Secondary actor | Rescuer applicant |
| Description | Reviews a pending rescuer sign-up and activates the account so the rescuer can claim dispatches. |
| Preconditions | The administrator is signed in. At least one rescuer account is Pending. |
| Trigger | The administrator opens Users and the pending approvals list. |
| Main flow | 1. The system lists the pending accounts with their details.<br>2. The administrator opens the request and reviews the name, email, phone, and barangay.<br>3. The administrator approves the request.<br>4. The system sets the account Active, notifies the applicant, and writes the action to the audit log. |
| Alternative flows | 3a. The administrator rejects the request: the account is not activated and the decision is recorded. |
| Exception flows | 3b. The account is not a rescuer account: the system refuses with "Only rescuer accounts can be approved here".<br>3c. The request was already decided: the system shows the current status and does not decide it again. |
| Postconditions | The rescuer account is Active and can sign in and receive assignments. |
| Includes / extends | None |

## W-UC-48 Manage Account Status

| Field | Content |
| --- | --- |
| Use case ID | W-UC-48 |
| Use case name | Manage Account Status |
| Primary actor | Administrator |
| Secondary actor | Resident, Rescuer |
| Description | Suspends, deactivates, or reactivates a user account and controls whether it can sign in. |
| Preconditions | The administrator is signed in. The target account exists. |
| Trigger | The administrator opens Users and selects an account. |
| Main flow | 1. The system shows the account directory with a stat strip, a status filter, and a search box.<br>2. The administrator opens an account and chooses Suspend, Deactivate, or Reactivate.<br>3. The system changes the status so the account can or cannot sign in.<br>4. The system writes the change and its reason to the audit log. |
| Alternative flows | 2a. The administrator opens the account to inspect its details and assignment history. |
| Exception flows | 2b. The account is still pending: the administrator approves or rejects it from the pending list instead (W-UC-47).<br>3a. The administrator tries to change their own status: the system refuses with "You cannot change your own account status".<br>3b. The account is the last active administrator: the system refuses with "The last active admin cannot be suspended or deactivated". |
| Postconditions | The account status is changed and sign-in is blocked or allowed accordingly. |
| Includes / extends | None |

## W-UC-49 Manage Conversations

| Field | Content |
| --- | --- |
| Use case ID | W-UC-49 |
| Use case name | Manage Conversations |
| Primary actor | Administrator |
| Secondary actor | Resident, Rescuer |
| Description | Operates the City Vet inbox: reading and replying to conversations, starting new ones, deleting messages, and closing threads. |
| Preconditions | The administrator is signed in. |
| Trigger | The administrator opens Chat. |
| Main flow | 1. The system shows a two-pane inbox with tabs for open and closed conversations, unread and needs-reply filters, and a search box.<br>2. Each conversation shows the participant, last message, unread count, and status.<br>3. The administrator opens a conversation and replies; the system stores and delivers the message.<br>4. The administrator starts a new message to an eligible person.<br>5. The administrator may delete a message or close a conversation so no new replies can be sent. |
| Alternative flows | 5a. A closed conversation stays readable in the closed tab until it is reopened. |
| Exception flows | 3a. The message belongs to another administrator and policy forbids deleting it: the system refuses.<br>3b. The conversation is closed: the system refuses the reply with "Reopen this conversation before replying". |
| Postconditions | The conversation and its messages reflect the administrator's actions. |
| Includes / extends | None |

## W-UC-50 Manage E-Learning Courses

| Field | Content |
| --- | --- |
| Use case ID | W-UC-50 |
| Use case name | Manage E-Learning Courses |
| Primary actor | Administrator |
| Secondary actor | Resident (learner) |
| Description | Creates and maintains the courses residents see in Learn, including lessons, media, publishing, duplication, and deletion. |
| Preconditions | The administrator is signed in. |
| Trigger | The administrator opens E-learning. |
| Main flow | 1. The system shows counts of published and draft courses, tabs for all, published, and draft, a search box, and each course's title, category, lesson count, total time, and status.<br>2. The administrator creates a course with its title, category, description, lessons, and media, or edits an existing course.<br>3. The system requires a title, a valid category, at least one lesson, and a title for every lesson.<br>4. The administrator publishes or unpublishes the course.<br>5. The administrator may duplicate a course into a draft or delete it; the system removes the course from the catalogue and unpublishes it. |
| Alternative flows | 2a. Duplicating a course copies its lessons into a new draft with no publishing. |
| Exception flows | 3a. The title is empty, the category is invalid, or no lesson is present: the system refuses the save with a validation message.<br>3b. A lesson has no title: the system refuses the save. |
| Postconditions | The course catalogue reflects the saved, published, duplicated, or deleted state. |
| Includes / extends | None |

## W-UC-51 View Analytics

| Field | Content |
| --- | --- |
| Use case ID | W-UC-51 |
| Use case name | View Analytics |
| Primary actor | Administrator |
| Secondary actor | None |
| Description | Shows programme-wide reporting for planning and the city vet archive, with filters and report sections. |
| Preconditions | The administrator is signed in. |
| Trigger | The administrator opens Analytics. |
| Main flow | 1. The system shows filters for date range, barangay, and species.<br>2. The system shows the Overview, Adoption trends, Rescue efficiency, Geographic distribution, and Generated reports sections.<br>3. Charts and tables show reports by barangay, the adoption funnel, time to adoption, adopted species, follow-up health, and rescue outcomes.<br>4. The administrator changes the filters and the sections recompute. |
| Alternative flows | 4a. The administrator moves between report sections or follows a table row to its record. |
| Exception flows | 2a. A section has no data for the filters: it shows an empty state or zero values. |
| Postconditions | The administrator has reviewed the analytics for the selected filters. |
| Includes / extends | None |

## W-UC-52 Generate and Export Reports

| Field | Content |
| --- | --- |
| Use case ID | W-UC-52 |
| Use case name | Generate and Export Reports |
| Primary actor | Administrator |
| Secondary actor | None |
| Description | Produces a named report record for a date range and exports adoption, rescue, or geography data as a file. |
| Preconditions | The administrator is signed in. |
| Trigger | The administrator chooses Generate report or Export in Analytics. |
| Main flow | 1. The system asks for the report kind (adoption trends, rescue efficiency, geographic distribution, health summary), the format (PDF, XLSX, or CSV), and a valid date range.<br>2. The system creates the generated report and lists it under Generated reports.<br>3. Other administrators see the new report in the generated reports list.<br>4. For an export, the system produces the file for the chosen data set (adoptions, rescues, or geography). |
| Alternative flows | 3a. The new report can be opened from the Generated reports list. |
| Exception flows | 1a. The kind or format is invalid, or the date range is missing: the system rejects the request with a validation message.<br>2a. The report cannot be generated: the system reports the failure and creates nothing. |
| Postconditions | A generated report record exists and the exported file has been produced. |
| Includes / extends | Includes W-UC-51. |

## W-UC-53 Review the Audit Log

| Field | Content |
| --- | --- |
| Use case ID | W-UC-53 |
| Use case name | Review the Audit Log |
| Primary actor | Administrator |
| Secondary actor | None |
| Description | Reads the permanent, non-editable record of administrative actions and exports the current view. |
| Preconditions | The administrator is signed in. |
| Trigger | The administrator opens Audit logs. |
| Main flow | 1. The system shows counts of matching events and recent actions.<br>2. The administrator filters by date range, module, person, and action, and searches by free text.<br>3. The results show the action, person, record affected, and time.<br>4. The administrator opens an entry for its details and follows the record's full history.<br>5. The administrator exports the current view. |
| Alternative flows | 4a. The administrator follows a record's history across modules. |
| Exception flows | 2a. No event matches: the table shows its empty state. |
| Postconditions | The administrator has reviewed or exported the audit evidence. |
| Includes / extends | None |

## W-UC-54 Manage the Admin Profile and Password

| Field | Content |
| --- | --- |
| Use case ID | W-UC-54 |
| Use case name | Manage the Admin Profile and Password |
| Primary actor | Administrator |
| Secondary actor | None |
| Description | Lets an administrator update their own profile details and change their password from the settings page. |
| Preconditions | The administrator is signed in. |
| Trigger | The administrator opens Settings, then Account and security. |
| Main flow | 1. The system shows the administrator's profile details and password controls.<br>2. For a profile change, the administrator edits the details, optionally uploads a photo, and saves.<br>3. For a password change, the administrator enters the current password and the new password.<br>4. The system checks the current password and the password rules, saves the change, and writes it to the audit log. |
| Alternative flows | 2a. The administrator cancels the edit dialog: nothing changes. |
| Exception flows | 3a. The current password is wrong: the system refuses with "Current password is incorrect".<br>3b. The new password does not satisfy the policy: the system rejects it and explains the rules. |
| Postconditions | The profile or password is updated and the change is audited. |
| Includes / extends | None |

## W-UC-55 View System Status and Retention

| Field | Content |
| --- | --- |
| Use case ID | W-UC-55 |
| Use case name | View System Status and Retention |
| Primary actor | Administrator |
| Secondary actor | None |
| Description | Shows the live status of the system, the connected integrations, and the audit ledger retention information. |
| Preconditions | The administrator is signed in. |
| Trigger | The administrator opens Settings. |
| Main flow | 1. The system checks and shows the status of the database, file storage, live updates, and audit records.<br>2. The system shows the system details as read-only.<br>3. The Integrations section shows the status of the connected services.<br>4. The Audit and retention section shows the ledger status, the last event, and the retention information. |
| Alternative flows | 2a. The administrator reviews the status without changing anything. |
| Exception flows | 1a. A status check fails: that service is reported as unavailable while the rest of the page still loads. |
| Postconditions | The administrator knows the current system and integration status. |
| Includes / extends | None |

---

# Mobile application

The mobile app serves Residents and Rescuers. It shares the same accounts, reports, applications, and messages as the website. There is no administrator console on mobile.

## M-UC-01 Complete Onboarding

| Field | Content |
| --- | --- |
| Use case ID | M-UC-01 |
| Use case name | Complete Onboarding |
| Primary actor | Public visitor, Resident, Rescuer |
| Secondary actor | None |
| Description | Introduces the app on first launch and moves the visitor to sign-in or sign-up. |
| Preconditions | The app is installed and onboarding has not been completed. |
| Trigger | The user opens the app for the first time, or after a reset. |
| Main flow | 1. The system shows the onboarding pages with the app's purpose and the report and adopt messages.<br>2. The user swipes through the pages.<br>3. The user continues to sign in or to create an account. |
| Alternative flows | 3a. The user chooses Sign up to register (M-UC-03). |
| Exception flows | None |
| Postconditions | Onboarding is complete and the authentication screens are shown. |
| Includes / extends | None |

## M-UC-02 Log In

| Field | Content |
| --- | --- |
| Use case ID | M-UC-02 |
| Use case name | Log In |
| Primary actor | Resident, Rescuer |
| Secondary actor | Google identity provider |
| Description | Signs an approved user in to the mobile app and opens the home screen for the role. |
| Preconditions | The user has an Active FuRescue account. |
| Trigger | The user opens the app and chooses to sign in. |
| Main flow | 1. The system shows the sign-in screen.<br>2. The user enters an email address and password.<br>3. The system verifies the credentials and the account status.<br>4. The system stores the session and opens the home screen: the Feed for a Resident, the Rescuer home for a Rescuer. |
| Alternative flows | 2a. The user chooses Continue with Google (M-UC-04).<br>2b. The user follows Forgot password (M-UC-05) or Sign up (M-UC-03). |
| Exception flows | 3a. The credentials are wrong: the system shows "Invalid credentials" and stays on the screen.<br>3b. The account is a pending rescuer: the system explains that an administrator must approve the account first.<br>3c. The account is suspended or deactivated: the system explains that the account is not active. |
| Postconditions | The user is signed in and sees the home screen for the role. |
| Includes / extends | Extends M-UC-04 when Google is used. |

## M-UC-03 Register an Account

| Field | Content |
| --- | --- |
| Use case ID | M-UC-03 |
| Use case name | Register an Account |
| Primary actor | Public visitor |
| Secondary actor | Administrator (rescuer approval) |
| Description | Creates an account in the app through a multi-step form, choosing Resident or Rescuer, and verifies the email with a six-digit code. |
| Preconditions | The visitor does not have an account with the email address. |
| Trigger | The visitor chooses Sign up on the sign-in screen. |
| Main flow | 1. The system shows the role choice: Resident, active now, or Rescuer, which needs approval.<br>2. The visitor enters their name, email, password, optional PH contact number, and barangay across the form steps.<br>3. The system validates each step and the password rules.<br>4. The system sends a six-digit email code and the visitor confirms it.<br>5. The system creates the account: Active for a Resident, Pending for a Rescuer.<br>6. A Resident is signed in; a Rescuer is told the account is waiting for approval. |
| Alternative flows | 1a. The visitor chooses Sign up with Google and supplies only the remaining profile fields (M-UC-04).<br>6a. A pending rescuer can sign in only after approval (M-UC-02). |
| Exception flows | 3a. A required field is invalid or the password does not meet a rule: the step is not accepted.<br>4a. The code is wrong or expired: the system rejects it and offers to resend.<br>5a. The email is already registered: the system rejects the account. |
| Postconditions | The account exists with the chosen role and status, and a pending rescuer is queued for approval. |
| Includes / extends | Extends M-UC-04 when Google is used. |

## M-UC-04 Sign Up or Sign In with Google

| Field | Content |
| --- | --- |
| Use case ID | M-UC-04 |
| Use case name | Sign Up or Sign In with Google |
| Primary actor | Public visitor, Resident, Rescuer |
| Secondary actor | Google identity provider |
| Description | Uses a Google account in the app for sign-up or sign-in without a password. |
| Preconditions | The user has a Google account. |
| Trigger | The user chooses Continue with Google on sign-in, or Sign up with Google on sign-up. |
| Main flow | 1. The app opens the Google authorization screen.<br>2. Google returns the verified email to the app callback.<br>3. For sign-in, the system finds the linked FuRescue account and opens the role home.<br>4. For sign-up, the app keeps the verified email and shows the remaining profile steps.<br>5. The system creates the account with the chosen role and applies the same Active or Pending rule. |
| Alternative flows | 3a. The Google email is unknown during sign-in: the app explains that no account is linked and offers Sign up with the email prefilled. |
| Exception flows | 3b. The Google account belongs to a pending rescuer: the app explains that approval is still needed.<br>2a. The Google flow is cancelled or fails: the app returns to the previous screen with an error and creates nothing. |
| Postconditions | The user is signed in, or the sign-up is completed with the verified Google email. |
| Includes / extends | None |

## M-UC-05 Reset a Forgotten Password

| Field | Content |
| --- | --- |
| Use case ID | M-UC-05 |
| Use case name | Reset a Forgotten Password |
| Primary actor | Resident, Rescuer |
| Secondary actor | Email delivery service |
| Description | Requests a six-digit code by email and sets a new password from the app. |
| Preconditions | The user has an existing FuRescue account. |
| Trigger | The user chooses Forgot password on the sign-in screen. |
| Main flow | 1. The system asks for the account email.<br>2. The system sends a six-digit code.<br>3. The user enters the code and the new password with confirmation.<br>4. The system checks the code and the password rules and saves the new password.<br>5. The app returns the user to sign in. |
| Alternative flows | 2a. The code does not arrive: the user requests it again. |
| Exception flows | 3a. The code is wrong or expired, or the password is too weak: the system rejects the attempt.<br>2b. The email is unknown: the system gives a neutral response and sends nothing. |
| Postconditions | The password is replaced and the user can sign in. |
| Includes / extends | None |

## M-UC-06 Sign Out

| Field | Content |
| --- | --- |
| Use case ID | M-UC-06 |
| Use case name | Sign Out |
| Primary actor | Resident, Rescuer |
| Secondary actor | None |
| Description | Ends the mobile session and returns the user to the sign-in screen. |
| Preconditions | The user is signed in. |
| Trigger | The user chooses Sign out on the Profile screen. |
| Main flow | 1. The user chooses Sign out.<br>2. The app clears the saved sign-in from the device.<br>3. The app returns to the sign-in screen. |
| Alternative flows | None |
| Exception flows | 2a. The server cannot be reached: the local session is still cleared and the user returns to sign-in. |
| Postconditions | The session is closed and the account must sign in again. |
| Includes / extends | None |

### Residents

## M-UC-07 View the Feed

| Field | Content |
| --- | --- |
| Use case ID | M-UC-07 |
| Use case name | View the Feed |
| Primary actor | Resident |
| Secondary actor | None |
| Description | Shows the resident's home feed of community adoption posts, with a search and the resident's own pending posts on top. |
| Preconditions | The resident is signed in. |
| Trigger | The resident opens the Feed tab or the app after signing in. |
| Main flow | 1. The system loads published community posts with the animal's photo, name or code, species, breed, age, sex, size, temperament, colour, description, barangay, poster, and date.<br>2. Pending posts submitted by the resident appear above the published ones so the author can see them.<br>3. The resident searches the feed.<br>4. The resident opens a post to read it or to message the poster. |
| Alternative flows | 4a. The resident creates a post (M-UC-08) or opens the public community page (M-UC-30).<br>4b. The feed re-syncs when the app returns to the foreground. |
| Exception flows | 1a. No posts exist: the feed shows its empty state.<br>1b. The network drops: the last loaded feed stays visible and the app retries. |
| Postconditions | The resident has reviewed the community animals. |
| Includes / extends | None |

## M-UC-08 Create a Community Adoption Post

| Field | Content |
| --- | --- |
| Use case ID | M-UC-08 |
| Use case name | Create a Community Adoption Post |
| Primary actor | Resident |
| Secondary actor | Administrator (moderation) |
| Description | Posts an animal for adoption from the app, with its description and up to four photos, for FuRescue to review. |
| Preconditions | The resident is signed in. |
| Trigger | The resident chooses to create a post from the Feed. |
| Main flow | 1. The system opens the post form.<br>2. The resident enters the animal's name, species, breed type, sex, estimated age, size, colour and markings, temperament, and description.<br>3. The description must be at least twenty characters and the resident may add up to four photos.<br>4. The system uploads the photos and creates the post with listing state Pending review.<br>5. The post appears at the top of the resident's feed as pending. |
| Alternative flows | 4a. The system tells the resident the post will appear publicly once FuRescue publishes it. |
| Exception flows | 2a. A required field is missing or the description is too short: the system rejects the submission and explains what is needed.<br>4b. A photo upload fails: the post is not submitted and the resident can retry. |
| Postconditions | A pending community post exists and is queued for moderation (W-UC-37). |
| Includes / extends | None |

## M-UC-09 Edit or Remove My Community Post

| Field | Content |
| --- | --- |
| Use case ID | M-UC-09 |
| Use case name | Edit or Remove My Community Post |
| Primary actor | Resident |
| Secondary actor | Administrator (moderation) |
| Description | Changes the details of the resident's own post or removes it from the feed. |
| Preconditions | The resident is signed in and owns the post. |
| Trigger | The resident opens their own post and chooses Edit or Remove. |
| Main flow | 1. The system shows the post form filled with the current values.<br>2. On edit, the resident changes the details and saves; the system returns the post to Pending review.<br>3. On remove, the resident confirms and the system archives the post so it leaves the feed. |
| Alternative flows | 2a. The resident reopens the feed and sees the post's new state. |
| Exception flows | 2b. A required field is invalid: the edit is not saved.<br>3a. The post belongs to another resident: the system refuses the change. |
| Postconditions | The post is updated and pending review, or removed and archived. |
| Includes / extends | None |

## M-UC-10 Browse Available Animals

| Field | Content |
| --- | --- |
| Use case ID | M-UC-10 |
| Use case name | Browse Available Animals |
| Primary actor | Resident |
| Secondary actor | None |
| Description | Shows the animals listed by the City Vet team and the animals posted by other residents, from two sources in one screen. |
| Preconditions | The resident is signed in. |
| Trigger | The resident opens the Animals tab. |
| Main flow | 1. The system offers two sources: City Vet and Community feed.<br>2. For City Vet, the system shows animals listed for adoption with their photo, code, name, species, breed, age, sex, size, temperament, description, intake date, and status.<br>3. For Community feed, the system shows the animals posted by other residents with a link to message the poster.<br>4. The resident opens an animal to see its details. |
| Alternative flows | 4a. The resident opens the animal's health records (M-UC-11).<br>4b. For a City Vet animal, the resident applies to adopt (M-UC-12). |
| Exception flows | 1a. No animal is listed: the screen shows its empty state.<br>2a. The list cannot load: the last good list stays visible and an error is shown. |
| Postconditions | The resident knows which animals are open for adoption. |
| Includes / extends | None |

## M-UC-11 View an Animal's Health Records

| Field | Content |
| --- | --- |
| Use case ID | M-UC-11 |
| Use case name | View an Animal's Health Records |
| Primary actor | Resident |
| Secondary actor | None |
| Description | Shows the medical records, vaccinations, and heart rate entries of an animal the resident is considering adopting. |
| Preconditions | The resident is signed in and viewing an animal. |
| Trigger | The resident opens the animal's details and its health section. |
| Main flow | 1. The system shows the animal's health records with type, date, and diagnosis or treatment.<br>2. The system shows the vaccinations that were recorded.<br>3. The system shows the heart rate entries.<br>4. The resident closes the details and continues browsing or applying. |
| Alternative flows | None |
| Exception flows | 1a. An animal has no health entries: the section shows "No health records yet." |
| Postconditions | The resident has reviewed the animal's health history. |
| Includes / extends | Includes M-UC-10. |

## M-UC-12 Apply to Adopt

| Field | Content |
| --- | --- |
| Use case ID | M-UC-12 |
| Use case name | Apply to Adopt |
| Primary actor | Resident |
| Secondary actor | Administrator (review) |
| Description | Sends an adoption application from the app for a City Vet listed animal, with housing, household, experience, reason, and a valid ID upload. |
| Preconditions | The resident is signed in. The animal is listed and open for adoption. The resident has no open application for it. |
| Trigger | The resident chooses Apply to adopt on an animal. |
| Main flow | 1. The system opens the application sheet.<br>2. The resident chooses the housing type (house, apartment, boarding, or other) and enters owned property, fenced area, household members, other pets and details, prior pet experience, and the reason for adopting.<br>3. The resident uploads a valid ID photo and, optionally, a home photo.<br>4. The system validates the form and submits the application.<br>5. The system creates the application with status Submitted and shows its request code (ADO-). |
| Alternative flows | 2a. The resident is browsing the Community feed source instead: the app offers to message the poster rather than apply. |
| Exception flows | 2b. A required field is missing or the reason is empty: the system keeps the sheet open and marks the field.<br>4a. The resident already has an open application for this animal: the system rejects the duplicate.<br>4b. The animal is no longer open: the system rejects the application. |
| Postconditions | The application is Submitted and the resident can track it (M-UC-13). |
| Includes / extends | Includes M-UC-10. |

## M-UC-13 View My Adoption Applications

| Field | Content |
| --- | --- |
| Use case ID | M-UC-13 |
| Use case name | View My Adoption Applications |
| Primary actor | Resident |
| Secondary actor | None |
| Description | Lists the resident's adoption applications with their status and lets the resident open a full, read-only record. |
| Preconditions | The resident is signed in. |
| Trigger | The resident opens My applications. |
| Main flow | 1. The system shows the application cards with the animal, request code, status, housing type, submission date, interview schedule, and decision remarks.<br>2. The resident filters the applications by status.<br>3. The resident opens a card for the full record. |
| Alternative flows | 3a. The record shows the progress steps from Submitted to Approved and the recorded follow-ups. |
| Exception flows | 1a. The resident has no applications: the screen shows its empty state. |
| Postconditions | The resident knows where each application stands. |
| Includes / extends | None |

## M-UC-14 View an Adoption Application

| Field | Content |
| --- | --- |
| Use case ID | M-UC-14 |
| Use case name | View an Adoption Application |
| Primary actor | Resident |
| Secondary actor | None |
| Description | Shows one adoption application in full: status progress, interview details, decision remarks, and follow-up history. All status changes come from the City Vet team. |
| Preconditions | The resident is signed in and owns the application. |
| Trigger | The resident opens an application from My applications. |
| Main flow | 1. The system loads the application and shows the animal, request code, and current status.<br>2. The system shows the progress steps and the interview schedule and venue when one exists.<br>3. The system shows the reviewer's decision remarks and the follow-up records when they exist.<br>4. The resident may pull to refresh the record. |
| Alternative flows | 1a. When an interview is coming up, the app shows the interview reminder while the resident uses the app. |
| Exception flows | 1b. The application no longer exists or belongs to someone else: the system refuses the record. |
| Postconditions | The resident has reviewed the application record. |
| Includes / extends | Includes M-UC-13. |

## M-UC-15 Report an Animal

| Field | Content |
| --- | --- |
| Use case ID | M-UC-15 |
| Use case name | Report an Animal |
| Primary actor | Resident, Rescuer |
| Secondary actor | Administrator (verification) |
| Description | Files an animal report from the field with the device location, barangay, classification, urgency, description, and photos. When the device is offline, the report is queued and delivered later. |
| Preconditions | The user is signed in and has granted location permission. |
| Trigger | The user opens Report an animal. |
| Main flow | 1. The app asks for location permission and captures the position with high accuracy.<br>2. The system shows the map position and the barangay list; the barangay defaults to the user's own and can be searched.<br>3. The user chooses the report type (stray, injured, abandoned), species (dog, cat, not sure), urgency, and optional animal count.<br>4. The user writes a description of at least ten characters and an optional landmark, and attaches photos.<br>5. The app uploads the photos and submits the report.<br>6. The system returns a report code (RPT-) and shows the confirmation. |
| Alternative flows | 5a. The connection is lost or the device is offline: the app keeps the report on the device and shows that it is waiting; the report is sent automatically when the connection returns.<br>1a. Location is denied or the device location is off: the app explains what to enable and does not submit until a location is available. |
| Exception flows | 3a. A required classification is missing or the description is too short: the app marks the field and does not submit.<br>5b. The server rejects the report: the app shows the message and keeps the draft so the user can correct it. |
| Postconditions | The report is Submitted, or queued locally until it can be delivered. |
| Includes / extends | None |

## M-UC-16 Track My Reports

| Field | Content |
| --- | --- |
| Use case ID | M-UC-16 |
| Use case name | Track My Reports |
| Primary actor | Resident, Rescuer |
| Secondary actor | None |
| Description | Lists the user's submitted reports with their status and opens each report's full history. |
| Preconditions | The user is signed in. |
| Trigger | The user opens the Report tab or My reports. |
| Main flow | 1. The system summarises the user's open, rescued, and closed reports.<br>2. The system lists each report with photo, code, status, urgency, barangay, date, and description.<br>3. The user searches or filters the list.<br>4. The user opens a report for its details (M-UC-17). |
| Alternative flows | 4a. The user starts a new report from the list (M-UC-15). |
| Exception flows | 1a. The user has no reports: the screen shows its empty state.<br>3a. No report matches: the list shows its empty state. |
| Postconditions | The user has reviewed their reports. |
| Includes / extends | None |

## M-UC-17 View a Report's Detail

| Field | Content |
| --- | --- |
| Use case ID | M-UC-17 |
| Use case name | View a Report's Detail |
| Primary actor | Resident, Rescuer |
| Secondary actor | None |
| Description | Shows one report's location, landmark, photos, verifier, rescuer, rescue notes, and status timeline. |
| Preconditions | The user is signed in and can access the report. |
| Trigger | The user opens a report from My reports, the map, or an assignment. |
| Main flow | 1. The system loads the report with its media, coordinates, landmark, and current status.<br>2. The system shows who verified it, the assigned rescuer, and any rescue outcome notes.<br>3. The system shows the timeline of status changes newest first.<br>4. The user can open the location on the map or message the other party. |
| Alternative flows | 4a. The user opens the Explore map around the report (M-UC-18). |
| Exception flows | 1a. The report cannot be loaded: the app shows an error and a retry action. |
| Postconditions | The user has reviewed the report record. |
| Includes / extends | None |

## M-UC-18 Explore the Report Map

| Field | Content |
| --- | --- |
| Use case ID | M-UC-18 |
| Use case name | Explore the Report Map |
| Primary actor | Resident, Rescuer |
| Secondary actor | None |
| Description | Shows all submitted reports on a map, with markers, status filters, a heat view, search, and live refresh. |
| Preconditions | The user is signed in. |
| Trigger | The user opens the Explore map. |
| Main flow | 1. The system loads the report markers and a count.<br>2. The user switches between the map and the heat view.<br>3. The user filters by status and searches by report, barangay, or landmark.<br>4. The user selects a marker to read the report's details.<br>5. The map refreshes live while it is open. |
| Alternative flows | 4a. The user opens the report detail (M-UC-17). |
| Exception flows | 1a. The map data cannot load: the screen shows an error and a retry action. |
| Postconditions | The user has reviewed report locations. |
| Includes / extends | None |

## M-UC-19 View Notifications

| Field | Content |
| --- | --- |
| Use case ID | M-UC-19 |
| Use case name | View Notifications |
| Primary actor | Resident, Rescuer |
| Secondary actor | Push notification service |
| Description | Shows the user's notifications with an unread badge, updates them live, and opens the record each one refers to. |
| Preconditions | The user is signed in. |
| Trigger | The user taps the notification bell or opens the Notifications screen. |
| Main flow | 1. The app shows the unread count on the bell.<br>2. The user opens the notification list, which loads newest first.<br>3. The system marks notifications read as the user opens them and updates the badge.<br>4. The user taps a notification, which opens the related report, animal, adoption, or conversation. |
| Alternative flows | 3a. A new notification arrives while the list is open: it appears immediately and the badge updates.<br>4a. The app shows the push permission prompt for notifications when the user is eligible. |
| Exception flows | 2a. The list cannot load: the screen shows an error and a retry action.<br>4b. A tapped notification refers to a record the user can no longer open: the app shows a friendly message instead of a broken screen. |
| Postconditions | The notifications are read and the unread count matches. |
| Includes / extends | None |

## M-UC-20 Chat with a Contact

| Field | Content |
| --- | --- |
| Use case ID | M-UC-20 |
| Use case name | Chat with a Contact |
| Primary actor | Resident, Rescuer |
| Secondary actor | Administrator (City Vet team) |
| Description | Sends and receives direct messages with eligible residents, rescuers, reporters, or the City Vet team. |
| Preconditions | The user is signed in and has an eligible contact. |
| Trigger | The user opens the Chat tab or starts a conversation from a post, report, or assignment. |
| Main flow | 1. The app lists the user's conversations with the participant, preview, and unread count.<br>2. The user switches between the role tabs: Rescuers, City Vet, and All for a Resident; Reporters, City Vet, and All for a Rescuer.<br>3. The user opens a conversation and reads the messages.<br>4. The user types and sends a message; it appears immediately while it is delivered in the background.<br>5. New messages appear in the conversation as they arrive, and the thread refreshes when the user returns to the app. |
| Alternative flows | 5a. The user starts a new conversation with a person who is allowed by the current messaging rules. |
| Exception flows | 4a. The conversation is closed: the app refuses the reply until the City Vet team reopens it.<br>2a. The person is not eligible to receive the message: the app shows the reason.<br>4b. Delivery fails: the app reports that the message could not be sent. |
| Postconditions | The messages are stored and both sides see the conversation. |
| Includes / extends | None |

## M-UC-21 Browse E-Learning Modules

| Field | Content |
| --- | --- |
| Use case ID | M-UC-21 |
| Use case name | Browse E-Learning Modules |
| Primary actor | Resident |
| Secondary actor | None |
| Description | Lists the courses published by FuRescue with lesson counts, total time, and the resident's progress. |
| Preconditions | The resident is signed in. |
| Trigger | The resident opens Learn. |
| Main flow | 1. The system loads published courses only.<br>2. The system shows each course with its cover, category, title, description, lesson count, total time, and progress.<br>3. The resident opens a course to read its lessons (M-UC-22). |
| Alternative flows | 3a. The resident opens an already started course and resumes where progress was saved. |
| Exception flows | 1a. No course is published: the screen shows its empty state.<br>1b. The list cannot load: the app shows an error and a retry action. |
| Postconditions | The resident sees the published catalogue and their progress. |
| Includes / extends | None |

## M-UC-22 Complete a Lesson

| Field | Content |
| --- | --- |
| Use case ID | M-UC-22 |
| Use case name | Complete a Lesson |
| Primary actor | Resident |
| Secondary actor | None |
| Description | Reads or watches a lesson in the app and marks it complete so progress is saved to the account. |
| Preconditions | The resident is signed in and the course is published. |
| Trigger | The resident opens a lesson in a course. |
| Main flow | 1. The app shows the lesson content and media.<br>2. The resident reads or watches the lesson.<br>3. The resident marks the lesson complete.<br>4. The app saves the completion and updates the course progress. |
| Alternative flows | 3a. An already completed lesson stays complete and the resident moves on. |
| Exception flows | 4a. Saving fails: the app reports it and the lesson is not marked complete. |
| Postconditions | The completion is stored and the course progress reflects it. |
| Includes / extends | Includes M-UC-21. |

## M-UC-23 View and Edit My Profile

| Field | Content |
| --- | --- |
| Use case ID | M-UC-23 |
| Use case name | View and Edit My Profile |
| Primary actor | Resident, Rescuer |
| Secondary actor | None |
| Description | Shows the user's account summary and activity, and lets the user update their name, contact number, barangay, and photo. |
| Preconditions | The user is signed in. |
| Trigger | The user opens the Profile tab or chooses Edit profile. |
| Main flow | 1. The system shows the name, photo, barangay, email, member-since date, and role badge, with the role's activity counts.<br>2. The system lists the user's recent reports and applications, or the rescuer's assignments.<br>3. On Edit profile, the user changes the name, PH contact number, barangay, and photo.<br>4. The system validates the entries and saves the profile.<br>5. The system shows a confirmation and the updated header. |
| Alternative flows | 1a. The user opens the notification bell from the profile (M-UC-19).<br>3a. The user chooses Sign out from the profile (M-UC-06). |
| Exception flows | 3b. The contact number is not a valid PH number or a required field is empty: the app marks it and does not save.<br>3c. The photo upload fails: the rest of the profile can still be saved and the app explains the failure. |
| Postconditions | The profile changes are stored and shown, and the email stays locked because FuRescue manages it. |
| Includes / extends | None |

### Rescuers

## M-UC-24 View the Rescuer Home

| Field | Content |
| --- | --- |
| Use case ID | M-UC-24 |
| Use case name | View the Rescuer Home |
| Primary actor | Rescuer |
| Secondary actor | None |
| Description | The rescuer's mobile home: pending offers, assignments in the field, completed work today, and the dispatch queue count. |
| Preconditions | The rescuer is signed in and Active. |
| Trigger | The rescuer signs in or opens the Feed tab, which shows the rescuer home for a rescuer account. |
| Main flow | 1. The app greets the rescuer and shows the date.<br>2. The app shows the workload cards: pending offers, en route, on site, and completed today, each with its assignments.<br>3. The app shows the count of reports still waiting for dispatch in the queue.<br>4. The rescuer opens an assignment to act on it (M-UC-26). |
| Alternative flows | 4a. The rescuer opens the queue (M-UC-25), history (M-UC-27), chat (M-UC-20), or profile (M-UC-29). |
| Exception flows | 1a. The rescuer has no assignments: the home shows its empty state and the queue count. |
| Postconditions | The rescuer sees the current workload and waiting reports. |
| Includes / extends | None |

## M-UC-25 Review the Assignment Queue

| Field | Content |
| --- | --- |
| Use case ID | M-UC-25 |
| Use case name | Review the Assignment Queue |
| Primary actor | Rescuer |
| Secondary actor | Administrator (dispatch) |
| Description | Shows the verified reports that are still waiting for a rescuer, with distance, urgency, location, and search. |
| Preconditions | The rescuer is signed in. |
| Trigger | The rescuer opens the Assign tab. |
| Main flow | 1. The app loads the verified reports that are not yet assigned, with report code, species, urgency, description, barangay, landmark, coordinates, distance, and verification time.<br>2. The app shows the count of waiting reports.<br>3. The rescuer searches by code, animal, barangay, or landmark.<br>4. The rescuer opens a report to read its details. |
| Alternative flows | 1a. When dispatch assigns a report to the rescuer, it appears in the rescuer home as an offer, where it is accepted or declined (M-UC-26). |
| Exception flows | 1b. The queue cannot load: the app shows an error and a retry action.<br>3a. No report matches: the list shows its empty state. |
| Postconditions | The rescuer has reviewed the reports waiting for dispatch. |
| Includes / extends | None |

## M-UC-26 Update an Assignment in the Field

| Field | Content |
| --- | --- |
| Use case ID | M-UC-26 |
| Use case name | Update an Assignment in the Field |
| Primary actor | Rescuer |
| Secondary actor | Resident (reporter), Administrator (dispatch) |
| Description | Opens one assigned case and moves it through accept, decline, en route, on site, complete, or fail, with notes. |
| Preconditions | The rescuer is signed in and owns the assignment. |
| Trigger | The rescuer opens an assignment from the home or the queue. |
| Main flow | 1. The app shows the report code, species, urgency, status, description, barangay, landmark, coordinates, reporter, and the next allowed action.<br>2. The rescuer chooses the next action: accept or decline an offer, start en route, mark on site, complete, or fail.<br>3. For complete, the rescuer enters outcome notes and the number of animals rescued; for fail, the rescuer must give a reason.<br>4. The app shows the change at once and restores the previous state if it cannot be saved.<br>5. The system stores the new assignment status, updates the report status to match, and notifies the reporter; declines and failures also notify the dispatch team. |
| Alternative flows | 1a. The rescuer opens the assignment location for navigation or messages the reporter (M-UC-20).<br>2a. A declined offer returns the report to the verified queue for dispatch. |
| Exception flows | 2b. The action is not allowed from the current status: the app explains why and keeps the current state.<br>4a. The request fails: the app restores the previous state and explains the failure.<br>3a. A failure is submitted without a reason: the app requires one first. |
| Postconditions | The assignment has a new status, the report mirrors it, and the change is audited. |
| Includes / extends | None |

## M-UC-27 Review Rescue History

| Field | Content |
| --- | --- |
| Use case ID | M-UC-27 |
| Use case name | Review Rescue History |
| Primary actor | Rescuer |
| Secondary actor | None |
| Description | Lists the rescuer's closed assignments: completed rescues, declined offers, and failed cases. |
| Preconditions | The rescuer is signed in. |
| Trigger | The rescuer opens the History tab. |
| Main flow | 1. The app lists the closed assignments with their codes, species, urgency, location, status, and dates.<br>2. The rescuer searches the history by code, animal, barangay, or landmark.<br>3. The rescuer opens an assignment to review its details and outcome notes. |
| Alternative flows | 3a. The rescuer can reopen the report detail to see the full timeline. |
| Exception flows | 1a. The rescuer has no closed assignments: the screen shows its empty state.<br>2a. No assignment matches the search: the list shows its empty state. |
| Postconditions | The rescuer has reviewed past work. |
| Includes / extends | None |

## M-UC-28 View Rescuer Reports

| Field | Content |
| --- | --- |
| Use case ID | M-UC-28 |
| Use case name | View Rescuer Reports |
| Primary actor | Rescuer |
| Secondary actor | None |
| Description | Shows the rescuer's all-time performance: rescue counts, monthly activity, species and urgency breakdowns, and recent rescues. |
| Preconditions | The rescuer is signed in. |
| Trigger | The rescuer opens Reports from the rescuer screens. |
| Main flow | 1. The app shows the all-time rescue count and the performance summary.<br>2. The app shows the activity for the last six months.<br>3. The app shows completed rescues by species and by urgency.<br>4. The app lists the latest five completed rescues. |
| Alternative flows | 4a. The rescuer opens a recent rescue to review its report. |
| Exception flows | 1a. The rescuer has no completed rescues: the screen shows "No completed rescues yet" and the empty states for the charts. |
| Postconditions | The rescuer has reviewed their all-time record. |
| Includes / extends | None |

## M-UC-29 View the Rescuer Profile

| Field | Content |
| --- | --- |
| Use case ID | M-UC-29 |
| Use case name | View the Rescuer Profile |
| Primary actor | Rescuer |
| Secondary actor | None |
| Description | Shows the rescuer's account summary, field counts, and assignment list on mobile. |
| Preconditions | The rescuer is signed in. |
| Trigger | The rescuer opens the Profile tab. |
| Main flow | 1. The app shows the name, photo, barangay, email, member-since date, and Rescuer badge.<br>2. The app shows open, active, and completed assignment counts and the account details.<br>3. The app lists the rescuer's assignments with their statuses.<br>4. The rescuer can edit the profile (M-UC-23) or sign out (M-UC-06). |
| Alternative flows | 3a. The rescuer opens an assignment from the list (M-UC-26). |
| Exception flows | 1a. The profile cannot load: the app shows a loading placeholder and then an error with a retry action. |
| Postconditions | The rescuer has reviewed their record. |
| Includes / extends | None |

## M-UC-30 Browse the Public Community Page

| Field | Content |
| --- | --- |
| Use case ID | M-UC-30 |
| Use case name | Browse the Public Community Page |
| Primary actor | Public visitor, Resident |
| Secondary actor | None |
| Description | Shows the published community adoption posts inside the app, including when no account is signed in. |
| Preconditions | None. |
| Trigger | The user opens the community page from the app. |
| Main flow | 1. The app loads the published community posts only.<br>2. The user browses the posts and their animal details.<br>3. The user opens a post for its full details. |
| Alternative flows | 3a. A signed-in resident can message the poster from the post (M-UC-20).<br>3b. A visitor who is not signed in is offered sign-in or sign-up to continue. |
| Exception flows | 1a. Nothing is published: the screen shows its empty state.<br>1b. The feed cannot load: the app shows an error and a retry action. |
| Postconditions | The user has viewed the public adoption listings. |
| Includes / extends | None |

---

# Summary

| Part | Content |
| --- | --- |
| Web application | W-UC-01 to W-UC-55: 55 use cases. |
| Mobile application | M-UC-01 to M-UC-30: 30 use cases. |

The two parts share the same domain rules: a report follows the same status machine, an adoption follows the same transitions, and a message is the same conversation whether it is sent from the website or the app. Differences are only in what each client exposes: the website carries the administrator console and the full analytics and audit tools, while the app adds device location capture, an offline report queue, push notifications, and a field-focused rescuer workflow.
