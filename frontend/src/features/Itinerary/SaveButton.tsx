import { useState, useEffect } from "react";
import axios from "axios";
import {
  onAuthStateChanged,
  User,
  signInWithPopup,
  GoogleAuthProvider,
} from "firebase/auth";
import { auth } from "../../firebase/firebaseConfig";
import { toast } from "react-toastify";
import { DatedActivity, ActivitiesByDate } from "./ItineraryPanel";

export type TripData = {
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  tripId?: string; // Optional tripId for updates
};

interface SaveTripButtonProps {
  tripData: TripData;
  activitiesByDate?: ActivitiesByDate;
  currentDate?: string;
}

export default function SaveTripButton({ tripData, activitiesByDate = {} }: SaveTripButtonProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
    });
    return unsubscribe;
  }, []);

  // Collect all pins from the itinerary
  const getAllPins = (): DatedActivity[] => {
    if (!activitiesByDate) return [];
    
    const allPins: DatedActivity[] = [];
    
    // Collect pins from all dates
    Object.values(activitiesByDate).forEach(activities => {
      if (activities && Array.isArray(activities)) {
        allPins.push(...activities);
      }
    });
    
    return allPins;
  };

  const saveTrip = async () => {
    if (!user) {
      toast.info("Please sign in to save your trip.");
      return;
    }

    try {
      setIsSaving(true);
      const idToken = await user.getIdToken();
      
      // Get all pins from the itinerary
      const pins = getAllPins();
      
      // Make sure to include the user ID
      const response = await axios.post(
        "http://localhost:3001/savePins",
        {
          userId: user.uid,
          ...tripData,
          pins: pins // Include pins array in the request
        },
        {
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        }
      );
      
      toast.success("Trip saved successfully!");
      console.log("Trip saved:", response.data);
    } catch (error) {
      console.error("Error saving trip:", error);
      toast.error("Failed to save trip. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignInToSave = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      toast.success("Signed in with Google successfully!");
      // After sign-in, the user state will update automatically and the button will change
    } catch (error: any) {
      console.error("Google sign-in error:", error);
      if (error.code === "auth/popup-closed-by-user") {
        toast.info("Sign-in cancelled");
      } else {
        toast.error("Failed to sign in with Google. Please try again.");
      }
    }
  };

  if (!user) {
    return (
      <button
        onClick={handleSignInToSave}
        className="bg-blue-500 hover:bg-blue-600 text-white rounded px-4 py-2 cursor-pointer transition-colors"
      >
        Sign in with Google to Save
      </button>
    );
  }

  return (
    <button
      onClick={saveTrip}
      disabled={isSaving}
      className={`${isSaving ? 'bg-blue-300' : 'bg-blue-500'} text-white rounded px-4 py-2`}
    >
      {isSaving ? "Saving..." : "Save Trip"}
    </button>
  );
}
