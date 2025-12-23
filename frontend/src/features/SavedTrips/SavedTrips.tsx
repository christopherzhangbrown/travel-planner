import { useState, useEffect } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "../../firebase/firebaseConfig";
import axios from "axios";
import "./SavedTrips.css";
import { useNavigate } from "react-router-dom";

type Trip = {
  tripId: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  updatedAt: string | null;
};

interface SavedTripsProps {
  onTripSelect?: (tripData: any) => void;
}

export default function SavedTrips({ onTripSelect }: SavedTripsProps) {
  const [user, setUser] = useState<User | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        fetchUserTrips(firebaseUser);
      } else {
        setTrips([]);
      }
    });
    return unsubscribe;
  }, []);

  const fetchUserTrips = async (currentUser: User) => {
    try {
      setIsLoading(true);
      setError(null);
      
      const idToken = await currentUser.getIdToken();
      const response = await axios.get(`http://localhost:3001/trips?userId=${currentUser.uid}`, {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });

      const data = response.data as { trips: Trip[] };
      const fetchedTrips = data.trips || [];
      console.log("Fetched trips:", fetchedTrips);

      setTrips(fetchedTrips);
    } catch (error) {
      console.error("Failed to fetch trips:", error);
      setError("Failed to load your saved trips. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleTripClick = async (tripId: string) => {
    if (!user) return;
    
    try {
      setIsLoading(true);
      const idToken = await user.getIdToken();
      
      const response = await axios.get(`http://localhost:3001/trips/${tripId}?userId=${user.uid}`, {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      
      // Pass the trip data (including pins) to the parent component
      if (onTripSelect) {
        onTripSelect(response.data);
      }
      
      // Navigate to home page with the selected trip
      navigate("/");
    } catch (error) {
      console.error("Failed to fetch trip details:", error);
      setError("Failed to load trip details. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteTrip = async (tripId: string, event: React.MouseEvent) => {
    // Prevent the trip click event from firing
    event.stopPropagation();
    
    if (!user) return;
    
    // Confirm deletion
    if (!window.confirm("Are you sure you want to delete this trip? This action cannot be undone.")) {
      return;
    }
    
    try {
      setIsLoading(true);
      setError(null);
      const idToken = await user.getIdToken();
      
      await axios.delete(`http://localhost:3001/trips/${tripId}?userId=${user.uid}`, {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      
      // Remove the trip from the local state
      setTrips(prevTrips => prevTrips.filter(trip => trip.tripId !== tripId));
      
      console.log(`Trip ${tripId} deleted successfully`);
    } catch (error) {
      console.error("Failed to delete trip:", error);
      setError("Failed to delete trip. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      // Check if date is valid
      if (isNaN(date.getTime())) {
        return dateString;
      }
      // Use a more detailed date format
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        year: 'numeric' 
      });
    } catch (e) {
      return dateString;
    }
  };

  const formatUpdatedDate = (dateString: string | null) => {
    if (!dateString) return '';
    
    try {
      const date = new Date(dateString);
      // Check if date is valid
      if (isNaN(date.getTime())) {
        return '';
      }
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return '';
    }
  };

  if (!user) {
    return (
      <div className="saved-trips-container">
        <div className="saved-trips-header">
          <h2>My Saved Trips</h2>
          <p className="trips-subtitle">Please sign in to view your saved trips.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="saved-trips-container">
      <div className="saved-trips-header">
        <h2>My Saved Trips</h2>
        <p className="trips-subtitle">
          {trips.length > 0 
            ? `You have ${trips.length} saved ${trips.length === 1 ? 'trip' : 'trips'}`
            : 'Start planning your adventures!'}
        </p>
      </div>
      
      {isLoading && <p className="loading">Loading your trips...</p>}
      
      {error && <p className="error">{error}</p>}
      
      {!isLoading && !error && trips.length === 0 && (
        <p className="no-trips">You don't have any saved trips yet.</p>
      )}
      
      {trips.length > 0 && (
        <ul className="trip-list">
          {trips.map((trip) => {
            console.log("Rendering trip:", trip);
            return (
              <li key={trip.tripId} className="trip-item" onClick={() => handleTripClick(trip.tripId)}>
                <div className="trip-info">
                  <h3>{trip.title || "Untitled Trip"}</h3>
                  {trip.destination ? (
                    <p className="destination">
                      <strong>Destination:</strong> {trip.destination}
                    </p>
                  ) : (
                    <p className="destination">
                      <strong>Destination:</strong> <em>No destination specified</em>
                    </p>
                  )}
                  <p className="trip-dates">
                    <strong>Trip dates:</strong> {formatDate(trip.startDate)} - {formatDate(trip.endDate)}
                  </p>
                </div>
                <div className="trip-meta">
                  <span className="updated-at">
                    {trip.updatedAt && formatUpdatedDate(trip.updatedAt)
                      ? `Last updated: ${formatUpdatedDate(trip.updatedAt)}` 
                      : ""}
                  </span>
                  <button
                    className="delete-button"
                    onClick={(e) => handleDeleteTrip(trip.tripId, e)}
                    disabled={isLoading}
                    title="Delete trip"
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}