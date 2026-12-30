/** Plain words on what is kept, shown before anyone signs in and in About. */
export const Privacy = () => (
  <details className="privacy">
    <summary>What happens to my data</summary>
    <p>As a guest, everything stays in this browser, apart from what you look up in News and any feedback you send.</p>
    <p>If you sign in, your tasks are saved in a "Priority Planner" folder in your own Google Drive. The person who runs this app gets no copy of them.</p>
    <p>They do see a list of who has signed in: your name, email, profile picture and when you last signed in. It's kept in the app's Google Firebase project and used only to know who uses the app. To be taken off it, ask on the app's GitHub page, linked under About.</p>
    <p>The app can reach only the files and the calendar it makes itself. If you connect your Google calendars in the Calendar tab, it can also look at those, but not change them. What it reads for the next 30 days stays on that device, and is removed when you sign out. If you paste a calendar link instead, the link is kept on that device too, and the app's Google script fetches the calendar for you without keeping the link or the events.</p>
    <p>To erase everything, sign out and delete that folder from your Drive.</p>
    <p>Your location is used only if you allow it, and only to find your city for the News tab. The city and your news channels are remembered on your device. They're sent to the app's news finder to fetch headlines, and it doesn't record who asked.</p>
    <p>There are no ads, and nobody's movements are tracked.</p>
  </details>
);
