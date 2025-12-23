import React, { useEffect, useState } from "react";
import "./FilterPanel.css";

interface FilterConfig {
  [key: string]:
    | {
        operator: "==" | "<=" | ">=" | "contains";
        value: string | number;
      }
    | boolean;
}

interface FilterPanelProps {
  filters: FilterConfig;
  setFilters: (filters: FilterConfig) => void;
}

const FilterPanel: React.FC<FilterPanelProps> = ({ filters, setFilters }) => {
  // UI raw state
  const [form, setForm] = useState({
    free: false,
    priceMin: "",
    priceMax: "",
    area: "",
    tempMin: "",
    tempMax: "",
    skyCondition: "",
    timeMin: "",
    timeMax: "",
    foodNearby: false,
    parking: false,
  });

  useEffect(() => {
    const newFilters: FilterConfig = {};

    if (form.free === true) newFilters.free = true;
    if (form.foodNearby === true) newFilters.foodNearby = true;
    if (form.parking === true) newFilters.parking = true;

    if (form.priceMin !== "") {
      newFilters.price = { operator: ">=", value: Number(form.priceMin) };
    }
    if (form.priceMax !== "") {
      newFilters.price = { operator: "<=", value: Number(form.priceMax) };
    }

    if (form.tempMin !== "") {
      newFilters.temperature = {
        operator: ">=",
        value: Number(form.tempMin),
      };
    }
    if (form.tempMax !== "") {
      newFilters.temperature = {
        operator: "<=",
        value: Number(form.tempMax),
      };
    }

    if (form.timeMin !== "") {
      newFilters.duration = {
        operator: ">=",
        value: Number(form.timeMin),
      };
    }
    if (form.timeMax !== "") {
      newFilters.duration = {
        operator: "<=",
        value: Number(form.timeMax),
      };
    }

    if (form.area !== "") {
      newFilters.redliningGrade = { operator: "contains", value: form.area };
    }

    if (form.skyCondition !== "") {
      newFilters.weatherDescription = {
        operator: "==",
        value: form.skyCondition,
      };
    }

    setFilters(newFilters);
  }, [form]);

  const updateForm = (key: string, value: any) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const toggleCheckbox = (key: string) => {
    setForm((prev) => ({ ...prev, [key]: !prev[key as keyof typeof prev] }));
  };

  return (
    <div className="filter-panel" role="region" aria-label="Activity Filters">
      <div className="filter-group">
        <h5 id="price-filter-heading">Price</h5>
        <label>
          <input
            type="checkbox"
            checked={form.free}
            onChange={() => toggleCheckbox("free")}
            aria-label="Free activities only"
          />
          Free
        </label>
        <input
          type="number"
          placeholder="Min"
          value={form.priceMin}
          onChange={(e) => updateForm("priceMin", e.target.value)}
          aria-label="Minimum price filter"
          aria-describedby="price-filter-heading"
        />
        <input
          type="number"
          placeholder="Max"
          value={form.priceMax}
          onChange={(e) => updateForm("priceMax", e.target.value)}
          aria-label="Maximum price filter"
          aria-describedby="price-filter-heading"
        />
      </div>

      <div className="divider" aria-hidden="true" />

      <div className="filter-group">
        <h5 id="area-filter-heading">Area</h5>
        <div
          className="redLinningOptions"
          role="group"
          aria-labelledby="area-filter-heading"
        >
          {["A", "B", "C", "D"].map((area) => (
            <button
              key={area}
              className={`area-box area-${area} ${
                form.area === area ? "selected" : ""
              }`}
              onClick={() => updateForm("area", area)}
              aria-pressed={form.area === area}
              aria-label={`Area grade ${area} ${
                area === "A"
                  ? "(best)"
                  : area === "D"
                  ? "(worst)"
                  : ""
              }`}
            >
              {area}
            </button>
          ))}
        </div>
      </div>

      <div className="divider" aria-hidden="true" />

      <div className="filter-group">
        <h5 id="weather-filter-heading">Weather</h5>
        <div className="weather-columns">
          <div className="temperature-column">
            <label id="temperature-label">Temperature</label>
            <input
              type="number"
              placeholder="Min"
              value={form.tempMin}
              onChange={(e) => updateForm("tempMin", e.target.value)}
              aria-label="Minimum temperature in degrees"
              aria-describedby="temperature-label"
            />
            <input
              type="number"
              placeholder="Max"
              value={form.tempMax}
              onChange={(e) => updateForm("tempMax", e.target.value)}
              aria-label="Maximum temperature in degrees"
              aria-describedby="temperature-label"
            />
          </div>
          <div className="weatherConditionSection">
            <label id="sky-condition-label">Sky Condition</label>
            <div
              className="WeatherConditions"
              role="group"
              aria-labelledby="sky-condition-label"
            >
              {["Clear", "Rain", "Light Rain", "Sunny", "Cloudy", "Misty"].map(
                (condition) => (
                  <button
                    key={condition}
                    className={`tag-button ${
                      form.skyCondition === condition ? "selected" : ""
                    }`}
                    onClick={() => updateForm("skyCondition", condition)}
                    aria-pressed={form.skyCondition === condition}
                    aria-label={`Weather condition: ${condition}`}
                  >
                    {condition}
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="divider" aria-hidden="true" />

      <div className="filter-group">
        <h5 id="activity-info-heading">Activity Info</h5>
        <div>
          <label id="time-label">Time</label>
          <input
            type="number"
            placeholder="Min"
            value={form.timeMin}
            onChange={(e) => updateForm("timeMin", e.target.value)}
            aria-label="Minimum activity duration in minutes"
            aria-describedby="time-label"
          />
          <input
            type="number"
            placeholder="Max"
            value={form.timeMax}
            onChange={(e) => updateForm("timeMax", e.target.value)}
            aria-label="Maximum activity duration in minutes"
            aria-describedby="time-label"
          />
        </div>
        <label>
          <input
            type="checkbox"
            checked={form.foodNearby}
            onChange={() => toggleCheckbox("foodNearby")}
            aria-label="Filter for activities with food nearby"
          />
          Food Nearby
        </label>
        <label>
          <input
            type="checkbox"
            checked={form.parking}
            onChange={() => toggleCheckbox("parking")}
            aria-label="Filter for activities with parking available"
          />
          Parking
        </label>
      </div>
    </div>
  );
};

export default FilterPanel;
