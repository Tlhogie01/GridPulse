export async function api(path, options = {}) {
  const headers = new Headers(options.headers);
  if (options.method && options.method !== "GET") {
    const csrf = await fetch("/api/auth/csrf", { cache: "no-store" });
    if (!csrf.ok) throw Error("Cannot reach the account service.");
    headers.set("X-CSRF-TOKEN", (await csrf.json()).token);
  }
  const res = await fetch("/api/" + path, {
    ...options,
    headers,
    cache: "no-store",
  });
  if (!res.ok) {
    if (res.status === 401 && path !== "auth/login")
      window.dispatchEvent(new Event("gridpulse-signed-out"));
    throw Object.assign(
      Error(
        res.status === 401
          ? "Sign-in failed. Check your credentials and account approval."
          : res.status === 409
            ? "An account already uses this email."
            : res.status === 403
              ? "Access denied. Refresh and try again."
              : "Request failed. Check your details and try again.",
      ),
      { status: res.status },
    );
  }
  const body = await res.text();
  return body ? JSON.parse(body) : null;
}
export const json = (method, data) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});
