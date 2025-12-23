import React, { JSX } from "react";
import './Card.css'; // You'll need to create this file

interface CardProps {
  title: string;
  description?: string;
  children?: React.ReactNode;
  headingLevel?: 2 | 3 | 4 | 5 | 6; // Allow specification of heading level for accessibility
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  onClick?: () => void;
  interactive?: boolean; // Whether the card is clickable/interactive
  id?: string;
}

const Card: React.FC<CardProps> = ({
  title,
  description,
  children,
  headingLevel = 3,
  onKeyDown,
  onClick,
  interactive = false,
  id,
}) => {
  // Create the heading element with the appropriate level
  const HeadingTag = `h${headingLevel}` as keyof JSX.IntrinsicElements;

  // Handle keyboard interactions if the card is interactive
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (interactive && onClick && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onClick();
    }
    if (onKeyDown) {
      onKeyDown(e);
    }
  };

  return (
    <div 
      className={`custom-card ${interactive ? 'interactive' : ''}`}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      aria-labelledby={id ? `${id}-title` : undefined}
      id={id}
    >
      {React.createElement(
        HeadingTag as string,
        { id: id ? `${id}-title` : undefined },
        title
      )}
      {description && (
        <p id={id ? `${id}-desc` : undefined}>
          {description}
        </p>
      )}
      {children && (
        <div className="card-children">
          {children}
        </div>
      )}
    </div>
  );
};

export default Card;
