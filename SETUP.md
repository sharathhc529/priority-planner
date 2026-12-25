# Setup and how it works

For the short version, see the [README](README.md).

## Run it

```
npm install
npm run dev
```

With no Firebase keys, tasks stay in this browser. Use **Backup and deleted tasks** to copy them out.

## Put it on GitHub Pages

1. Create a GitHub repository and push this folder to its `main` branch, including `.github` and `package-lock.json`. Pages needs a public repository on GitHub's free plan.
2. In **Settings > Pages**, set Source to **GitHub Actions**.
3. Push again, or run **Publish web app** from the Actions tab. The address appears on that run.
4. On Android, open the address in Chrome and choose **Add to Home screen**.

## Turn on syncing

1. Create a project in the [Firebase console](https://console.firebase.google.com), signed in with the Google account that should own the data.
2. **Authentication > Sign-in method:** turn on Google. Under **Settings > Authorized domains**, add `YOUR_NAME.github.io`.
3. **Firestore Database:** create one in production mode, in a region near you (Mumbai is `asia-south1`).
4. **Firestore > Rules:** paste `firestore.rules`, put the owner's email in place of `YOUR_EMAIL`, and publish.
5. **Project settings > Your apps:** add a web app. Copy its four values into GitHub under **Settings > Secrets and variables > Actions > Variables**, using the names in `.env.example`. For local work, copy that file to `.env`.
6. Run **Publish web app** again.

The web keys are not secrets: every browser that opens the app receives them. The rules are what protect the tasks. A service-account key **is** a secret, so never commit one.

## Google Calendar

Ticking **Add to Google Calendar** puts a deadline or meeting on a separate calendar called Priority Planner, with a phone reminder. The app asks Google only for `calendar.app.created`, so it can't see or change any other calendar. The project needs the **Google Calendar API** turned on.

Google's permission lasts about an hour in a browser. After that, changes wait until you press **Update**.

## Google Drive

**Connect Google Drive** lets you choose any Google account, once. The app makes a "Priority Planner" folder there with one sheet, and shares that sheet with the project's `task-backup` helper. An hourly job in the private backup repository then fills it in. The app asks only for `drive.file`, so it can't see anything else in that Drive. The project needs the **Google Drive API** and **Google Sheets API** turned on.

To stop it, remove the helper from the sheet's sharing list, or delete the folder.

## News

`.github/workflows/news.yml` runs `news/build.py` twice an hour. It reads outlets' public feeds, groups reports of the same event, and keeps the headline, outlet, time and link of the top five in each section. The result is on the `news` branch. These cover the world, India and Bengaluru. For any other place, and for channels people add, the app asks `feedback/News.gs`, which reads Google News and other public feeds. Google offers its feeds for personal, non-commercial use.

## Feedback by email, and news for other places

The form in the app posts to a Google Apps Script that emails the owner, always in one Gmail thread.

1. At script.google.com, make a project from the files in `feedback/`, with the owner's email in place of `YOUR_EMAIL`.
2. Run `start` once and allow it. It can only send email and read public web pages.
3. **Deploy > New deployment > Web app**, run as you, open to anyone. Put its address in the GitHub variable `VITE_FEEDBACK_URL`, or in `.github/workflows/deploy.yml`.

**Spam:** more than 8 attempts in 10 minutes closes the feedback form for 24 hours. One email that sends more than 5 messages in a day is blocked by itself for 24 hours. Feedback also takes at most 40 a day, and news 6,000 lookups. Each block sends the owner an email listing who tried, in a thread called "Priority Planner security". Apps Script doesn't reveal a visitor's IP address, so blocking one would need something in front of it, such as a Cloudflare Worker.

## Releasing a version

1. Raise `version` in `package.json`, and in `README.md`.
2. Add an entry at the top of `src/changes.ts`.
3. Push a branch and squash-merge its pull request into `main`, so GitHub signs the commit. Keep **Settings > Emails > Keep my email addresses private** on, or the merge shows your address. Open copies of the app notice within about 15 minutes and offer to update.

A push without a new version number goes live quietly.

## Who can sign in

- **The owner**, named in `firestore.rules`, uses this project's Firestore.
- **Anyone else** who signs in is added to **Authentication > Users**, so the owner can see who uses the app. The sign-in screen tells them so. The rules keep them out of Firestore, and their tasks go to their own Google Drive (`src/store/driveFile.ts`).
- **Guests** start straight away, and stay on their device.

Sign-in uses the project's web client ID, set as `VITE_GOOGLE_CLIENT_ID`. In Google Cloud under **Clients**, add the site's address to its **Authorized JavaScript origins**.

## How data is kept

- Tasks are at `users/{uid}/items/{id}` in Firestore, with a copy on each device for offline use.
- Deleting sets `deletedAt`. The rules refuse real deletes.
- Guests' tasks stay in the browser. They are copied up only when that guest presses **Sign in**.
- Screens only know the `Store` interface in `src/types.ts`, so storage can change without touching them.

## Where things are

| Path | What it holds |
|---|---|
| `src/logic.ts` | What fits in the gap, blocks, dates, backups |
| `src/App.tsx` | Actions, including the limit of three |
| `src/calendar.ts` | Google Calendar sync |
| `src/alerts.ts` | Reminders and the knock sound |
| `src/screens/` | One file per screen |
| `src/store/` | Browser storage and Firestore |
