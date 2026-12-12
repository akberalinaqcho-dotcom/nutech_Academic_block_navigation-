import { useState, useMemo } from 'react'
import campusGraph from '../algorithms/campusGraph'
import { useMapStore } from '../hooks/useMapStore'
import { CPP_SOURCE_CODE } from '../data/cppSource'

export default function CppToolsPanel({ onClose }) {
  const {
    graphVersion,
    toggleBlockEdge,
    setEdgeCrowdLevel,
    bfsResult,
    runBfs,
    clearBfs,
    dfsResult,
    runDfs,
    clearDfs,
    navHistory,
    clearNavHistory,
    addCustomLocation,
    addCustomEdge,
    resetGraphData,
    setSelectedFloor,
    setSelectedRoom
  } = useMapStore()

  const [activeTab, setActiveTab] = useState('crowd')
  const [edgeFilter, setEdgeFilter] = useState('')
  const [edgeTypeFilter, setEdgeTypeFilter] = useState('all') // all | vertical | blocked | crowded

  // BFS state
  const [bfsSource, setBfsSource] = useState('F2 Entrance')
  const [bfsHops, setBfsHops] = useState(2)

  // DFS state
  const [dfsSource, setDfsSource] = useState('F2 Entrance')

  // Add location/edge state
  const [newLocName, setNewLocName] = useState('')
  const [newLocFloor, setNewLocFloor] = useState(1)
  const [edgeFrom, setEdgeFrom] = useState('F1 Pt4')
  const [edgeTo, setEdgeTo] = useState('Room 101')
  const [edgeDist, setEdgeDist] = useState('5')
  const [actionMsg, setActionMsg] = useState('')

  // Copy feedback
  const [copied, setCopied] = useState(false)

  const allLocations = useMemo(() => {
    void graphVersion
    return Array.from(campusGraph.locations.values()).sort((a, b) =>
      a.floor !== b.floor ? a.floor - b.floor : a.name.localeCompare(b.name)
    )
  }, [graphVersion])

  const allEdges = useMemo(() => {
    void graphVersion
    return campusGraph.getAllEdges()
  }, [graphVersion])

  const filteredEdges = useMemo(() => {
    const q = edgeFilter.trim().toLowerCase()
    return allEdges.filter(e => {
      if (edgeTypeFilter === 'vertical' && !e.isVertical) return false
      if (edgeTypeFilter === 'blocked' && !e.isBlocked) return false
      if (edgeTypeFilter === 'crowded' && e.crowdLevel === 0) return false
      if (!q) return true
      return (
        e.from.name.toLowerCase().includes(q) ||
        e.to.name.toLowerCase().includes(q) ||
        String(e.from.floor).includes(q) ||
        String(e.to.floor).includes(q)
      )
    })
  }, [allEdges, edgeFilter, edgeTypeFilter])

  const handleCopyCpp = async () => {
    try {
      await navigator.clipboard.writeText(CPP_SOURCE_CODE)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setActionMsg('Copy failed — use Download .cpp instead.')
    }
  }

  const handleDownloadCpp = () => {
    const blob = new Blob([CPP_SOURCE_CODE], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'ccp.cpp'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleAddLocation = (e) => {
    e.preventDefault()
    if (!newLocName.trim()) return
    const id = addCustomLocation(newLocName.trim(), Number(newLocFloor), 764, 420)
    if (id > 0) {
      setActionMsg(`Added "${newLocName.trim()}" on Floor ${newLocFloor} (ID: ${id})`)
      setNewLocName('')
    }
  }

  const handleAddEdge = (e) => {
    e.preventDefault()
    const u = campusGraph.nameToId.get(edgeFrom)
    const v = campusGraph.nameToId.get(edgeTo)
    const d = parseFloat(edgeDist)
    if (!u || !v || isNaN(d) || d <= 0 || u === v) {
      setActionMsg('Invalid start, end, or distance.')
      return
    }
    const ok = addCustomEdge(u, v, d)
    setActionMsg(ok ? `Path ${edgeFrom} <-> ${edgeTo} (${d}m) saved.` : 'Failed to add path.')
  }

  const focusNodeOnMap = (node) => {
    setSelectedFloor(node.floor)
    setSelectedRoom({
      id: node.roomId || node.name,
      cppName: node.name,
      name: node.displayName || node.name,
      roomNumber: node.roomNumber || '',
      floor: node.floor,
      type: node.type,
      center: { x: node.x, y: node.y },
      door: { x: node.anchorX, y: node.anchorY }
    })
  }

  return (
    <div className="cpp-drawer-backdrop" onClick={onClose}>
      <div className="cpp-drawer" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="C++ CampusGraph Engine and Code">
        <div className="cpp-drawer-header">
          <div>
            <h2>C++ CampusGraph Engine & Code</h2>
            <p>Dijkstra · Crowd Levels (Auto-Block &ge; 8) · Maintenance Blocks · BFS · DFS · ccp.cpp</p>
          </div>
          <button className="cpp-close-btn" onClick={onClose} aria-label="Close panel">&times;</button>
        </div>

        <div className="cpp-tabs">
          <button className={activeTab === 'crowd' ? 'active' : ''} onClick={() => setActiveTab('crowd')}>
            Crowd & Blocks ({allEdges.filter(e => e.isBlocked).length})
          </button>
          <button className={activeTab === 'bfs' ? 'active' : ''} onClick={() => setActiveTab('bfs')}>
            BFS Nearby
          </button>
          <button className={activeTab === 'dfs' ? 'active' : ''} onClick={() => setActiveTab('dfs')}>
            DFS Connectivity
          </button>
          <button className={activeTab === 'history' ? 'active' : ''} onClick={() => setActiveTab('history')}>
            History & Edit
          </button>
          <button className={activeTab === 'code' ? 'active' : ''} onClick={() => setActiveTab('code')}>
            ccp.cpp Code
          </button>
        </div>

        <div className="cpp-drawer-body">
          {activeTab === 'crowd' && (
            <div className="cpp-section">
              <div className="cpp-toolbar">
                <input
                  type="search"
                  placeholder="Filter corridors, lifts, rooms..."
                  value={edgeFilter}
                  onChange={(e) => setEdgeFilter(e.target.value)}
                  className="cpp-input"
                />
                <div className="cpp-chip-row">
                  {[
                    ['all', 'All Paths'],
                    ['vertical', 'Lifts & Stairs'],
                    ['blocked', 'Blocked'],
                    ['crowded', 'Crowded']
                  ].map(([k, label]) => (
                    <button
                      key={k}
                      className={`cpp-chip ${edgeTypeFilter === k ? 'active' : ''}`}
                      onClick={() => setEdgeTypeFilter(k)}
                    >
                      {label}
                    </button>
                  ))}
                  <button className="cpp-chip danger" onClick={resetGraphData}>
                    Reset Graph
                  </button>
                </div>
              </div>

              <div className="cpp-edge-list">
                {filteredEdges.map(edge => {
                  const effective = campusGraph.calculateEffectiveCost(edge.distance, edge.crowdLevel)
                  return (
                    <div key={edge.key} className={`cpp-edge-card ${edge.isBlocked ? 'blocked' : ''}`}>
                      <div className="cpp-edge-top">
                        <div>
                          <div className="cpp-edge-title">
                            {edge.from.name} <span className="cpp-arrow">&harr;</span> {edge.to.name}
                          </div>
                          <div className="cpp-edge-meta">
                            Floor {edge.from.floor}{edge.from.floor !== edge.to.floor ? ` → ${edge.to.floor}` : ''} · Base {edge.distance}m · Effective {effective.toFixed(1)}m
                          </div>
                        </div>
                        <button
                          className={`cpp-block-btn ${edge.isBlocked ? 'unblock' : ''}`}
                          onClick={() => toggleBlockEdge(edge.u, edge.v, !edge.isBlocked)}
                        >
                          {edge.isBlocked ? 'Unblock' : 'Block'}
                        </button>
                      </div>

                      <div className="cpp-crowd-row">
                        <label>
                          Crowd: <strong>{edge.crowdLevel}/10</strong>
                          {edge.crowdLevel >= 8 && <span className="cpp-badge danger">AUTO-BLOCKED</span>}
                          {edge.isBlocked && edge.crowdLevel < 8 && <span className="cpp-badge danger">BLOCKED</span>}
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="10"
                          value={edge.crowdLevel}
                          onChange={(e) => setEdgeCrowdLevel(edge.u, edge.v, Number(e.target.value))}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {activeTab === 'bfs' && (
            <div className="cpp-section">
              <p className="cpp-hint">
                Runs <code>bfsExplore(src, maxHops)</code> from <code>ccp.cpp</code> and highlights reachable locations directly on the floor plan.
              </p>
              <div className="cpp-form-row">
                <select className="cpp-input" value={bfsSource} onChange={(e) => setBfsSource(e.target.value)}>
                  {allLocations.map(l => (
                    <option key={l.id} value={l.name}>Floor {l.floor} — {l.name}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  max="6"
                  value={bfsHops}
                  onChange={(e) => setBfsHops(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
                  className="cpp-input small"
                  aria-label="Max hops"
                />
                <button className="cpp-primary-btn" onClick={() => runBfs(bfsSource, bfsHops)}>
                  Explore (BFS)
                </button>
                {bfsResult && (
                  <button className="cpp-secondary-btn" onClick={clearBfs}>Clear</button>
                )}
              </div>

              {bfsResult && (
                <div className="cpp-result-box">
                  <div className="cpp-result-head">
                    Found <strong>{bfsResult.reachable.length}</strong> reachable locations within {bfsResult.maxHops} steps of <strong>{bfsResult.source.name}</strong>
                  </div>
                  <div className="cpp-result-list">
                    {bfsResult.reachable.map(node => (
                      <button key={node.id} className="cpp-result-item" onClick={() => focusNodeOnMap(node)}>
                        <span className="cpp-step-pill">Step {node.hop}</span>
                        <span>{node.name}</span>
                        <span className="cpp-muted">Floor {node.floor}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'dfs' && (
            <div className="cpp-section">
              <p className="cpp-hint">
                Runs <code>dfsCheckConnectivity(src)</code> from <code>ccp.cpp</code> to test whether any rooms are isolated by blocked lifts or corridors.
              </p>
              <div className="cpp-form-row">
                <select className="cpp-input" value={dfsSource} onChange={(e) => setDfsSource(e.target.value)}>
                  {allLocations.map(l => (
                    <option key={l.id} value={l.name}>Floor {l.floor} — {l.name}</option>
                  ))}
                </select>
                <button className="cpp-primary-btn" onClick={() => runDfs(dfsSource)}>
                  Check Connectivity (DFS)
                </button>
                {dfsResult && (
                  <button className="cpp-secondary-btn" onClick={clearDfs}>Clear</button>
                )}
              </div>

              {dfsResult && (
                <div className="cpp-result-box">
                  <div className="cpp-result-head">
                    Reachable from <strong>{dfsResult.source.name}</strong>:{' '}
                    <strong>{dfsResult.reachableCount} / {dfsResult.totalCount}</strong> locations
                    {dfsResult.reachableCount === dfsResult.totalCount
                      ? <span className="cpp-badge success">Fully Connected</span>
                      : <span className="cpp-badge danger">{dfsResult.unreachable.length} Unreachable</span>
                    }
                  </div>
                  {dfsResult.unreachable.length > 0 && (
                    <div className="cpp-result-list">
                      {dfsResult.unreachable.map(node => (
                        <button key={node.id} className="cpp-result-item" onClick={() => focusNodeOnMap(node)}>
                          <span className="cpp-badge danger">Blocked Off</span>
                          <span>{node.name}</span>
                          <span className="cpp-muted">Floor {node.floor}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'history' && (
            <div className="cpp-section">
              <div className="cpp-subsection">
                <div className="cpp-subhead">
                  <h3>Navigation History (Linked List)</h3>
                  {navHistory.length > 0 && (
                    <button className="cpp-secondary-btn" onClick={clearNavHistory}>Clear History</button>
                  )}
                </div>
                {navHistory.length === 0 ? (
                  <p className="cpp-hint">No routes calculated yet. Select a start and destination to record history.</p>
                ) : (
                  <div className="cpp-result-list">
                    {navHistory.map((h, i) => (
                      <div key={i} className="cpp-history-item">
                        <span className="cpp-step-pill">#{i + 1}</span>
                        <span><strong>{h.srcName}</strong> &rarr; <strong>{h.destName}</strong></span>
                        <span className="cpp-muted">{h.totalCost.toFixed(2)} m</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="cpp-subsection">
                <h3>Add Room / Location</h3>
                <form className="cpp-form-row" onSubmit={handleAddLocation}>
                  <input
                    type="text"
                    placeholder="Location name (e.g., Room 512)"
                    value={newLocName}
                    onChange={(e) => setNewLocName(e.target.value)}
                    className="cpp-input"
                  />
                  <select className="cpp-input small" value={newLocFloor} onChange={(e) => setNewLocFloor(e.target.value)}>
                    {[1, 2, 5, 6, 7, 8].map(f => <option key={f} value={f}>Floor {f}</option>)}
                  </select>
                  <button type="submit" className="cpp-primary-btn">Add Location</button>
                </form>
              </div>

              <div className="cpp-subsection">
                <h3>Add / Update Corridor Path</h3>
                <form className="cpp-form-row" onSubmit={handleAddEdge}>
                  <select className="cpp-input" value={edgeFrom} onChange={(e) => setEdgeFrom(e.target.value)}>
                    {allLocations.map(l => <option key={l.id} value={l.name}>{l.name} (F{l.floor})</option>)}
                  </select>
                  <select className="cpp-input" value={edgeTo} onChange={(e) => setEdgeTo(e.target.value)}>
                    {allLocations.map(l => <option key={l.id} value={l.name}>{l.name} (F{l.floor})</option>)}
                  </select>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={edgeDist}
                    onChange={(e) => setEdgeDist(e.target.value)}
                    className="cpp-input small"
                    placeholder="m"
                  />
                  <button type="submit" className="cpp-primary-btn">Save Path</button>
                </form>
                {actionMsg && <p className="cpp-status-msg">{actionMsg}</p>}
              </div>
            </div>
          )}

          {activeTab === 'code' && (
            <div className="cpp-section cpp-code-section">
              <div className="cpp-code-actions">
                <span className="cpp-hint" style={{ margin: 0 }}>
                  Complete C++ source code (<code>cpp/ccp.cpp</code>) — Dijkstra, Crowd Levels, Maintenance Blocking, BFS, DFS &amp; Linked List History.
                </span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button className="cpp-secondary-btn" onClick={handleCopyCpp}>
                    {copied ? 'Copied!' : 'Copy C++'}
                  </button>
                  <button className="cpp-primary-btn" onClick={handleDownloadCpp}>
                    Download ccp.cpp
                  </button>
                </div>
              </div>
              <pre className="cpp-code-viewer"><code>{CPP_SOURCE_CODE}</code></pre>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
