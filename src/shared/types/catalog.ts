export interface ProductVariant {
  id: string;
  productId: string;
  shopifyVariantGid: string;
  sku: string;
  title: string;
  color: string;
  size: string;
  material: string;
  price: number;
  compareAtPrice: number | null;
  inventoryQuantity: number;
}

export interface ProductMetafields {
  waterproofRating?: string;
  weightClass?: string;
  season?: string;
  sustainabilityCert?: string;
  careGuide?: string;
  [key: string]: string | undefined;
}

export interface CatalogProduct {
  id: string;
  shopifyGid: string;
  handle: string;
  title: string;
  description: string;
  vendor: string;
  productType: string;
  collections: string[];
  tags: string[];
  metafields: ProductMetafields;
  imageUrl: string;
  rating: number;
  reviewCount: number;
  salesCount: number;
  variants: ProductVariant[];
  updatedAt: string;
}

export interface CollectionInfo {
  handle: string;
  title: string;
  description: string;
  productCount?: number;
}
