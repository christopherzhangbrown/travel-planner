import { useState, useEffect } from "react";
import ConsentDialog from "../ConsentDialog/ConsentDialog";
import { ConsentPreferences } from "../ConsentDialog/ConsentDialog";
import { saveConsentPreferences, getConsentPreferences, StoredConsent } from "../../utils/consentManager";
import "./PrivacySettings.css";

interface PrivacySettingsProps {
  onClose: () => void;
}

export default function PrivacySettings({ onClose }: PrivacySettingsProps) {
  const [showConsentDialog, setShowConsentDialog] = useState(false);
  const [currentConsent, setCurrentConsent] = useState<StoredConsent | null>(getConsentPreferences());

  useEffect(() => {
    // Listen for consent updates
    const handleConsentUpdate = () => {
      setCurrentConsent(getConsentPreferences());
    };

    window.addEventListener("consentUpdated", handleConsentUpdate);
    return () => {
      window.removeEventListener("consentUpdated", handleConsentUpdate);
    };
  }, []);

  const handleUpdatePreferences = (preferences: ConsentPreferences) => {
    saveConsentPreferences(preferences);
    setShowConsentDialog(false);
    // Update local state immediately
    setCurrentConsent(getConsentPreferences());
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <>
      <div className="privacy-settings-overlay" onClick={onClose}>
        <div className="privacy-settings-panel" onClick={(e) => e.stopPropagation()}>
        <div className="privacy-settings-header">
          <h2>Privacy Settings</h2>
          <button className="close-button" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="privacy-settings-content">
          <section className="settings-section">
            <h3>🔒 Your Data & Privacy</h3>
            <p>
              Manage your consent preferences and control how your data is used. 
              All changes are saved locally and take effect immediately.
            </p>
          </section>

          {currentConsent && (
            <section className="settings-section">
              <h3>Current Preferences</h3>
              <div className="preferences-grid">
                <div className={`preference-item ${currentConsent.preferences.necessary ? "enabled" : "disabled"}`}>
                  <span className="preference-icon">🔧</span>
                  <div className="preference-info">
                    <strong>Necessary</strong>
                    <span className="preference-status">Always Active</span>
                  </div>
                </div>

                <div className={`preference-item ${currentConsent.preferences.functional ? "enabled" : "disabled"}`}>
                  <span className="preference-icon">⚙️</span>
                  <div className="preference-info">
                    <strong>Functional</strong>
                    <span className="preference-status">
                      {currentConsent.preferences.functional ? "Enabled" : "Disabled"}
                    </span>
                  </div>
                </div>

                <div className={`preference-item ${currentConsent.preferences.analytics ? "enabled" : "disabled"}`}>
                  <span className="preference-icon">📊</span>
                  <div className="preference-info">
                    <strong>Analytics</strong>
                    <span className="preference-status">
                      {currentConsent.preferences.analytics ? "Enabled" : "Disabled"}
                    </span>
                  </div>
                </div>

                <div className={`preference-item ${currentConsent.preferences.marketing ? "enabled" : "disabled"}`}>
                  <span className="preference-icon">🎯</span>
                  <div className="preference-info">
                    <strong>Marketing</strong>
                    <span className="preference-status">
                      {currentConsent.preferences.marketing ? "Enabled" : "Disabled"}
                    </span>
                  </div>
                </div>
              </div>

              <p className="consent-timestamp">
                Last updated: {formatDate(currentConsent.preferences.timestamp)}
              </p>
            </section>
          )}

          <section className="settings-section">
            <h3>Manage Preferences</h3>
            <button 
              className="btn-update-preferences"
              onClick={() => setShowConsentDialog(true)}
            >
              Update Privacy Preferences
            </button>
          </section>

          <section className="settings-section">
            <h3>Your Rights (GDPR)</h3>
            <ul className="rights-list">
              <li><strong>Right to Access:</strong> You can view all data we've collected about you</li>
              <li><strong>Right to Rectification:</strong> You can correct any inaccurate data</li>
              <li><strong>Right to Erasure:</strong> You can request deletion of your data</li>
              <li><strong>Right to Portability:</strong> You can export your data in a readable format</li>
              <li><strong>Right to Object:</strong> You can object to certain data processing</li>
              <li><strong>Right to Withdraw Consent:</strong> You can change your mind at any time</li>
            </ul>
          </section>

          <section className="settings-section">
            <h3>Data We Collect</h3>
            <div className="data-types">
              <div className="data-type-card">
                <h4>🗺️ Travel Information</h4>
                <p>Destinations, dates, activities, and trip plans you create</p>
              </div>
              <div className="data-type-card">
                <h4>📍 Location Data</h4>
                <p>Geographic coordinates for trip planning and route calculations</p>
              </div>
              <div className="data-type-card">
                <h4>💾 Saved Content</h4>
                <p>Your saved trips, preferences, and customization settings</p>
              </div>
              <div className="data-type-card">
                <h4>📈 Usage Statistics</h4>
                <p>Anonymous analytics about feature usage (if enabled)</p>
              </div>
            </div>
          </section>
        </div>

        <div className="privacy-settings-footer">
          <button className="btn-close" onClick={onClose}>
            Close
          </button>
        </div>
        </div>
      </div>

      {showConsentDialog && (
        <ConsentDialog 
          onAccept={handleUpdatePreferences}
          showSettings={true}
        />
      )}
    </>
  );
}
