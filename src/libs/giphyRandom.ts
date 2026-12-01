/**
 * Returns url of random gif for given tag
 * https://developers.giphy.com/docs/api/endpoint/#random
 *
 * Plain fetch() instead of @giphy/js-fetch-api, to not need bundler for one http request
 */
export default async function giphyRandom(apiKey: string, tag: string): Promise<string> {
  const url = new URL("https://api.giphy.com/v1/gifs/random");

  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("tag", tag);
  // only content for everyone: the game is for children
  url.searchParams.set("rating", "g");
  url.searchParams.set("cacheBuster", String(new Date().getTime()));

  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`giphyRandom error: response status ${res.status}`);
  }

  const json = (await res.json()) as {
    data: { images: { fixed_height_downsampled: { url: string } } };
  };

  return json.data.images.fixed_height_downsampled.url;
}
