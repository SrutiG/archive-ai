import React, { useRef, useState } from 'react';
import './FeedbackModal.css';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import DialogWindow from './DialogWindow';
import PhraseButtons from './PhraseButtons';
import UncomfortablePiece, { type UncomfortableAnswer } from './UncomfortablePiece';

const QUESTIONS = {
  like: {
    title: 'You like this outfit',
    label: 'What works?',
    example: 'The boots make the skirt look less formal',
    phrases: ['love the colors', 'love the shapes', 'feels like me', 'easy to wear', 'a good surprise'],
  },
  dislike: {
    title: 'You dislike this outfit',
    label: 'What was off? (Optional)',
    example: 'The shoes feel too heavy for this skirt',
    phrases: ['too plain', 'too much', 'too casual', 'too dressy', 'too warm', 'uncomfortable', "don't go together"],
  },
};

const mentionsDiscomfort = (text: string): boolean => /uncomfortable/i.test(text);

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Throws an error whose message can be shown. */
  onSubmit: (feedback: string, uncomfortable?: UncomfortableAnswer) => Promise<void>;
  type: 'like' | 'dislike';
  outfitItems: string[];
  /** The pieces that could be uncomfortable. */
  wornPieces: WardrobeItem[];
  apiUrl: string;
}

const FeedbackModal: React.FC<FeedbackModalProps> = ({ 
  isOpen, 
  onClose, 
  onSubmit, 
  type,
  outfitItems,
  wornPieces,
  apiUrl,
}) => {
  const [feedbackText, setFeedbackText] = useState('');
  const [uncomfortable, setUncomfortable] = useState<UncomfortableAnswer>();
  const [error, setError] = useState<string | null>(null);
  const { title } = QUESTIONS[type];

  const asksWhichPiece = type === 'dislike' && mentionsDiscomfort(feedbackText) && wornPieces.length > 0;

  if (!isOpen) return null;

  const reset = () => {
    setFeedbackText('');
    setUncomfortable(undefined);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await onSubmit(feedbackText, asksWhichPiece ? uncomfortable : undefined);
      reset();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Failed to save feedback');
    }
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  return (
    <DialogWindow title={title} onRequestClose={handleClose}>
      <p className="FeedbackModal__pieces">{outfitItems.join(' + ')}</p>
      <form onSubmit={handleSubmit}>
        <ReasonField type={type} text={feedbackText} onChange={setFeedbackText} />
        {asksWhichPiece && (
          <UncomfortablePiece pieces={wornPieces} answer={uncomfortable} onChange={setUncomfortable} apiUrl={apiUrl} />
        )}
        <div className="DialogWindow__actions">
          {error && <Message tone="error" inline>{error}</Message>}
          <Button type="button" variant="secondary" size="medium" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="medium" disabled={type === 'like' && !feedbackText.trim()}>
            Save
          </Button>
        </div>
      </form>
    </DialogWindow>
  );
};

interface ReasonFieldProps {
  type: FeedbackModalProps['type'];
  text: string;
  onChange: (text: string) => void;
}

const ReasonField: React.FC<ReasonFieldProps> = ({ type, text, onChange }) => {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const { label, example, phrases } = QUESTIONS[type];

  const addPhrase = (phrase: string) => {
    onChange(joinPhrase(text.trim(), phrase, phrases));
    textarea.current?.focus();
  };

  return (
    <div className="form-group">
      <label htmlFor="feedback">
        {label}
      </label>
      <small id="feedbackHint">A few words are enough. Name the piece if it&apos;s about one piece.</small>
      <textarea
        id="feedback"
        ref={textarea}
        aria-describedby="feedbackHint"
        value={text}
        onChange={event => onChange(event.target.value)}
        placeholder={example}
        rows={3}
      />
      <PhraseButtons label="Add words" phrases={phrases} onPick={addPhrase} />
    </div>
  );
};

/** "The shoes are" and "too plain" make a sentence, but two phrases in a row need a comma. */
function joinPhrase(text: string, phrase: string, phrases: string[]): string {
  if (!text) return phrase;
  return phrases.some(other => text.endsWith(other)) ? `${text}, ${phrase}` : `${text} ${phrase}`;
}

export default FeedbackModal;

