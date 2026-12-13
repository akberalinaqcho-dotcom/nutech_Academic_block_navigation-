import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { findShortestPath, getNodeById } from '../algorithms/astar'
import { GRAPH_NODES } from '../data/nutechGraphData'
import { EXACT_FLOOR_PLANS, ALL_EXACT_ROOMS } from '../data/exactFloorPlans'

export function normalizeNode(nodeOrRoom) {
  if (!nodeOrRoom) return null
  if (nodeOrRoom.id && getNodeById(nodeOrRoom.id)) {
    return getNodeById(nodeOrRoom.id)
  }
  if (nodeOrRoom.name) {
    const found = GRAPH_NODES.find(n => n.name.toLowerCase() === nodeOrRoom.name.toLowerCase())
    if (found) return found
  }
  return nodeOrRoom
}

export const useMapStore = create(
  persist(
    (set, get) => ({
      selectedFloor: 1,
      setSelectedFloor: (floor) => set({ selectedFloor: floor }),
      setFloorForRouteStep: (floor) => set({ selectedFloor: floor }),
      navigationMode: 'indoor',
      setNavigationMode: (mode) => set({ navigationMode: mode }),
      indoorSidebarOpen: false,
      setIndoorSidebarOpen: (open) => set({ indoorSidebarOpen: open }),
      verticalMode: 'auto', // 'auto' | 'lift' | 'stairs'
      setVerticalMode: (mode) => {
        set({ verticalMode: mode, isWalking: false, walkDistanceM: 0 })
        get().calculateRoute()
      },
      combinedJourney: null, // { outdoorStartId, outdoorStartName, outdoorDistM, outdoorWalkingMin, indoorDestRoom }
      setCombinedJourney: (journey) => set({ combinedJourney: journey }),
      clearCombinedJourney: () => set({ combinedJourney: null }),
      enterIndoorFromOutdoor: (overrideRoom = null) => {
        const journey = get().combinedJourney
        const destRoom = overrideRoom || journey?.indoorDestRoom || get().selectedRoom
        const mainEntranceF2 = getNodeById('F2-01') || GRAPH_NODES.find(n => n.floor === 2 && n.type === 'Entrance') || getNodeById('F1-01')
        set({
          navigationMode: 'indoor',
          indoorToOutdoor: null,
          startLocation: mainEntranceF2,
          selectedRoom: destRoom || null,
          selectedFloor: 2,
          isWalking: false,
          walkDistanceM: 0,
        })
        if (mainEntranceF2 && destRoom) {
          get().startWalk()
        }
      },
      indoorToOutdoor: null, // { outdoorDestId, outdoorDestName, indoorDistM, autoStartOutdoor }
      setIndoorToOutdoor: (val) => set({ indoorToOutdoor: val }),
      clearIndoorToOutdoor: () => set({ indoorToOutdoor: null }),
      enterOutdoorFromIndoor: (outdoorDest, indoorDistM = 0) => {
        if (!outdoorDest) return
        set({
          navigationMode: 'outdoor',
          combinedJourney: null,
          isWalking: false,
          indoorToOutdoor: {
            outdoorDestId: outdoorDest.id,
            outdoorDestName: outdoorDest.name,
            indoorDistM,
            autoStartOutdoor: true,
          },
        })
      },

      // Starting point and Destination point
      startLocation: null,
      setStartLocation: (loc) => {
        const normalized = normalizeNode(loc)
        set({ startLocation: normalized, isWalking: false, walkDistanceM: 0 })
      },

      selectedRoom: null,
      setSelectedRoom: (room) => {
        const normalized = normalizeNode(room)
        set({ selectedRoom: normalized, isWalking: false, walkDistanceM: 0 })
      },

      swapLocations: () => {
        const { startLocation, selectedRoom } = get()
        if (!startLocation && !selectedRoom) return
        set({
          startLocation: selectedRoom,
          selectedRoom: startLocation,
          isWalking: false,
          walkDistanceM: 0
        })
      },

      // Shortest route state (A*)
      currentRoute: null,       // pathNodes
      routeSegments: [],        // segments with distances
      routeDistance: null,      // total metres
      routeInstructions: null,
      routeFloors: null,
      routeError: null,

      // Character animation state
      isWalking: false,
      walkDistanceM: 0,
      walkSpeed: 1, // 1x or 2x
      showAnnotations: true,
      setShowAnnotations: (val) => set({ showAnnotations: val }),

      calculateRoute: () => {
        const { startLocation, selectedRoom, verticalMode } = get()
        if (!startLocation || !selectedRoom) return null

        const result = findShortestPath(startLocation.id, selectedRoom.id, verticalMode)
        if (!result) {
          set({
            currentRoute: null,
            routeSegments: [],
            routeDistance: null,
            routeInstructions: null,
            routeFloors: null,
            routeError: `No path found between ${startLocation.name} and ${selectedRoom.name}.`,
            isWalking: false,
            walkDistanceM: 0
          })
          return null
        }

        set({
          currentRoute: result.pathNodes,
          routeSegments: result.segments,
          routeDistance: result.totalDistance,
          routeInstructions: result.instructions,
          routeFloors: result.floorsInRoute,
          routeError: null
        })
        return result
      },

      startWalk: () => {
        const { startLocation, selectedRoom, calculateRoute } = get()
        if (!startLocation || !selectedRoom) return
        const result = calculateRoute()
        if (!result || !result.pathNodes.length) return
        set({
          selectedFloor: result.pathNodes[0].floor,
          walkDistanceM: 0,
          isWalking: true
        })
      },

      pauseWalk: () => set({ isWalking: false }),
      resumeWalk: () => {
        const { currentRoute, walkDistanceM, routeDistance } = get()
        if (!currentRoute || currentRoute.length < 2) return
        if (routeDistance != null && walkDistanceM >= routeDistance) {
          set({ walkDistanceM: 0, selectedFloor: currentRoute[0].floor, isWalking: true })
        } else {
          set({ isWalking: true })
        }
      },
      stopWalk: () => set({ isWalking: false, walkDistanceM: 0 }),
      setWalkDistanceM: (val) => set({ walkDistanceM: val }),
      setWalkSpeed: (speed) => set({ walkSpeed: speed }),

      clearRoute: () => set({
        currentRoute: null,
        routeSegments: [],
        routeDistance: null,
        routeInstructions: null,
        routeFloors: null,
        routeError: null,
        isWalking: false,
        walkDistanceM: 0
      }),

      mapTransform: { x: 0, y: 0, scale: 1 },
      setMapTransform: (transform) =>
        set((state) => ({
          mapTransform: typeof transform === 'function' ? transform(state.mapTransform) : transform
        }))
    }),
    {
      name: 'nutech-map-distance-v3',
      partialize: (state) => ({
        selectedFloor: state.selectedFloor,
        startLocation: state.startLocation
      })
    }
  )
)

export { EXACT_FLOOR_PLANS, ALL_EXACT_ROOMS, GRAPH_NODES }
export default useMapStore
