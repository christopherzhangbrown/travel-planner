import { Express, Request, Response } from "express";
import { firestore } from "./firebasesetup.js";
import { FieldValue } from "firebase-admin/firestore";

// Firestore collection names
const TRIPS_COLLECTION = "trips";
const PINS_COLLECTION = "pins"; // stores user-wide pins across trips

export function registerSaveTripHandler(app: Express) {
  // ------------------------------
  // User-wide Pins Endpoints
  // ------------------------------

  // Create or update a user pin
  // Body: { userId: string, pin: { id?: string, name?: string, lat: number, lng: number, description?: string, date?: string, tripId?: string } }
  app.post("/pins", async (req: Request, res: Response) => {
    const requestId = Date.now().toString();
    try {
      const { userId, pin } = req.body as {
        userId?: string;
        pin?: {
          id?: string;
          name?: string;
          lat: number;
          lng: number;
          description?: string;
          date?: string;
          tripId?: string;
        };
      };

      if (!userId || !pin || typeof pin.lat !== "number" || typeof pin.lng !== "number") {
        return res.status(400).json({ error: "Missing required fields (userId, pin.lat, pin.lng)", requestId });
      }

      // If client provides an id, use it for idempotency; otherwise create a new doc
      let docRef;
      if (pin.id) {
        docRef = firestore.collection(PINS_COLLECTION).doc(pin.id);
        // Merge to preserve createdAt on updates
        await docRef.set(
          {
            userId,
            name: pin.name ?? "Custom Pin",
            lat: pin.lat,
            lng: pin.lng,
            description: pin.description ?? null,
            date: pin.date ?? null,
            tripId: pin.tripId ?? null,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      } else {
        docRef = firestore.collection(PINS_COLLECTION).doc();
        await docRef.set({
          userId,
          name: pin.name ?? "Custom Pin",
          lat: pin.lat,
          lng: pin.lng,
          description: pin.description ?? null,
          date: pin.date ?? null,
          tripId: pin.tripId ?? null,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      const saved = await docRef.get();
      console.log(`[Pins] Saved pin ${docRef.id} for user ${userId}`);
      return res.status(200).json({
        success: true,
        id: docRef.id,
        pin: { id: docRef.id, ...saved.data() },
        requestId,
      });
    } catch (error) {
      console.error(`Failed to save pin (${requestId}):`, error);
      return res.status(500).json({ error: "Server error while saving pin.", requestId });
    }
  });

  // Get all pins for a user
  // Query: ?userId=...
  app.get("/pins", async (req: Request, res: Response) => {
    const requestId = Date.now().toString();
    try {
      const userId = req.query.userId as string;
      if (!userId) {
        return res.status(400).json({ error: "User ID is required", requestId });
      }

      // Avoid Firestore composite index requirement by sorting in memory
      // NOTE: If you prefer server-side ordering, create a composite index for
      // where(userId ==) + orderBy(updatedAt desc) and restore the orderBy call.
      const snapshot = await firestore
        .collection(PINS_COLLECTION)
        .where("userId", "==", userId)
        .get();

      const pins = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as any));
      // Sort by updatedAt desc, fallback to createdAt, then 0
      pins.sort((a: any, b: any) => {
        const toMillis = (ts: any) =>
          ts?.toMillis?.() ?? (typeof ts?._seconds === "number" ? ts._seconds * 1000 : 0);
        const aTime = toMillis(a?.updatedAt) || toMillis(a?.createdAt) || 0;
        const bTime = toMillis(b?.updatedAt) || toMillis(b?.createdAt) || 0;
        return bTime - aTime;
      });

      return res.status(200).json({ pins, requestId });
    } catch (error) {
      console.error(`Failed to fetch pins (${requestId}):`, error);
      return res.status(500).json({ error: "Server error while fetching pins.", requestId });
    }
  });

  // Update a pin (rename or other fields)
  // Body: { userId: string, updates: Partial<{ name: string; description: string; lat: number; lng: number; date: string; tripId: string | null }> }
  app.patch("/pins/:id", async (req: Request, res: Response) => {
    const requestId = Date.now().toString();
    try {
      const { id } = req.params as { id: string };
      const { userId, updates } = req.body as {
        userId?: string;
        updates?: Partial<{ name: string; description: string; lat: number; lng: number; date: string; tripId: string | null }>;
      };

      if (!id || !userId || !updates) {
        return res.status(400).json({ error: "Missing required fields (id, userId, updates)", requestId });
      }

      const ref = firestore.collection(PINS_COLLECTION).doc(id);
      const doc = await ref.get();
      if (!doc.exists) {
        return res.status(404).json({ error: "Pin not found", requestId });
      }
      const data = doc.data();
      if (data?.userId !== userId) {
        return res.status(403).json({ error: "You don't own this pin", requestId });
      }

      await ref.update({ ...updates, updatedAt: FieldValue.serverTimestamp() });
      const updated = await ref.get();
      return res.status(200).json({ success: true, pin: { id, ...updated.data() }, requestId });
    } catch (error) {
      console.error(`Failed to update pin (${requestId}):`, error);
      return res.status(500).json({ error: "Server error while updating pin.", requestId });
    }
  });

  // Delete a pin
  // Query: ?userId=...
  app.delete("/pins/:id", async (req: Request, res: Response) => {
    const requestId = Date.now().toString();
    try {
      const { id } = req.params as { id: string };
      const userId = req.query.userId as string;
      if (!id || !userId) {
        return res.status(400).json({ error: "Missing required fields (id, userId)", requestId });
      }

      const ref = firestore.collection(PINS_COLLECTION).doc(id);
      const doc = await ref.get();
      if (!doc.exists) {
        return res.status(404).json({ error: "Pin not found", requestId });
      }
      const data = doc.data();
      if (data?.userId !== userId) {
        return res.status(403).json({ error: "You don't own this pin", requestId });
      }

      await ref.delete();
      return res.status(200).json({ success: true, id, requestId });
    } catch (error) {
      console.error(`Failed to delete pin (${requestId}):`, error);
      return res.status(500).json({ error: "Server error while deleting pin.", requestId });
    }
  });
  // For debugging - returns all trips from Firestore
  app.get("/debug/trips", async (_req: Request, res: Response) => {
    try {
      const tripsSnapshot = await firestore.collection(TRIPS_COLLECTION).get();
      const allTrips = tripsSnapshot.docs.map(doc => ({
        tripId: doc.id,
        ...doc.data(),
      }));
      return res.json({ trips: allTrips });
    } catch (error) {
      console.error("Error fetching all trips:", error);
      return res.status(500).json({ error: "Failed to fetch trips" });
    }
  });

  // Save a trip with pins
  app.post("/savePins", async (req: Request, res: Response) => {
    try {
      const requestId = Date.now().toString();
      const { userId, title, destination, startDate, endDate, pins } = req.body;
      
      if (!userId || !title || !destination) {
        return res.status(400).json({ 
          error: "Missing required fields", 
          requestId 
        });
      }
      
      let tripId = req.body.tripId;
      
      if (tripId) {
        // Update existing trip
        const tripRef = firestore.collection(TRIPS_COLLECTION).doc(tripId);
        const tripDoc = await tripRef.get();
        
        if (!tripDoc.exists) {
          return res.status(404).json({
            error: "Trip not found",
            requestId
          });
        }
        
        const tripData = tripDoc.data();
        
        if (tripData?.userId !== userId) {
          return res.status(403).json({
            error: "You don't own this trip",
            requestId
          });
        }
        
        await tripRef.update({
          title,
          destination,
          startDate,
          endDate,
          pins: pins || [],
          updatedAt: FieldValue.serverTimestamp()
        });
      } else {
        // Create new trip
        const tripRef = firestore.collection(TRIPS_COLLECTION).doc();
        tripId = tripRef.id;
        
        await tripRef.set({
          userId,
          title,
          destination,
          startDate,
          endDate,
          pins: pins || [],
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        });
      }
      
      console.log(`Trip saved to Firestore with ID: ${tripId}`);
      
      res.status(200).json({
        success: true,
        message: "Trip saved successfully.",
        tripId,
        requestId
      });
    } catch (error) {
      const requestId = Date.now().toString();
      console.error(`Failed to save trip (${requestId}):`, error);
      res.status(500).json({ 
        error: "Server error while saving trip.", 
        requestId 
      });
    }
  });

  // Get a specific trip by ID
  app.get("/trips/:tripId", async (req: Request, res: Response) => {
    try {
      const requestId = Date.now().toString();
      const { tripId } = req.params;
      const userId = req.query.userId as string;
      
      if (!tripId) {
        return res.status(400).json({
          error: "Trip ID is required",
          requestId
        });
      }
      
      const tripRef = firestore.collection(TRIPS_COLLECTION).doc(tripId);
      const tripDoc = await tripRef.get();
      
      if (!tripDoc.exists) {
        return res.status(404).json({
          error: "Trip not found",
          requestId
        });
      }
      
      const tripData = tripDoc.data();
      
      if (tripData?.userId !== userId) {
        return res.status(403).json({
          error: "You don't own this trip",
          requestId
        });
      }
      
      res.status(200).json({
        tripId,
        ...tripData,
        requestId
      });
    } catch (error) {
      const requestId = Date.now().toString();
      console.error(`Failed to fetch trip (${requestId}):`, error);
      res.status(500).json({ 
        error: "Server error while fetching trip.", 
        requestId 
      });
    }
  });

  // Get all trips for the authenticated user
  app.get("/trips", async (req: Request, res: Response) => {
    try {
      const requestId = Date.now().toString();
      const userId = req.query.userId as string;
      
      if (!userId) {
        return res.status(400).json({
          error: "User ID is required",
          requestId
        });
      }
      
      // Query Firestore for trips belonging to this user
      const tripsSnapshot = await firestore
        .collection(TRIPS_COLLECTION)
        .where("userId", "==", userId)
        .get();
      
      const userTrips = tripsSnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          tripId: doc.id,
          title: data.title,
          destination: data.destination,
          startDate: data.startDate,
          endDate: data.endDate,
          updatedAt: data.updatedAt,
          createdAt: data.createdAt
        };
      });
      
      console.log(`Returning ${userTrips.length} trips for user ${userId}`);
      console.log("Trips data:", userTrips);
      
      res.status(200).json({
        trips: userTrips,
        requestId
      });
    } catch (error) {
      const requestId = Date.now().toString();
      console.error(`Failed to list trips (${requestId}):`, error);
      res.status(500).json({ 
        error: "Server error while listing trips.", 
        requestId 
      });
    }
  });

  // Delete a trip by ID
  app.delete("/trips/:tripId", async (req: Request, res: Response) => {
    try {
      const requestId = Date.now().toString();
      const { tripId } = req.params;
      const userId = req.query.userId as string;
      
      if (!tripId) {
        return res.status(400).json({
          error: "Trip ID is required",
          requestId
        });
      }
      
      if (!userId) {
        return res.status(400).json({
          error: "User ID is required",
          requestId
        });
      }
      
      const tripRef = firestore.collection(TRIPS_COLLECTION).doc(tripId);
      const tripDoc = await tripRef.get();
      
      if (!tripDoc.exists) {
        return res.status(404).json({
          error: "Trip not found",
          requestId
        });
      }
      
      const tripData = tripDoc.data();
      
      if (tripData?.userId !== userId) {
        return res.status(403).json({
          error: "You don't own this trip",
          requestId
        });
      }
      
      await tripRef.delete();
      console.log(`Trip ${tripId} deleted from Firestore by user ${userId}`);
      
      res.status(200).json({
        success: true,
        message: "Trip deleted successfully",
        requestId
      });
    } catch (error) {
      const requestId = Date.now().toString();
      console.error(`Failed to delete trip (${requestId}):`, error);
      res.status(500).json({ 
        error: "Server error while deleting trip.", 
        requestId 
      });
    }
  });

  console.log("Trip handler registered with Firestore integration");

  // Minimal debug endpoint to help verify Firebase project and collection sizes
  app.get("/debug/firebase", async (_req: Request, res: Response) => {
    try {
      const projectId = process.env.FIREBASE_PROJECT_ID || "unknown";
      const pinsSnap = await firestore.collection(PINS_COLLECTION).limit(1).get();
      const tripsSnap = await firestore.collection(TRIPS_COLLECTION).limit(1).get();
      res.json({
        projectId,
        collections: {
          pinsHasDocs: !pinsSnap.empty,
          tripsHasDocs: !tripsSnap.empty,
        },
      });
    } catch (e) {
      res.status(500).json({ error: "Failed to read Firebase status" });
    }
  });
}
