import { useEffect, useState } from "react";
import axios from "axios";
import FilterPanel from "../features/Filters/FilterPanel";
import ItineraryPanel, {
  DatedActivity,
  ActivitiesByDate,
} from "../features/Itinerary/ItineraryPanel";
import MapView from "../features/Map/MapView";
import SearchDashboard from "../features/Search/SearchDashboard";
import { Location } from "../components/LocationPicker/LocationPicker";
import "./Planner.css";
import AllPinsDrawer, { UserPin } from "../features/Map/AllPinsDrawer";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "../firebase/firebaseConfig";
import { toast } from "react-toastify";

interface PlannerProps {
  arrivalDate: Date;
  departureDate: Date;
  location: Location;
  initialActivities?: ActivitiesByDate;
  tripId?: string;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "2-digit",
    day: "2-digit",
  });
}

export const Planner: React.FC<PlannerProps> = ({
  arrivalDate,
  departureDate,
  location,
  initialActivities = {},
  tripId,
}) => {
  const [activitiesByDate, setActivitiesByDate] = useState<ActivitiesByDate>(
    initialActivities
  );
  const [currentDate, setCurrentDate] = useState<string>(
    formatDate(arrivalDate)
  );
  const [highlightMode, setHighlightMode] = useState<
    "none" | "weather" | "redlining"
  >("none");
  const [showItinerary, setShowItinerary] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [allPins, setAllPins] = useState<UserPin[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [focusPin, setFocusPin] = useState<{ lat: number; lng: number } | null>(null);
  const [currentTripId, setCurrentTripId] = useState<string | undefined>(tripId);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => setUser(firebaseUser));
    return unsub;
  }, []);
  const [routeData, setRouteData] = useState<any>(null);

  const handleRemoveActivity = (date: string, id: string) => {
    console.log("remove");
    setActivitiesByDate((prev) => {
      const updated = [...(prev[date] || [])].filter((a) => a.id !== id);
      return { ...prev, [date]: updated };
    });
  };

  const handleReorderActivities = (
    date: string,
    reordered: DatedActivity[]
  ) => {
    setActivitiesByDate((prev) => ({ ...prev, [date]: reordered }));
  };

  const handleSetActivities = (newActivity: DatedActivity) => {
    setActivitiesByDate((prev) => {
      const current = prev[newActivity.date] || [];

      const alreadyExists = current.some((a) => a.id === newActivity.id);
      if (alreadyExists) return prev;

      return {
        ...prev,
        [newActivity.date]: [...current, newActivity],
      };
    });
  };

  // Build a pins array from activities with optional optimistic addition of one activity
  const buildPins = (extra?: DatedActivity): DatedActivity[] => {
    const mapCopy: ActivitiesByDate = { ...activitiesByDate };
    if (extra) {
      const list = mapCopy[extra.date] ? [...mapCopy[extra.date]] : [];
      if (!list.find((a) => a.id === extra.id)) {
        list.push(extra);
      }
      mapCopy[extra.date] = list;
    }
    const flattened: DatedActivity[] = [];
    Object.values(mapCopy).forEach((arr) => {
      if (Array.isArray(arr)) flattened.push(...arr);
    });
    // Dedupe by id just in case
    const seen = new Set<string>();
    return flattened.filter((p) => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
  };

  // Save or update trip immediately when called
  const saveTripImmediate = async (pins: DatedActivity[]) => {
    if (!user) return; // only save if signed in
    try {
      const idToken = await user.getIdToken();
      const payload: any = {
        userId: user.uid,
        title: "My Trip",
        destination: location.name,
        startDate: arrivalDate.toISOString(),
        endDate: departureDate.toISOString(),
        pins,
      };
      if (currentTripId) payload.tripId = currentTripId;
      const res = await axios.post("http://localhost:3001/savePins", payload, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const newId = (res.data as any)?.tripId as string | undefined;
      if (newId && !currentTripId) {
        setCurrentTripId(newId);
      }
    } catch (e) {
      console.error("Auto-save trip failed", e);
    }
  };

  const fetchAllPins = async () => {
    if (!user) return;
    try {
      const idToken = await user.getIdToken();
      const res = await axios.get(`http://localhost:3001/pins?userId=${user.uid}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
  const pins = (((res.data as any)?.pins) || []) as any[];
      // Normalize to UserPin/DatedActivity shape
      const normalized: UserPin[] = pins.map((p) => ({
        id: p.id,
        name: p.name ?? "Custom Pin",
        duration: 0,
        lat: p.lat,
        lng: p.lng,
        description: p.description ?? undefined,
        // Global pins should not carry a date in the All Pins folder
        date: "",
        tripId: p.tripId ?? null,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      }));
      setAllPins(normalized);
    } catch (e) {
      console.error("Failed to fetch user pins", e);
    }
  };

  const deleteUserPin = async (pinId: string) => {
    if (!user) return;
    try {
      const idToken = await user.getIdToken();
      await axios.delete(`http://localhost:3001/pins/${pinId}?userId=${user.uid}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      setAllPins((prev) => prev.filter((p) => p.id !== pinId));
    } catch (e) {
      console.error("Failed to delete user pin", e);
    }
  };

  const renameUserPin = async (pinId: string, name: string) => {
    if (!user) return;
    try {
      const idToken = await user.getIdToken();
      await axios.patch(
        `http://localhost:3001/pins/${pinId}`,
        { userId: user.uid, updates: { name } },
        { headers: { Authorization: `Bearer ${idToken}` } }
      );
      setAllPins((prev) => prev.map((p) => (p.id === pinId ? { ...p, name } : p)));
    } catch (e) {
      console.error("Failed to rename user pin", e);
    }
  };

  const saveUserPin = async (pin: DatedActivity) => {
    if (!user) return;
    try {
      const idToken = await user.getIdToken();
      const res = await axios.post(
        "http://localhost:3001/pins",
        {
          userId: user.uid,
          pin: {
            id: pin.id,
            name: pin.name,
            lat: pin.lat,
            lng: pin.lng,
            description: pin.description,
            // Do not persist a date for global pins
            // date intentionally omitted
          },
        },
        { headers: { Authorization: `Bearer ${idToken}` } }
      );
      if (res.status === 200) {
        toast.success("Pin saved");
      }
    } catch (e) {
      console.error("Failed to save user pin", e);
      toast.error("Failed to save pin");
    }
  };

  const handleAddPin = (lat: number, lng: number) => {
    const newPin: DatedActivity = {
      id: `pin-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: "Custom Pin",
      duration: 0,
      lat,
      lng,
      description: "Manually dropped pin",
      date: currentDate,
    };
    handleSetActivities(newPin);
    // Save to user-wide pins if logged in
    saveUserPin(newPin);
  };

  const handleBestRoute = async () => {
    console.log("handleBestRoute called");
    console.log("currentMarkers:", activitiesByDate[currentDate]);

    const currentMarkers = activitiesByDate[currentDate] || [];
    if (currentMarkers.length >= 2) {
      const points = currentMarkers.map((m) => ({ lat: m.lat, lng: m.lng }));
      try {
        const response = await axios.post("http://localhost:3001/find-path", {
          points,
        });
        const data = response.data as { path?: { lat: number; lng: number }[] };
        
        if (response.status === 200 && data.path && data.path.length > 0) {
          // Convert path to GeoJSON LineString format
          const coordinates = data.path.map((p: any) => [p.lng, p.lat]);
          setRouteData({ type: "LineString", coordinates });
          console.log("✅ Route displayed with", data.path.length, "points");
        } else {
          // No route found - clear any existing route
          setRouteData(null);
          alert("No mock route available for these points. Mock routes only work for specific predefined locations.");
          console.log("⚠️ No route returned from backend");
        }
      } catch (err) {
        setRouteData(null); // Clear route on error
        alert("Error fetching route");
        console.error(err);
      }
    } else {
      alert("Please add at least two pins to find a route.");
    }
  };
  const allActivities = Object.values(activitiesByDate).flat();

  return (
    <section id="planner" className="planner-container">
      {/* Floating button to open All Pins drawer */}
      <button
        className="mobile-toggle-btn"
        style={{ right: "auto", left: "1rem", bottom: "2rem" }}
        onClick={async () => {
          setDrawerOpen(true);
          await fetchAllPins();
        }}
        aria-label="Show all pins"
      >
        All Pins
      </button>
      <button
        className="mobile-toggle-btn"
        onClick={() => setShowItinerary(!showItinerary)}
      >
        {showItinerary ? "Show Map" : "Show Itinerary"}
      </button>

      <div
        className={`itinerary-wrapper ${
          showItinerary ? "mobile-visible" : "mobile-hidden"
        }`}
      >
        <ItineraryPanel
          arrivalDate={arrivalDate}
          departureDate={departureDate}
          activitiesByDate={activitiesByDate}
          onRemoveActivity={handleRemoveActivity}
          onReorderActivities={handleReorderActivities}
          onDateChange={setCurrentDate}
          currentDate={currentDate}
          highlightMode={highlightMode}
          onHighlightModeChange={setHighlightMode}
          destination={location.name}
          tripId={currentTripId}
          onBestRoute={handleBestRoute}
        />
      </div>

      <div
        className={`planner-map ${
          !showItinerary ? "mobile-visible" : "mobile-hidden"
        }`}
      >
        <div className="map-search-bar">
          <SearchDashboard
            activities={allActivities}
            setActivities={(items) =>
              items.forEach((item) => handleSetActivities(item))
            }
            date={currentDate}
          />
        </div>
        {/* Always-visible map overlay actions (desktop + mobile) */}
        <div className="overlay-buttons">
          <button
            className="all-pins-btn"
            onClick={async () => {
              setDrawerOpen(true);
              await fetchAllPins();
            }}
            title="Show all saved pins"
            aria-label="Show all saved pins"
          >
            📁 All Pins
          </button>
        </div>
        <MapView
          markers={activitiesByDate[currentDate] || []}
          lat={location.lat}
          lng={location.lng}
          highlightMode={highlightMode}
          onAddPin={handleAddPin}
          focusPin={focusPin ?? undefined}
          routeData={routeData}
        />
      </div>

      <AllPinsDrawer
        open={drawerOpen}
        pins={allPins}
        onClose={() => setDrawerOpen(false)}
        onFocusPin={(pin) => {
          // Always attach to the currently selected date
          const targetDate = currentDate;

          // Add to itinerary for that date (skip if already present for that date)
          const activity: DatedActivity = {
            id: pin.id!,
            name: pin.name || "Custom Pin",
            duration: 0,
            lat: pin.lat,
            lng: pin.lng,
            description: pin.description,
            date: targetDate,
          };
          handleSetActivities(activity);

          // Persist to the current trip immediately so it appears in Saved Trips
          const pins = buildPins(activity);
          saveTripImmediate(pins);

          // Switch the visible date to ensure the marker shows on the map, then fly to it
          setCurrentDate(targetDate);
          setFocusPin({ lat: pin.lat, lng: pin.lng });

          // Close the drawer for a cleaner UX
          setDrawerOpen(false);

          // Optional feedback
          toast.success(`Added pin to ${targetDate} itinerary`);
        }}
        onRenamePin={renameUserPin}
        onDeletePin={deleteUserPin}
      />
    </section>
  );
};
