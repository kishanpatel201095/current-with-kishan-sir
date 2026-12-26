/* current.teachingkishan.com/api/… → the Worker "maha-test" (branch `server`), through the service binding MAHA of this Pages project.
   The same address as the app, because some mobile networks do not open *.workers.dev. _routes.json keeps every other path free of functions. */
export async function onRequest({ request, env }) {
  const u = new URL(request.url); u.pathname = u.pathname.replace(/^\/api/, "") || "/";
  return env.MAHA.fetch(new Request(u, request));
}
