# Priority Planner

**Version 3.6.0** · [Open the app](https://sharathhc529.github.io/priority-planner/)

A small task planner: three priorities at a time, one 15-minute block at a time. It's a web app, so it runs in the browser and can be added to a phone's home screen.

Start, finish or move a task from any tab, or tap its name to see everything you can do with it.

- **Now:** a dashboard of what to do next, what to pick up after, and where everything stands
- **To Do:** the next 24 hours in order, split into slots you choose, such as 3 hours, 6 hours and the rest of the day. Plan my day finds each task a free time
- **Priority:** three tasks at most, with a 15-minute timer for the one in progress
- **Parked:** everything that isn't for today
- **Reminders:** renewals, premiums and bills that repeat, with a warning days before and Google Calendar
- **Calendar:** the next 30 days on one page, with taken and free hours, including your own Google calendars (read only) if you connect them, or any Google, Outlook or iCloud calendar by its link. Also a month view of events, deadlines and reminders. Turn on Appointments in Settings to offer times people can book
- **Tags:** tasks by Office, Home, Hobby or tags of your own
- **Done:** a summary of what's finished, and the list until you delete it
- **Chart:** every open task by importance and urgency
- **News:** top stories from your city, your country and the world, plus channels you add

Titles can be styled as in Slack: `*bold*`, `_italic_`, `~struck~` and `` `code` ``.

Each new task gets a picture drawn just for it, and a few words to start on.

Sign in with any Google account and your tasks are saved in your own Google Drive, or use it as a guest on one device.

It also has reminders with a knock, optional Google Calendar sync, an hourly copy to Google Drive, offline use and backups.

Built with React, TypeScript, Vite and Firebase. To run it:

```
npm install
npm run dev
```

Publishing, syncing and how data is kept are in [SETUP.md](SETUP.md).
