import React, { useState, KeyboardEvent } from "react";
import './Input.css'; // You'll need to create this file

interface InputProps {
  label?: string;
  placeholder?: string;
  type?: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onEnterPress?: () => void;  // Add handler for Enter key
  disabled?: boolean;
  name?: string;
  id?: string;
  required?: boolean;
  errorMessage?: string;
  ariaDescribedBy?: string;
  min?: number | string;
  max?: number | string;
  pattern?: string;
  autoComplete?: string;
}

const Input: React.FC<InputProps> = ({
  label,
  placeholder,
  type = "text",
  value,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  onEnterPress,
  disabled = false,
  name,
  id = name || `input-${Math.random().toString(36).substring(2, 9)}`,
  required = false,
  errorMessage,
  ariaDescribedBy,
  min,
  max,
  pattern,
  autoComplete,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  
  const handleFocus = () => {
    setIsFocused(true);
    if (onFocus) onFocus();
  };
  
  const handleBlur = () => {
    setIsFocused(false);
    if (onBlur) onBlur();
  };
  
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Handle Enter key press to trigger form submission or next action
    if (e.key === 'Enter' && onEnterPress && !errorMessage) {
      e.preventDefault(); // Prevent default form submission
      onEnterPress();
    }
    
    // Call the original onKeyDown handler if provided
    if (onKeyDown) {
      onKeyDown(e);
    }
  };
  
  // Create unique IDs for helper elements
  const helperId = `${id}-helper`;
  const errorId = `${id}-error`;
  
  // Build aria-describedby value
  const descriptionIds = [];
  if (ariaDescribedBy) descriptionIds.push(ariaDescribedBy);
  if (errorMessage) descriptionIds.push(errorId);
  
  const ariaDescribedByFinal = descriptionIds.length > 0 
    ? descriptionIds.join(' ') 
    : undefined;

  return (
    <div className="custom-input">
      {label && (
        <label htmlFor={id}>
          {label}
          {required && <span className="required-indicator" aria-hidden="true"> *</span>}
          {required && <span className="sr-only"> required</span>}
        </label>
      )}
      <input
        id={id}
        name={name}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        required={required}
        className={`input-field ${disabled ? 'disabled' : ''} ${isFocused ? 'focused' : ''} ${errorMessage ? 'error' : ''}`}
        aria-required={required}
        aria-invalid={errorMessage ? true : undefined}
        aria-describedby={ariaDescribedByFinal}
        autoComplete={autoComplete}
        min={min}
        max={max}
        pattern={pattern}
        data-testid={`input-${id}`} // Add a data attribute to help with debugging
      />
      {errorMessage && (
        <div className="input-error" id={errorId} role="alert">
          {errorMessage}
        </div>
      )}
      {required && !errorMessage && (
        <div className="sr-only" id={`${id}-required-message`}>
          This field is required. Please enter a value before continuing.
        </div>
      )}
    </div>
  );
};

export default Input;
