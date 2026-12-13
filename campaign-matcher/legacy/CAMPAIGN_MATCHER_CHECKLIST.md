# Campaign Matcher - Getting Started Checklist

## ✅ Pre-Launch Checklist

Before you start the app, make sure:

- [ ] MySQL database is running
- [ ] `.env` file exists with correct DB credentials
- [ ] Node.js and npm are installed
- [ ] Port 3001 is available (not in use)
- [ ] You can access the browser (Chrome, Firefox, Edge, etc.)

---

## 🚀 Startup Instructions

### Step 1: Open Command Line / PowerShell
```powershell
# Navigate to project
cd D:\VS Code Web\NOB
```

### Step 2: Start the Server
```powershell
# Run the matcher app
node scripts/campaignMatcherApp.js
```

You should see:
```
✅ Database connection established
🚀 Campaign Matcher App running on: http://localhost:3001
📄 Manual mappings will be saved to: scripts/manual_campaign_mappings.json
✅ Ready to accept manual brigade mappings
```

### Step 3: Open in Browser
Open your browser and go to:
```
http://localhost:3001/matcher.html
```

You should see the matcher app with:
- Header with statistics (0% complete)
- Left panel showing 37 unmatched brigades
- Right panel with empty form
- Progress bar at 0%

---

## 📋 Mapping Process (Repeat 37 Times)

For each brigade:

1. **Click Brigade in List** (Left sidebar)
   - [ ] Brigade appears in form
   - [ ] Campaign folder name shows

2. **Select Campaign File Type**
   - [ ] Choose one: Normal / Verified / Grouped
   - [ ] Default is "Normal" (fine for most)

3. **Search Database**
   - [ ] Click search box
   - [ ] Type brigade name (or part of it)
   - [ ] Wait for dropdown to appear

4. **Select Brigade**
   - [ ] Click matching brigade in dropdown
   - [ ] Green box should appear below
   - [ ] Shows: Brigade name + ID

5. **Add Notes (Optional)**
   - [ ] Type any notes explaining your choice
   - [ ] Example: "Author wrote about this brigade"

6. **Save Mapping**
   - [ ] Click "💾 Save Mapping" button
   - [ ] Should see: "✅ Mapping saved" message
   - [ ] Form clears automatically
   - [ ] Next brigade shows

7. **Repeat**
   - [ ] Continue with next brigade
   - [ ] Watch progress bar fill up
   - [ ] Stats update with each save

---

## 📊 Progress Milestones

Check off as you complete:

| # | Mapped | Remaining | % Complete |
|---|--------|-----------|-----------|
| [ ] 0 | 0 | 37 | 0% |
| [ ] 1 | 1 | 36 | 2.7% |
| [ ] 5 | 5 | 32 | 13.5% |
| [ ] 10 | 10 | 27 | 27% |
| [ ] 15 | 15 | 22 | 40.5% |
| [ ] 20 | 20 | 17 | 54% |
| [ ] 25 | 25 | 12 | 67.5% |
| [ ] 30 | 30 | 7 | 81% |
| [ ] 35 | 35 | 2 | 94.5% |
| [ ] 37 | 37 | 0 | 100% ✅ |

---

## 🎯 Estimated Time

Based on typical performance:

- **Per brigade:** ~1-2 minutes (search, select, save)
- **Total time:** ~60-120 minutes (1-2 hours)
- **With breaks:** ~2-3 hours

**Pro tip:** Work in batches of 10-15 brigades, then take a break.

---

## 🔍 Search Tips by Brigade Type

### Numbered Brigades (Most Common)
```
Look for: 1., 2., 3., etc.
Search: "1. dalmatinska" or just "1."
Example: "1. dalmatinska proleterska udarna brigada"
```

### Regional Brigades
```
Look for: krajiska, banijska, dalmatinska, etc.
Search: Just the region name
Example: "8. krajiška udarna brigada"
```

### Named Brigades
```
Look for: "Brigada" + person name or location
Search: Name or location
Example: "Osječka udarna brigada"
```

### Foreign Brigades
```
Look for: 1. cehoslovacka, 1. ruska, etc.
Search: Country or brigade type
Example: "1. čehoslovačka brigada 'Jan Žiška'"
```

---

## ⚠️ If You Get Stuck

### Search returns nothing
- [ ] Try shorter search term
- [ ] Try just the number (e.g., "1.")
- [ ] Try region name
- [ ] Try author name from folder
- [ ] Check if brigade exists in database

### Can't decide which brigade
- [ ] Add a note explaining why
- [ ] Move on to next
- [ ] Can always come back and edit later
- [ ] Check the original campaign JSON file

### Forgot which brigade
- [ ] Click the green (mapped) brigades to edit
- [ ] Form will repopulate with your selection
- [ ] Can change file type or notes
- [ ] Click Save again to update

### Connection lost
- [ ] Close browser tab
- [ ] Check server is still running
- [ ] Refresh page
- [ ] Restart server if needed

---

## 💾 Backup & Verification

### While Mapping
- Mappings auto-save to JSON file
- No data is lost if app crashes
- Refresh page to reload latest state

### After Each Major Milestone (10 mapped)
```bash
# Check your progress
cat scripts/manual_campaign_mappings.json | jq '.totalMappings'
# Should show increasing numbers: 10, 20, 30, etc.
```

### When Complete (37 mapped)
```bash
# View final results
cat scripts/manual_campaign_mappings.json
# Should have 37 mappings
```

---

## 🎉 Completion Checklist

When you're done:

- [ ] All 37 brigades mapped
- [ ] Progress bar shows 100%
- [ ] "All brigades mapped!" message appears
- [ ] `manual_campaign_mappings.json` has 37 mappings
- [ ] No brigades showing white in the list (all green)

---

## 📁 Next Steps After Completion

1. [ ] Verify mappings file created
   ```bash
   ls -la scripts/manual_campaign_mappings.json
   ```

2. [ ] Review a few mappings
   ```bash
   cat scripts/manual_campaign_mappings.json
   ```

3. [ ] Prepare for import phase
   - Read: CAMPAIGN_IMPORT_REPORT.md
   - Plan: Database schema updates
   - Build: Campaign import script

---

## 🆘 Troubleshooting Quick Links

| Issue | Solution |
|-------|----------|
| App won't start | Check MySQL running, verify .env |
| Page won't load | Verify URL is http://localhost:3001/matcher.html |
| Search empty | Try different search terms |
| Can't save | Select brigade from dropdown first |
| Mapping lost | Refresh page, should reload from JSON |
| Port in use | Change port: MATCHER_PORT=3002 node scripts/... |

**Full guide:** See CAMPAIGN_MATCHER_GUIDE.md

---

## 📞 Documentation References

Bookmark these files:

1. **Quick Start** - [CAMPAIGN_MATCHER_QUICKSTART.md](../CAMPAIGN_MATCHER_QUICKSTART.md)
2. **Detailed Guide** - [CAMPAIGN_MATCHER_GUIDE.md](../CAMPAIGN_MATCHER_GUIDE.md)
3. **Architecture** - [CAMPAIGN_MATCHER_ARCHITECTURE.md](../CAMPAIGN_MATCHER_ARCHITECTURE.md)
4. **This Checklist** - You're reading it! ✓

---

## 💪 You've Got This!

The app is ready, the brigades are waiting. Let's get them all mapped! 🚀

**Starting command:**
```bash
cd D:\VS Code Web\NOB && node scripts/campaignMatcherApp.js
```

**Then visit:**
```
http://localhost:3001/matcher.html
```

Good luck! 🎯

---

## Notes Section

Use this space to track your progress or notes:

```
Brigade # | Notes/Issues
-----------|---------------------
1-10      | 
11-20     | 
21-30     | 
31-37     | 
```

**Started:** ___________  
**Completed:** ___________  
**Total Time:** ___________  

---

**Remember:** Each brigade is one step closer to complete campaign data! 💪

