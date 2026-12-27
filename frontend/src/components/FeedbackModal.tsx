import React, { useRef, useState } from 'react';
import './FeedbackModal.css';
import { Heading, Button } from '../design-system';
import PhraseButtons from './PhraseButtons';

const QUESTIONS = {
  like: {
    question: 'What works?',
    example: 'The boots make the skirt look less formal',
    phrases: ['love the colors', 'love the shapes', 'feels like me', 'easy to wear', 'a good surprise'],
  },
  dislike: {
    question: 'What was off?',
    example: 'The shoes feel too heavy for this skirt',
    phrases: ['too plain', 'too much', 'too casual', 'too dressy', 'too warm', 'uncomfortable', "don't go together"],
  },
};

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (feedback: string) => void;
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
  const textarea = useRef<HTMLTextAreaElement>(null);
  const { question, example, phrases } = QUESTIONS[type];

  if (!isOpen) return null;

  const addPhrase = (phrase: string) => {
    setFeedbackText(current => joinPhrase(current.trim(), phrase, phrases));
    textarea.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(feedbackText);
    setFeedbackText('');
  };

  const handleClose = () => {
    setFeedbackText('');
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <Heading level={2}>{type === 'like' ? 'Like' : 'Dislike'} Outfit</Heading>
          <button className="modal-close" onClick={handleClose}>×</button>
        </div>
        
        <div className="modal-body">
          <p className="modal-outfit-items">
            {outfitItems.join(' + ')}
          </p>
          
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="feedback">
                {question} (Optional)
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
            
            <div className="modal-actions">
              <Button type="button" variant="secondary" size="medium" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="medium">
                Submit {type === 'like' ? 'Like' : 'Dislike'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

/** "The shoes are" and "too plain" make a sentence, but two phrases in a row need a comma. */
function joinPhrase(text: string, phrase: string, phrases: string[]): string {
  if (!text) return phrase;
  return phrases.some(other => text.endsWith(other)) ? `${text}, ${phrase}` : `${text} ${phrase}`;
}

export default FeedbackModal;

