import { LegalDocument, tLegal, type LegalSections } from '../components/legal-document.tsx';
import { guarded } from '../auth/guard.server.ts';
import { pageTitle } from '../lib/page-title.ts';
import type { Route } from './+types/privacy.ts';

const SECTIONS = [
  ['privacy1Title', 'privacy1Body'],
  ['privacy2Title', 'privacy2Body'],
  ['privacy3Title', 'privacy3Body'],
  ['privacy4Title', 'privacy4Body'],
  ['privacy5Title', 'privacy5Body'],
  ['privacy6Title', 'privacy6Body'],
  ['privacy7Title', 'privacy7Body'],
  ['privacy8Title', 'privacy8Body'],
] as const satisfies LegalSections;

export const loader = guarded('public', () => null);

export const meta = ({ matches }: Route.MetaArgs) =>
  pageTitle(matches, (locale) => tLegal(locale, 'privacyTitle'));

export default function Privacy() {
  return <LegalDocument title="privacyTitle" sections={SECTIONS} />;
}
