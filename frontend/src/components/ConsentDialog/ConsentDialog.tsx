import { useState, useEffect } from "react";
import "./ConsentDialog.css";
import { getConsentPreferences } from "../../utils/consentManager";

export interface ConsentPreferences {
  necessary: boolean; // Always true, cannot be disabled
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  timestamp: number;
}

interface ConsentDialogProps {
  onAccept: (preferences: ConsentPreferences) => void;
  showSettings?: boolean;
}

const DEFAULT_PREFERENCES: ConsentPreferences = {
  necessary: true,
  functional: false,
  analytics: false,
  marketing: false,
  timestamp: Date.now(),
};

export default function ConsentDialog({ onAccept, showSettings = false }: ConsentDialogProps) {
  const [showAdvanced, setShowAdvanced] = useState(showSettings);
  
  // Initialize preferences from saved consent or use defaults
  const savedConsent = getConsentPreferences();
  const initialPreferences = savedConsent ? savedConsent.preferences : DEFAULT_PREFERENCES;
  const [preferences, setPreferences] = useState<ConsentPreferences>(initialPreferences);

  const handleAcceptAll = () => {
    const allAccepted: ConsentPreferences = {
      necessary: true,
      functional: true,
      analytics: true,
      marketing: true,
      timestamp: Date.now(),
    };
    onAccept(allAccepted);
  };

  const handleAcceptSelected = () => {
    onAccept({ ...preferences, timestamp: Date.now() });
  };

  const handleRejectAll = () => {
    const rejected: ConsentPreferences = {
      necessary: true, // Necessary cookies cannot be rejected
      functional: false,
      analytics: false,
      marketing: false,
      timestamp: Date.now(),
    };
    onAccept(rejected);
  };

  const togglePreference = (key: keyof ConsentPreferences) => {
    if (key === "necessary" || key === "timestamp") return; // Cannot toggle necessary or timestamp
    setPreferences((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <div className="consent-overlay">
      <div className="consent-dialog">
        <div className="consent-header">
          <h2>🔒 Your Privacy Matters</h2>
          <p className="consent-subtitle">We value your privacy and are committed to transparency</p>
        </div>

        <div className="consent-content">
          <div className="consent-intro">
            <p>
              This travel planner collects and processes data to provide you with the best experience. 
              In compliance with GDPR regulations, we want to be transparent about how we use your data.
            </p>
          </div>

          {!showAdvanced ? (
            <div className="consent-simple">
              <div className="consent-section">
                <h3>What data do we collect?</h3>
                <ul>
                  <li><strong>Travel Plans:</strong> Destinations, dates, and activities you select</li>
                  <li><strong>Location Data:</strong> Geographic coordinates for trip planning</li>
                  <li><strong>Usage Analytics:</strong> How you interact with our features (optional)</li>
                  <li><strong>Saved Preferences:</strong> Your settings and saved trips</li>
                </ul>
              </div>

              <div className="consent-section">
                <h3>How do we use this data?</h3>
                <ul>
                  <li>Provide personalized trip recommendations</li>
                  <li>Save and retrieve your travel plans</li>
                  <li>Improve our services based on usage patterns</li>
                  <li>Ensure the best possible user experience</li>
                </ul>
              </div>

              <div className="consent-section">
                <h3>Your Rights</h3>
                <p>
                  You have the right to access, modify, or delete your data at any time. 
                  You can change these preferences in Settings.
                </p>
              </div>
            </div>
          ) : (
            <div className="consent-advanced">
              <div className="consent-category">
                <div className="category-header">
                  <div className="category-info">
                    <h4>🔧 Necessary</h4>
                    <p>Essential for the travel planner to function. Cannot be disabled.</p>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={true}
                      disabled
                      aria-label="Necessary cookies (required)"
                    />
                    <span className="toggle-slider disabled"></span>
                  </label>
                </div>
                <div className="category-details">
                  <p><strong>Examples:</strong> Authentication, session management, basic functionality</p>
                </div>
              </div>

              <div className="consent-category">
                <div className="category-header">
                  <div className="category-info">
                    <h4>⚙️ Functional</h4>
                    <p>Enhanced features like saving trips, preferences, and personalization.</p>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={preferences.functional}
                      onChange={() => togglePreference("functional")}
                      aria-label="Functional cookies"
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
                <div className="category-details">
                  <p><strong>Examples:</strong> Saved trips, user preferences, Firebase data storage</p>
                </div>
              </div>

              <div className="consent-category">
                <div className="category-header">
                  <div className="category-info">
                    <h4>📊 Analytics</h4>
                    <p>Help us understand how you use the app to improve our services.</p>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={preferences.analytics}
                      onChange={() => togglePreference("analytics")}
                      aria-label="Analytics cookies"
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
                <div className="category-details">
                  <p><strong>Examples:</strong> Usage statistics, feature popularity, error tracking</p>
                </div>
              </div>

              <div className="consent-category">
                <div className="category-header">
                  <div className="category-info">
                    <h4>🎯 Marketing</h4>
                    <p>Personalized recommendations and promotional content.</p>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={preferences.marketing}
                      onChange={() => togglePreference("marketing")}
                      aria-label="Marketing cookies"
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
                <div className="category-details">
                  <p><strong>Examples:</strong> Targeted suggestions, promotional emails, personalized content</p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="consent-footer">
          {!showAdvanced ? (
            <>
              <button 
                className="btn-secondary" 
                onClick={() => setShowAdvanced(true)}
              >
                Customize Settings
              </button>
              <div className="consent-actions">
                <button 
                  className="btn-reject" 
                  onClick={handleRejectAll}
                >
                  Reject All
                </button>
                <button 
                  className="btn-primary" 
                  onClick={handleAcceptAll}
                >
                  Accept All
                </button>
              </div>
            </>
          ) : (
            <>
              <button 
                className="btn-secondary" 
                onClick={() => setShowAdvanced(false)}
              >
                Back
              </button>
              <div className="consent-actions">
                <button 
                  className="btn-reject" 
                  onClick={handleRejectAll}
                >
                  Reject All
                </button>
                <button 
                  className="btn-primary" 
                  onClick={handleAcceptSelected}
                >
                  Save Preferences
                </button>
              </div>
            </>
          )}
        </div>

        <div className="consent-legal">
          <p>
            By using this service, you agree to our data practices as described. 
            For more information, see our <a href="/privacy-policy">Privacy Policy</a>.
          </p>
        </div>
      </div>
    </div>
  );
}
