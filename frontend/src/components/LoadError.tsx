import React from 'react';
import { Button, MessageIcon } from '../design-system';
import './LoadError.css';

interface LoadErrorProps {
  message: string;
  onRetry: () => void;
}

const LoadError: React.FC<LoadErrorProps> = ({ message, onRetry }) => (
  <div className="LoadError" role="alert">
    <MessageIcon tone="error" />
    <p>{message}</p>
    <Button variant="secondary" onClick={onRetry}>
      Try again
    </Button>
  </div>
);

export default LoadError;
