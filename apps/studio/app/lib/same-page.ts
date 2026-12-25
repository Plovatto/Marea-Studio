import type { ShouldRevalidateFunction } from 'react-router';

export const keepOnSamePage: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}) => {
  const same = currentUrl.pathname === nextUrl.pathname && currentUrl.search === nextUrl.search;
  return same && formMethod === undefined ? false : defaultShouldRevalidate;
};
