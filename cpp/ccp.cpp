#include <iostream>
#include <unordered_map>
#include <list>
#include <vector>
#include <queue>
#include <string>

using namespace std;

// ==========================================
// STEP 2: LOCATION RECORD & ROUTE CLASSES
// ==========================================
class Location {
public:
    int id;
    string name;
    int floor;
    double lat;
    double lng;

    Location(int id = 0, string name = "", int floor = 1, double lat = 33.6462, double lng = 72.9925)
        : id(id), name(name), floor(floor), lat(lat), lng(lng) {}
};

class Route {
public:
    int neighbor;
    double distance;
    int crowdLevel;
    bool isBlocked;

    Route(int n, double d) : neighbor(n), distance(d), crowdLevel(0), isBlocked(false) {}
};


struct HistoryNode {
    string srcName;
    string destName;
    double totalCost;
    HistoryNode* next;

    HistoryNode(string s, string d, double c)
        : srcName(s), destName(d), totalCost(c), next(nullptr) {}
};


class CampusGraph {
private:
    int nextLocationId;
    HistoryNode* historyHead;

    int detectFloor(const string& name) {
        if (name.rfind("F1", 0) == 0 || name.find("101") != string::npos ||
            name.find("102") != string::npos || name.find("108") != string::npos ||
            name.find("110") != string::npos || name == "Innovative Skill") return 1;
        if (name.rfind("F2", 0) == 0 || name.find("20") != string::npos ||
            name == "Cafe" || name == "Stationery") return 2;
        if (name.rfind("F5", 0) == 0 || name.find("50") != string::npos ||
            name.find("51") != string::npos || name == "Conference Room" ||
            name == "NUTECH Media Studio") return 5;
        if (name.rfind("F6", 0) == 0 || name.find("60") != string::npos ||
            name.find("61") != string::npos) return 6;
        if (name.rfind("F7", 0) == 0 || name.find("70") != string::npos ||
            name == "Staff Office") return 7;
        return 8;
    }

    void saveHistory(const string& src, const string& dest, double cost) {
        HistoryNode* node = new HistoryNode(src, dest, cost);
        node->next = historyHead;
        historyHead = node;
    }

    void dfsHelper(int u, unordered_map<int, bool>& visited, int& count) {
        visited[u] = true;
        count++;
        for (auto& route : adj[u]) {
            if (!route.isBlocked && !visited[route.neighbor]) {
                dfsHelper(route.neighbor, visited, count);
            }
        }
    }

public:
    unordered_map<int, list<Route>> adj;
    unordered_map<int, Location> locations;
    unordered_map<string, int> nameToId;

    CampusGraph() : nextLocationId(1), historyHead(nullptr) {}

    int addLocation(const string& name, bool silent = false) {
        if (name.empty()) {
            if (!silent) cout << "Error: Location name cannot be empty!\n";
            return -1;
        }
        if (nameToId.find(name) != nameToId.end()) {
            if (!silent) cout << "Error: Location '" << name << "' already exists with ID: " << nameToId[name] << endl;
            return nameToId[name];
        }

        int id = nextLocationId++;
        int floor = detectFloor(name);
        double lat = 33.6462 + (floor * 0.00001) + (id * 0.000003);
        double lng = 72.9925 + (id * 0.000004);

        locations[id] = Location(id, name, floor, lat, lng);
        nameToId[name] = id;

        if (!silent) cout << "Location '" << name << "' (Floor " << floor << ") added with ID: " << id << endl;
        return id;
    }

    void addEdge(int u, int v, double w, bool oneWay = false, bool silent = false) {
        if (locations.find(u) == locations.end() || locations.find(v) == locations.end()) {
            if (!silent) cout << "Error: One or both Location IDs do not exist!\n";
            return;
        }
        if (u == v || w <= 0) {
            if (!silent) cout << "Error: Invalid self-loop or non-positive distance!\n";
            return;
        }

        for (auto& route : adj[u]) {
            if (route.neighbor == v) {
                route.distance = w;
                if (!oneWay) {
                    for (auto& rev : adj[v]) {
                        if (rev.neighbor == u) {
                            rev.distance = w;
                            break;
                        }
                    }
                }
                if (!silent) cout << "Updated distance between " << locations[u].name << " and " << locations[v].name << " to " << w << "m\n";
                return;
            }
        }

        adj[u].push_back(Route(v, w));
        if (!oneWay) {
            adj[v].push_back(Route(u, w));
        }
        if (!silent) {
            cout << "Path added: " << locations[u].name << " <-> " << locations[v].name
                 << " (" << w << "m)" << endl;
        }
    }

    void addPathByName(const string& uName, const string& vName, double w) {
        int u = addLocation(uName, true);
        int v = addLocation(vName, true);
        addEdge(u, v, w, false, true);
    }

    void blockRoute(int u, int v) {
        if (locations.find(u) == locations.end() || locations.find(v) == locations.end()) {
            cout << "Error: One or both locations do not exist!\n";
            return;
        }
        bool found = false;
        for (auto& route : adj[u]) {
            if (route.neighbor == v) {
                route.isBlocked = true;
                found = true;
                break;
            }
        }
        for (auto& route : adj[v]) {
            if (route.neighbor == u) {
                route.isBlocked = true;
                break;
            }
        }
        if (found) {
            cout << "Path between " << locations[u].name << " and " << locations[v].name << " has been BLOCKED!\n";
        } else {
            cout << "Error: No direct path exists between these locations!\n";
        }
    }

    void unblockRoute(int u, int v) {
        if (locations.find(u) == locations.end() || locations.find(v) == locations.end()) {
            cout << "Error: One or both locations do not exist!\n";
            return;
        }
        bool found = false;
        for (auto& route : adj[u]) {
            if (route.neighbor == v) {
                route.isBlocked = false;
                found = true;
                break;
            }
        }
        for (auto& route : adj[v]) {
            if (route.neighbor == u) {
                route.isBlocked = false;
                break;
            }
        }
        if (found) {
            cout << "Path between " << locations[u].name << " and " << locations[v].name << " has been UNBLOCKED!\n";
        } else {
            cout << "Error: No direct path exists between these locations!\n";
        }
    }

    void setCrowdLevel(int u, int v, int level) {
        if (locations.find(u) == locations.end() || locations.find(v) == locations.end()) {
            cout << "Error: One or both locations do not exist!\n";
            return;
        }
        if (level < 0 || level > 10) {
            cout << "Error: Crowd level must be between 0 and 10!\n";
            return;
        }

        bool found = false;
        for (auto& route : adj[u]) {
            if (route.neighbor == v) {
                route.crowdLevel = level;
                if (level >= 8) route.isBlocked = true;
                found = true;
                break;
            }
        }
        for (auto& route : adj[v]) {
            if (route.neighbor == u) {
                route.crowdLevel = level;
                if (level >= 8) route.isBlocked = true;
                break;
            }
        }

        if (!found) {
            cout << "Error: No direct path exists between these locations!\n";
        } else if (level >= 8) {
            cout << "Crowd level set to " << level << ". Path AUTO-BLOCKED due to heavy congestion!\n";
        } else {
            cout << "Crowd level set to " << level << " between " << locations[u].name << " and " << locations[v].name << ".\n";
        }
    }

    double calculateEffectiveCost(double distance, int crowdLevel) {
        return distance + (distance * crowdLevel / 10.0);
    }

    // ==========================================
    // YOUR EXACT DIJKSTRA IMPLEMENTATION
    // ==========================================
    double dijkstraWithGoal(const string& srcName, const string& goalName) {
        if (nameToId.find(srcName) == nameToId.end() || nameToId.find(goalName) == nameToId.end()) {
            cout << "Error: Start or Goal room does not exist!\n";
            return -1.0;
        }

        int src = nameToId[srcName];
        int goal = nameToId[goalName];

        unordered_map<int, double> dist;
        unordered_map<int, int> parent;
        priority_queue<pair<double, int>, vector<pair<double, int>>, greater<pair<double, int>>> pq;

        dist[src] = 0.0;
        pq.push({0.0, src});

        while (!pq.empty()) {
            double d = pq.top().first;
            int u = pq.top().second;
            pq.pop();

            if (d > dist[u]) continue;

            if (u == goal) {
                vector<int> path;
                for (int curr = goal; ; curr = parent[curr]) {
                    path.push_back(curr);
                    if (curr == src) break;
                }

                cout << "Route: ";
                for (int i = (int)path.size() - 1; i >= 0; --i) {
                    const Location& loc = locations[path[i]];
                    cout << loc.name << " [ID:" << loc.id << "]" << (i > 0 ? " -> " : "\n");
                }

                saveHistory(srcName, goalName, dist[goal]);
                return dist[goal];
            }

            for (const auto& edge : adj[u]) {
                if (edge.isBlocked) continue;
                double weight = calculateEffectiveCost(edge.distance, edge.crowdLevel);

                if (dist.find(edge.neighbor) == dist.end() || d + weight < dist[edge.neighbor]) {
                    dist[edge.neighbor] = d + weight;
                    parent[edge.neighbor] = u;
                    pq.push({dist[edge.neighbor], edge.neighbor});
                }
            }
        }

        cout << "No available route between " << srcName << " and " << goalName << "!\n";
        return -1.0;
    }

    void bfsExplore(int src, int maxHops) {
        if (locations.find(src) == locations.end()) {
            cout << "Error: Location ID does not exist!\n";
            return;
        }

        unordered_map<int, int> hops;
        queue<int> q;
        hops[src] = 0;
        q.push(src);

        cout << "\n=== BFS Reachable Locations (within " << maxHops << " steps of " << locations[src].name << ") ===\n";
        while (!q.empty()) {
            int u = q.front();
            q.pop();
            cout << "[Step " << hops[u] << "] " << locations[u].name << " (Floor " << locations[u].floor << ", ID: " << u << ")\n";

            if (hops[u] == maxHops) continue;
            for (auto& route : adj[u]) {
                if (!route.isBlocked && hops.find(route.neighbor) == hops.end()) {
                    hops[route.neighbor] = hops[u] + 1;
                    q.push(route.neighbor);
                }
            }
        }
    }

    void dfsCheckConnectivity(int src) {
        if (locations.find(src) == locations.end()) {
            cout << "Error: Location ID does not exist!\n";
            return;
        }
        unordered_map<int, bool> visited;
        int count = 0;
        dfsHelper(src, visited, count);
        cout << "\n=== DFS Pathway Connectivity ===\n";
        cout << "Reachable locations from " << locations[src].name << ": " << count << " / " << locations.size() << endl;
    }

    void displayHistory() {
        cout << "\n=== Navigation History (Linked List) ===\n";
        if (!historyHead) {
            cout << "No navigation history recorded yet.\n";
            return;
        }
        HistoryNode* curr = historyHead;
        int idx = 1;
        while (curr) {
            cout << idx++ << ". " << curr->srcName << " -> " << curr->destName
                 << " (" << curr->totalCost << " m)\n";
            curr = curr->next;
        }
    }

    void displayLocations() {
        if (locations.empty()) {
            cout << "No locations in the graph.\n";
            return;
        }
        cout << "\n=== NUTECH Campus Locations ===\n";
        for (int id = 1; id < nextLocationId; id++) {
            if (locations.find(id) != locations.end()) {
                cout << "ID: " << id << "\t| Floor " << locations[id].floor << "\t| " << locations[id].name << endl;
            }
        }
    }

    void displayGraph() {
        if (locations.empty()) {
            cout << "Graph is empty.\n";
            return;
        }
        cout << "\n=== Campus Adjacency List ===\n";
        for (int id = 1; id < nextLocationId; id++) {
            if (locations.find(id) == locations.end()) continue;
            cout << locations[id].name << " (ID:" << id << ") -> ";
            for (auto& r : adj[id]) {
                cout << locations[r.neighbor].name << "[" << r.distance << "m";
                if (r.crowdLevel > 0) cout << ", Crowd:" << r.crowdLevel;
                if (r.isBlocked) cout << ", BLOCKED";
                cout << "] ";
            }
            cout << endl;
        }
    }

    void loadNutechData() {
        clearGraph(true);

        // FIRST FLOOR
        addPathByName("F1 Right Stairs", "F1 Pt1", 1.0);
        addPathByName("F1 Right Lift", "F1 Pt1", 1.0);
        addPathByName("F1 Pt1", "F1 Pt2", 2.0);
        addPathByName("F1 Pt2", "F1 Rest Room", 1.0);
        addPathByName("F1 Pt2", "F1 Pt3", 3.0);
        addPathByName("F1 Pt3", "Room 102", 1.0);
        addPathByName("F1 Pt3", "Room 108", 1.0);
        addPathByName("F1 Pt3", "F1 Pt4", 4.0);
        addPathByName("F1 Pt4", "Room 101", 1.0);
        addPathByName("F1 Pt4", "Room 110", 1.0);
        addPathByName("F1 Pt4", "F1 Pt5", 5.0);
        addPathByName("F1 Pt5", "F1 Left Stairs", 1.0);
        addPathByName("F1 Pt5", "F1 Left Lift", 1.0);
        addPathByName("F1 Pt5", "F1 Pt6", 6.0);
        addPathByName("F1 Pt6", "Innovative Skill", 1.0);

        // SECOND FLOOR
        addPathByName("F2 Entrance", "F2 Main Junction", 5.6);
        addPathByName("F2 Main Junction", "F2 Left Stairs", 1.0);
        addPathByName("F2 Main Junction", "F2 Left Lift", 1.0);
        addPathByName("F2 Main Junction", "Cafe", 2.0);
        addPathByName("F2 Main Junction", "Stationery", 4.0);
        addPathByName("F2 Main Junction", "F2 Node A", 4.5);
        addPathByName("F2 Node A", "Room 201", 1.0);
        addPathByName("F2 Node A", "Room 203", 1.0);
        addPathByName("Room 201", "Room 203", 2.0);
        addPathByName("F2 Node A", "F2 Node B", 6.12);
        addPathByName("F2 Node B", "Room 202", 1.0);
        addPathByName("F2 Node B", "Room 204", 1.0);
        addPathByName("Room 202", "Room 204", 2.0);
        addPathByName("F2 Node B", "F2 East Junction", 6.5);
        addPathByName("F2 East Junction", "F2 Right Stairs", 1.0);
        addPathByName("F2 East Junction", "F2 Right Lift", 1.0);
        addPathByName("F2 East Junction", "F2 Rest Room", 5.7);

        // FIFTH FLOOR
        addPathByName("F5 Right Stairs", "F5 Pt1", 1.0);
        addPathByName("F5 Right Lift", "F5 Pt1", 1.0);
        addPathByName("F5 Pt1", "F5 Pt2", 2.0);
        addPathByName("F5 Pt2", "F5 Rest Room", 1.0);
        addPathByName("F5 Pt2", "F5 Pt3", 3.0);
        addPathByName("F5 Pt3", "Room 502-B", 1.0);
        addPathByName("F5 Pt3", "Room 504", 1.0);
        addPathByName("F5 Pt3", "F5 Pt4", 4.0);
        addPathByName("F5 Pt4", "Room 501", 1.0);
        addPathByName("F5 Pt4", "Room 502", 1.0);
        addPathByName("F5 Pt4", "Room 503", 1.0);
        addPathByName("F5 Pt4", "F5 Pt5", 5.0);
        addPathByName("F5 Pt5", "F5 Left Stairs", 1.0);
        addPathByName("F5 Pt5", "F5 Left Lift", 1.0);
        addPathByName("F5 Pt5", "515 Lab", 1.0);
        addPathByName("F5 Pt5", "F5 Pt6", 6.0);
        addPathByName("F5 Pt6", "F5 Faculty Rest Room", 1.0);
        addPathByName("F5 Pt6", "Room 505", 1.0);
        addPathByName("F5 Pt6", "Room 514", 1.0);
        addPathByName("F5 Pt5", "F5 Pt7", 7.0);
        addPathByName("F5 Pt7", "Room 507", 1.0);
        addPathByName("F5 Pt7", "F5 Pt8", 8.0);
        addPathByName("F5 Pt8", "Room 508", 1.0);
        addPathByName("F5 Pt8", "Conference Room", 1.0);
        addPathByName("F5 Pt8", "F5 Pt9", 9.0);
        addPathByName("F5 Pt9", "NUTECH Media Studio", 1.0);

        // SIXTH FLOOR
        addPathByName("F6 Right Stairs", "F6 Pt2", 2.0);
        addPathByName("F6 Right Lift", "F6 Pt2", 2.0);
        addPathByName("F6 Pt1", "F6 Rest Room", 1.0);
        addPathByName("F6 Pt1", "F6 Pt2", 2.0);
        addPathByName("F6 Pt2", "Room 606", 1.0);
        addPathByName("F6 Pt2", "F6 Pt3", 3.0);
        addPathByName("F6 Pt3", "Room 604", 1.0);
        addPathByName("F6 Pt3", "Room 607", 1.0);
        addPathByName("F6 Pt3", "F6 Pt4", 4.0);
        addPathByName("F6 Pt4", "Room 603", 1.0);
        addPathByName("F6 Pt4", "Room 608", 1.0);
        addPathByName("F6 Pt4", "F6 Pt5", 5.0);
        addPathByName("F6 Pt5", "Room 602", 1.0);
        addPathByName("F6 Pt5", "F6 Pt6", 6.0);
        addPathByName("F6 Pt6", "Room 610", 1.0);
        addPathByName("F6 Pt6", "F6 Pt7", 7.0);
        addPathByName("F6 Pt7", "Room 615", 1.0);
        addPathByName("F6 Pt7", "F6 Library", 1.0);
        addPathByName("F6 Pt7", "F6 Left Stairs", 1.0);
        addPathByName("F6 Pt7", "F6 Left Lift", 1.0);
        addPathByName("F6 Pt7", "F6 Pt8", 8.0);
        addPathByName("F6 Pt8", "Room 612", 1.0);

        // SEVENTH FLOOR
        addPathByName("F7 Right Stairs", "F7 Pt1", 1.0);
        addPathByName("F7 Right Lift", "F7 Pt1", 1.0);
        addPathByName("F7 Pt1", "F7 Pt2", 2.0);
        addPathByName("F7 Pt2", "F7 Rest Room", 1.0);
        addPathByName("F7 Pt2", "F7 Pt3", 3.0);
        addPathByName("F7 Pt3", "Room 702-B", 1.0);
        addPathByName("F7 Pt3", "Staff Office", 1.0);
        addPathByName("F7 Pt3", "F7 Pt4", 4.0);
        addPathByName("F7 Pt4", "Room 702-A", 1.0);
        addPathByName("F7 Pt4", "Room 704", 1.0);
        addPathByName("F7 Pt4", "F7 Pt5", 5.0);
        addPathByName("F7 Pt5", "Room 701-B", 1.0);
        addPathByName("F7 Pt5", "F7 Pt6", 6.0);
        addPathByName("F7 Pt6", "F7 Left Stairs", 1.0);
        addPathByName("F7 Pt6", "F7 Left Lift", 1.0);
        addPathByName("F7 Pt6", "F7 Pt7", 7.0);
        addPathByName("F7 Pt7", "F7 Library", 1.0);

        // EIGHTH FLOOR
        addPathByName("F8 Right Stairs", "F8 Pt1", 1.0);
        addPathByName("F8 Right Lift", "F8 Pt1", 1.0);
        addPathByName("F8 Pt1", "F8 Pt2", 2.0);
        addPathByName("F8 Pt2", "F8 Rest Room", 1.0);
        addPathByName("F8 Pt2", "F8 Pt3", 3.0);
        addPathByName("F8 Pt3", "Room 802-B", 1.0);
        addPathByName("F8 Pt3", "F8 Pt4", 4.0);
        addPathByName("F8 Pt4", "Room 801-B", 1.0);
        addPathByName("F8 Pt4", "Room 804", 1.0);
        addPathByName("F8 Pt4", "F8 Pt5", 5.0);
        addPathByName("F8 Pt5", "Room 801-A", 1.0);
        addPathByName("F8 Pt5", "F8 Pt6", 6.0);
        addPathByName("F8 Pt6", "Room 808", 1.0);
        addPathByName("F8 Pt6", "F8 Pt7", 7.0);
        addPathByName("F8 Pt7", "Room 809", 1.0);
        addPathByName("F8 Pt7", "F8 Left Stairs", 1.0);
        addPathByName("F8 Pt7", "F8 Left Lift", 1.0);
        addPathByName("F8 Pt7", "F8 Pt8", 8.0);
        addPathByName("F8 Pt8", "109 Lab", 1.0);
        addPathByName("F8 Pt8", "F8 Pt9", 9.0);
        addPathByName("F8 Pt9", "NRC Lab", 1.0);
        addPathByName("F8 Pt9", "Physics Lab", 1.0);

        double liftWeight = 3.0;
        double stairWeight = 8.0;

        addPathByName("F1 Left Lift", "F2 Left Lift", liftWeight * 1);
        addPathByName("F2 Left Lift", "F5 Left Lift", liftWeight * 3);
        addPathByName("F5 Left Lift", "F6 Left Lift", liftWeight * 1);
        addPathByName("F6 Left Lift", "F7 Left Lift", liftWeight * 1);
        addPathByName("F7 Left Lift", "F8 Left Lift", liftWeight * 1);

        addPathByName("F1 Left Stairs", "F2 Left Stairs", stairWeight * 1);
        addPathByName("F2 Left Stairs", "F5 Left Stairs", stairWeight * 3);
        addPathByName("F5 Left Stairs", "F6 Left Stairs", stairWeight * 1);
        addPathByName("F6 Left Stairs", "F7 Left Stairs", stairWeight * 1);
        addPathByName("F7 Left Stairs", "F8 Left Stairs", stairWeight * 1);

        addPathByName("F1 Right Lift", "F2 Right Lift", liftWeight * 1);
        addPathByName("F2 Right Lift", "F5 Right Lift", liftWeight * 3);
        addPathByName("F5 Right Lift", "F6 Right Lift", liftWeight * 1);
        addPathByName("F6 Right Lift", "F7 Right Lift", liftWeight * 1);
        addPathByName("F7 Right Lift", "F8 Right Lift", liftWeight * 1);

        addPathByName("F1 Right Stairs", "F2 Right Stairs", stairWeight * 1);
        addPathByName("F2 Right Stairs", "F5 Right Stairs", stairWeight * 3);
        addPathByName("F5 Right Stairs", "F6 Right Stairs", stairWeight * 1);
        addPathByName("F6 Right Stairs", "F7 Right Stairs", stairWeight * 1);
        addPathByName("F7 Right Stairs", "F8 Right Stairs", stairWeight * 1);

        cout << "\nNUTECH Campus Graph loaded (" << locations.size() << " locations across Floors 1, 2, 5, 6, 7, 8)!\n";
    }

    void clearGraph(bool silent = false) {
        locations.clear();
        nameToId.clear();
        adj.clear();
        nextLocationId = 1;
        while (historyHead) {
            HistoryNode* temp = historyHead;
            historyHead = historyHead->next;
            delete temp;
        }
        if (!silent) cout << "Campus graph cleared successfully!\n";
    }
};

// ==========================================
// HELPER: RESOLVE INPUT BY ID OR ROOM NAME
// ==========================================
int resolveLocationInput(CampusGraph& g, const string& prompt) {
    cout << prompt;
    string input;
    getline(cin, input);

    size_t start = input.find_first_not_of(" \t\n\r");
    size_t end = input.find_last_not_of(" \t\n\r");
    if (start == string::npos) return -1;
    input = input.substr(start, end - start + 1);

    bool isNum = true;
    for (char c : input) {
        if (!isdigit(c)) { isNum = false; break; }
    }
    if (isNum) {
        int id = stoi(input);
        if (g.locations.find(id) != g.locations.end()) return id;
    }

    if (g.nameToId.find(input) != g.nameToId.end()) {
        return g.nameToId[input];
    }

    cout << "Error: '" << input << "' not found! Use Option 3 to view valid IDs and Names.\n";
    return -1;
}

void displayMenu() {
    cout << "\n================================================\n";
    cout << "   NUTECH CAMPUS NAVIGATOR - DIJKSTRA + BFS/DFS\n";
    cout << "================================================\n";
    cout << "1.  Add a Room / Location\n";
    cout << "2.  Add a Corridor / Lift Path\n";
    cout << "3.  Display All Campus Locations (IDs & Names)\n";
    cout << "4.  Display Campus Graph Structure\n";
    cout << "5.  Find Shortest Route (Dijkstra)\n";
    cout << "6.  Block a Path / Lift (Maintenance)\n";
    cout << "7.  Unblock a Path / Lift\n";
    cout << "8.  Set Crowd Level on Path (0-10)\n";
    cout << "9.  Explore Nearby Rooms (BFS)\n";
    cout << "10. Check Pathway Connectivity (DFS)\n";
    cout << "11. View Navigation History (Linked List)\n";
    cout << "12. Reload NUTECH Campus Data\n";
    cout << "13. Exit\n";
    cout << "================================================\n";
    cout << "Enter your choice: ";
}

int main() {
    CampusGraph g;
    g.loadNutechData();

    int choice;
    do {
        displayMenu();
        if (!(cin >> choice)) {
            cin.clear();
            cin.ignore(10000, '\n');
            cout << "Invalid input! Please enter a number between 1 and 13.\n";
            continue;
        }
        cin.ignore();

        switch (choice) {
            case 1: {
                string name;
                cout << "Enter Room / Location Name: ";
                getline(cin, name);
                g.addLocation(name);
                break;
            }
            case 2: {
                int u = resolveLocationInput(g, "Enter Start Room Name or ID: ");
                if (u == -1) break;
                int v = resolveLocationInput(g, "Enter End Room Name or ID: ");
                if (v == -1) break;
                double w;
                cout << "Enter Distance (meters): ";
                if (!(cin >> w)) { cin.clear(); cin.ignore(10000, '\n'); break; }
                g.addEdge(u, v, w);
                break;
            }
            case 3:
                g.displayLocations();
                break;
            case 4:
                g.displayGraph();
                break;
            case 5: {
                int srcId = resolveLocationInput(g, "Enter Start Room Name or ID (e.g., F2 Entrance): ");
                if (srcId == -1) break;
                int destId = resolveLocationInput(g, "Enter Destination Room Name or ID (e.g., Physics Lab): ");
                if (destId == -1) break;

                double shortest = g.dijkstraWithGoal(g.locations[srcId].name, g.locations[destId].name);
                if (shortest >= 0) {
                    cout << "Total Distance / Cost: " << shortest << " m\n";
                }
                break;
            }
            case 6: {
                int u = resolveLocationInput(g, "Enter First Room Name or ID: ");
                if (u == -1) break;
                int v = resolveLocationInput(g, "Enter Second Room Name or ID: ");
                if (v == -1) break;
                g.blockRoute(u, v);
                break;
            }
            case 7: {
                int u = resolveLocationInput(g, "Enter First Room Name or ID: ");
                if (u == -1) break;
                int v = resolveLocationInput(g, "Enter Second Room Name or ID: ");
                if (v == -1) break;
                g.unblockRoute(u, v);
                break;
            }
            case 8: {
                int u = resolveLocationInput(g, "Enter First Room Name or ID: ");
                if (u == -1) break;
                int v = resolveLocationInput(g, "Enter Second Room Name or ID: ");
                if (v == -1) break;
                int crowd;
                cout << "Enter Crowd Level (0-10): ";
                if (!(cin >> crowd)) { cin.clear(); cin.ignore(10000, '\n'); break; }
                g.setCrowdLevel(u, v, crowd);
                break;
            }
            case 9: {
                int src = resolveLocationInput(g, "Enter Start Room Name or ID: ");
                if (src == -1) break;
                int hops;
                cout << "Enter max steps/hops (e.g., 2): ";
                if (!(cin >> hops)) { cin.clear(); cin.ignore(10000, '\n'); break; }
                g.bfsExplore(src, hops);
                break;
            }
            case 10: {
                int src = resolveLocationInput(g, "Enter Start Room Name or ID: ");
                if (src == -1) break;
                g.dfsCheckConnectivity(src);
                break;
            }
            case 11:
                g.displayHistory();
                break;
            case 12:
                g.loadNutechData();
                break;
            case 13:
                cout << "Exiting NUTECH Campus Navigator. Goodbye!\n";
                break;
            default:
                cout << "Invalid choice! Please select 1-13.\n";
        }
    } while (choice != 13);

    return 0;
}
