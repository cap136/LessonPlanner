# Lesson Planner

A lesson planning site for teachers: a plan board, week and month calendar, standards map (Ohio, Extended and SEL), a resource library to attach to each part of a lesson, and **Print day** (every file for a day's lessons merged into one PDF).

It's the same planner as the Lesson Plan Library app, as its own website. Your plans stay in **your own Google Sheet**. This site never stores them, and nothing about your plans is put on GitHub.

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

## Files

| File | What it is |
| --- | --- |
| `index.html` | The whole planner site |
| `connect/lesson-planner-connect.gs` | The script that connects the site to your Google Sheet |

If you edit the planner in the sheet's own `Code.gs`, copy the page (everything inside `PAGE_`) into `index.html`. Leave the bridge script at the top of `index.html` as it is.
