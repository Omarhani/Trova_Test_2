# How this project is built

> Trova made this page for your team and for its AI. It tells how things are done here.
> Change any line you like: Trova never writes over your words, and the AI reads them the next time it writes tests.
> If the project has a page CLAUDE.md that says something else, CLAUDE.md wins.

## 1. The app

> What we test.

- Name: Default project
- We test: the web
- Languages: write them here. Example: English and Arabic
- Environments: `Test`, `Stage`. An environment is one copy of the app. Example: one copy only for testing, and one for the real customers.

## 2. Test cases and business

> Where to find what the app should do.

- The test cases are in Trova, on the page Tests. The name of a case says what the user does. Example: "Add an employee without a phone number".
- The rules of the business are in Trova, on the page Learn project, under Business. A rule says what the app should do. Example: "A leave has at most 30 days".

## 3. AI run

> In an AI run, the AI does the steps of a case in the app, like a person. Write under this line what it should know about your app. Example: "After Save, the list needs some seconds".

## 4. Writing automation

> Automation is a test written as code. It can run again and again without a person.

- One file for each page of the app. The file holds the fields and buttons of that page.
- One method for each action. A method is an action with a name. Example: `addEmployee` fills in the form and saves it.
- Web pages: `automation-ts/src/web/pages`
- Phone screens: `automation-ts/src/phone/screens`
- API calls: `automation-ts/src/api/services`. An API is how programs talk to the app without a screen.
- Tests: `automation-ts/tests`
- Suites and their data: `suiteFiles`. A suite is a group of tests that run together.
- What is ready already: Trova lists it in `TROVA-REPO-INDEX.md`, new for each writing. The list is only for the AI, so you do not see it in the project.

**Hybrid-API**
> You test on the screen. An API adds the data before the test, or deletes it after. Example: an API adds an employee, then you edit that employee on the screen.

This project has none yet. The first one goes to `automation-ts/tests/web`. You run it like any other test.

**Hybrid-Cross-Platform**
> One test that uses the web and the phone. Example: ask for a leave on the phone, approve it on the web.

This project has none yet. The first one goes to `automation-ts/tests/hybrid`. You run it like any other test, on a computer with the phone.

## 5. Set-up, clean-up and data

> What a test needs before it starts, and what it takes away at the end.

- Set-up makes the data a test needs. Example: add the employee that the test will edit.
- Clean-up deletes what the test added, and nothing else.
- Each run gives its data a name of its own, so two runs do not mix. In the data you see it as `{run}`.
- Logins are in Trova, on the page Test data. A test uses a login by its name. Here: `admin`, `leave account`, `OverTime account manager`, `Shared test data`, `Super admin`. Passwords are never in the code.

## 6. Running

> How to start the tests.

- One test: open the page Tests in Trova, find the test in its suite and press Run.
- A suite: open the suite on the same page and press Run.
- All: choose all the suites there and press Run.

## 7. Bugs and retest

> What happens when the app does something wrong.

- The test stays red. Press Create bug, and the bug goes to the page Bugs in Trova. It says what we expected and what the app did.
- When the bug is fixed, run the same test again. This is a retest. Green means the bug is gone.

## 8. Notes of the team

> Anything a new person in the team should know. Write it under this line.
