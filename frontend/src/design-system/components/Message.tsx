import React from 'react';
import MessageIcon, { type MessageTone } from './MessageIcon';
import './Message.css';

export interface MessageProps {
  tone: MessageTone;
  /** A short line without a box, for inside a dialog or a card. */
  inline?: boolean;
  children: React.ReactNode;
  className?: string;
}

/** Tells the user that something worked or failed. Text that is neither, such as "Loading...", does not go here. */
const Message: React.FC<MessageProps> = ({ tone, inline = false, children, className = '' }) => {
  const classNames = ['ds-message', inline && 'ds-message--inline', className]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classNames} role={tone === 'error' ? 'alert' : 'status'}>
      <MessageIcon tone={tone} />
      <div className="ds-message__text">{children}</div>
    </div>
  );
};

export default Message;
