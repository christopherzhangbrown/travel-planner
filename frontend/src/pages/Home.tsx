import axios from "axios";
import { useEffect, useRef, useState } from "react";
import DatePicker from "../components/DatePicker/DatePicker";
import LocationPicker from "../components/LocationPicker/LocationPicker";
import { Location } from "../components/LocationPicker/LocationPicker";
import "./Home.css";
import { Planner } from "./Planner";
import { DatedActivity } from "../features/Itinerary/ItineraryPanel";

interface HomeProps {
  selectedTripData?: any; // The selected trip data from SavedTrips
}

export default function Home({ selectedTripData }: HomeProps) {
  const [arrivalDate, setArrivalDate] = useState<Date | null>(null);
  const [departureDate, setDepartureDate] = useState<Date | null>(null);
  const [location, setLocation] = useState<Location | null>(null);
  const [showPlanner, setShowPlanner] = useState(false);
  const [savedActivities, setSavedActivities] = useState<{[date: string]: DatedActivity[]}>({});
  const plannerRef = useRef<HTMLDivElement | null>(null);
  
  // Effect to handle the selected trip data when loading a saved trip
  useEffect(() => {
    if (selectedTripData) {
      // Parse dates from the trip data
      const startDate = new Date(selectedTripData.startDate);
      const endDate = new Date(selectedTripData.endDate);
      
      setArrivalDate(startDate);
      setDepartureDate(endDate);
      
      // If the trip has a destination with coordinates, set the location
      if (selectedTripData.destination) {
        // This is simplified; you might need to adapt based on your actual data structure
        setLocation({
          name: selectedTripData.destination,
          lat: selectedTripData.pins?.[0]?.lat || 0,
          lng: selectedTripData.pins?.[0]?.lng || 0
        });
      }
      
      // Set the pins from the trip data
      if (selectedTripData.pins && Array.isArray(selectedTripData.pins)) {
        const activitiesByDate: {[date: string]: DatedActivity[]} = {};
        
        selectedTripData.pins.forEach((pin: any) => {
          if (pin.date) {
            if (!activitiesByDate[pin.date]) {
              activitiesByDate[pin.date] = [];
            }
            activitiesByDate[pin.date].push(pin);
          }
        });
        
        setSavedActivities(activitiesByDate);
      }
      
      // Show the planner section
      setShowPlanner(true);
      
      // Scroll to the planner section
      setTimeout(() => {
        plannerRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    }
  }, [selectedTripData]);

  const handleExploreClick = () => {
    if (location && arrivalDate && departureDate) {
      //call the csv api for activities and also the weather api
      setShowPlanner(true);
      setTimeout(() => {
        plannerRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    } else {
      alert("Please complete all fields first.");
    }
  };

  const handleCSVLoad = async () => {
    const res = await axios.post("http://localhost:3001/upload-csv");

    if (res.status) {
      console.log("Invalid location data format", res.status);
    }
  };

  return (
    <main className="home-container">
      <section className="hero-section">
        <div className="hero-content">
          <h1>Let’s Discover the World Together</h1>
          <p>
            Find the best trips and experiences, tailored to your perfect days.
          </p>

          <div className="search-card">
            <div className="input-wrapper">
              <label>Destination</label>
              <LocationPicker
                value={location}
                onChange={(value) => {
                  setLocation(value);
                  handleCSVLoad();
                }}
              />
            </div>
            <div className="input-wrapper">
              <DatePicker
                label="Arrival"
                selectedDate={arrivalDate}
                onChange={setArrivalDate}
              />
            </div>
            <div className="input-wrapper">
              <DatePicker
                label="Departure"
                selectedDate={departureDate}
                onChange={setDepartureDate}
              />
            </div>
            <button className="explore-btn" onClick={handleExploreClick}>
              Explore
            </button>
          </div>
        </div>

        <div className="canvas-wrapper">
          <div className="overlay" />
          {/* Maybe 3d model goes here if i have time - Roberto*/}
        </div>
      </section>

{showPlanner && arrivalDate && departureDate && location && (
        <section ref={plannerRef} style={{ minHeight: "100vh" }}>
          <Planner
            arrivalDate={arrivalDate}
            departureDate={departureDate}
            location={location}
            initialActivities={savedActivities}
            tripId={selectedTripData?.tripId}
          />
        </section>
      )}
    </main>
  );
}
