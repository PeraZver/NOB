# Campaign matcher

The matcher is part of the main server: start it with `npm start` and open
http://localhost:3000/campaign-matcher/ (or use the **Campaign matcher** link at the bottom of the side pane). It uses the main server's database pool.
`CAMPAIGN_LIBRARY_PATH` can override the default remote library path.
The library is scanned when the matcher page opens and when you click
**Rescan library**; it is not scanned periodically.

The matcher stores its records in `data\matches.json`. The **Copy matched
campaigns** button copies all saved matches into
`public\assets\brigades\json\campaigns` as `brigade_<database ID>.json`,
replacing files with the same name. The copied JSON has `brigade_id` and
`brigade_name` set from the current database; the source files are not changed.
This only prepares JSON files; it does not import movements into the database.

The saved file choice is used. Older matches without a saved choice use the
verified file; if it is unavailable, the book is reported as an error. Missing
sources, invalid JSON, missing database IDs, and duplicate matches to the same
brigade ID are reported individually and are not copied. Fix the matches and
run the action again. Unmatched books are not copied. Previously copied files
are not removed when a match is removed or changed.

Run the export tests with `node --test campaign-matcher\export.test.js`.

The **Copy & import campaign** button on a matched book copies only that book's campaign file (as above) and then imports it into the database by running `scripts\importCampaigns.js -f <file>` (no `--replace`, so existing rows are updated and new ones inserted).

The **Update JSON from database** button does the reverse: it rewrites `brigade_<id>.json` from the brigade's rows in the `campaigns` table (ordered by date), keeping other top-level keys already in the file.
