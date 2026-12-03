import type { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import { runInTransaction } from './connection.js';
import type {
  CatalogProduct,
  CollectionInfo,
  FilterDefinition,
  FilterValueGroup,
  MerchandisingRule,
  RecommendationRule,
  SearchRedirect,
  StoreSettings,
  SynonymGroup,
} from '../../shared/types/index.js';

export function ensureSeeded(db: DatabaseSync): void {
  const existing = db.prepare('SELECT COUNT(*) as cnt FROM products').get() as { cnt: number };
  if (existing.cnt > 0) {
    return;
  }

  const now = new Date().toISOString();

  const collections: CollectionInfo[] = [
    {
      handle: 'outerwear-apparel',
      title: 'Outerwear & Apparel',
      description: 'Weather-sealed technical shells, merino base layers, and breathable field garments.',
    },
    {
      handle: 'technical-footwear',
      title: 'Technical Footwear',
      description: 'All-terrain trail runners, Vibram sole alpine boots, and recovery silhouettes.',
    },
    {
      handle: 'carry-packs',
      title: 'Carry & Packs',
      description: 'Abrasion-resistant commuter backpacks, modular duffels, and waterproof camera slings.',
    },
    {
      handle: 'camp-studio-gear',
      title: 'Field & Studio Gear',
      description: 'Ultralight titanium cookware, insulated vessels, and precision lighting instruments.',
    },
  ];


  const products: CatalogProduct[] = [
    {
      id: 'prod_alpine_shell',
      shopifyGid: 'gid://shopify/Product/8801001',
      handle: 'ridge-3l-storm-shell-jacket',
      title: 'Ridge 3L Storm Shell Jacket',
      description:
        'Three-layer waterproof breathable alpine hardshell engineered with taped micro-seams, helmet-compatible storm hood, and pit-zip ventilation for torrential downpours and high-altitude wind.',
      vendor: 'Meridian Atelier',
      productType: 'Jackets & Shells',
      collections: ['outerwear-apparel'],
      tags: ['waterproof', 'breathable', 'rainwear', 'windbreaker', 'bestseller'],
      metafields: {
        waterproofRating: '28,000mm Hydrostatic',
        weightClass: 'Ultralight (< 350g)',
        season: 'All-Season',
        sustainabilityCert: 'Bluesign Approved',
      },
      imageUrl: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=80',
      rating: 4.9,
      reviewCount: 142,
      salesCount: 640,
      updatedAt: now,
      variants: [

        {
          id: 'var_shell_nvy_s',
          productId: 'prod_alpine_shell',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901001',
          sku: 'MRD-SHL-001-NVY-S',
          title: 'Midnight Navy / S',
          color: 'Midnight Navy',
          size: 'S',
          material: '3L Nylon Ripstop',
          price: 340,
          compareAtPrice: 390,
          inventoryQuantity: 9,
        },
        {
          id: 'var_shell_nvy_m',
          productId: 'prod_alpine_shell',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901002',
          sku: 'MRD-SHL-001-NVY-M',
          title: 'Midnight Navy / M',
          color: 'Midnight Navy',
          size: 'M',
          material: '3L Nylon Ripstop',
          price: 340,
          compareAtPrice: 390,
          inventoryQuantity: 0,
        },
        {
          id: 'var_shell_olv_m',
          productId: 'prod_alpine_shell',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901003',
          sku: 'MRD-SHL-001-OLV-M',
          title: 'Forest Olive / M',
          color: 'Forest Olive',
          size: 'M',
          material: '3L Nylon Ripstop',
          price: 340,
          compareAtPrice: 390,
          inventoryQuantity: 7,
        },
        {
          id: 'var_shell_blk_l',
          productId: 'prod_alpine_shell',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901004',
          sku: 'MRD-SHL-001-BLK-L',
          title: 'Obsidian Black / L',
          color: 'Obsidian Black',
          size: 'L',
          material: '3L Nylon Ripstop',
          price: 340,
          compareAtPrice: 390,
          inventoryQuantity: 12,
        },
      ],
    },
    {
      id: 'prod_cobalt_anorak',
      shopifyGid: 'gid://shopify/Product/8801002',
      handle: 'solstice-packable-wind-anorak',
      title: 'Solstice Packable Wind Anorak',
      description:
        'Featherweight DWR-coated pullover windbreaker that stows into its own chest pocket. Ideal for morning trail runs, cycling commutes, and sudden coastal gusts.',
      vendor: 'Nordic Fieldworks',
      productType: 'Jackets & Shells',
      collections: ['outerwear-apparel'],
      tags: ['packable', 'windbreaker', 'running', 'lightweight'],
      metafields: {
        waterproofRating: 'DWR Water-Repellent',
        weightClass: 'Ultralight (< 350g)',
        season: 'Spring / Summer',
        sustainabilityCert: 'Recycled Polyamide',
      },
      imageUrl: 'https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=900&q=80',
      rating: 4.7,
      reviewCount: 89,
      salesCount: 410,
      updatedAt: now,
      variants: [
        {
          id: 'var_ano_cob_m',
          productId: 'prod_cobalt_anorak',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901005',
          sku: 'NFW-ANO-104-COB-M',
          title: 'Cobalt / M',
          color: 'Cobalt',
          size: 'M',
          material: 'Recycled Pertex',
          price: 195,
          compareAtPrice: null,
          inventoryQuantity: 14,
        },
        {
          id: 'var_ano_snd_l',
          productId: 'prod_cobalt_anorak',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901006',
          sku: 'NFW-ANO-104-SND-L',
          title: 'Warm Sand / L',
          color: 'Warm Sand',
          size: 'L',
          material: 'Recycled Pertex',
          price: 195,
          compareAtPrice: null,
          inventoryQuantity: 8,
        },
      ],
    },
    {
      id: 'prod_merino_crew',
      shopifyGid: 'gid://shopify/Product/8801003',
      handle: 'alta-merino-200-thermal-crew',
      title: 'Alta Merino 200 Thermal Crewneck',
      description:
        'Naturally odor-resistant 17.5-micron New Zealand merino wool base layer regulating body temperature across freezing alpine ascents and cool studio mornings.',
      vendor: 'Meridian Atelier',
      productType: 'Base Layers & Knitwear',
      collections: ['outerwear-apparel'],
      tags: ['merino', 'thermal', 'winter', 'breathable'],
      metafields: {
        waterproofRating: 'Non-Waterproof',
        weightClass: 'Ultralight (< 350g)',
        season: 'Autumn / Winter',
        sustainabilityCert: 'ZQ Certified Wool',
      },
      imageUrl: 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=900&q=80',
      rating: 4.8,
      reviewCount: 116,
      salesCount: 530,
      updatedAt: now,
      variants: [
        {
          id: 'var_mer_chr_s',
          productId: 'prod_merino_crew',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901007',
          sku: 'MRD-MRN-200-CHR-S',
          title: 'Charcoal Ash / S',
          color: 'Charcoal Ash',
          size: 'S',
          material: '100% Merino Wool',
          price: 135,
          compareAtPrice: null,
          inventoryQuantity: 19,
        },
        {
          id: 'var_mer_chr_m',
          productId: 'prod_merino_crew',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901008',
          sku: 'MRD-MRN-200-CHR-M',
          title: 'Charcoal Ash / M',
          color: 'Charcoal Ash',
          size: 'M',
          material: '100% Merino Wool',
          price: 135,
          compareAtPrice: null,
          inventoryQuantity: 15,
        },
        {
          id: 'var_mer_slt_l',
          productId: 'prod_merino_crew',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901009',
          sku: 'MRD-MRN-200-SLT-L',
          title: 'Slate Blue / L',
          color: 'Slate Blue',
          size: 'L',
          material: '100% Merino Wool',
          price: 135,
          compareAtPrice: null,
          inventoryQuantity: 6,
        },
      ],
    },
    {
      id: 'prod_cargo_pant',
      shopifyGid: 'gid://shopify/Product/8801004',
      handle: 'traverse-articulated-field-trouser',
      title: 'Traverse Articulated Field Trouser',
      description:
        'Four-way stretch Schoeller dryskin technical pants with gusseted crotch, concealed zip security pocket, and abrasion-resistant ankle cuffs.',
      vendor: 'Kurogane Works',
      productType: 'Trousers',
      collections: ['outerwear-apparel'],
      tags: ['stretch', 'hiking', 'commuter', 'water-repellent'],
      metafields: {
        waterproofRating: 'DWR Water-Repellent',
        weightClass: 'Midweight (350g - 750g)',
        season: 'All-Season',
        sustainabilityCert: 'Bluesign Approved',
      },
      imageUrl: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=900&q=80',
      rating: 4.6,
      reviewCount: 74,
      salesCount: 315,
      updatedAt: now,
      variants: [
        {
          id: 'var_trv_blk_m',
          productId: 'prod_cargo_pant',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901010',
          sku: 'KRG-TRV-310-BLK-M',
          title: 'Obsidian Black / M',
          color: 'Obsidian Black',
          size: 'M',
          material: 'Schoeller Dryskin',
          price: 220,
          compareAtPrice: 250,
          inventoryQuantity: 11,
        },
        {
          id: 'var_trv_olv_l',
          productId: 'prod_cargo_pant',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901011',
          sku: 'KRG-TRV-310-OLV-L',
          title: 'Moss Olive / L',
          color: 'Moss Olive',
          size: 'L',
          material: 'Schoeller Dryskin',
          price: 220,
          compareAtPrice: 250,
          inventoryQuantity: 5,
        },
      ],
    },
    {
      id: 'prod_trail_runner',
      shopifyGid: 'gid://shopify/Product/8801005',
      handle: 'terra-apex-vibram-trail-shoe',
      title: 'Terra Apex Vibram Trail Runner',
      description:
        'Responsive supercritical foam trail running shoe featuring Vibram Megagrip 5mm lugs, Cordura ballistic mesh upper, and rock-plate forefoot protection.',
      vendor: 'Nordic Fieldworks',
      productType: 'Footwear',
      collections: ['technical-footwear'],
      tags: ['trail', 'running', 'vibram', 'footwear', 'sneakers'],
      metafields: {
        waterproofRating: 'Breathable Mesh',
        weightClass: 'Ultralight (< 350g)',
        season: 'Spring / Summer',
        sustainabilityCert: 'Recycled Polyamide',
      },
      imageUrl: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80',
      rating: 4.9,
      reviewCount: 204,
      salesCount: 790,
      updatedAt: now,
      variants: [
        {
          id: 'var_ter_cly_41',
          productId: 'prod_trail_runner',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901012',
          sku: 'NFW-TER-501-CLY-41',
          title: 'Rust Clay / EU 41',
          color: 'Rust Clay',
          size: 'EU 41',
          material: 'Cordura Mesh',
          price: 210,
          compareAtPrice: null,
          inventoryQuantity: 10,
        },
        {
          id: 'var_ter_cly_42',
          productId: 'prod_trail_runner',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901013',
          sku: 'NFW-TER-501-CLY-42',
          title: 'Rust Clay / EU 42',
          color: 'Rust Clay',
          size: 'EU 42',
          material: 'Cordura Mesh',
          price: 210,
          compareAtPrice: null,
          inventoryQuantity: 16,
        },
        {
          id: 'var_ter_chr_43',
          productId: 'prod_trail_runner',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901014',
          sku: 'NFW-TER-501-CHR-43',
          title: 'Slate Grey / EU 43',
          color: 'Slate Grey',
          size: 'EU 43',
          material: 'Cordura Mesh',
          price: 210,
          compareAtPrice: null,
          inventoryQuantity: 4,
        },
      ],
    },
    {
      id: 'prod_alpine_boot',
      shopifyGid: 'gid://shopify/Product/8801006',
      handle: 'crest-gtx-alpine-trekking-boot',
      title: 'Crest GTX Alpine Trekking Boot',
      description:
        'Full-grain nubuck leather mountaineering and trekking boot lined with waterproof membrane, ankle-lock lacing hardware, and crampon-friendly heel welt.',
      vendor: 'Meridian Atelier',
      productType: 'Footwear',
      collections: ['technical-footwear'],
      tags: ['waterproof', 'boots', 'hiking', 'leather', 'alpine'],
      metafields: {
        waterproofRating: '28,000mm Hydrostatic',
        weightClass: 'Heavy-Duty (> 750g)',
        season: 'Autumn / Winter',
        sustainabilityCert: 'LWG Gold Rated Leather',
      },
      imageUrl: 'https://images.unsplash.com/photo-1520639888713-7851133b1ed0?auto=format&fit=crop&w=900&q=80',
      rating: 4.8,
      reviewCount: 98,
      salesCount: 380,
      updatedAt: now,
      variants: [
        {
          id: 'var_crs_blk_42',
          productId: 'prod_alpine_boot',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901015',
          sku: 'ARC-BT-402-BLK-42',
          title: 'Obsidian Black / EU 42',
          color: 'Obsidian Black',
          size: 'EU 42',
          material: 'Nubuck Leather',
          price: 365,
          compareAtPrice: 410,
          inventoryQuantity: 8,
        },
        {
          id: 'var_crs_snd_43',
          productId: 'prod_alpine_boot',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901016',
          sku: 'ARC-BT-402-SND-43',
          title: 'Desert Sand / EU 43',
          color: 'Desert Sand',
          size: 'EU 43',
          material: 'Nubuck Leather',
          price: 365,
          compareAtPrice: 410,
          inventoryQuantity: 5,
        },
      ],
    },
    {
      id: 'prod_commuter_pack',
      shopifyGid: 'gid://shopify/Product/8801007',
      handle: 'nomad-26l-xpac-daypack',
      title: 'Nomad 26L X-Pac Daypack',
      description:
        'Weatherproof laminated X-Pac VX21 backpack with suspended 16-inch laptop sleeve, magnetic sternum strap, and clamshell main compartment for daily transit and travel.',
      vendor: 'Kurogane Works',
      productType: 'Backpacks & Bags',
      collections: ['carry-packs'],
      tags: ['backpack', 'rucksack', 'waterproof', 'laptop', 'commuter'],
      metafields: {
        waterproofRating: '28,000mm Hydrostatic',
        weightClass: 'Heavy-Duty (> 750g)',
        season: 'All-Season',
        sustainabilityCert: 'Climate Neutral',
      },
      imageUrl: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80',
      rating: 4.9,
      reviewCount: 187,
      salesCount: 710,
      updatedAt: now,
      variants: [
        {
          id: 'var_nmd_blk_os',
          productId: 'prod_commuter_pack',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901017',
          sku: 'KRG-BAG-26L-BLK',
          title: 'Carbon Black / 26L',
          color: 'Carbon Black',
          size: 'One Size',
          material: 'X-Pac VX21',
          price: 275,
          compareAtPrice: null,
          inventoryQuantity: 22,
        },
        {
          id: 'var_nmd_olv_os',
          productId: 'prod_commuter_pack',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901018',
          sku: 'KRG-BAG-26L-OLV',
          title: 'Forest Olive / 26L',
          color: 'Forest Olive',
          size: 'One Size',
          material: 'X-Pac VX21',
          price: 275,
          compareAtPrice: null,
          inventoryQuantity: 9,
        },
      ],
    },
    {
      id: 'prod_camera_sling',
      shopifyGid: 'gid://shopify/Product/8801008',
      handle: 'aperture-9l-weatherproof-sling',
      title: 'Aperture 9L Weatherproof Camera Sling',
      description:
        'Padded crossbody camera and everyday carry sling featuring origami dividers, AquaGuard YKK zippers, and external tripod compression straps.',
      vendor: 'Kurogane Works',
      productType: 'Backpacks & Bags',
      collections: ['carry-packs', 'camp-studio-gear'],
      tags: ['sling', 'camera', 'bag', 'water-repellent', 'edc'],
      metafields: {
        waterproofRating: 'DWR Water-Repellent',
        weightClass: 'Midweight (350g - 750g)',
        season: 'All-Season',
        sustainabilityCert: 'Climate Neutral',
      },
      imageUrl: 'https://images.unsplash.com/photo-1547949003-9792a18a2601?auto=format&fit=crop&w=900&q=80',
      rating: 4.7,
      reviewCount: 65,
      salesCount: 260,
      updatedAt: now,
      variants: [
        {
          id: 'var_apt_slt_os',
          productId: 'prod_camera_sling',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901019',
          sku: 'KRG-SLG-09L-SLT',
          title: 'Slate Blue / 9L',
          color: 'Slate Blue',
          size: 'One Size',
          material: 'Ballistic Nylon',
          price: 155,
          compareAtPrice: 175,
          inventoryQuantity: 14,
        },
        {
          id: 'var_apt_blk_os',
          productId: 'prod_camera_sling',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901020',
          sku: 'KRG-SLG-09L-BLK',
          title: 'Obsidian Black / 9L',
          color: 'Obsidian Black',
          size: 'One Size',
          material: 'Ballistic Nylon',
          price: 155,
          compareAtPrice: 175,
          inventoryQuantity: 11,
        },
      ],
    },
    {
      id: 'prod_titanium_flask',
      shopifyGid: 'gid://shopify/Product/8801009',
      handle: 'kyo-double-wall-titanium-flask',
      title: 'Kyo Double-Wall Titanium Flask 750ml',
      description:
        'Grade-1 pure Japanese titanium vacuum-insulated bottle with zero metallic taste, silicone base pad, and leakproof machined loop cap.',
      vendor: 'Sora Metalcraft',
      productType: 'Hydration & Cookware',
      collections: ['camp-studio-gear'],
      tags: ['titanium', 'bottle', 'hydration', 'camping', 'thermos'],
      metafields: {
        waterproofRating: 'Non-Waterproof',
        weightClass: 'Ultralight (< 350g)',
        season: 'All-Season',
        sustainabilityCert: 'Lifetime Guarantee',
      },
      imageUrl: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=80',
      rating: 4.9,
      reviewCount: 131,
      salesCount: 590,
      updatedAt: now,
      variants: [
        {
          id: 'var_kyo_raw_os',
          productId: 'prod_titanium_flask',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901021',
          sku: 'SRA-TI-750-RAW',
          title: 'Brushed Titanium / 750ml',
          color: 'Brushed Silver',
          size: 'One Size',
          material: 'Grade-1 Titanium',
          price: 118,
          compareAtPrice: null,
          inventoryQuantity: 27,
        },
      ],
    },
    {
      id: 'prod_field_lantern',
      shopifyGid: 'gid://shopify/Product/8801010',
      handle: 'lumen-brass-rechargeable-lantern',
      title: 'Lumen Warm-LED Rechargeable Field Lantern',
      description:
        'Stepless dimmable 2200K warm ambient camp and desk lantern housed in anodized aluminum and solid brass cage with USB-C powerbank output.',
      vendor: 'Sora Metalcraft',
      productType: 'Lighting & Electronics',
      collections: ['camp-studio-gear'],
      tags: ['lantern', 'lamp', 'camping', 'lighting', 'usb-c'],
      metafields: {
        waterproofRating: 'IPX6 Weatherproof',
        weightClass: 'Midweight (350g - 750g)',
        season: 'All-Season',
        sustainabilityCert: 'Repairable Modular Spec',
      },
      imageUrl: 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=900&q=80',
      rating: 4.8,
      reviewCount: 83,
      salesCount: 340,
      updatedAt: now,
      variants: [
        {
          id: 'var_lum_brz_os',
          productId: 'prod_field_lantern',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901022',
          sku: 'SRA-LMN-02-BRZ',
          title: 'Warm Brass / One Size',
          color: 'Warm Sand',
          size: 'One Size',
          material: 'Anodized Aluminum',
          price: 145,
          compareAtPrice: null,
          inventoryQuantity: 18,
        },
      ],
    },
    {
      id: 'prod_merino_socks',
      shopifyGid: 'gid://shopify/Product/8801011',
      handle: 'summit-cushioned-merino-trek-socks',
      title: 'Summit Cushioned Merino Trek Socks (2-Pack)',
      description:
        'High-density terry loop heel and toe cushioning in breathable merino blend to prevent blisters inside alpine boots and trail shoes.',
      vendor: 'Meridian Atelier',
      productType: 'Accessories',
      collections: ['technical-footwear', 'outerwear-apparel'],
      tags: ['socks', 'merino', 'hiking', 'accessories'],
      metafields: {
        waterproofRating: 'Non-Waterproof',
        weightClass: 'Ultralight (< 350g)',
        season: 'All-Season',
        sustainabilityCert: 'ZQ Certified Wool',
      },
      imageUrl: 'https://images.unsplash.com/photo-1586350977771-b3b0abd50c82?auto=format&fit=crop&w=900&q=80',
      rating: 4.9,
      reviewCount: 245,
      salesCount: 980,
      updatedAt: now,
      variants: [
        {
          id: 'var_sck_chr_m',
          productId: 'prod_merino_socks',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901023',
          sku: 'MRD-SCK-02-CHR-M',
          title: 'Charcoal Ash / M',
          color: 'Charcoal Ash',
          size: 'M',
          material: 'Merino Nylon Blend',
          price: 38,
          compareAtPrice: null,
          inventoryQuantity: 45,
        },
        {
          id: 'var_sck_chr_l',
          productId: 'prod_merino_socks',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901024',
          sku: 'MRD-SCK-02-CHR-L',
          title: 'Charcoal Ash / L',
          color: 'Charcoal Ash',
          size: 'L',
          material: 'Merino Nylon Blend',
          price: 38,
          compareAtPrice: null,
          inventoryQuantity: 32,
        },
      ],
    },
    {
      id: 'prod_archive_poncho',
      shopifyGid: 'gid://shopify/Product/8801012',
      handle: 'archive-waxed-canvas-cape-soldout',
      title: 'Archive Waxed Canvas Storm Cape',
      description:
        'Limited seasonal waxed cotton rain cape with brass snap closures. Currently out of stock across all sizes to test out-of-stock demotion and hiding rules.',
      vendor: 'Meridian Atelier',
      productType: 'Jackets & Shells',
      collections: ['outerwear-apparel'],
      tags: ['rainwear', 'waterproof', 'archive', 'clearance'],
      metafields: {
        waterproofRating: 'DWR Water-Repellent',
        weightClass: 'Heavy-Duty (> 750g)',
        season: 'Autumn / Winter',
        sustainabilityCert: 'Organic Cotton',
      },
      imageUrl: 'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=900&q=80',
      rating: 4.3,
      reviewCount: 19,
      salesCount: 65,
      updatedAt: now,
      variants: [
        {
          id: 'var_pon_olv_m',
          productId: 'prod_archive_poncho',
          shopifyVariantGid: 'gid://shopify/ProductVariant/9901025',
          sku: 'MRD-ARC-999-OLV',
          title: 'Moss Olive / One Size',
          color: 'Moss Olive',
          size: 'One Size',
          material: 'Waxed Cotton',
          price: 290,
          compareAtPrice: 360,
          inventoryQuantity: 0,
        },
      ],
    },
  ];

  const filterDefinitions: FilterDefinition[] = [
    {
      id: 'flt_color',
      key: 'color',
      label: 'Color Family',
      sourceType: 'variant_option',
      displayType: 'color_swatch',
      position: 1,
      enabled: true,
      collectionHandles: [],
    },
    {
      id: 'flt_size',
      key: 'size',
      label: 'Size',
      sourceType: 'variant_option',
      displayType: 'checkbox',
      position: 2,
      enabled: true,
      collectionHandles: [],
    },
    {
      id: 'flt_price',
      key: 'price',
      label: 'Price Range',
      sourceType: 'standard',
      displayType: 'price_range',
      position: 3,
      enabled: true,
      collectionHandles: [],
    },
    {
      id: 'flt_vendor',
      key: 'vendor',
      label: 'Brand / Atelier',
      sourceType: 'standard',
      displayType: 'checkbox',
      position: 4,
      enabled: true,
      collectionHandles: [],
    },
    {
      id: 'flt_product_type',
      key: 'productType',
      label: 'Category',
      sourceType: 'standard',
      displayType: 'checkbox',
      position: 5,
      enabled: true,
      collectionHandles: [],
    },
    {
      id: 'flt_waterproof',
      key: 'metafield.waterproofRating',
      label: 'Weather Protection (Metafield)',
      sourceType: 'metafield',
      displayType: 'checkbox',
      position: 6,
      enabled: true,
      collectionHandles: ['outerwear-apparel', 'technical-footwear', 'carry-packs'],
    },
    {
      id: 'flt_weight_class',
      key: 'metafield.weightClass',
      label: 'Weight Class (Metafield)',
      sourceType: 'metafield',
      displayType: 'checkbox',
      position: 7,
      enabled: true,
      collectionHandles: [],
    },
    {
      id: 'flt_material',
      key: 'material',
      label: 'Primary Material',
      sourceType: 'variant_option',
      displayType: 'checkbox',
      position: 8,
      enabled: true,
      collectionHandles: [],
    },
  ];

  const filterValueGroups: FilterValueGroup[] = [
    {
      id: 'grp_blue',
      filterKey: 'color',
      groupLabel: 'Blue',
      swatchHex: '#1F4E78',
      rawValues: ['Midnight Navy', 'Cobalt', 'Slate Blue'],
    },
    {
      id: 'grp_black',
      filterKey: 'color',
      groupLabel: 'Black',
      swatchHex: '#191919',
      rawValues: ['Obsidian Black', 'Carbon Black'],
    },
    {
      id: 'grp_olive',
      filterKey: 'color',
      groupLabel: 'Olive Green',
      swatchHex: '#4B5842',
      rawValues: ['Forest Olive', 'Moss Olive'],
    },
    {
      id: 'grp_grey',
      filterKey: 'color',
      groupLabel: 'Neutral Grey',
      swatchHex: '#6E7175',
      rawValues: ['Charcoal Ash', 'Slate Grey', 'Brushed Silver'],
    },
    {
      id: 'grp_sand',
      filterKey: 'color',
      groupLabel: 'Sand & Earth',
      swatchHex: '#C5B393',
      rawValues: ['Warm Sand', 'Desert Sand', 'Rust Clay'],
    },
  ];

  const merchandisingRules: MerchandisingRule[] = [
    {
      id: 'rule_rain_campaign',
      name: 'Monsoon & Alpine Rainwear Campaign',
      queries: ['rain', 'waterproof', 'jacket', 'shell', 'hujan'],
      pinnedProductIds: ['prod_alpine_shell', 'prod_cobalt_anorak'],
      buriedProductIds: ['prod_archive_poncho'],
      active: true,
    },
    {
      id: 'rule_commute_carry',
      name: 'Daily Commuter Carry Priority',
      queries: ['bag', 'backpack', 'laptop', 'commuter'],
      pinnedProductIds: ['prod_commuter_pack'],
      buriedProductIds: [],
      active: true,
    },
  ];

  const synonymGroups: SynonymGroup[] = [
    {
      id: 'syn_rainwear',
      type: 'bidirectional',
      sourceTerm: null,
      terms: ['raincoat', 'jas hujan', 'hardshell', 'waterproof jacket', 'anorak'],
      active: true,
    },
    {
      id: 'syn_packs',
      type: 'bidirectional',
      sourceTerm: null,
      terms: ['rucksack', 'tas punggung', 'backpack', 'daypack'],
      active: true,
    },
    {
      id: 'syn_footwear',
      type: 'bidirectional',
      sourceTerm: null,
      terms: ['sneakers', 'sepatu lari', 'trail shoe', 'trainers'],
      active: true,
    },
    {
      id: 'syn_thermos',
      type: 'one_way',
      sourceTerm: 'tumbler',
      terms: ['flask', 'bottle', 'titanium'],
      active: true,
    },
  ];

  const searchRedirects: SearchRedirect[] = [
    {
      id: 'red_returns',
      triggerQueries: ['return policy', 'returns', 'refund', 'kebijakan retur', 'garansi'],
      targetUrl: '/pages/returns-and-lifetime-warranty',
      description: 'Direct warranty and return policy lookups straight to customer service documentation.',
      active: true,
    },
    {
      id: 'red_sizing',
      triggerQueries: ['size guide', 'size chart', 'ukuran', 'fit guide'],
      targetUrl: '/pages/atelier-sizing-guide',
      description: 'Route sizing inquiries directly to garment measurement tables.',
      active: true,
    },
  ];

  const recommendationRules: RecommendationRule[] = [
    {
      productId: 'prod_alpine_shell',
      relatedMode: 'auto_and_manual',
      relatedProductIds: ['prod_cobalt_anorak'],
      complementaryProductIds: ['prod_merino_crew', 'prod_cargo_pant', 'prod_commuter_pack'],
    },
    {
      productId: 'prod_alpine_boot',
      relatedMode: 'auto_and_manual',
      relatedProductIds: ['prod_trail_runner'],
      complementaryProductIds: ['prod_merino_socks', 'prod_cargo_pant'],
    },
    {
      productId: 'prod_trail_runner',
      relatedMode: 'auto_and_manual',
      relatedProductIds: ['prod_alpine_boot'],
      complementaryProductIds: ['prod_merino_socks', 'prod_cobalt_anorak', 'prod_titanium_flask'],
    },
    {
      productId: 'prod_commuter_pack',
      relatedMode: 'auto_and_manual',
      relatedProductIds: ['prod_camera_sling'],
      complementaryProductIds: ['prod_titanium_flask', 'prod_field_lantern'],
    },
  ];

  const defaultSettings: StoreSettings = {
    variantLevelStockAccuracy: true,
    hideOutOfStockProducts: false,
    demoteOutOfStockInSearch: true,
    exactSkuPriority: true,
    semanticHybridSearch: true,
    emptyFilterBehavior: 'hide',
  };

  runInTransaction(db, () => {
    const insertCollection = db.prepare(
      'INSERT INTO collections (handle, title, description) VALUES (?, ?, ?)'
    );
    for (const c of collections) {
      insertCollection.run(c.handle, c.title, c.description);
    }

    const insertProduct = db.prepare(`
      INSERT INTO products (
        id, shopify_gid, handle, title, description, vendor, product_type,
        collections_json, tags_json, metafields_json, image_url,
        rating, review_count, sales_count, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertVariant = db.prepare(`
      INSERT INTO product_variants (
        id, product_id, shopify_variant_gid, sku, title, color, size, material,
        price, compare_at_price, inventory_quantity
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const p of products) {
      insertProduct.run(
        p.id,
        p.shopifyGid,
        p.handle,
        p.title,
        p.description,
        p.vendor,
        p.productType,
        JSON.stringify(p.collections),
        JSON.stringify(p.tags),
        JSON.stringify(p.metafields),
        p.imageUrl,
        p.rating,
        p.reviewCount,
        p.salesCount,
        p.updatedAt
      );
      for (const v of p.variants) {
        insertVariant.run(
          v.id,
          v.productId,
          v.shopifyVariantGid,
          v.sku,
          v.title,
          v.color,
          v.size,
          v.material,
          v.price,
          v.compareAtPrice,
          v.inventoryQuantity
        );
      }
    }

    const insertFilter = db.prepare(`
      INSERT INTO filter_definitions (
        id, key, label, source_type, display_type, position, enabled, collection_handles_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const f of filterDefinitions) {
      insertFilter.run(
        f.id,
        f.key,
        f.label,
        f.sourceType,
        f.displayType,
        f.position,
        f.enabled ? 1 : 0,
        JSON.stringify(f.collectionHandles)
      );
    }

    const insertGroup = db.prepare(`
      INSERT INTO filter_value_groups (id, filter_key, group_label, swatch_hex, raw_values_json)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const g of filterValueGroups) {
      insertGroup.run(g.id, g.filterKey, g.groupLabel, g.swatchHex, JSON.stringify(g.rawValues));
    }

    const insertRule = db.prepare(`
      INSERT INTO merchandising_rules (
        id, name, queries_json, pinned_product_ids_json, buried_product_ids_json, active
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const r of merchandisingRules) {
      insertRule.run(
        r.id,
        r.name,
        JSON.stringify(r.queries),
        JSON.stringify(r.pinnedProductIds),
        JSON.stringify(r.buriedProductIds),
        r.active ? 1 : 0
      );
    }

    const insertSyn = db.prepare(`
      INSERT INTO synonym_groups (id, type, source_term, terms_json, active)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const s of synonymGroups) {
      insertSyn.run(s.id, s.type, s.sourceTerm, JSON.stringify(s.terms), s.active ? 1 : 0);
    }

    const insertRed = db.prepare(`
      INSERT INTO search_redirects (id, trigger_queries_json, target_url, description, active)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const r of searchRedirects) {
      insertRed.run(r.id, JSON.stringify(r.triggerQueries), r.targetUrl, r.description, r.active ? 1 : 0);
    }

    const insertRec = db.prepare(`
      INSERT INTO recommendation_rules (
        product_id, related_mode, related_product_ids_json, complementary_product_ids_json
      ) VALUES (?, ?, ?, ?)
    `);
    for (const rec of recommendationRules) {
      insertRec.run(
        rec.productId,
        rec.relatedMode,
        JSON.stringify(rec.relatedProductIds),
        JSON.stringify(rec.complementaryProductIds)
      );
    }

    db.prepare('INSERT INTO store_settings (id, settings_json) VALUES (1, ?)').run(
      JSON.stringify(defaultSettings)
    );

    // Seed realistic historical co-purchase orders for collaborative filtering + revenue analytics
    const insertOrder = db.prepare(`
      INSERT INTO historical_orders (id, order_total, attributed_to_discovery, product_ids_json, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    const sampleBaskets: Array<{ items: string[]; total: number; discovery: boolean }> = [
      { items: ['prod_alpine_shell', 'prod_merino_crew', 'prod_cargo_pant'], total: 695, discovery: true },
      { items: ['prod_alpine_shell', 'prod_merino_crew'], total: 475, discovery: true },
      { items: ['prod_alpine_boot', 'prod_merino_socks'], total: 403, discovery: true },
      { items: ['prod_trail_runner', 'prod_merino_socks', 'prod_titanium_flask'], total: 366, discovery: true },
      { items: ['prod_commuter_pack', 'prod_titanium_flask', 'prod_camera_sling'], total: 548, discovery: true },
      { items: ['prod_commuter_pack', 'prod_field_lantern'], total: 420, discovery: false },
      { items: ['prod_cobalt_anorak', 'prod_trail_runner'], total: 405, discovery: true },
      { items: ['prod_camera_sling', 'prod_field_lantern'], total: 300, discovery: true },
      { items: ['prod_alpine_shell', 'prod_alpine_boot', 'prod_merino_socks'], total: 743, discovery: true },
    ];

    for (let i = 0; i < sampleBaskets.length; i++) {
      const b = sampleBaskets[i];
      insertOrder.run(
        `ord_${1000 + i}`,
        b.total,
        b.discovery ? 1 : 0,
        JSON.stringify(b.items),
        now
      );
    }

    // Seed initial realistic search & discovery telemetry events (including zero-result queries!)
    const insertEvent = db.prepare(`
      INSERT INTO analytics_events (
        id, event_type, query, result_count, product_id, filter_key, filter_value, revenue_amount, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const searchSamples: Array<{ q: string; results: number; searches: number; clicks: number; clickedProd?: string }> = [
      { q: 'waterproof jacket', results: 3, searches: 48, clicks: 31, clickedProd: 'prod_alpine_shell' },
      { q: 'merino', results: 2, searches: 39, clicks: 27, clickedProd: 'prod_merino_crew' },
      { q: 'vibram trail', results: 1, searches: 34, clicks: 24, clickedProd: 'prod_trail_runner' },
      { q: 'x-pac backpack', results: 1, searches: 29, clicks: 21, clickedProd: 'prod_commuter_pack' },
      { q: 'titanium bottle', results: 1, searches: 22, clicks: 15, clickedProd: 'prod_titanium_flask' },
      { q: 'sleeping bag', results: 0, searches: 14, clicks: 0 },
      { q: 'carbon trekking poles', results: 0, searches: 11, clicks: 0 },
      { q: 'balaclava', results: 0, searches: 8, clicks: 0 },
      { q: 'duffel bag', results: 0, searches: 6, clicks: 0 },
    ];

    for (const sample of searchSamples) {
      for (let s = 0; s < sample.searches; s++) {
        insertEvent.run(
          crypto.randomUUID(),
          'search_query',
          sample.q,
          sample.results,
          null,
          null,
          null,
          null,
          now
        );
      }
      for (let c = 0; c < sample.clicks; c++) {
        insertEvent.run(
          crypto.randomUUID(),
          'search_click',
          sample.q,
          sample.results,
          sample.clickedProd ?? null,
          null,
          null,
          null,
          now
        );
      }
    }

    const filterSamples: Array<{ key: string; val: string; count: number }> = [
      { key: 'color', val: 'Blue', count: 42 },
      { key: 'color', val: 'Black', count: 38 },
      { key: 'size', val: 'M', count: 35 },
      { key: 'metafield.waterproofRating', val: '28,000mm Hydrostatic', count: 29 },
      { key: 'metafield.weightClass', val: 'Ultralight (< 350g)', count: 21 },
    ];

    for (const f of filterSamples) {
      for (let i = 0; i < f.count; i++) {
        insertEvent.run(
          crypto.randomUUID(),
          'filter_applied',
          null,
          null,
          null,
          f.key,
          f.val,
          null,
          now
        );
      }
    }

    for (let i = 0; i < 33; i++) {
      insertEvent.run(
        crypto.randomUUID(),
        'recommendation_click',
        null,
        null,
        'prod_merino_crew',
        null,
        null,
        null,
        now
      );
    }

    db.prepare('INSERT INTO webhook_logs (id, topic, summary, verified_hmac, processed_at) VALUES (?, ?, ?, ?, ?)').run(
      crypto.randomUUID(),
      'bulk_operations/finish',
      'Initial GraphQL Bulk Operation completed: 12 products & 25 variants indexed.',
      1,
      now
    );

    db.prepare('INSERT INTO sync_metadata (id, last_synced_at) VALUES (1, ?)').run(now);
  });
}
