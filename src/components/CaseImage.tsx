import { assetUrl, caseLabel, type CaseRef } from '../lib/algsets';
import { CaseDiagram } from './CaseDiagram';

/** The case's picture: its image file if it has one, otherwise a diagram drawn from the setup. */
export function CaseImage({ item, className }: { item: CaseRef; className?: string }) {
  const { c, set } = item;
  const label = `Case ${set.name} ${caseLabel(item)}`;
  if (c.image) return <img className={className} src={assetUrl(c.image)} alt={label} loading="lazy" />;
  return <CaseDiagram className={className} setup={c.setup} alg={c.alg} kind={set.diagram ?? 'oll'} label={label} />;
}
