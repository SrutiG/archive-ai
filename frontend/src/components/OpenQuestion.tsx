import React from 'react';
import ChoiceChips from './ChoiceChips';

interface OpenQuestionProps extends Pick<React.ComponentProps<typeof ChoiceChips>, 'name' | 'label' | 'choices' | 'value' | 'hint'> {
  /** What leaving the question open means. It is the first choice. */
  openChoice: string;
  onChange: (value: string | undefined) => void;
}

/** One pick from a short list, where no answer is also a choice. */
const OpenQuestion: React.FC<OpenQuestionProps> = ({ choices, openChoice, value = '', onChange, ...props }) => (
  <ChoiceChips
    {...props}
    choices={[{ value: '', label: openChoice }, ...choices]}
    value={value}
    onChange={picked => onChange(picked || undefined)}
  />
);

export default OpenQuestion;
