import React from "react";
import ReactDatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import "./DatePicker.css";

type Props = {
  label: string;
  selectedDate: Date | null;
  onChange: (date: Date | null) => void;
  inputId?: string;
  required?: boolean;
  error?: string;
};

const CustomInput = React.forwardRef<HTMLInputElement, any>(({ value, onClick, onChange, placeholder, id, className }, ref) => (
  <input
    type="text"
    id={id}
    ref={ref}
    value={value || ""}
    onClick={onClick}
    onChange={onChange}
    placeholder={placeholder}
    className={className}
    autoComplete="off"
    aria-label={placeholder}
  />
));

const DatePicker: React.FC<Props> = ({ label, selectedDate, onChange, inputId, required, error }) => {
  const id = inputId || `date-${label.toLowerCase()}`;
  const inputClass = error ? "date-picker-input required-empty" : "date-picker-input";

  return (
    <div className="date-picker-wrapper">
      <label htmlFor={id}>
        {label}
        {required && <span className="required-indicator">*</span>}
      </label>
      <ReactDatePicker
        id={id}
        selected={selectedDate}
        onChange={onChange}
        placeholderText="Select date"
        className={inputClass}
        dateFormat="MM/dd/yyyy"
        customInput={<CustomInput />}
        aria-required={required}
        aria-invalid={!!error}
      />
      {error && <div className="error-message">{error}</div>}
    </div>
  );
};

export default DatePicker;
