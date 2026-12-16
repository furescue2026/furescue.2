# FurRescue — Data Flow Diagrams (Level 0 and Level 1)

Diagrams are Mermaid.js `flowchart LR`. Paste a block into
<https://mermaid.live> (Renderer: `flowchart-v2`) or view it directly in any
Markdown viewer that renders Mermaid (GitHub, VS Code preview).

Source of truth used for this model:

- Actors — `RoleName` enum (`community_user`, `rescuer`, `admin`) in `prisma/schema.prisma`
- Processes — module groups in `packages/core/src/index.ts`
- External systems — `/api/auth/google/*`, Gmail SMTP (`packages/core/src/config/env.ts`), Supabase Storage bucket `furescue-media`, Leaflet/OpenStreetMap tiles
- Data stores — the Prisma models in `prisma/schema.prisma`

---

## Level 0 — Context Diagram

```mermaid
flowchart LR
    CU["Community User<br/>(Resident)"]
    RS["Rescuer"]
    AD["Administrator"]
    GI["Google Identity Service"]
    GM["Gmail SMTP Service"]
    SB["Supabase Storage"]
    OS["OpenStreetMap Tile Server"]
    S(("FurRescue<br/>System"))

    CU -->|"Signup and login credentials, profile edits, password reset request"| S
    S -->|"Verification code, session token, account and profile summary"| CU
    CU -->|"Pet concern report: species, condition, urgency, photo/video, GPS location"| S
    S -->|"Tracking code, report status and rescue updates, adoption status, messages, learning content"| CU
    CU -->|"Adoption application, interview answers, follow-up responses"| S
    CU -->|"Chat messages, quiz answers, lesson completions"| S

    RS -->|"Credentials, assignment accept/decline, en route and on-site status, rescue outcome"| S
    S -->|"Assigned rescue queue with report location and case details, health alerts"| RS
    RS -->|"Health records, vaccinations, weight and heart-rate measurements, chat messages"| S
    S -->|"Animal medical history, vaccination due list, notifications"| RS

    AD -->|"Credentials, report verification, rescue assignment, animal intake and listing, adoption decisions, learning content, system settings"| S
    S -->|"Operations dashboard, pending approvals, analytics and exported reports, audit logs"| AD

    S -->|"OAuth authorization request and callback"| GI
    GI -->|"Verified Google profile and email address"| S

    S -->|"Verification email and password reset link"| GM
    GM -->|"SMTP delivery response"| S

    S -->|"Media files: photos, videos, 3D models"| SB
    SB -->|"Stored object URL and upload confirmation"| S

    S -->|"Map tile and geodata request"| OS
    OS -->|"Map tiles and coordinates"| S

    classDef entity fill:#e8f0fe,stroke:#1a73e8,color:#0b2b57
    classDef process fill:#fff4e5,stroke:#e8710a,color:#5c2c00
    class CU,RS,AD,GI,GM,SB,OS entity
    class S process
```

The whole platform is one circle. Seven external entities exchange data with it
(three human actors plus four real integrations). No internal processes or data
stores appear at this level.

---

## Level 1 — Data Flow Diagram

```mermaid
flowchart LR
    CU["Community User<br/>(Resident)"]
    RS["Rescuer"]
    AD["Administrator"]
    GI["Google Identity<br/>Service"]
    GM["Gmail SMTP<br/>Service"]
    SB["Supabase Storage"]
    OS["OpenStreetMap<br/>Tile Server"]

    P1(("1.0<br/>Manage Accounts<br/>and Access"))
    P2(("2.0<br/>Manage<br/>Reports"))
    P3(("3.0<br/>Manage Rescue<br/>Operations"))
    P4(("4.0<br/>Manage Animal and<br/>Health Records"))
    P5(("5.0<br/>Manage<br/>Adoptions"))
    P6(("6.0<br/>Manage Messaging,<br/>Notifications and Learning"))
    P7(("7.0<br/>Generate Analytics,<br/>Reports and Audit"))

    D1[("D1 · Users, Roles, Barangays")]
    D2[("D2 · Reports, Status History")]
    D3[("D3 · Rescue Operations")]
    D4[("D4 · Animals, Health, Vaccines")]
    D5[("D5 · Adoptions, Follow-ups")]
    D6[("D6 · Conversations, Messages")]
    D7[("D7 · Notifications, Device Tokens")]
    D8[("D8 · Learning, Lessons, Progress")]
    D9[("D9 · Analytics, Reports, Audit Logs")]

    CU <-->|"Signup, login, profile data / verification code, session token"| P1
    GI <-->|"OAuth request / Google profile and email"| P1
    GM <-->|"Verification email, reset link / delivery response"| P1
    P1 -->|"User, role and barangay records"| D1

    CU <-->|"Report details / tracking code and status"| P2
    AD <-->|"Verify, reject, assign / pending report queue"| P2
    SB <-->|"Media upload / stored media URL"| P2
    OS <-->|"Map tile request / tiles and coordinates"| P2
    P2 -->|"Report and status records"| D2
    P2 -->|"Reporter and barangay lookup"| D1

    AD <-->|"Report-to-rescue assignment / rescue board"| P3
    RS <-->|"Acceptance, rescue status / assignment, location, case details"| P3
    P3 -->|"Rescue and assignment records"| D3
    P3 -->|"Report status update, rescue outcome"| D2
    P3 -->|"Rescuer roster lookup"| D1

    AD <-->|"Animal record, listing, 3D model / animal registry"| P4
    RS <-->|"Health, vaccination, measurement data / medical history, alerts"| P4
    CU <-->|"Animal listing and 3D model / browsing"| P4
    SB <-->|"Media upload / stored media URL"| P4
    P4 -->|"Animal, health and vaccine records"| D4
    P3 -->|"Incoming animal intake record"| D4

    CU <-->|"Adoption application / application status, follow-up"| P5
    AD <-->|"Review, interview, completion / pending applications"| P5
    P5 -->|"Adoption and follow-up records"| D5
    P5 -->|"Approved adoption, lifecycle update"| D4
    P5 -->|"Applicant profile lookup"| D1

    CU <-->|"Chat, quiz answers, lesson completions / threads, notifications, modules"| P6
    RS <-->|"Chat message / threads and notifications"| P6
    AD <-->|"Conversation assignment, content / unread counts, queue"| P6
    P6 -->|"Conversation and message records"| D6
    P6 -->|"Notification, device token records"| D7
    P6 -->|"Lesson, quiz and progress records"| D8
    P6 -->|"Recipient and role lookup"| D1

    AD <-->|"Analytics and export request / dashboard metrics, export file, audit log view"| P7
    P7 -->|"Snapshot, generated report, audit records"| D9
    P7 -->|"Report and status queries"| D2
    P7 -->|"Rescue outcome queries"| D3
    P7 -->|"Animal and health queries"| D4
    P7 -->|"Adoption queries"| D5
    P1 & P2 & P3 & P4 & P5 & P6 -->|"Audit log entry"| D9

    classDef entity fill:#e8f0fe,stroke:#1a73e8,color:#0b2b57
    classDef process fill:#fff4e5,stroke:#e8710a,color:#5c2c00
    classDef store fill:#e6f4ea,stroke:#137333,color:#0b2f1a
    class CU,RS,AD,GI,GM,SB,OS entity
    class P1,P2,P3,P4,P5,P6,P7 process
    class D1,D2,D3,D4,D5,D6,D7,D8,D9 store
```

Renders as three bands: **external entities** (left), **processes 1.0–7.0**
(middle), **data stores D1–D9** (right). Bidirectional arrows carry
`input / output` pairs; single arrows into a store are writes, and
"lookup"/"queries" arrows are reads.

### Process and store mapping

| Process | Module code | Primary stores |
| --- | --- | --- |
| 1.0 Manage Accounts and Access | `modules/auth`, `modules/settings` | D1 |
| 2.0 Manage Reports | `modules/reports` | D2, D1 |
| 3.0 Manage Rescue Operations | `modules/rescues` | D3, D2, D1 |
| 4.0 Manage Animal and Health Records | `modules/animals`, `modules/health` | D4 |
| 5.0 Manage Adoptions | `modules/adoptions` | D5, D4, D1 |
| 6.0 Manage Messaging, Notifications and Learning | `modules/messaging`, `modules/notifications`, `modules/learning` | D6, D7, D8, D1 |
| 7.0 Generate Analytics, Reports and Audit | `modules/analytics`, `modules/audit` | D9, D2–D5 |

| Store | Prisma models |
| --- | --- |
| D1 | `User`, `Role`, `PasswordReset`, `Barangay` |
| D2 | `Report`, `ReportMedia`, `ReportStatusHistory` |
| D3 | `RescueOperation` |
| D4 | `Animal`, `AnimalMedia`, `HealthRecord`, `Vaccination`, `HeartRateLog` |
| D5 | `AdoptionRequest`, `AdoptionFollowup`, `Favorite` |
| D6 | `Conversation`, `ConversationParticipant`, `Message`, `MessageDeletion` |
| D7 | `Notification`, `DeviceToken` |
| D8 | `LearningModule`, `Lesson`, `Quiz`, `QuizQuestion`, `UserLearningProgress`, `QuizAttempt` |
| D9 | `AnalyticsSnapshot`, `GeneratedReport`, `AuditLog` |

### Balancing with Level 0

| External entity | Level 0 flows | Level 1 processes |
| --- | --- | --- |
| Community User | signup/login, reports, adoptions, messaging, learning | 1.0, 2.0, 4.0, 5.0, 6.0 |
| Rescuer | credentials, assignments, health data, chat | 3.0, 4.0, 6.0 |
| Administrator | verification, assignment, intake, review, content, settings | 2.0, 3.0, 4.0, 5.0, 6.0, 7.0 |
| Google Identity | OAuth request, verified profile | 1.0 |
| Gmail SMTP | verification and reset email, delivery response | 1.0 |
| Supabase Storage | media upload, stored URL | 2.0, 4.0 |
| OpenStreetMap | tile request, tiles | 2.0 |

No new external input or output exists at Level 1 that is absent from Level 0.
