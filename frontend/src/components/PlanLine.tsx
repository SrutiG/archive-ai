import React from 'react';
import './PlanLine.css';
import { shortenPlan } from '../utils/outfitPlan';

interface PlanLineProps {
  /** The plan in words, as the outfits were made for it. */
  prompt?: string;
  onChange: () => void;
}

/** What the outfits below were made for, in place of the whole form. */
const PlanLine: React.FC<PlanLineProps> = ({ prompt, onChange }) => (
  <div className="PlanLine">
    <p>{prompt ? shortenPlan(prompt) : 'Made without a plan'}</p>
    <button type="button" onClick={onChange} aria-label="Change the plan">Change</button>
  </div>
);

export default PlanLine;
