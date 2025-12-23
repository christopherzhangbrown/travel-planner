import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";
import Header from "./components/Header/Header";
import DataViewer from "./components/DataViewer";
import { ClerkProvider } from "@clerk/clerk-react";
import { ToastContainer } from "react-toastify";
import Login from "./pages/Login";
import SavedTrips from "./features/SavedTrips/SavedTrips";
import { useState, useEffect } from "react";
import ConsentDialog, { ConsentPreferences } from "./components/ConsentDialog/ConsentDialog";
import { isConsentRequired, saveConsentPreferences } from "./utils/consentManager";

const clerkFrontendApi = import.meta.env.VITE_CLERK_FRONTEND_API;

function App() {
  const [selectedTripData, setSelectedTripData] = useState<any>(null);
  const [showConsentDialog, setShowConsentDialog] = useState(false);

  useEffect(() => {
    // Check if consent is required on initial load
    if (isConsentRequired()) {
      setShowConsentDialog(true);
    }
  }, []);

  const handleTripSelect = (tripData: any) => {
    setSelectedTripData(tripData);
  };

  const handleConsentAccept = (preferences: ConsentPreferences) => {
    saveConsentPreferences(preferences);
    setShowConsentDialog(false);
  };

  return (
    //TODO: only uncomment these after Sprint ...
    // <ClerkProvider publishableKey={clerkFrontendApi}>
    <>
      <Router>
        <div style={{ display: "flex", minHeight: "100vh" }}>
          <aside className="data-viewer-sidebar" style={{ width: 380, position: "relative", zIndex: 20, paddingTop: "80px" }}>
            <DataViewer />
          </aside>
          <div style={{ flex: 1 }}>
            <Header />
            <Routes>
              <Route path="/" element={<Home selectedTripData={selectedTripData} />} />
              <Route path="/login" element={<Login />} />
              <Route path="/saved-trips" element={<SavedTrips onTripSelect={handleTripSelect} />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            <ToastContainer position="top-center" autoClose={3000} />
          </div>
        </div>
      </Router>
      
      {showConsentDialog && (
        <ConsentDialog onAccept={handleConsentAccept} />
      )}
    </>
    // </ClerkProvider>
  );
}

export default App;
