/**
 * Turns a failed SolarEdge request into an error that names the step that
 * failed and, where the HTTP status allows it, the likely cause. Without
 * this, axios' bare "Request failed with status code 403" reads like a login
 * problem even though the login succeeded.
 */
export function describeRequestError(
  step: string,
  error: any,
  siteId: string,
): Error {
  const status: number | undefined = error?.response?.status;
  const reason = extractReason(error);

  let hint = "";
  const contentType = String(error?.response?.headers?.["content-type"] ?? "");
  if (status === 403 && contentType.includes("text/html")) {
    // The API answers in JSON; an HTML 403 comes from the protection layer
    // in front of it (e.g. for server or VPN addresses).
    hint =
      " - the request was blocked before it reached the SolarEdge API" +
      " (HTML error page), possibly because of the network address" +
      " Node-RED runs on.";
  } else if (status === 403) {
    // Unauthenticated requests get a 401, so a 403 means the login worked
    // but this account may not read the requested data.
    hint =
      ` - the login succeeded, but SolarEdge denies access to site ${siteId}.` +
      " Check that the site ID is correct and that this account may view the" +
      " site's charts (Analysis page) in the monitoring portal.";
  } else if (status === 401) {
    hint = " - SolarEdge did not accept the login session.";
  } else if (status === 404) {
    hint = ` - check that the site ID ${siteId} is correct.`;
  }

  return new Error(`${step} failed: ${reason}${hint}`);
}

function extractReason(error: any): string {
  const data = error?.response?.data;
  // devices-measurements: {"error":{"code":"DATASET_TOO_LARGE",...}}
  if (data?.error?.code) {
    return `${data.error.code}: ${data.error.description}`;
  }
  // generate-chart: {"message":"... older than 90 days is not available"}
  if (typeof data?.message === "string" && data.message) {
    return data.message;
  }
  return error?.message ?? "Unknown error";
}
