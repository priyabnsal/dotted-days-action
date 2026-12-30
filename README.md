# Dotted Days notebook

Your month on GitHub, drawn as a page from a paper habit tracker. Each cross is a day you committed, opened a pull request, reviewed or opened an issue. The line shows how much you did.

<img src="https://raw.githubusercontent.com/priyabnsal/dotted-days-action/main/example.svg" alt="A notebook page for April 2026, with coloured crosses beside each day and a line showing how much was done" width="480">

## Put it on your profile

1. Open your [profile repository](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme), the one with the same name as your username.
2. Add this file as `.github/workflows/notebook.yml`, and change the time zone to yours:

   ```yaml
   name: Notebook
   on:
     schedule:
       - cron: '17 3 * * *'
     workflow_dispatch:
   permissions:
     contents: write
   jobs:
     draw:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v7
         - uses: priyabnsal/dotted-days-action@v1
           with:
             timezone: Asia/Kolkata
         - name: Save the picture
           run: |
             git config user.name 'github-actions[bot]'
             git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
             git add dotted-days.svg
             git diff --cached --quiet || git commit -m 'Update notebook page'
             git push
   ```

3. Add the picture to your `README.md`:

   ```markdown
   ![My month on GitHub](dotted-days.svg)
   ```

4. Open the **Actions** tab, choose **Notebook**, then **Run workflow**. After that it redraws every day.

## Settings

| Name | Default | What it does |
| --- | --- | --- |
| `username` | The repository's owner | Whose month to draw. Set it if an organization owns the repository. |
| `month` | `current` | `current`, `previous`, or a month such as `2026-12`. |
| `timezone` | `UTC` | Your time zone, so late-night work lands on the right day. |
| `path` | `dotted-days.svg` | Where to save the picture, inside the repository. |
| `token` | The workflow's own token | Used only to read contribution data. |

The action sets one output, `path`: where the picture was saved.

## Good to know

- It runs entirely on GitHub. It asks GitHub for your contributions and writes one file. Nothing is sent anywhere else.
- Crosses come from public work. If your profile shows private contributions, they count towards the line only.
- The saved commits belong to the GitHub Actions bot, so they don't add to your contributions.
- GitHub pauses scheduled workflows in public repositories after 60 days without activity. You can turn yours back on in the **Actions** tab.

## Track the rest of your life

This is a companion to [Dotted Days](https://green-mushroom-0d2013300.5.azurestaticapps.net), a private notebook for what you did today, what was special about it, and any habit you choose. No account needed.

## Licence

The code is under the [MIT licence](LICENSE). The handwriting is [Patrick Hand](https://fonts.google.com/specimen/Patrick+Hand) by Patrick Wagesreiter, under the [SIL Open Font License](FONT-LICENSE).
