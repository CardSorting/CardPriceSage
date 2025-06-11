// Utility functions for URL slug generation and parsing

export function createProductSlug(cardName: string, setName: string, game: string, id: number): string {
  const sanitize = (str: string) => str
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single
    .trim();

  const cardSlug = sanitize(cardName);
  const setSlug = sanitize(setName || '');
  const gameSlug = sanitize(game);
  
  // Format: card-name-set-name-game-id
  return [cardSlug, setSlug, gameSlug, id].filter(Boolean).join('-');
}

export function parseProductSlug(slug: string): { id: number } | null {
  // Extract the ID from the end of the slug
  const parts = slug.split('-');
  const idPart = parts[parts.length - 1];
  const id = parseInt(idPart, 10);
  
  if (isNaN(id)) {
    return null;
  }
  
  return { id };
}

export function createSellerSlug(sellerName: string, id: string): string {
  const sanitize = (str: string) => str
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();

  const nameSlug = sanitize(sellerName);
  return `${nameSlug}-${id}`;
}

export function parseSellerSlug(slug: string): { id: string } | null {
  const parts = slug.split('-');
  const id = parts[parts.length - 1];
  
  if (!id) {
    return null;
  }
  
  return { id };
}