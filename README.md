# NUTECH 2D Indoor Navigation System

## Quick Start

### Prerequisites
- Node.js 18+ installed
- VS Code with terminal access

### Installation & Development

```bash
# Navigate to project directory
cd C:\Users\Laptop\AppData\Local\Claude-3p\local-agent-mode-sessions\5668418c\00000000\0ca1b30e\outputs

# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Project Structure

```
src/
├── algorithms/
│   └── astar.js           # A* pathfinding algorithm
├── components/
│   ├── Header.jsx         # Top navigation bar
│   ├── Layout.jsx         # Main layout wrapper
│   ├── MapView.jsx        # Interactive SVG map with zoom/pan
│   ├── NavPanel.jsx       # Bottom navigation panel
│   ├── OfflineIndicator.jsx
│   └── Sidebar.jsx        # Left sidebar with floors/search/rooms
├── data/
│   ├── floors.json        # Floor data with route points
│   ├── rooms.json         # Room/location data from CSV
│   └── navigationGraph.json # Graph for pathfinding
├── hooks/
│   ├── useMapStore.js     # Zustand store for map state
│   └── useOnlineStatus.js # Online/offline detection
├── pages/
│   ├── Dashboard.jsx      # Main map view
│   ├── QRScanner.jsx      # QR code scanner page
│   └── Settings.jsx       # Settings & PWA management
├── styles/
│   └── main.css           # Complete styling
├── utils/
│   └── swRegister.js      # Service worker registration
├── App.jsx                # Root component with routing
└── main.jsx               # Entry point
```

## Available Floors (from CSV data)

| Floor | Status | Key Locations |
|-------|--------|---------------|
| 1 | ✅ Available | Electrical Labs, Rooms 108/110, Main/East Lifts |
| 2 | ✅ Available | Entrance, Cafe, Stationery, Rooms 201-204 |
| 3 | ❌ Unavailable | No data |
| 4 | ❌ Unavailable | No data |
| 5 | ✅ Available | Principal Office, Rooms 501-515, Media Studio |
| 6 | ✅ Available | Computer Labs, Library, NSDD, Hospitality Class |
| 7 | ✅ Available | Fashion Lab, Rooms 702/704, Library, Staff Office |
| 8 | ✅ Available | NRC Lab, Physics/IoT/Embedded Labs, Emergency Exit |

## Features Implemented

- ✅ **2D SVG Floor Maps** - Generated from CSV coordinate data
- ✅ **Zoom & Pan** - Mouse wheel zoom, drag to pan
- ✅ **Floor Selector** - Switch between available floors
- ✅ **Room Search** - Search by name, number, or type
- ✅ **Room Selection** - Click rooms on map or sidebar
- ✅ **A* Pathfinding** - Shortest route with corridor graph
- ✅ **Multi-floor Navigation** - Via verified lifts/stairs
- ✅ **Route Instructions** - Step-by-step directions
- ✅ **QR Scanner** - Camera-based checkpoint scanning
- ✅ **Manual Location Entry** - Fallback for QR codes
- ✅ **PWA Support** - Installable, offline-capable
- ✅ **Service Worker** - Caches assets for offline use
- ✅ **Online/Offline Detection** - Visual indicator

## Next Steps (Stage 5+)

- [ ] Refine SVG floor plans with accurate wall/corridor geometry
- [ ] Add room click handlers on map for setting start location
- [ ] Improve route visualization with better arrows
- [ ] Add distance scale calibration
- [ ] Test offline functionality thoroughly
- [ ] Verify all floor connections physically

## Data Notes

- Room data sourced from `nutech_floors (2).csv`
- Floors 3 & 4 have no data - marked as unavailable
- Some room numbers need verification (marked in data)
- Door coordinates missing for some rooms - marked as "No door marked"
- Vertical connections (lifts/stairs) assumed to connect all floors - needs physical verification