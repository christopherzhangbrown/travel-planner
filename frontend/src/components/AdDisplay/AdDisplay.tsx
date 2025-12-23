import { useState, useEffect } from "react";
import { AdData, fetchTargetedAd, fetchGenericAd } from "../../utils/adService";
import { useConsent } from "../../hooks/useConsent";
import "./AdDisplay.css";

interface AdDisplayProps {
  destination?: string;
  activities?: string[];
}

export default function AdDisplay({ destination, activities }: AdDisplayProps) {
  const [ad, setAd] = useState<AdData | null>(null);
  const [loading, setLoading] = useState(false);
  const { canUseFeature } = useConsent();

  useEffect(() => {
    loadAd();

    // Listen for consent changes and reload ad
    const handleConsentUpdate = () => {
      loadAd();
    };

    window.addEventListener("consentUpdated", handleConsentUpdate);
    return () => {
      window.removeEventListener("consentUpdated", handleConsentUpdate);
    };
  }, [destination, activities]);

  const loadAd = async () => {
    setLoading(true);
    
    try {
      let adData: AdData | null = null;

      if (canUseFeature("functional") && canUseFeature("marketing")) {
        // Targeted ads based on user's trip data
        adData = await fetchTargetedAd(destination, activities);
      } else if (canUseFeature("marketing")) {
        // Generic ads without personalization
        adData = await fetchGenericAd();
      }

      setAd(adData);
    } catch (error) {
      console.error("Error loading ad:", error);
      setAd(null);
    } finally {
      setLoading(false);
    }
  };

  // Don't show anything if marketing is disabled
  if (!canUseFeature("marketing")) {
    return null;
  }

  if (loading) {
    return (
      <div className="ad-display loading">
        <div className="ad-shimmer"></div>
      </div>
    );
  }

  if (!ad) {
    return null;
  }

  return (
    <div className="ad-display">
      <div className="ad-label">Sponsored</div>
      <a 
        href={ad.url} 
        className="ad-content"
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => console.log("Ad clicked:", ad.id)}
      >
        <div className="ad-header">
          <h4 className="ad-title">{ad.title}</h4>
          <div className="ad-categories">
            {ad.category.slice(0, 2).map((cat, idx) => (
              <span key={idx} className="ad-category-badge">{cat}</span>
            ))}
          </div>
        </div>
        
        <p className="ad-description">{ad.description}</p>
        
        {ad.city && (
          <div className="ad-location">
            📍 {ad.city}, {ad.state}
          </div>
        )}
        
        <div className="ad-footer">
          <span className="ad-cta">Learn More →</span>
          {canUseFeature("functional") && (
            <span className="ad-personalized-badge" title="This ad is personalized based on your trip">
              🎯 Personalized
            </span>
          )}
        </div>
      </a>
    </div>
  );
}
