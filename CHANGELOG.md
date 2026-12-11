# Changelog

All notable changes to Stratos (called Drift before 1.1.0). Stratos shows the newest entry in
Settings › About, and after it updates itself it tells you what changed.

## 1.3.72
- Lunch waves: on the day a class is in the long third block, your schedule shows when you
  have lunch (class, then lunch, then class). Stratos picks the wave from the class's
  department, and you can change it in Settings › School.
- Short days say there's no lunch, on the new tab page, in the buddy, and the day before.
- Settings › About lists the open-source projects Stratos is built on, including the uBlock
  Origin, EasyList and EasyPrivacy filter lists its ad blocker uses.

## 1.3.71
- Mic and camera: when a site asks, a new popup lets you pick which mic and camera to use,
  with a live mic level and a camera preview. Allow now sticks, so calls work right away.
- Claude artifacts and other pages that embed another site load again, instead of saying
  "This browser isn't supported" (Stratos now keeps the private, per-site cookies Chrome does).
- Stronger ad blocking: ad boxes that slip past the blocker are now hidden on every site.
  YouTube videos play without ads.

## 1.3.70
- Sites that check for bots (Cloudflare and others) no longer flag Stratos: it now sends the
  same browser details with each request that Chrome does.
- A new look for Schoology: your classes in a sidebar on the left (open it by pointing at
  it), and a dock at the bottom for Home, Grades, Calendar, Notifications and Search
  (Ctrl+K). Schoology's own top bar is gone, and its old look never flashes on screen.
- Messages are a tab in the notifications popup, next to Notifications and Requests.
- What if: on a class or the grades page, try scores and see your new grade, or what you
  need on the next assignment to get the grade you want.
- A class shows your grade, missing work and recently graded work beside the materials,
  and its menu folds into one dropdown so the materials get the room.
- Hide classes you don't want on Schoology's home page.
- Schoology uses Stratos' background and your space's color.
- On a phone-sized window, classes open from a dropdown at the top.
- Essentials that aren't open show in grey.

## 1.3.66
- Type "scho" in the search bar and Schoology comes up first: press Enter to go to your
  school's Schoology (or the tab you already have open).

## 1.3.65
- Stratos for Mac: one download for Intel and Apple silicon Macs. The first time, open it
  from System Settings › Privacy & Security › Open Anyway. Macs get a Download button when
  there's a new version.
- Stratos' look on Schoology now restyles Schoology's own pages instead of rebuilding them,
  so everything Schoology shows is there, materials included. On the home page the class
  you're in goes first. "Classic view" shows Schoology's own look.
- The Schoology add-on is much smaller (about 20 KB).

## 1.3.6
- Stratos' look on Schoology: your school's own Schoology pages get the clean look (every
  class as a card, the one you're in on top, grades and calendar beside them), right on
  schoology.com with the login you already have. No API key and no captcha anymore.
- It's your choice: an add-on, downloaded only if you want it, with an on/off switch in
  Settings › Calendar. "Classic view" shows any page the way Schoology does.
- During class, the buddy stays: it sits in the class pill with a ring that fills as the
  class goes on, and hovering it opens the usual card with your calendar and tasks.

## 1.3.5
- The Schoology app: Schoology rebuilt inside Stratos. Your classes as cards (the one
  you're in now on top, hide the ones you don't need), with your calendar and grades
  beside them. Each class has its assignments, materials, updates and grades by category;
  each assignment has its instructions, attachments, comments, your grade and your work.
- Turn work in from Stratos: start a Google Doc (or make your copy of the teacher's) beside
  the assignment, then turn it in as a PDF or a link. Upload files or write an answer too.
- Google Docs, files and links from an assignment open beside it in split view.
- It's an add-on: Stratos only downloads it if you want it (and checks it's the real one).
  Remove it any time in Settings › Calendar.
- Connecting Schoology: check "I am human" and Stratos does the rest.
- Fixed the Classes page saying Schoology rejected the key when it hadn't.

## 1.3.4
- Classes: your Schoology classes as cards, each with its course picture, what's due soon
  and your grade. The class you're in right now is on top (from your school schedule), then
  the rest of today in order. Connect once and Stratos gets your Schoology API key for you.
  Open it from the buddy or Settings › Calendar.
- Workspaces use clean line icons instead of emoji.
- A private tab button next to New Tab (and next to + with tabs on top).

## 1.3.3
- Fixed the ChatGPT extension's side panel not opening. Panels that belong to one tab
  now hide when you switch tabs and come back when you return, like in Chrome.

## 1.3.2
- The collapsed sidebar keeps every tab in the same place when it opens on hover (the
  extensions button now sits above Settings).
- A calmer shield in the address bar, and the address bar is rounded like Essentials.
- With tabs on top, + sits right after the last tab.

## 1.3.1
- Get your Schoology assignments automatically (Settings › Calendar, or in setup): log in
  and Stratos opens your calendar, clicks Export › Share calendar, and adds the link as
  tasks. Wilton's Schoology (wilton.schoology.com) is built in. The buddy says each step.
- Wilton High School: Advisory is every Thursday, whatever the letter day (the blocks get
  shorter that day). Regular C days have normal block times. Saved schedules are updated,
  and an Advisory course from PowerSchool shows up as Thursday's Advisory.
- Wilton's 2026-27 district calendar is built in: every day with no school (holidays, recesses,
  professional learning days), the WHS shortened days (out at 12:35) and the last day,
  June 11. Letter days skip the days off. Your own days off stay.

## 1.3.0
- Calendar: add your Google Calendar (its secret iCal link) or any .ics / webcal link, and
  Stratos puts your events and your classes together. Hover the buddy for what's next today,
  open stratos://calendar for the week, and get a heads-up five minutes before an event.
- Tasks: add your own to-dos, or add your Schoology link (it becomes tasks, not events) and
  check off assignments in the buddy or on stratos://calendar. Any calendar link can be set
  to show as tasks.
- Private tabs (Ctrl+Shift+N): nothing is saved, and closing the last one wipes cookies,
  logins and cache. They have a mask icon and a purple address bar.
- New tab background: your own picture (with dim and blur) or a gradient.
- Ctrl + / Ctrl - show the page size in the buddy, with buttons to keep zooming or reset.
- A "Make default" button (top of Settings and in About) makes Stratos your default browser.
  On Windows it opens Default apps with Stratos picked.
- Getting your classes from PowerSchool now starts fresh: the old "Block 1–8" classes are
  removed, and courses with the same name (like several Study Halls) become one class.
- Settings › School shows the class table exactly as PowerSchool had it, so you can check
  the import.

## 1.2.0

- School, built in. Setup (or Settings › School) can get your classes from PowerSchool (Wilton
  High School is built in; other schools type their PowerSchool address): sign in once and Stratos fills in your class names, teachers and rooms, and switches to next
  semester's classes on its own. Your schedule stays on this computer. The buddy walks you
  through it ("Log in to PowerSchool", "Opening your schedule…", "Scanning your classes…"),
  and the page glows softly while Stratos reads it.
- Class spaces: each class gets its own workspace for its tabs. When a class starts, Stratos
  switches to it, and after school it goes back.
- Focus mode: distracting sites pause during class (if you want) or while the buddy's focus
  timer runs, and show a calm "focus time" page with the time left. You pick the sites, and
  short breaks are optional. Start a session from the buddy or Settings › School: 5, 15, 25
  or 50 minutes, or pick your own length (up to 3 hours).
- Stratos keeps its own copy of your schedule; it no longer reads the School Schedule app live.
- stratos://features: every feature, how to use it and the keyboard shortcuts, with search.
- With tabs on top, Essentials become a bookmarks bar under the address bar, with names.
- The buddy stays in the middle of the window unless the window fills the screen.
- Find in page lives in the buddy: Ctrl+F turns it into a search box with the match count.
- Built-in PDF viewer: PDFs open in the tab (pages, zoom, rotate, draw, print, save) instead of
  downloading. You can open PDF files from your computer with Stratos too.

## 1.1.13

- The new tab page's search box shows suggestions as you type, just like Ctrl+T: the site
  you mean, search suggestions, and your open tabs and history.
- Every suggestion shows the site's icon, and searches show a magnifying glass instead of an
  emoji. A suggestion that names a site you've been to (like "wikipedia") gets that site's icon.

## 1.1.12

- Extensions live behind one puzzle button now, instead of a row of tiny icons squeezed into
  the top bar. Click it to see them all and run one; right-click one for its options.
- Side panel extensions work: extensions that open a sidebar in Chrome (AI helpers, note
  takers) dock a panel to the right of the page, with a header to reload or close it.
- Extensions that click and type for you can now control a web page tab, and Stratos tells you
  when one starts.
- Settings: the search box's magnifier sits inside the box again, the stray half-circle on the
  left is gone, and the scrollbar is slim instead of plain white.

## 1.1.1

- New look: the Stratos logo, three calm layers in teal and blue. "Calm interface. Layered
  protection."
- Much lighter when you're not doing anything: the buddy used to redraw itself sixty times a
  second even when it was sitting still, which kept the graphics chip busy (about 40% of a CPU
  core). Now it rests until it blinks or your cursor moves, and Stratos idles at a few percent.

## 1.1.0

- Drift is now Stratos. Your tabs, history, passwords and settings come along.
- A friendly setup the first time you open Stratos: bring over your stuff from other
  browsers, pick colors and where tabs go, and meet your buddy. Run it again from Settings › About.
- Background gradients like Zen: Soft (follows each workspace's color), Aurora, Sunset, Ocean,
  Forest and Candy, from the palette button or Settings › Look & Feel.
- Type a site you've been to, like "youtube", and press Enter to go straight there instead of
  searching.
- The buddy now holds the developer tools: Ctrl+D turns it into a bar with phone and tablet
  sizes, rotate, console, screenshots and hard reload. It also does a happy hop when something
  goes well, and gets sleepy late at night.
- Split view: drag a tab onto the middle of another and they sit side by side. Each half has
  a button to make it full size again.
- Tab groups: shift+click tabs, then Group them and give the group a name. Right-click a group
  to rename it, change its color, collapse it, or open it in a new workspace.
- Tabs on top: an option in Settings › Tabs puts the tabs in a row above the page.
- Import saved passwords from Chrome, Brave, Edge, Vivaldi, Opera, Firefox and Zen. They go
  straight into Stratos' password list, which is locked with your system keyring.
- A new import animation, with each browser's real logo flying your history, bookmarks and
  passwords over.
- Pick a workspace's emoji from a spinning emoji globe.
- A focus timer now drains a yellow ring around the pill, so you can see how much time is left.
- Settings has a search bar (Ctrl+F), a gear icon, and a compact menu in narrow windows.
- The buddy sits in the middle of your screen (under the camera), not just the middle of the window.
- "Sign in with Google" works on more sites: sign-in popups and redirects now look like Firefox
  to Google all the way through, and sign-in providers (Google, Apple, Microsoft, GitHub) keep
  the cookies they need inside other sites.
- Settings has a gear tab icon and the new tab page uses the Stratos logo.

## 1.0.4

- Closing an Essential no longer removes it: it's unloaded and goes back to the page it was
  pinned with. Remove one with Ctrl+Shift+D (or right-click › Remove from Essentials).
- Essentials show when the collapsed sidebar expands on hover. While collapsed, a small star
  keeps their space, so the tabs never jump under your cursor.
- Settings uses clean line icons instead of emojis.

## 1.0.3

- Make the buddy yours: new Settings › Buddy section with body shape (ball, cube, pill,
  hexagon), eyes (slant, dots, squares, sleepy, tall) and body color. Changes show up right away.
- The pill is plain black again, with a soft white glow underneath that fades out smoothly
  instead of ending in a hard line. You can turn the glow off.

## 1.0.2

- Importing from other browsers works on Windows even while Chrome, Edge or Brave is open
  (they lock their history file there), and it tells you what to do if a browser still blocks it.
- Each browser in Settings › Import data now shows how much was imported, or what went wrong.
- History and bookmarks are imported separately, so a problem with one doesn't stop the other.
- The import list fits narrow windows instead of pushing the Import buttons off screen.
- Settings › About shows what's new, and Drift tells you when it has updated.
- New setting: choose whether Ctrl+T and the + button open the search popup or a new tab page
  (Settings › Tabs).
- The buddy sits on a soft purple-pink gradient instead of plain black.

## 1.0.1

- Drift updates itself: new versions download in the background and install the next time
  you close it. Settings › About shows the status and has a Check now button.
- Windows: one installer, `Drift-Setup.exe`, that installs for your user (no admin needed) and opens Drift.
- Buddy: a little ball with eyes at the top of the page that follows your cursor and shows the
  time. Hover it for the date, your next class, a focus timer and the screenshot button.
- Stretch break reminders (every 40 minutes by default, only while Drift is in front).
- Toasts grow out of the pill and wrap instead of getting cut off.
- School schedule: a class countdown pill and a new-tab card, with a Wilton High School preset
  or your School Schedule app's data.
- Password manager, locked with your system keyring (Windows: DPAPI, Linux: GNOME Keyring/KWallet).
  Import and export CSV files.
- Import history and bookmarks from Chrome, Brave, Edge, Vivaldi, Opera, Firefox, Zen and more.
  Your old bookmarks bar becomes Essentials.
- Area screenshots from the pill, the right-click menu or Ctrl+Shift+X.
- Sidebar: calmer animation, no jump when it expands on hover, no Essentials when collapsed.
- Fixed a JavaScript error popup when closing Drift.
- Fixed a possible black window on some Windows PCs (Drift falls back to software rendering
  and keeps a log at `%APPDATA%\Drift\drift.log`).

## 1.0.0

- First release: floating sidebar with vertical tabs, workspaces and Essentials, a command
  palette (Ctrl+T), built-in ad and tracker blocking, Chrome Web Store extensions, a media pill
  and a dark mode for every site.
