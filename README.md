# Lesson Planner

A lesson planning site for teachers: a plan board, week and month calendar, standards map (Ohio, Extended and SEL), a resource library to attach to each part of a lesson, and **Print day** (every file for a day's lessons merged into one PDF).

It's the same planner as the Lesson Plan Library app, as its own website. Two ways to use it:

- **🧪 Try it now:** no setup. Plans are saved in your browser (download a backup in ⚙️ now and then).
- **🔗 Use my Google Sheet:** plans live in your own Lesson Plan Library sheet, on every device. Nothing about your plans is put on GitHub.

## Library banks

Tap **📚 Banks** to choose which libraries the planner pulls from. They show up in Resources, the Standards map and the "add to plan" suggestions, on top of your own sheet's library.

| Bank | What's in it |
| --- | --- |
| 🧭 Ohio, Extended & SEL Standards | 3,215 standards with official links (standards only) |
| 📚 Ohio Standards Resource Library | 2,279 resources tagged by Ohio, Extended and SEL standards |
| 🧩 Free Fill-ins for Missing Standards | 946 free resources (TPT items tagged with the exact standard + Illustrative Mathematics task pages) covering 492 Ohio standards the other banks missed |
| 🆓 Free Resource Library | 266 free books, guides, AAC and Project Core materials, teacher sites |
| 📘 Curriculum Units | 40 Unique Learning System units (sign-in needed) |
| 🏫 Example School (EXAMPLE Elementary) | 114 free standards-tagged resources + 16 example plans |

**Add or change a bank:** banks are files in the `banks` folder. Each one is `{ "head": [...], "rows": [[...], ...] }` using the same columns as the sheet's **All Resources** tab (or **Standards** tab for a standards bank). Add the file, then add a line for it in `banks/index.json` (`id`, `file`, `emoji`, `name`, `about`, `kind`: `resources` or `standards`, `count`). Banks are public, like the rest of this site: only put in resources you're happy to share.

## PATHS Extended add-on

A locked bank for teachers who use PATHS. Once it's unlocked, PATHS Extended games, Stand or Sit, worksheets, cue cards, read-alouds and lesson slides show up in Resources (383 links, Units 1 to 10). **Add a PATHS lesson to a plan** (in 📚 Banks) builds a plan for any lesson, with everything attached to the right part of the lesson.

- **From PATHS Extended:** every lesson page has an **Add to my Lesson Planner** button. It opens `?paths=12`, which unlocks first if needed and then adds Lesson 12.
- **Lesson data:** read live from PATHS Extended (`planner/paths-lessons.json` in that repo), so new games show up here without changing this site.

There are three versions. Pick one by setting `"gate"` on the `paths` entry in `banks/index.json`:

| `"gate"` | What teachers do | How strong |
| --- | --- | --- |
| `"honor"` | Tick "My classroom or school uses the PATHS curriculum." | Honor system |
| `"code"` | Type an access code you gave them. Make codes with `addons/make-code.html` and paste the fingerprint into `"codes"`. Delete a line to retire a code. | Soft lock: keeps casual visitors out |
| `"login"` | Type their school email, get a 6-digit code by email, and sign in. Only emails you approve in your **PATHS Access** sheet get in, and you can turn anyone off. Set up `connect/paths-addon-login.gs` (steps at the top of the file) and put its Web app URL in `"loginUrl"`. | Checks a real list |

Preview any version's screen without unlocking anything: `?pathsgate=honor`, `?pathsgate=code` or `?pathsgate=login`.

The honor and code versions work in the browser, and the PATHS Extended site is public, so they are a courtesy lock, not security. The login version is the only one that checks who someone is. Only PATHS Extended's own games and printables, plus links, are shared through the add-on. No PATHS lesson scripts are copied into it.

## Teacher Hub

The **Teacher Hub** button (top right) opens a panel to join the Teacher Hub (https://cap136.github.io/TeacherHub/) and to send plans there. In the hub, teachers share plans, leave notes on them and plan on a drag-and-drop calendar. Plans sent back from the hub open here as `#hubplan=…` and are added with their resources and date. To point a copy at a different hub, set `window.LP_HUB_URL` before `lp-bridge.js` loads.

## Set up your own copy

1. Click **Use this template** → **Create a new repository**, name it `LessonPlanner`, choose **Public**.
2. In the new repository: **Settings → Pages → Branch: `main`, `/ (root)` → Save**. Your site will be at `https://YOURNAME.github.io/LessonPlanner/`.
3. Open your site. It walks you through connecting your sheet (about 5 minutes, once):
   - No Lesson Plan Library yet? [Make a copy of the blank one](https://docs.google.com/spreadsheets/d/1xzFPO21pYV1eEcFO6sl3zgQHjpXc7vcfW8WhGG1lmDw/copy).
   - Open [script.new](https://script.new), paste [`connect/lesson-planner-connect.gs`](connect/lesson-planner-connect.gs), and paste your sheet link into `SHEET_LINK` at the top.
   - Run **setup**, allow it, and copy the **KEY** from the Execution log.
   - **Deploy → New deployment → Web app**. Execute as **Me**, Who has access **Anyone**. Copy the Web app URL.
   - Paste the URL and the key on your site, then tap **Connect**.

**Other devices:** tap ⚙️ → **Copy a link for another device** and open that link once on the other device. The link holds your key, so only send it to yourself.

**Privacy:** the web address and key are saved only in your browser. Without the key, someone who opens the site only sees the connect page. "Anyone" in the deployment just means the site can reach the script. If a key ever gets out, run **newKey** in the script and reconnect your devices.

## Links into the planner

- `?v=home`, `?v=plans`, `?v=cal`, `?v=map`, `?v=res` or `?v=print` opens that view.
- `?open=P020` opens one plan.
- `?paths=12` adds PATHS Lesson 12 to a plan (unlocks the add-on first if needed).

## Files

| File | What it is |
| --- | --- |
| `index.html` | The planner page |
| `lp-bridge.js` | Connects the page to banks, Try it mode and your Google Sheet |
| `banks/` | Library banks (`index.json` lists them, including the PATHS add-on) |
| `addons/make-code.html` | Makes access-code fingerprints for the code version of an add-on |
| `connect/paths-addon-login.gs` | The sign-in script for the login version of the PATHS add-on |
| `connect/lesson-planner-connect.gs` | The script that connects the site to your Google Sheet |

If you edit the planner in the sheet's own `Code.gs`, copy the page (everything inside `PAGE_`) into `index.html`. Keep the `<script src="lp-bridge.js">` line at the top, and change every other `<script>` tag in the page to `<script type="text/plain" data-app>`.
