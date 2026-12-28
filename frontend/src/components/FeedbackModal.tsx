import React, { useRef, useState } from 'react';
import './FeedbackModal.css';
import { Button, Heading, Message } from '../design-system';
import ModalDialog from './ModalDialog';
import PhraseButtons from './PhraseButtons';

const QUESTIONS = {
  like: {
    title: 'You like this outfit',
    submitLabel: 'Save',
    label: 'What works?',
    example: 'The boots make the skirt look less formal',
    phrases: ['love the colors', 'love the shapes', 'feels like me', 'easy to wear', 'a good surprise'],
  },
  dislike: {
    title: 'Dislike Outfit',
    submitLabel: 'Submit Dislike',
    label: 'What was off? (Optional)',
    example: 'The shoes feel too heavy for this skirt',
    phrases: ['too plain', 'too much', 'too casual', 'too dressy', 'too warm', 'uncomfortable', "don't go together"],
  },
};

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Throws an error whose message can be shown. */
  onSubmit: (feedback: string) => Promise<void>;
  type: 'like' | 'dislike';
  outfitItems: string[];
}

const FeedbackModal: React.FC<FeedbackModalProps> = ({ 
  isOpen, 
  onClose, 
  onSubmit, 
  type,
  outfitItems 
}) => {
  const [feedbackText, setFeedbackText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const { title, submitLabel, label, example, phrases } = QUESTIONS[type];

  if (!isOpen) return null;

  const addPhrase = (phrase: string) => {
    setFeedbackText(current => joinPhrase(current.trim(), phrase, phrases));
    textarea.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await onSubmit(feedbackText);
      setFeedbackText('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Failed to save feedback');
    }
  };

  const handleClose = () => {
    setFeedbackText('');
    setError(null);
    onClose();
  };

  return (
    <ModalDialog label={title} className="modal-overlay" onRequestClose={handleClose}>
      <div className="modal-content">
        <div className="modal-header">
          <Heading level={2}>{title}</Heading>
          <button className="modal-close" onClick={handleClose} aria-label="Close">×</button>
        </div>
        
        <div className="modal-body">
          <p className="modal-outfit-items">
            {outfitItems.join(' + ')}
          </p>
          
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="feedback">
                {label}
              </label>
              <small id="feedbackHint">A few words are enough. Name the piece if it&apos;s about one piece.</small>
              <textarea
                id="feedback"
                ref={textarea}
                aria-describedby="feedbackHint"
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder={example}
                rows={3}
                className="feedback-textarea"
              />
              <PhraseButtons label="Add words" phrases={phrases} onPick={addPhrase} />
            </div>
            
            {error && <Message tone="error" className="modal-error">{error}</Message>}
            <div className="modal-actions">
              <Button type="button" variant="secondary" size="medium" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="medium" disabled={type === 'like' && !feedbackText.trim()}>
                {submitLabel}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </ModalDialog>
  );
};

/** "The shoes are" and "too plain" make a sentence, but two phrases in a row need a comma. */
function joinPhrase(text: string, phrase: string, phrases: string[]): string {
  if (!text) return phrase;
  return phrases.some(other => text.endsWith(other)) ? `${text}, ${phrase}` : `${text} ${phrase}`;
}

export default FeedbackModal;

