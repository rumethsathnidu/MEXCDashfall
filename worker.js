import { onRequest } from './functions/api/ranks.js';

export default {
  fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/ranks') return onRequest({ request, env });
    if (path.startsWith('/api/')) return Response.json({ error: 'Unknown route.' }, { status: 404 });
    return env.ASSETS.fetch(request);
  }
};
