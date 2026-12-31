import { LegalDocument, legalMeta, type LegalSections } from '../components/legal-document.tsx';
import { guarded } from '../auth/guard.server.ts';

const SECTIONS = [
  ['terms1Title', 'terms1Body'],
  ['terms2Title', 'terms2Body'],
  ['terms3Title', 'terms3Body'],
  ['terms4Title', 'terms4Body'],
  ['terms5Title', 'terms5Body'],
  ['terms6Title', 'terms6Body'],
] as const satisfies LegalSections;

export const loader = guarded('public', () => null);

export const meta = legalMeta('termsTitle');

export default function Terms() {
  return <LegalDocument title="termsTitle" sections={SECTIONS} />;
}
