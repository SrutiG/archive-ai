import React from 'react';
import './MessageIcon.css';

export type MessageTone = 'success' | 'error';

export interface MessageIconProps {
  tone: MessageTone;
}

const SHAPES: Record<MessageTone, string> = {
  success: 'M2.5 8.5 6 12l7.5-8',
  error: 'M8 2v8M8 12.25v1.75',
};

/** A green tick or a red exclamation mark. The shapes differ so that the meaning does not rest on color. */
const MessageIcon: React.FC<MessageIconProps> = ({ tone }) => (
  <svg className={`ds-message-icon ds-message-icon--${tone}`} viewBox="0 0 16 16" aria-hidden="true">
    <path d={SHAPES[tone]} />
  </svg>
);

export default MessageIcon;
