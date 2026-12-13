# 🎯 Campaign Brigade Matcher - Quick Start Guide

## ✅ Application Ready!

The **Campaign Brigade Matcher** app has been created and tested successfully. Here's everything you need to know:

---

## 🚀 How to Start

### Option 1: Quick Start (Recommended)
```bash
cd D:\VS Code Web\NOB
node scripts/campaignMatcherApp.js
```

Then open in your browser:
```
http://localhost:3001/matcher.html
```

### Option 2: Add to package.json Scripts
Add this line to your `scripts` section in `package.json`:
```json
"matcher": "node scripts/campaignMatcherApp.js"
```

Then run:
```bash
npm run matcher
```

### Option 3: Use Nodemon for Development
For auto-reload on file changes:
```bash
npx nodemon scripts/campaignMatcherApp.js
```

---

## 📱 User Interface Overview

The matcher app has three main sections:

### Left Panel - Brigade List
- Shows all 37 unmatched brigades
- **White items** = Not mapped yet
- **Green items** = Already mapped
- Click any brigade to edit it

### Top - Statistics Bar
```
[Total: 37] [Mapped: 0] [Remaining: 37] [0% complete] [Progress bar]
```
Updates in real-time as you map brigades

### Right Panel - Matching Form
1. **Campaign Folder** - Shows selected brigade (read-only)
2. **Campaign File Type** - Choose one:
   - 📄 Normal (brigade_campaign.json)
   - ✅ Verified (brigade_campaign_verified.json)
   - 📊 Grouped (brigade_campaign_grouped.json)
3. **Search Box** - Type to find brigade in database
   - Shows dropdown with matches
   - Click to select
4. **Selected Brigade** - Shows your choice (green box)
5. **Notes** - Optional field for mapping notes
6. **Buttons**:
   - 💾 Save Mapping - Save and auto-advance to next
   - 🗑️ Delete Mapping - Remove previous mapping
   - → Next Brigade - Jump to next unmapped

---

## 📋 Complete Workflow

### For Each Brigade:

1. **Click on brigade in left panel**
   ```
   Brigade appears in form on right
   ```

2. **Select campaign file type**
   ```
   Choose: Normal / Verified / Grouped
   (Depends on which file has best data)
   ```

3. **Search for matching database brigade**
   ```
   Type in search box: "1. dalmatinska"
   Dropdown shows matching brigades
   Click to select
   ```

4. **Add optional notes**
   ```
   Explain why you chose this brigade
   (e.g., "Folder author wrote about this brigade")
   ```

5. **Click Save Mapping**
   ```
   ✅ Saves to manual_campaign_mappings.json
   → Automatically shows next unmapped brigade
   ```

6. **Repeat 37 times** 🎉

---

## 📁 Output File

Your mappings are automatically saved to:
```
D:\VS Code Web\NOB\scripts\manual_campaign_mappings.json
```

**Format example:**
```json
{
  "mappings": [
    {
      "folder": "Borivoj Lah Boris LJUBLJANSKA BRIGADA",
      "dbId": 161,
      "dbName": "1. slovenska udarna brigada \"Tone Tomšič\"",
      "campaignFileType": "normal",
      "notes": "Ljubljana brigade, Borivoj Lah connection to Slovenia",
      "mappedAt": "2026-11-05T22:45:00.000Z",
      "campaignPath": "D:\\My Books\\NOB\\AI Processing\\Borivoj Lah Boris LJUBLJANSKA BRIGADA\\brigade_campaign.json"
    }
  ],
  "lastUpdated": "2026-11-05T22:45:00.000Z",
  "totalMappings": 37
}
```

---

## 🎮 Quick Tips

### Fast Matching
- **Search by number** if brigade name has one (e.g., "1.", "3.", "7.")
- **Search by region** (e.g., "krajiska", "dalmatinska", "banijska")
- **Use author name** - Sometimes clues are in folder name (e.g., "Bogdan Bosiocic" → 21. Slavonska)

### When Stuck
1. Open the campaign JSON file directly to see if it contains brigade_name
2. Google the author's name + "brigade" to find historical context
3. Check Wikipedia for brigade listings
4. Add a note explaining your uncertainty and move on

### Navigation
- **Tab key** to move between form fields
- **Enter in search box** selects first result
- **Esc** closes dropdown
- **Next Brigade button** jumps to next unmapped

### Edit Previously Saved
- Click a green (mapped) brigade in the list
- Modify search selection or file type
- Click Save to update
- Or click Delete to remove mapping

---

## 🔧 Technical Details

### Server Configuration
- **Port:** 3001 (or `MATCHER_PORT` environment variable)
- **Database:** Connects to MySQL using config from `.env`
- **API Endpoints:**
  - `GET /api/unmatched-brigades` - List of unmatched brigades
  - `GET /api/database-brigades` - All brigades in database
  - `GET /api/search-brigades?q=searchterm` - Search brigades
  - `POST /api/save-mapping` - Save a mapping
  - `POST /api/delete-mapping` - Delete a mapping
  - `GET /api/summary` - Get statistics

### Files Created
```
scripts/
├── campaignMatcherApp.js          ← Main Express server
├── campaign_matches_v2.json       ← Original auto-matched (37 unmatched)
└── manual_campaign_mappings.json  ← Your manual mappings (auto-created)

public/
├── matcher.html                   ← Web interface
└── matcher.js                     ← Frontend JavaScript
```

---

## ✨ Features

✅ **Smart Search** - Case-insensitive, partial matching  
✅ **Real-time Updates** - Progress bar updates as you work  
✅ **Auto-advance** - Next unmapped brigade shows automatically  
✅ **Edit Existing** - Update or delete previous mappings  
✅ **File Type Selection** - Choose normal/verified/grouped JSON  
✅ **Notes Support** - Document your reasoning  
✅ **Persistent Storage** - All mappings saved to JSON file  
✅ **Beautiful UI** - Modern, responsive design  
✅ **Mobile Friendly** - Works on tablets and phones  

---

## 🚦 Status Indicators

### Brigade List
- **White text** = Not yet mapped (needs your input)
- **Green background** = Already mapped (click to edit)
- **Blue highlight** = Currently selected
- **Status text** shows:
  - ⚠️ Needs mapping
  - ✓ Mapped to: [brigade name]

### Form Area
- **Campaign folder** = Read-only, shows your selection
- **Green box** = Brigade successfully selected
- **Message area** = Shows success/error messages
  - Green = Successfully saved
  - Red = Error occurred

### Progress Bar
- **Fills left to right** as you complete mappings
- **Shows percentage** in top stats
- **Auto-updates** after each save

---

## 📊 What Comes Next

After you complete all 37 mappings:

1. **Verify the mappings** (optional)
   ```bash
   cat scripts/manual_campaign_mappings.json
   ```

2. **Merge with auto-matched brigades**
   - Combine your 37 mappings with the 23 auto-matched
   - Total: 60 brigades ready for import

3. **Create campaign import script**
   - Use manual_campaign_mappings.json + campaign_matches_v2.json
   - Parse campaign JSON files
   - Insert into database campaigns table

4. **Display campaigns in web app**
   - Show campaign timeline for each brigade
   - Display movement history on map
   - Filter by date range, region, etc.

---

## 🐛 Troubleshooting

### "Cannot GET /matcher.html"
- Make sure you opened: `http://localhost:3001/matcher.html`
- Not: `http://localhost:3000/matcher.html` (wrong port)
- Not: just `http://localhost:3001` (needs /matcher.html)

### App won't start
- Check MySQL is running
- Verify `.env` file has correct DB credentials
- Port 3001 might be in use - change with: `MATCHER_PORT=3002 node scripts/campaignMatcherApp.js`

### Search dropdown doesn't show results
- Make sure you're typing in the search box
- Try partial names (e.g., "dalmatinska" not full name)
- Check browser console (F12) for errors

### Mapping won't save
- Confirm a brigade is selected (green box should appear)
- Make sure file type is selected
- Check database connection
- Look at browser console for errors

### Forgot to select file type
- All three options (normal/verified/grouped) are available
- Default is "normal" - should work fine
- Can always edit and change it later

---

## 📞 Browser Compatibility

✅ **Chrome/Brave** - Best performance  
✅ **Firefox** - Works great  
✅ **Edge** - Fully supported  
✅ **Safari** - Works  
⚠️ **Internet Explorer** - Not supported (use modern browser)

---

## 🎉 You're All Set!

The matcher app is ready to use. Start the server and begin mapping brigades!

**Command to start:**
```bash
cd D:\VS Code Web\NOB && node scripts/campaignMatcherApp.js
```

**Then visit:**
```
http://localhost:3001/matcher.html
```

**Questions?** Check [CAMPAIGN_MATCHER_GUIDE.md](CAMPAIGN_MATCHER_GUIDE.md) for detailed documentation.

---

## 📝 Log your progress

As you work, your stats will update:
- Progress bar fills as you complete mappings
- "Mapped" counter increments with each save
- "Remaining" counter decrements
- When you hit 37/37 - you're done! 🎊

Good luck! 🚀

