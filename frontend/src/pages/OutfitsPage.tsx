import React, { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import './OutfitsPage.css';
import { WardrobeItem } from '../App';
import FeedbackModal from '../components/FeedbackModal';
import ItemAutocomplete from '../components/ItemAutocomplete';
import { PageHeader, SectionHeader, Button } from '../design-system';
import StockPhotoImage from '../components/StockPhotoImage';
import { apiGet, apiPost, apiDelete } from '../utils/api';
import { useUser } from '../contexts/UserContext';
import LoadError from '../components/LoadError';
import { useGeneratedOutfits, type GeneratedOutfit } from '../hooks/useGeneratedOutfits';
import { useSavedOutfits } from '../hooks/useSavedOutfits';
import { useWardrobeItems } from '../hooks/useWardrobeItems';
import SavedOutfits from '../components/SavedOutfits';
import { formatTitleForDisplay, normalizeTitleForMatch } from '../utils/itemTitles';

interface OutfitsPageProps {
  apiUrl: string;
}

interface OutfitStatus {
  clicksUsed: number;
  maxClicks: number;
  remaining: number;
}

interface OutfitFeedback {
  id: string;
  itemIds: string[];
  itemTitles: string[];
  type: 'like' | 'dislike';
  feedback?: string;
  createdAt: string;
  prompt?: string;
}

const OutfitsPage: React.FC<OutfitsPageProps> = ({ apiUrl }) => {
  const { currentUser } = useUser();
  const { items, loading: itemsLoading, loadFailed: itemsFailed, reload: reloadItems } = useWardrobeItems(currentUser?.id);
  const {
    outfits: generatedOutfits,
    prompt: generatedPrompt,
    setGenerated,
    updateOutfits,
  } = useGeneratedOutfits(currentUser?.id ?? '');
  const [loading, setLoading] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [status, setStatus] = useState<OutfitStatus | null>(null);
  const [savingOutfitId, setSavingOutfitId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<OutfitFeedback[]>([]);

  const itemsById = useMemo(() => {
    const map = new Map<string, WardrobeItem>();
    items.forEach(item => {
      map.set(item.id, item);
    });
    return map;
  }, [items]);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackModalType, setFeedbackModalType] = useState<'like' | 'dislike'>('like');
  const [feedbackModalOutfit, setFeedbackModalOutfit] = useState<string[]>([]);
  const [feedbackModalIndex, setFeedbackModalIndex] = useState<number | null>(null);
  const [showFeedbackSection, setShowFeedbackSection] = useState(false);
  const [selectedItems, setSelectedItems] = useState<WardrobeItem[]>([]);
  const [justSaved, setJustSaved] = useState(false);
  const saved = useSavedOutfits(currentUser?.id);
  const [searchParams] = useSearchParams();
  const showSaved = searchParams.get('tab') === 'saved';

  useEffect(() => {
    if (currentUser) {
      fetchStatus();
      fetchFeedback();
      setSelectedItems([]);
      setPrompt('');
    }
  }, [currentUser?.id]);

  const fetchStatus = async () => {
    setStatusLoading(true);
    try {
      const response = await apiGet('/api/outfits/status');
      const data = await response.json();
      setStatus(data);
    } catch (err) {
      console.error('Error fetching status:', err);
    } finally {
      setStatusLoading(false);
    }
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);

    try {
      const requestedPrompt = prompt.trim() || undefined;
      const response = await apiPost('/api/outfits/generate', { 
        prompt: requestedPrompt,
        selectedItemIds: selectedItems.map(item => item.id)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate outfits');
      }

      // Ensure outfits is an array and handle both old and new formats
      const outfits = (data.outfits || []).map((outfit: any) => {
        // Handle new format with items, justification, stylingSuggestions
        if (outfit.items && Array.isArray(outfit.items)) {
          return {
            items: outfit.items,
            justification: outfit.justification || 'This combination creates a stylish and cohesive look.',
            stylingSuggestions: outfit.stylingSuggestions || []
          };
        }
        // Handle old format with itemTitles or direct array
        const items = Array.isArray(outfit.itemTitles) ? outfit.itemTitles : (Array.isArray(outfit) ? outfit : []);
        return {
          items,
          justification: 'This combination creates a stylish and cohesive look.',
          stylingSuggestions: []
        };
      }).filter((outfit: GeneratedOutfit) => outfit.items.length > 0);

      setGenerated({ outfits, prompt: requestedPrompt });
      setJustSaved(false);
      setSelectedItems([]); // Clear selected items after generation
      setStatus({
        clicksUsed: data.clicksUsed || 0,
        maxClicks: data.maxClicks || 10,
        remaining: (data.maxClicks || 10) - (data.clicksUsed || 0),
      });
      // Don't clear prompt - keep it for feedback context
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate outfits');
    } finally {
      setLoading(false);
      fetchStatus();
    }
  };

  const removeGenerated = (index: number) => {
    updateOutfits(outfits => outfits.filter((_, i) => i !== index));
  };

  const handleSaveOutfit = async (outfit: GeneratedOutfit, index: number) => {
    setSavingOutfitId(index);
    try {
      const matchedItems = (outfit.items || []).map((title) => {
        const normalized = normalizeTitleForMatch(title);
        return items.find((item) => normalizeTitleForMatch(item.title) === normalized);
      });

      if (matchedItems.some((item) => !item)) {
        const missing = matchedItems
          .map((item, idx) => (!item ? outfit.items[idx] : null))
          .filter(Boolean);
        alert(
          `Could not find the following items in your wardrobe: ${missing?.join(', ') || 'Unknown items'}`
        );
        return;
      }

      const resolvedItems = matchedItems.filter((item): item is WardrobeItem => Boolean(item));

      const response = await apiPost('/api/outfits/save', {
        itemIds: resolvedItems.map((item) => item.id),
        itemTitles: resolvedItems.map((item) => item.title),
        prompt: generatedPrompt,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save outfit');
      }

      removeGenerated(index);
      setJustSaved(true);
      saved.reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save outfit');
    } finally {
      setSavingOutfitId(null);
    }
  };

  const fetchFeedback = async () => {
    try {
      const response = await apiGet('/api/outfits/feedback');
      const data = await response.json();
      const entries = (Array.isArray(data) ? data : []).map((item: any) => ({
        ...item,
        itemIds: Array.isArray(item.itemIds) ? item.itemIds : [],
        itemTitles: Array.isArray(item.itemTitles) ? item.itemTitles : [],
      }));
      setFeedback(entries);
    } catch (error) {
      console.error('Error fetching feedback:', error);
    }
  };

  const handleLikeDislike = (outfit: GeneratedOutfit, index: number, type: 'like' | 'dislike') => {
    setFeedbackModalType(type);
    setFeedbackModalOutfit(outfit.items);
    setFeedbackModalIndex(index);
    setShowFeedbackModal(true);
  };

  const handleFeedbackSubmit = async (feedbackText: string) => {
    if (feedbackModalIndex === null) return;

    try {
      const matchedItems = feedbackModalOutfit.map((title) => {
        const normalized = normalizeTitleForMatch(title);
        return items.find((item) => normalizeTitleForMatch(item.title) === normalized);
      });

      if (matchedItems.some((item) => !item)) {
        const missing = matchedItems
          .map((item, idx) => (!item ? feedbackModalOutfit[idx] : null))
          .filter(Boolean);
        alert(
          `Could not find the following items in your wardrobe for feedback: ${missing?.join(', ') ||
            'Unknown items'}`
        );
        return;
      }

      const resolvedItems = matchedItems.filter((item): item is WardrobeItem => Boolean(item));

      const response = await apiPost('/api/outfits/feedback', {
        itemIds: resolvedItems.map((item) => item.id),
        itemTitles: resolvedItems.map((item) => item.title),
        type: feedbackModalType,
        feedback: feedbackText.trim() || undefined,
        prompt: generatedPrompt,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save feedback');
      }

      await fetchFeedback();
      setShowFeedbackModal(false);
      
      if (feedbackModalType === 'like') {
        updateOutfits(outfits =>
          outfits.map((outfit, i) => (i === feedbackModalIndex ? { ...outfit, liked: true } : outfit))
        );
      } else {
        removeGenerated(feedbackModalIndex);
      }
      
      setFeedbackModalIndex(null);
      setFeedbackModalOutfit([]);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save feedback');
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this feedback?')) {
      return;
    }

    try {
      const response = await apiDelete(`/api/outfits/feedback/${id}`);

      if (!response.ok) {
        throw new Error('Failed to delete feedback');
      }

      await fetchFeedback();
    } catch (err) {
      alert('Failed to delete feedback');
    }
  };

  // Check if we have enough items in different categories
  const itemsByCategory = items.reduce((acc, item) => {
    if (!acc[item.category]) {
      acc[item.category] = [];
    }
    acc[item.category].push(item);
    return acc;
  }, {} as Record<string, WardrobeItem[]>);

  const categoryCount = Object.keys(itemsByCategory).length;
  const canGenerate = categoryCount >= 2 && items.length >= 2;

  return (
    <div className="OutfitsPage">
      <PageHeader
        title="Outfits"
        description="Generate personalized outfit combinations based on your wardrobe and style preferences"
      />

      <nav className="outfits-tabs" aria-label="Outfits">
        <Link to="?" aria-current={showSaved ? undefined : 'page'}>
          Create
        </Link>
        <Link to="?tab=saved" aria-current={showSaved ? 'page' : undefined}>
          Saved{saved.outfits.length > 0 && ` (${saved.outfits.length})`}
        </Link>
      </nav>

      {showSaved ? (
        <SavedOutfits {...saved} items={items} apiUrl={apiUrl} />
      ) : (
      <>
      {(itemsLoading || statusLoading) ? (
        <div className="generate-section">
          <SectionHeader title="Outfit Generator" />
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p className="loading-text">Loading outfit generator...</p>
          </div>
        </div>
      ) : itemsFailed ? (
        <LoadError message="We couldn't load your wardrobe. Your items are safe." onRetry={reloadItems} />
      ) : (
      <div className="generate-section">
        <SectionHeader title="Outfit Generator" />
        <div className="generate-form">
          <div className="form-group">
            <label htmlFor="selectedItems">Build Outfit Around Specific Items (Optional, max 3)</label>
            <ItemAutocomplete
              items={items}
              selectedItems={selectedItems}
              onItemsChange={setSelectedItems}
              maxItems={3}
              disabled={loading}
              apiUrl={apiUrl}
            />
            <small>Select up to 3 items to build outfits around. All item details (description, measurements) will be included in the generation context.</small>
          </div>

          <div className="form-group">
            <label htmlFor="prompt">Additional Context (Optional)</label>
            <textarea
              id="prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., 'Temperature: 65°F, Occasion: casual dinner, Mood: relaxed and comfortable'"
              rows={3}
              disabled={loading}
              className="prompt-textarea"
            />
            <small>Add details about weather, occasion, mood, or any specific requirements</small>
          </div>

          {status && (
            <div className="status-badge">
              <span>
                {status.remaining} / {status.maxClicks} clicks remaining today
              </span>
            </div>
          )}

          {!canGenerate ? (
            <div className="info-message">
              <p>
                {categoryCount < 2
                  ? 'Need at least 2 different categories to generate outfits.'
                  : 'Add at least 2 items to generate outfits.'}
              </p>
              <p className="current-stats">
                Current: {items.length} items in {categoryCount} categories
              </p>
            </div>
          ) : (
            <Button
              variant="primary"
              size="medium"
              onClick={handleGenerate}
              disabled={loading || (status?.remaining ?? 0) <= 0}
              className="generate-btn"
            >
              {loading
                ? 'Generating Outfits...'
                : status?.remaining === 0
                ? 'Daily Limit Reached'
                : 'Generate 5 Outfits'}
            </Button>
          )}

          {error && <div className="error-message">{error}</div>}
        </div>
      </div>
      )}

      {justSaved && <p role="status">Outfit saved. <Link to="?tab=saved">See saved outfits</Link></p>}

      {generatedOutfits.length > 0 && (
        <div className="generated-outfits-section">
          <SectionHeader title={`Generated Outfits (${generatedOutfits.length})`} />
          <div className="outfits-list">
            {generatedOutfits.map((outfit, index) => {
              const isLiked = Boolean(outfit.liked);
              return (
              <div key={index} className={`outfit-card ${isLiked ? 'liked' : ''}`}>
                {isLiked && (
                  <div className="liked-indicator">
                    <span className="liked-icon">✓</span>
                    <span className="liked-text">Liked</span>
                  </div>
                )}
                <div className="outfit-number">Outfit {index + 1}</div>
                <div className="outfit-items">
                  {(outfit.items || []).map((itemTitle: string, itemIndex: number) => {
                    const item = items.find((i) => i.title === itemTitle);
                    return (
                      <div key={itemIndex} className="outfit-item">
                        {item ? (
                          <>
                            <div className="outfit-item-photo">
                              <StockPhotoImage
                                item={item}
                                apiUrl={apiUrl}
                                alt={itemTitle}
                                className="outfit-item-image"
                                exampleLabel="Example"
                              />
                            </div>
                            <span className="outfit-item-title">{itemTitle}</span>
                          </>
                        ) : (
                          <span className="outfit-item-title">{itemTitle}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="outfit-actions">
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => handleLikeDislike(outfit, index, 'like')}
                    disabled={savingOutfitId === index || isLiked}
                    className="like-btn"
                  >
                    {isLiked ? '✓ Liked' : '✓ Like'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => handleLikeDislike(outfit, index, 'dislike')}
                    disabled={savingOutfitId === index}
                    className="dislike-btn"
                  >
                    ✗ Dislike
                  </Button>
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => handleSaveOutfit(outfit, index)}
                    disabled={savingOutfitId === index}
                    className="save-outfit-btn"
                  >
                    {savingOutfitId === index ? 'Saving...' : '💾 Save'}
                  </Button>
                </div>
                {outfit.justification && (
                  <div className="outfit-justification">
                    <strong>Why this combination:</strong> {outfit.justification}
                  </div>
                )}
                {outfit.stylingSuggestions && outfit.stylingSuggestions.length > 0 && (
                  <div className="outfit-styling-suggestions">
                    <strong>Styling suggestions:</strong>
                    <ul>
                      {outfit.stylingSuggestions.map((suggestion: string, suggestionIndex: number) => (
                        <li key={suggestionIndex}>{suggestion}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
            })}
          </div>
        </div>
      )}

      <FeedbackModal
        isOpen={showFeedbackModal}
        onClose={() => {
          setShowFeedbackModal(false);
          setFeedbackModalIndex(null);
          setFeedbackModalOutfit([]);
        }}
        onSubmit={handleFeedbackSubmit}
        type={feedbackModalType}
        outfitItems={feedbackModalOutfit}
      />

      {feedback.length > 0 && (
        <div className="feedback-section">
          <button
            className="feedback-toggle-btn"
            onClick={() => setShowFeedbackSection(!showFeedbackSection)}
          >
            {showFeedbackSection ? '▼' : '▶'} Feedback History ({feedback.length})
          </button>
          
          {showFeedbackSection && (
            <div className="feedback-list">
              <SectionHeader title="Your Feedback" />
              <div className="feedback-items">
                {feedback.map((fb) => {
                  const feedbackDisplayTitles = fb.itemIds && fb.itemIds.length > 0
                    ? fb.itemIds.map((itemId: string, index: number) => {
                        const matchedItem = itemsById.get(itemId);
                        if (matchedItem) {
                          return matchedItem.title;
                        }
                        const fallbackTitle = fb.itemTitles?.[index];
                        return fallbackTitle ? formatTitleForDisplay(fallbackTitle) : `Item ${index + 1}`;
                      })
                    : (fb.itemTitles || []).map((title: string) => formatTitleForDisplay(title));

                  return (
                    <div key={fb.id} className={`feedback-item ${fb.type}`}>
                      <div className="feedback-header">
                        <span className={`feedback-type ${fb.type}`}>
                          {fb.type === 'like' ? '✓' : '✗'} {fb.type === 'like' ? 'Liked' : 'Disliked'}
                        </span>
                        <span className="feedback-date">
                          {new Date(fb.createdAt).toLocaleDateString()}
                        </span>
                        <Button
                          variant="secondary"
                          size="small"
                          onClick={() => handleDeleteFeedback(fb.id)}
                          className="delete-feedback-btn"
                        >
                          Delete
                        </Button>
                      </div>
                      <div className="feedback-outfit">
                        {feedbackDisplayTitles.join(' + ')}
                      </div>
                      {fb.feedback && (
                        <div className="feedback-text">
                          "{fb.feedback}"
                        </div>
                      )}
                      {fb.prompt && (
                        <div className="feedback-prompt">
                          <small>Context: {fb.prompt}</small>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
      </>
      )}
    </div>
  );
};

export default OutfitsPage;

