# Campaign Brigade Matcher - Application Guide

## Overview

The **Campaign Brigade Matcher** is a web-based application that allows you to manually map the 37 unmatched campaign brigades to the correct database brigades. It provides an intuitive interface with a searchable dropdown menu and progress tracking.

---

## Features

✅ **Brigade List View** - See all unmatched brigades with their current mapping status  
✅ **Smart Search** - Searchable dropdown for finding brigades by name  
✅ **Campaign File Selection** - Choose which version to use (normal/verified/grouped)  
✅ **Progress Tracking** - Real-time progress bar showing completion percentage  
✅ **Mapping Storage** - All mappings saved to a reference file for import  
✅ **Edit Existing Mappings** - Update or delete previous mappings  
✅ **Notes Support** - Add optional notes to each mapping  

---

## Getting Started

### 1. Start the Application

```bash
cd D:\VS Code Web\NOB
node scripts/campaignMatcherApp.js
```

The app will start on `http://localhost:3001`

### 2. Open in Browser

Navigate to: **http://localhost:3001/matcher.html**

You should see:
- Header with statistics and progress bar
- List of 37 unmatched brigades on the left
- Mapping form on the right (empty until you select a brigade)

---

## How to Use

### Step 1: Select a Brigade
Click on any brigade in the left panel. The form will populate with:
- Campaign folder name
- Any existing mapping (if previously mapped)

### Step 2: Choose Campaign File Type
Select one of three options:
- **📄 Normal** - Uses `brigade_campaign.json`
- **✅ Verified** - Uses `brigade_campaign_verified.json`
- **📊 Grouped** - Uses `brigade_campaign_grouped.json`

### Step 3: Search for Database Brigade
Type in the search box to find the matching brigade in your database. As you type:
- The dropdown will show matching brigades
- Click on a brigade to select it
- The selected brigade will appear in green below

### Step 4: Add Notes (Optional)
Add any notes or explanations about why this brigade is the correct match.

### Step 5: Save Mapping
Click **"💾 Save Mapping"** to save the mapping to the reference file.

The app will:
- Save the mapping
- Update the progress bar
- Move to the next unmapped brigade
- Display a success message

### Step 6: Repeat
Continue through all brigades, or use **"→ Next Brigade"** to jump to the next unmapped one.

---

## UI Guide

### Brigade List (Left Panel)
- **White items** - Not yet mapped
- **Green items** - Already mapped
- **Blue highlight** - Currently selected
- Click to select and view in form

### Statistics Bar
- **Total Unmatched** - All brigades needing mapping (37)
- **Manually Mapped** - Brigades you've already mapped
- **Still Need Mapping** - Remaining brigades
- **Completion %** - Progress toward 100%

### Form Section
1. **Campaign Folder** - Read-only, shows selected brigade folder
2. **File Type Selector** - Choose which JSON file version
3. **Search & Select** - Dropdown search for database brigades
4. **Selected Brigade** - Shows your selection (green box)
5. **Notes** - Optional text field for mapping notes
6. **Buttons**:
   - **💾 Save Mapping** - Save and move to next
   - **🗑️ Delete Mapping** - Remove if you change your mind
   - **→ Next Brigade** - Jump to next unmapped brigade

---

## Keyboard Shortcuts

- **Tab** - Navigate between form elements
- **Enter** - In search box, selects first dropdown item
- **Esc** - Close dropdown (if open)

---

## Output Files

### manual_campaign_mappings.json
Located in `scripts/manual_campaign_mappings.json`

**Format:**
```json
{
  "mappings": [
    {
      "folder": "Borivoj Lah Boris LJUBLJANSKA BRIGADA",
      "dbId": 161,
      "dbName": "1. slovenska udarna brigada \"Tone Tomšič\"",
      "campaignFileType": "normal",
      "notes": "Ljubljana brigade matches Slovenia",
      "mappedAt": "2026-11-05T22:40:23.333Z",
      "campaignPath": "D:\\My Books\\NOB\\AI Processing\\Borivoj Lah Boris LJUBLJANSKA BRIGADA\\brigade_campaign.json"
    },
    ...
  ],
  "lastUpdated": "2026-11-05T22:40:23.333Z",
  "totalMappings": 37
}
```

Each mapping contains:
- `folder` - Campaign folder name
- `dbId` - Database brigade ID
- `dbName` - Full brigade name from database
- `campaignFileType` - Which JSON file to use (normal/verified/grouped)
- `notes` - Any notes you added
- `mappedAt` - When the mapping was created
- `campaignPath` - Full path to campaign file

---

## Workflow Tips

### 1. Smart Matching Strategy
- **Look at the folder name** - Often contains clues (brigade number, region, type)
- **Search by number** - If folder has "1. dalmatinska", search "1. dalmatinska"
- **Search by region** - If folder has "krajiška", search "krajiska"
- **Use notes** - Document your reasoning for ambiguous matches

### 2. When Stuck
If a brigade name is ambiguous:
1. Check the campaign file itself to see if it has brigade_name data
2. Look at the author names in the folder - they wrote about these brigades
3. Cross-reference with historical records
4. Use notes to document uncertainty

### 3. Batch Processing
- The app auto-advances to the next unmapped brigade after saving
- This allows for quick sequential processing
- You can always go back to edit previous mappings

### 4. Progress Tracking
- Green items in the list show mapped brigades
- The progress bar fills as you complete mappings
- Completion percentage updates in real-time

---

## Troubleshooting

### "Database connection failed"
- Ensure MySQL is running
- Check `.env` file has correct credentials
- Verify database name is correct in config

### "No brigades found" in dropdown
- The search is case-insensitive
- Try shorter search terms
- Try searching for part of the name
- Make sure you're typing in the search box

### App not responsive
- Check browser console for errors (F12)
- Refresh the page
- Restart the app server
- Check that port 3001 isn't blocked

### Mapping not saving
- Ensure a brigade is selected (green box should appear)
- Check that database brigade is selected from dropdown
- Look at browser console for errors
- Check file permissions on scripts directory

---

## Advanced Usage

### Viewing Saved Mappings
At any time, you can view the JSON file directly:
```bash
cat scripts/manual_campaign_mappings.json
```

### Editing Mappings Externally
The JSON file can be edited manually if needed, but it's easier to use the app UI to delete and re-add mappings.

### Exporting for Next Steps
Once complete, `manual_campaign_mappings.json` can be used to:
1. Generate import scripts
2. Link campaigns to brigades
3. Batch import campaign data

---

## Next Steps After Completion

Once all 37 brigades are mapped:

1. **Verify Mappings**
   ```bash
   cat scripts/manual_campaign_mappings.json
   ```

2. **Create Database Campaigns Table** (if not exists)
   - Add campaigns table with foreign key to brigades
   - Add fields for movement data

3. **Generate Import Script**
   - Use `manual_campaign_mappings.json` to create import script
   - Process campaign JSON files
   - Insert movement data

4. **Test Import**
   - Start with a small batch
   - Verify data looks correct
   - Expand to full import

---

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review the browser console for errors (F12 → Console)
3. Check that all dependencies are installed
4. Verify database connection

---

## Files Reference

| File | Purpose |
|------|---------|
| `scripts/campaignMatcherApp.js` | Express server and API |
| `public/matcher.html` | Web interface |
| `public/matcher.js` | Frontend JavaScript logic |
| `scripts/manual_campaign_mappings.json` | Saved mappings (auto-generated) |
| `scripts/campaign_matches_v2.json` | Original auto-matched results |

