interface GeocodeResult {
  zip: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
}

class GeocodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeocodeError';
  }
}

export async function geocodeZip(zip: string): Promise<GeocodeResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(`https://api.zippopotam.us/us/${zip}`, {
      signal: controller.signal,
      next: { revalidate: 60 * 60 * 24 }
    });

    if (response.status === 404) {
      throw new GeocodeError('ZIP not found.');
    }

    if (!response.ok) {
      throw new GeocodeError('Could not look up that ZIP code right now.');
    }

    const data = (await response.json()) as {
      places?: Array<{
        'place name': string;
        state: string;
        latitude: string;
        longitude: string;
      }>;
    };

    const place = data.places?.[0];
    if (!place) {
      throw new GeocodeError('ZIP not found.');
    }

    return {
      zip,
      city: place['place name'],
      state: place.state,
      latitude: Number(place.latitude),
      longitude: Number(place.longitude)
    };
  } catch (error) {
    if (error instanceof GeocodeError) {
      throw error;
    }

    if (error instanceof Error && error.name === 'AbortError') {
      throw new GeocodeError('ZIP lookup timed out. Please try again.');
    }

    throw new GeocodeError('Could not look up that ZIP code right now.');
  } finally {
    clearTimeout(timeout);
  }
}

export { GeocodeError };
