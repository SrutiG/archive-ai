import React from 'react';
import './PlanLine.css';
import { Button } from '../design-system';
import { shortenPlan } from '../utils/outfitPlan';

interface PlanLineProps {
  /** The plan in words, as the outfits were made for it. */
  prompt?: string;
  onChange: () => void;
  onClear: () => void;
  canClear: boolean;
}

/** What the outfits below were made for, in place of the whole form. */
const PlanLine: React.FC<PlanLineProps> = ({ prompt, onChange, onClear, canClear }) => (
  <div className="PlanLine">
    <p>{prompt ? shortenPlan(prompt) : 'Made without a plan'}</p>
    <Button variant="link" onClick={onChange} aria-label="Change the plan">Change</Button>
    <Button variant="link" onClick={onClear} disabled={!canClear}>Clear all</Button>
  </div>
);

export default PlanLine;
