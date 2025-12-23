import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./Header.css";
import { onAuthStateChanged, signOut, User, signInWithPopup, GoogleAuthProvider } from "firebase/auth";
import { auth } from "../../firebase/firebaseConfig";
import PrivacySettings from "../PrivacySettings/PrivacySettings";

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showPrivacySettings, setShowPrivacySettings] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
    });
    return unsubscribe;
  }, []);

  const handlePlannerClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!user) {
      e.preventDefault();
      toast.info("You must log in to view your previous trips.");
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      toast.success("Signed out successfully!");
      navigate("/");
    } catch (error) {
      console.error("Error signing out:", error);
      toast.error("Failed to sign out.");
    }
  };

  const handleGoogleSignIn = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      toast.success("Signed in with Google!");
    } catch (error: any) {
      console.error("Google sign-in error:", error);
      if (error.code !== "auth/popup-closed-by-user") {
        toast.error("Failed to sign in with Google.");
      }
    }
  };

  return (
    <header className="header">
      <div className="branding">Name of Product</div>

      <button 
        className="mobile-menu-toggle" 
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label="Toggle menu"
      >
        ☰
      </button>

      <div className={`nav-container ${menuOpen ? "mobile-open" : ""}`}>
        <div className="nav">
          <Link
            to="/"
            className={`nav-link ${location.pathname === "/" ? "active" : ""}`}
            onClick={() => setMenuOpen(false)}
          >
            Predetermined Trips
          </Link>
          <Link
            to="/saved-trips"
            onClick={(e) => {
              handlePlannerClick(e);
              setMenuOpen(false);
            }}
            className={`nav-link ${
              location.pathname === "/saved-trips" ? "active" : ""
            }`}
          >
            Previous Trips
          </Link>
        </div>

        <div className="login-btn">
          <button
            onClick={() => setShowPrivacySettings(true)}
            className="privacy-btn"
            aria-label="Privacy Settings"
            title="Privacy Settings"
          >
            🔒
          </button>
          
          {user ? (
            <div className="flex items-center gap-3">
              <span className="text-sm text-gray-700">
                {user.displayName || user.email}
              </span>
              <button
                onClick={handleSignOut}
                className="text-blue-500 hover:text-blue-700 cursor-pointer"
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              onClick={() => navigate('/login')}
              className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded transition-colors"
            >
              Log In
            </button>
          )}
        </div>
      </div>
      
      {showPrivacySettings && (
        <PrivacySettings onClose={() => setShowPrivacySettings(false)} />
      )}
    </header>
  );
}
