# SchoolBloom Suite

Build a modern, responsive, production-quality **School Management System frontend**.

IMPORTANT: THIS PHASE IS FRONTEND ONLY.

Do NOT build, configure, or require a real backend, database, Supabase project, Firebase project, server API, authentication server, payment system, or external service.

The application must be fully usable in the browser using realistic mock data and a frontend service layer. The architecture must make it easy to replace the mock service layer with a real REST/HTTP backend later without rebuilding the UI.

# 1. Product

Application name:

**School Management System**

Purpose:

Digitize major school operations, especially:

1. Student attendance/register management
2. Digital subject score collection
3. Complete student score/result extraction
4. Automatic grades and positions
5. Result approval and publication
6. Report-card generation
7. School, teacher, class, subject, and student management

The application should be designed as a professional SaaS-ready school platform that can later support multiple schools.

For the current frontend-only phase, use one realistic demo school.

Demo school:

**Gombe International Secondary School**

Use realistic Nigerian school terminology, names, classes, subjects, and academic sessions.

# 2. Technology

Use:

- Next.js
- React
- TypeScript
- Tailwind CSS
- shadcn/ui or another clean component system
- Lucide icons
- Reusable components
- Responsive layouts
- Form validation
- TypeScript interfaces/types
- Local mock data/service layer

Do not introduce unnecessary libraries.

The frontend must work well on:

- Desktop
- Laptop
- Tablet
- Android/mobile browser

# 3. Design direction

Create a professional school-management dashboard.

Design characteristics:

- Clean
- Modern
- Professional
- Minimal
- Accessible
- Fast
- Easy for teachers to understand
- Suitable for Nigerian schools
- Not overly colorful
- Not visually complicated

Use a consistent design system throughout the application.

Include:

- Sidebar navigation on desktop
- Responsive navigation on mobile
- Top header
- Breadcrumbs where useful
- Dashboard cards
- Data tables
- Search
- Filters
- Pagination
- Tabs
- Drawers/modals
- Confirmation dialogs
- Toast notifications
- Empty states
- Loading states
- Error states
- Skeleton loaders

The UI must look like a real finished commercial application, not a prototype.

# 4. Application structure

Create the following major areas:

AUTH

- Login
- Forgot Password
- Profile

DASHBOARD

- School dashboard

ACADEMICS

- Students
- Guardians
- Classes
- Class Arms/Sections
- Subjects
- Teachers
- Teacher Assignments
- Academic Sessions
- Terms
- Assessment Schemes
- Assessment Components
- Scores
- Results
- Report Cards

ATTENDANCE

- Daily Attendance
- Period/Class Attendance
- Attendance History
- Attendance Reports

MANAGEMENT

- Users
- Roles & Permissions
- School Settings
- Notifications
- Audit Logs

# 5. Frontend-only architecture

Create a clear separation between UI and data access.

Use a structure similar to:

src/
app/
components/
features/
lib/
services/
mock/
types/
hooks/

Create a frontend service layer.

Example concept:

services/
studentService.ts
teacherService.ts
classService.ts
subjectService.ts
attendanceService.ts
assessmentService.ts
scoreService.ts
resultService.ts
reportCardService.ts
userService.ts
notificationService.ts

These services must currently read/write mock data.

For example:

getStudents()
createStudent()
updateStudent()
getAttendance()
saveAttendance()
getScores()
saveScores()
submitScores()
calculateResults()
getStudentResult()
generateReportCard()

Do not place mock data directly inside UI components.

The UI should communicate with the service layer so that later the implementation can be changed from:

MockService

to:

ApiService

without rewriting the pages.

# 6. Mock data requirements

Create realistic mock data for:

- One school
- Academic session 2026/2027
- First Term
- At least 3 classes
- At least 3 class arms
- At least 50 students
- At least 10 teachers
- At least 10 subjects
- Teacher assignments
- Guardians
- Attendance records
- Assessment components
- Scores
- Student results
- Positions
- Notifications
- Audit logs

Use believable Nigerian names.

Examples:

Students:

- Ahmad Bello
- Aisha Ibrahim
- Musa Abdullahi
- Fatima Usman
- Maryam Ibrahim
- Sani Mohammed
- Hauwa Aliyu

Classes:

- JSS 1A
- JSS 1B
- JSS 2A
- JSS 2B
- JSS 3A
- SS 1 Science
- SS 1 Arts
- SS 1 Commercial

Subjects:

- Mathematics
- English Language
- Biology
- Chemistry
- Physics
- Basic Science
- Basic Technology
- Computer Studies
- Civic Education
- Agricultural Science
- Economics
- Geography
- Government
- Literature in English

# 7. Demo authentication

Because there is no backend, create a mock authentication system.

Provide a login page.

Allow demo login using predefined users.

Example users:

Administrator:
admin@school.demo

Principal:
principal@school.demo

Examination Officer:
exam@school.demo

Teacher:
teacher@school.demo

Form Master:
formmaster@school.demo

Parent:
parent@school.demo

Student:
student@school.demo

Use a mock password such as:

Password123!

Do not send authentication requests to any server.

Store the current demo session in localStorage or an equivalent frontend-only mechanism.

The UI must change based on the selected role.

# 8. Role-based frontend navigation

Create different navigation experiences.

ADMINISTRATOR

Dashboard
Students
Teachers
Classes
Subjects
Attendance
Assessments
Scores
Results
Report Cards
Users
Settings
Audit Logs

PRINCIPAL

Dashboard
Students
Classes
Attendance
Results
Report Cards
Notifications

EXAMINATION OFFICER

Dashboard
Assessments
Scores
Score Review
Results
Result Approval
Report Cards

TEACHER

Dashboard
My Classes
My Subjects
Attendance
Score Entry
Submitted Scores
Students

FORM MASTER

Dashboard
My Class
Attendance
Class Students
Class Scores
Class Results
Report Cards

PARENT

Dashboard
My Children
Attendance
Results
Report Cards
Notifications

STUDENT

Dashboard
My Profile
My Attendance
My Results
My Report Cards
Notifications

The role-based restrictions are frontend/demo restrictions only for this phase.

# 9. Main dashboard

Create a polished administrator dashboard.

Top summary cards:

- Total Students
- Total Teachers
- Total Classes
- Present Today
- Absent Today
- Pending Scores
- Results Pending Approval

Show:

Attendance Overview

Example:

Present: 1,170
Absent: 63
Late: 17

Score Submission Progress:

Submitted: 91%
Pending: 9%

Result Processing:

Draft
Submitted
Under Review
Approved
Published

Recent Activities:

- Mathematics scores submitted for JSS 2A
- Attendance marked for JSS 1A
- Result approved for SS 1 Science
- New student registered
- Teacher assignment updated

Use charts where they provide meaningful information.

# 10. Student management

Create a full Students page.

Features:

- Search students
- Filter by class
- Filter by gender
- Filter by status
- Sort columns
- Pagination
- Add student
- Edit student
- View student
- Archive/withdraw student
- Export mock CSV

Table:

Admission No
Student
Gender
Class
Guardian
Phone
Status
Actions

Student profile page should contain tabs:

Overview
Academic History
Attendance
Results
Report Cards
Guardians

Student information:

- Full name
- Admission number
- Date of birth
- Gender
- Class
- Arm
- Admission date
- Status
- Photo
- Guardian information

# 11. Guardian management

Create guardian records and show relationships.

A guardian may have multiple children.

Show:

- Guardian name
- Phone
- Email
- Relationship
- Children
- Notification preference

# 12. Classes management

Create:

Classes
Class Arms/Sections

Example:

JSS 2

- JSS 2A
- JSS 2B
- JSS 2C

Each class section should have:

- Student count
- Form Master
- Subjects
- Teachers
- Attendance percentage
- Result status

Class detail page:

Overview
Students
Subjects
Teachers
Attendance
Scores
Results

# 13. Teacher management

Teachers page:

- Teacher list
- Search
- Filter
- Add teacher
- Edit teacher
- View profile

Teacher profile:

- Full name
- Staff number
- Qualification
- Phone
- Email
- Assigned classes
- Assigned subjects

Create Teacher Assignments page.

Example:

Mr Musa Ibrahim
Mathematics
JSS 2A
First Term

# 14. Subject management

Subjects page:

- Subject code
- Subject name
- Classes offered
- Compulsory/optional
- Counts toward overall result
- Counts toward position

Subject detail:

- Assigned teachers
- Classes
- Assessment scheme
- Score submission progress

# 15. Academic session and term management

Create:

Academic Sessions page

Example:

2026/2027
2025/2026

Terms:

First Term
Second Term
Third Term

Show status:

Open
Closed
Archived

Allow demo creation/editing of sessions and terms.

# 16. Assessment setup

Create Assessment Schemes.

Example:

Standard Secondary Assessment

Components:

CA 1 — 10
CA 2 — 10
Assignment — 10
Examination — 70

Total = 100

The UI must allow:

- Add component
- Edit component
- Delete component
- Change maximum score
- Change weight
- Reorder components

Show validation that total weight should equal 100%.

# 17. Score entry

This is one of the most important screens.

Create an efficient teacher score-entry interface.

Flow:

Select:

Class
Subject
Term
Assessment Scheme

Then show students in a spreadsheet-like table.

Example:

Student | CA 1 | CA 2 | Assignment | Exam | Total | Grade | Status

Provide:

- Bulk score entry
- Keyboard-friendly navigation
- Save Draft
- Submit
- Reset
- Search student
- Validation
- Error indicators

Example:

If Exam maximum is 70 and teacher enters 75:

Show:

"Score cannot exceed maximum score of 70."

Do not allow invalid scores.

Automatically calculate:

Total
Grade

Do not require teachers to calculate totals manually.

# 18. Score submission workflow

Frontend simulation:

DRAFT
↓
SUBMITTED
↓
VERIFIED
↓
LOCKED
↓
PUBLISHED

Also support:

REJECTED

When rejecting a score submission, show a modal requiring a reason.

Example:

"Please correct missing examination scores."

Use realistic statuses and badges.

# 19. Score review page

For Examination Officer:

Show:

- Class
- Subject
- Teacher
- Submission date
- Number of students
- Completion percentage
- Status

Allow:

- Review
- Approve/verify
- Reject
- Open score entry

# 20. Attendance module

Create an excellent daily attendance interface.

Page:

Daily Attendance

Controls:

Date
Class
Class Arm

Then show:

Student
Admission No
Status
Note

Statuses:

Present
Absent
Late
Excused
Medical
Authorized

Provide:

"Mark All Present"

Then allow individual modification.

Show summary:

Present: 35
Absent: 3
Late: 2

Buttons:

Save Attendance
Submit Attendance

# 21. Period attendance

Create a second attendance mode.

Controls:

Date
Class
Subject
Period

Example:

Monday
JSS 2A
Mathematics
Period 2

Then mark attendance.

# 22. Attendance history

For each student show:

Attendance percentage
Present
Absent
Late
Excused

Add calendar/history view.

Class attendance page should show:

- Overall attendance percentage
- Daily attendance
- Students frequently absent
- Attendance trend

# 23. Attendance reports

Create:

Daily Attendance Report
Class Attendance Report
Student Attendance Report
Monthly Attendance Summary

Include filters:

Date range
Class
Student
Status

# 24. Result engine — frontend simulation

Implement result calculations entirely on the frontend using mock services.

For every student calculate:

- Assessment totals
- Subject total
- Grade
- Subject position
- Overall total
- Average
- Overall position
- Number of subjects
- Passed subjects
- Failed subjects
- Attendance percentage

The calculation logic must be written in reusable TypeScript functions/services.

Do not hard-code the displayed result.

The UI must derive displayed totals and positions from the mock data and calculation engine.

# 25. Grading system

Implement a configurable mock grading scale.

Default demo:

70–100 = A
60–69 = B
50–59 = C
45–49 = D
40–44 = E
0–39 = F

Show remarks.

Make grading ranges configurable from frontend settings.

# 26. Position calculation

Implement position calculation with tie handling.

Support:

Competition ranking:

1, 2, 2, 4

Dense ranking:

1, 2, 2, 3

Create a frontend setting for the selected ranking method.

For the demo use Competition Ranking.

# 27. Incomplete result handling

Do not silently treat missing scores as zero.

Example:

Mathematics:

CA1 = 10
CA2 = 8
Exam = missing

Result status:

INCOMPLETE

Display an appropriate warning.

Do not include incomplete students in official overall ranking unless the configured demo rule explicitly allows it.

# 28. Results page

Create a Results management page.

Filters:

Academic Session
Term
Class
Class Arm
Status

Statuses:

Draft
Calculated
Under Review
Approved
Published
Locked

Show:

Student
Class
Total
Average
Position
Status

# 29. Individual student result

Create a professional result page.

Header:

School logo
School name
Academic session
Term

Student:

Name
Admission number
Class
Arm

Table:

Subject
CA
Exam
Total
Grade
Position
Remark

Summary cards:

Total Score
Average
Overall Position
Subjects
Attendance

Show comments:

Subject Teacher Comment
Form Master Comment
Principal Comment

# 30. Class result

Create Class Result Sheet.

Columns:

Position
Student
Admission No
Mathematics
English
Biology
Physics
...
Total
Average
Grade/Remark

Include:

- Search
- Filters
- Pagination
- Print
- Export

# 31. Result approval workflow

For authorized demo roles:

CALCULATE
↓
REVIEW
↓
APPROVE
↓
PUBLISH
↓
LOCK

Provide confirmation dialogs.

Example:

"Publish results?"

"Published results will become read-only."

After locking, the edit buttons must disappear or become disabled.

# 32. Result reopening

Create a frontend-only mock "Reopen Result" action for authorized roles.

Require:

- Confirmation
- Reason

Example:

"Corrected examination score submitted by subject teacher."

Show this operation in Audit Logs.

# 33. Report cards

Create a professional report-card preview.

Report card should include:

School logo
School name
Address
Academic session
Term
Student information
Student photo
Subject results
Totals
Average
Overall position
Attendance
Comments
Signature areas

Buttons:

Generate PDF
Print
Download

Because there is no backend, use a frontend PDF/print implementation or browser print flow.

Do not send the PDF to a server.

# 34. Report card list

Show:

Student
Class
Term
Average
Position
Status
Generated Date
Actions

Actions:

View
Print
Download

# 35. Parent portal

Create a parent dashboard.

Show:

My Children

Example:

Ahmad Bello
JSS 2A

Aisha Bello
JSS 1B

For each child:

Attendance
Current Result
Previous Results
Report Cards
Notifications

Parents must only see their demo-linked children.

# 36. Student portal

Create:

My Profile
My Attendance
My Results
My Report Cards
Notifications

Use demo data.

# 37. Notifications

Create notifications center.

Examples:

"First Term result published."

"Your attendance was recorded."

"JSS 2A Mathematics scores submitted."

"Report card generated."

Support mock notification statuses:

Unread
Read

# 38. Audit logs

Create an Audit Logs page.

Columns:

Date
User
Action
Entity
Description
Status

Examples:

Score Updated
Result Approved
Result Published
Attendance Edited
Student Created
Teacher Assignment Changed

Create a detail drawer/modal showing:

Old data
New data
Reason
Performed by
Date/time

# 39. School settings

Create settings sections:

School Information
Academic Settings
Grading
Ranking
Attendance
Assessment

School Information:

Name
Code
Address
Phone
Email
Logo

Academic settings:

Current session
Current term

Grading settings:

Grade
Minimum
Maximum
Remark

Ranking:

Competition
Dense

Attendance:

Default attendance mode
Allowed statuses

# 40. Loading/empty/error states

Every major page must have:

Loading state
Empty state
Error state
Success state

Examples:

"No students found."

"No attendance record for this date."

"No pending score submissions."

"Results have not been calculated yet."

# 41. Responsive behavior

Do not simply shrink desktop tables.

For mobile:

- Convert large tables into responsive cards or horizontally scrollable data tables
- Make filters collapsible
- Use bottom sheets/drawers where appropriate
- Keep primary actions accessible
- Make score entry usable on mobile
- Make attendance marking especially mobile friendly

Teachers should realistically be able to mark attendance from an Android phone.

# 42. Accessibility

Use:

- Semantic HTML
- Proper labels
- Keyboard navigation
- Focus states
- Accessible modal dialogs
- Adequate contrast
- Screen-reader-friendly controls

# 43. State management

Use a simple, maintainable frontend state solution.

Do not over-engineer.

Use local state/context or a lightweight state library when appropriate.

Persist demo changes to localStorage so that if the user refreshes the page, mock changes can remain available.

Examples:

Creating a student should update the student list.

Changing attendance should update attendance summary.

Changing scores should update totals and results.

Approving a result should update its status.

# 44. Mock data architecture

Create a centralized mock data store.

Example:

mock/
students.ts
teachers.ts
classes.ts
subjects.ts
attendance.ts
assessments.ts
scores.ts
results.ts
reportCards.ts
users.ts
notifications.ts
auditLogs.ts

Do not duplicate the same student, teacher, or subject data across multiple components.

Use IDs and relationships.

Example:

student.id
classSection.id
subject.id
teacher.id

# 45. API-ready types

Define TypeScript interfaces/types for all important entities.

Example entities:

School
User
Role
Student
Guardian
Enrollment
Teacher
Class
ClassSection
Subject
TeacherAssignment
AcademicSession
Term
AssessmentScheme
AssessmentComponent
AttendanceSession
AttendanceRecord
Score
SubjectResult
TermResult
ReportCard
Notification
AuditLog

Keep the data structures aligned with a future PostgreSQL/backend implementation.

# 46. Future API compatibility

Create service methods such as:

studentService.getStudents()
studentService.getStudent(id)
studentService.createStudent(data)
studentService.updateStudent(id, data)

attendanceService.getAttendance(...)
attendanceService.saveAttendance(...)
attendanceService.getStudentAttendance(...)

scoreService.getScores(...)
scoreService.saveScores(...)
scoreService.submitScores(...)

resultService.calculateResults(...)
resultService.getStudentResult(...)
resultService.getClassResults(...)
resultService.approveResult(...)
resultService.publishResult(...)

The current implementations use mock/local data.

Later these can be changed to HTTP requests.

Do not spread fetch/API calls throughout React components.

# 47. Demo workflow

The finished frontend must support this complete demonstration without a backend:

1. Login as Administrator
2. View dashboard
3. Create/view students
4. View classes
5. Assign teachers
6. Open attendance
7. Mark students present/absent
8. Save attendance
9. Login as Teacher
10. Open assigned subject
11. Enter scores
12. Save draft
13. Submit scores
14. Login as Examination Officer
15. Review scores
16. Approve scores
17. Calculate results
18. View grades
19. View subject positions
20. View overall positions
21. Approve results
22. Publish results
23. Generate report card
24. Login as Parent
25. View child's result
26. View attendance
27. View report card

All of the above must function using frontend mock data only.

# 48. Example dashboard metrics

Use realistic demo metrics such as:

Total Students: 428
Total Teachers: 31
Classes: 18
Present Today: 397
Absent: 21
Late: 10
Pending Score Submissions: 7
Results Awaiting Approval: 4

Make the numbers derive from mock data where practical rather than hard-coding every dashboard number.

# 49. Security UI

Even though there is no real backend yet, design the frontend as though security will later be enforced server-side.

Examples:

- Hide unauthorized navigation
- Disable unauthorized actions
- Show role-specific screens
- Do not expose admin-only controls to parent/student
- Don't place fake secrets/API keys in the frontend

Add comments where backend authorization will eventually be required.

# 50. Code quality

The code must:

- Be TypeScript-first
- Use reusable components
- Avoid duplication
- Avoid giant components
- Use clean naming
- Use proper folder structure
- Keep business logic separate from presentation
- Include comments only where useful
- Avoid dead code
- Avoid placeholder lorem ipsum
- Avoid fake unfinished sections

Do not create features that were not requested merely to make the application look larger.

# 51. Important restriction

Do NOT create:

- Supabase database
- Firebase backend
- PostgreSQL connection
- FastAPI backend
- Express backend
- Real authentication
- Real email service
- Real SMS service
- Real WhatsApp API
- Real payment integration
- Server-side database calls

These will be integrated later.

# 52. Backend integration preparation

Create a clear abstraction boundary.

The UI should depend on interfaces/services rather than directly on mock arrays.

For example:

UI
↓
React hooks
↓
Frontend services
↓
Mock repository

Later:

UI
↓
React hooks
↓
Frontend services
↓
API repository
↓
FastAPI backend
↓
PostgreSQL

The UI should require minimal changes when the backend is introduced.

# 53. Testing

Add frontend tests for critical calculations and workflows.

At minimum test:

- Score validation
- Grade calculation
- Subject total calculation
- Average calculation
- Competition ranking
- Dense ranking
- Missing score handling
- Attendance percentage
- Result status transitions

Also verify that:

- Invalid scores are rejected
- Incomplete results are detected
- Equal scores receive correct positions
- Locked results cannot be edited
- Role-based UI behaves correctly

# 54. Final quality requirement

Do not stop after generating individual pages.

Integrate all pages into one coherent application.

The application should feel like one complete School Management System.

Navigation, breadcrumbs, buttons, dialogs, forms, tables, filters, mock services, calculations and dashboards should all work together.

Every major button must perform a meaningful frontend action.

Avoid dead buttons that only display "Coming soon" unless the feature is explicitly outside the current scope.

# 55. Final deliverables

Deliver:

1. Fully responsive frontend
2. Reusable component system
3. Mock authentication
4. Role-based demo UI
5. Mock data layer
6. Service/repository abstraction
7. Student management
8. Teacher management
9. Classes and subjects
10. Attendance
11. Assessment setup
12. Score entry
13. Score review
14. Result calculation
15. Grades
16. Subject positions
17. Overall positions
18. Result approval
19. Result publication
20. Report cards
21. Parent portal
22. Student portal
23. Notifications
24. Audit logs
25. Settings
26. Responsive mobile experience
27. Tests for critical result calculations

# 56. Most important development principle

Build this as a real application, not a visual mockup.

The frontend should have real working state and realistic data flow.

For example:

Teacher changes a score
→ mock score store changes
→ subject total changes
→ grade changes
→ class result changes
→ position changes
→ report card changes.

Similarly:

Teacher marks a student absent
→ attendance record changes
→ attendance percentage changes
→ dashboard statistics update
→ student attendance page updates.

The system must behave like the eventual real application, while using mock/local data at this stage.

Start by establishing the application architecture, shared design system, TypeScript models, mock repositories, routing, authentication demo, and core navigation. Then implement the modules in dependency order:

Foundation
→ Students/Classes/Subjects/Teachers
→ Attendance
→ Assessments
→ Score Entry
→ Results
→ Positions
→ Report Cards
→ Parent/Student Portal
→ Notifications/Audit/Settings

At the end, run a full frontend QA pass and fix broken routes, console errors, TypeScript errors, responsive issues, inconsistent states, dead buttons, and calculation problems.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/3d70f31b-9334-4d81-af3d-422f2e022e78).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
