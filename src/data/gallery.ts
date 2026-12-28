// Descriptions based on direct inspection of the published gallery photographs.
// Captions identify visible subjects without guessing locations or identities.
// Do not infer locations or identities from file names.
export const photoDetails: Record<string, { alt: string; caption?: string }> = {
  '/images/photography/IMG_0122.jpeg': { alt: "A grassy waterfront park with a footpath, trees, distant hills, and white clouds against a blue sky", caption: "A bright afternoon by the water" },
  '/images/photography/IMG_0518.jpeg': { alt: "Two water droplets catching light on a textured gray surface", caption: "Light caught in droplets" },
  '/images/photography/IMG_2484.jpeg': { alt: "A blue mountain lake framed by two evergreen trunks, with patches of snow on the wooded mountainside", caption: "A mountain lake framed by trees" },
  '/images/photography/IMG_2568.jpeg': { alt: "A line of waterfowl crossing a lake beneath a golden sun, with green foliage in the foreground", caption: "Waterfowl in golden light" },
  '/images/photography/IMG_9067.jpeg': { alt: "Pale sunlight above a dark wooded shoreline, reflected in a lake beside a small dock and waterside structure", caption: "Reflections beside the dock" },
  '/images/photography/IMG_9075.jpeg': { alt: "Diffused sunlight through gray clouds over wooded hills, rippled water, and a dark shore", caption: "Soft light on the lake" },
  '/images/photography/IMG_9086.jpeg': { alt: "Gold and silver ripples across water beneath the silhouette of a forested ridge", caption: "Golden ripples" },
  '/images/photography/IMG_9099.jpeg': { alt: "Golden sunlight reflecting across a lake with silhouetted bare trees and two distant figures on the shore", caption: "Evening by the lake" },
  '/images/photography/IMG_9103.jpeg': { alt: "A lake framed by bare-branched trees, a green grassy bank, and hills beneath an overcast sky", caption: "A quiet outlook" },
  '/images/photography/IMG_9137.jpeg': { alt: "The setting sun above wooded hills, casting a bright golden reflection across a lake", caption: "Sunlight across the water" },
  '/images/photography/IMG_9625.jpeg': { alt: "A broad sandy beach under towering white and gray clouds, with small figures near the surf", caption: "Clouds above the coast" },
  '/images/photography/IMG_9659.jpeg': { alt: "A view from inside a vehicle across a sandy beach to blue ocean waves and a clear sky", caption: "A view toward the ocean" },
  '/images/photography/IMG_7030.jpeg': {
    alt: 'Distant city lights reflecting beyond dark water under a broad band of glowing clouds at dusk',
    caption: 'City lights across the water',
  },
  '/images/photography/IMG_7031.jpeg': {
    alt: 'Weathered driftwood roots covered in pale lichen resting on a pebbly shoreline',
    caption: 'Weathered roots on the shoreline',
  },
  '/images/photography/IMG_7032.jpeg': {
    alt: 'Rocky tidal shore and shallow water beneath a cloudy sky, with a long pier on the horizon',
    caption: 'Low tide and the distant pier',
  },
  '/images/photography/IMG_7033.jpeg': {
    alt: 'A partly frozen mountain lake below steep forested cliffs and snow-covered peaks',
    caption: 'A mountain lake between winter and spring',
  },
};

export function describePhotograph(source: string) {
  return photoDetails[source] ?? {
    alt: 'Original photograph from Corrine J. Blackthorn\'s collection',
    caption: undefined,
  };
}
