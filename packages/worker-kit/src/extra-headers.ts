export function applyExtraHeaders(response: Response, extra: Headers) {
  for (const [name, value] of extra) {
    if (name === 'cache-control') {
      if (!response.headers.has(name)) response.headers.set(name, value);
    } else {
      response.headers.append(name, value);
    }
  }
}
