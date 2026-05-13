const GRAPH_BASE_URL = "https://graph.microsoft.com/v1.0";

export async function graphGet<T>(accessToken: string, pathOrUrl: string): Promise<T> {
  const url = pathOrUrl.startsWith("http") ? pathOrUrl : `${GRAPH_BASE_URL}${pathOrUrl}`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Microsoft Graph error ${response.status}: ${text.slice(0, 200)}`);
  }
  return (await response.json()) as T;
}
