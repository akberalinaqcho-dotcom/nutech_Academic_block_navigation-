# STAGE 4: Multi-Floor Navigation & Route Polish - Test Instructions

## Files Updated:
1. `src/hooks/useMapStore.js` - Added routeFloors tracking, multi-floor distance calculation
2. `src/components/NavPanel.jsx` - Enhanced with multi-floor indicators, floor change buttons in directions
3. `src/components/MapView.jsx` - Added floor change listener from NavPanel
4. `src/algorithms/astar.js` - Already handles vertical connections

## Test Commands:
```bash
cd C:\Users\Laptop\AppData\Local\Claude-3p\local-agent-mode-sessions\5668418c\00000000\0ca1b30e\outputs
npm run dev
```

## Test Checklist:
- [ ] **Same-floor route**: Set start on Floor 1 (e.g., F1-P1), destination Room 101 → shows route on Floor 1
- [ ] **Multi-floor route**: Set start on Floor 1, destination on Floor 2 (e.g., Room 201)
  - [ ] Shows "Floors in Route: Floor 1 → Floor 2"
  - [ ] Shows floor change instruction with up/down arrow
  - [ ] "View Floor" button in floor-change instruction
  - [ ] Clicking "View Floor" switches map to that floor
- [ ] **Distance calculation**: Shows meters for short routes, km for long
- [ ] **Clear route** button works
- [ ] **Set My Location** button still works
- [ ] **Floor selector** in sidebar still works independently
- [ ] **QR Scanner** still accessible
- [ ] **Settings** still accessible
- [ ] No console errors

## Expected Multi-Floor Flow:
1. User on Floor 1 clicks route point F1-P1 (West corridor) → "My Location" set
2. User searches "Room 201" → selects it → Floor auto-switches to 2, room highlighted
3. User clicks "Start Navigation" → Route calculated via Main Lift (F1-P2 → F2-P2)
4. NavPanel shows:
   - "Floors in Route: Floor 1 → Floor 2"
   - Step 1: "Walk east along the corridor (5.6m)"
   - Step 2: "Take the main lift up 1 floor to Floor 2" ← with "View Floor" button
   - Step 3: "Walk east along the corridor (4.5m)"
   - Step 4: "Walk east along the corridor (6.12m)"
   - Step 5: "You have arrived at your destination"
5. Clicking "View Floor" on step 2 → Map switches to Floor 2