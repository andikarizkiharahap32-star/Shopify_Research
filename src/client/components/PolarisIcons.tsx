import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

/** Search & Discovery app icon */
export const SearchDiscoveryAppIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" className={className}>
    <rect width="20" height="20" rx="4.5" fill="#DCE8FA" />
    <rect x="0.5" y="0.5" width="19" height="19" rx="4" stroke="#B6CEF2" />
    <circle cx="9.2" cy="9.2" r="4.1" stroke="#3662B8" strokeWidth="1.75" fill="#FFFFFF" />
    <circle cx="9.2" cy="9.2" r="1.6" fill="#6E94DB" />
    <path d="M12.4 12.4L15.2 15.2" stroke="#3662B8" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);

/** Crisp monochrome Search & Discovery sidebar square badge */
export const SearchDiscoverySidebarIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <rect x="1" y="1" width="14" height="14" rx="3" fill="#202223" />
    <circle cx="7.4" cy="7.4" r="2.8" stroke="#FFFFFF" strokeWidth="1.4" />
    <path d="M9.6 9.6L11.7 11.7" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** Minimal Polaris search magnifier (1.6px clean stroke, zero clutter) */
export const PolarisSearchIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" className={className}>
    <circle cx="8.75" cy="8.75" r="5.25" stroke="currentColor" strokeWidth="1.75" />
    <path d="M12.75 12.75L16.75 16.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
  </svg>
);

/** Exact 3-bar mini chart icon shown in the top-right of Shopify Analytics KPI cards */
export const PolarisBarChartIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <rect x="2.2" y="8.5" width="2.4" height="5.3" rx="0.8" fill="currentColor" />
    <rect x="6.8" y="3.2" width="2.4" height="10.6" rx="0.8" fill="currentColor" />
    <rect x="11.4" y="5.8" width="2.4" height="8" rx="0.8" fill="currentColor" />
  </svg>
);

/** Subtle 6-dot Polaris drag grip */
export const PolarisDragIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <circle cx="5.5" cy="4" r="1.15" fill="currentColor" />
    <circle cx="10.5" cy="4" r="1.15" fill="currentColor" />
    <circle cx="5.5" cy="8" r="1.15" fill="currentColor" />
    <circle cx="10.5" cy="8" r="1.15" fill="currentColor" />
    <circle cx="5.5" cy="12" r="1.15" fill="currentColor" />
    <circle cx="10.5" cy="12" r="1.15" fill="currentColor" />
  </svg>
);

export const PolarisBackArrowIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" className={className}>
    <path d="M15.5 10H4.5M4.5 10L9.2 5.3M4.5 10L9.2 14.7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const PolarisCloseIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <path d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const PolarisHomeIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <path d="M2.5 7.2L8 2.5L13.5 7.2V13.2C13.5 13.6 13.1 14 12.7 14H9.8V10.2H6.2V14H3.3C2.9 14 2.5 13.6 2.5 13.2V7.2Z" fill="currentColor" />
  </svg>
);

export const PolarisOrdersIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <path d="M3 2.5H13C13.6 2.5 14 2.9 14 3.5V12.5C14 13.1 13.6 13.5 13 13.5H3C2.4 13.5 2 13.1 2 12.5V3.5C2 2.9 2.4 2.5 3 2.5ZM3.5 8.5V12H12.5V8.5H10.3C9.9 9.5 9 10.2 8 10.2C7 10.2 6.1 9.5 5.7 8.5H3.5Z" fill="currentColor" />
  </svg>
);

export const PolarisProductsIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <path d="M8.5 2H3.5C2.7 2 2 2.7 2 3.5V8.5L7.6 14.1C8.2 14.7 9.1 14.7 9.7 14.1L14.1 9.7C14.7 9.1 14.7 8.2 14.1 7.6L8.5 2ZM5.3 6.3C4.7 6.3 4.3 5.9 4.3 5.3C4.3 4.7 4.7 4.3 5.3 4.3C5.9 4.3 6.3 4.7 6.3 5.3C6.3 5.9 5.9 6.3 5.3 6.3Z" fill="currentColor" />
  </svg>
);

export const PolarisCustomersIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <circle cx="8" cy="5.2" r="2.7" fill="currentColor" />
    <path d="M3 13.5C3 11 5.2 9.2 8 9.2C10.8 9.2 13 11 13 13.5V14H3V13.5Z" fill="currentColor" />
  </svg>
);

export const PolarisContentIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <rect x="2" y="2.5" width="12" height="11" rx="2" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="5.8" cy="6" r="1.2" fill="currentColor" />
    <path d="M3.5 11.8L6.8 8.6L9.1 10.6L10.8 9.1L12.7 11.8H3.5Z" fill="currentColor" />
  </svg>
);

export const PolarisMarketingIcon: React.FC<IconProps> = ({ size = 28, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <circle cx="11.5" cy="11.5" r="6.5" stroke="currentColor" strokeWidth="1.9" />
    <circle cx="11.5" cy="11.5" r="2.8" stroke="currentColor" strokeWidth="1.9" />
    <path d="M13 13L18.5 15.2L15.8 16.3L14.7 19L13 13Z" fill="currentColor" />
  </svg>
);

export const PolarisDiscountsIcon: React.FC<IconProps> = ({ size = 28, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <path d="M8 1.8L9.6 3.1L11.7 2.9L12.4 4.9L14.2 5.9L13.7 8L14.2 10.1L12.4 11.1L11.7 13.1L9.6 12.9L8 14.2L6.4 12.9L4.3 13.1L3.6 11.1L1.8 10.1L2.3 8L1.8 5.9L3.6 4.9L4.3 2.9L6.4 3.1L8 1.8Z" fill="currentColor" />
    <path d="M5.7 10.3L10.3 5.7" stroke="#EBEBEB" strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="6.2" cy="6.2" r="0.9" fill="#EBEBEB" />
    <circle cx="9.8" cy="9.8" r="0.9" fill="#EBEBEB" />
  </svg>
);

/** Filled rounded-square Online Store icon matching Shopify sidebar screenshot */
export const PolarisStoreIcon: React.FC<IconProps> = ({ size = 28, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" />
    <path d="M6.5 10.5L7.6 7.3C7.8 6.8 8.2 6.5 8.7 6.5H15.3C15.8 6.5 16.2 6.8 16.4 7.3L17.5 10.5H6.5Z" stroke="#FFFFFF" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M7.5 10.5V16.5C7.5 17 7.9 17.4 8.4 17.4H15.6C16.1 17.4 16.5 17 16.5 16.5V10.5" stroke="#FFFFFF" strokeWidth="1.4" />
    <path d="M10.4 17.4V13.8H13.6V17.4" stroke="#FFFFFF" strokeWidth="1.3" />
  </svg>
);

/** Filled rounded-square Shopify Inbox icon matching screenshot */
export const PolarisInboxIcon: React.FC<IconProps> = ({ size = 28, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" />
    <path d="M14.6 8.3C14 7.7 13 7.4 11.9 7.4C10.3 7.4 9.2 8.2 9.2 9.4C9.2 10.6 10.2 11.1 11.8 11.4L12.6 11.6C13.8 11.8 14.4 12.2 14.4 13C14.4 13.9 13.5 14.5 12.1 14.5C10.8 14.5 9.8 14 9.1 13.2" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M7.5 16.5H14.5" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/** Filled rounded-square Shopify Forms icon matching screenshot */
export const PolarisFormsIcon: React.FC<IconProps> = ({ size = 28, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" />
    <rect x="7" y="7" width="10" height="10" rx="1.5" stroke="#FFFFFF" strokeWidth="1.4" />
    <path d="M9.5 10H14.5M9.5 12.5H14.5M9.5 15H12.5" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

/** Filled rounded-square Shopify Email icon matching screenshot */
export const PolarisEmailIcon: React.FC<IconProps> = ({ size = 28, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" />
    <rect x="6.5" y="7.5" width="11" height="9" rx="1.5" stroke="#FFFFFF" strokeWidth="1.4" />
    <path d="M7 8.5L12 12.5L17 8.5" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const PolarisBellIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <path d="M8 2C5.9 2 4.3 3.6 4.3 5.7V8.4L3.1 10.4C2.9 10.8 3.2 11.3 3.7 11.3H12.3C12.8 11.3 13.1 10.8 12.9 10.4L11.7 8.4V5.7C11.7 3.6 10.1 2 8 2Z" stroke="currentColor" strokeWidth="1.4" />
    <path d="M6.4 12.5C6.7 13.3 7.3 13.7 8 13.7C8.7 13.7 9.3 13.3 9.6 12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const PolarisPinIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <path d="M5.5 2.5H10.5L9.8 6.8L11.8 8.5V9.5H8.6V13.8L8 14.5L7.4 13.8V9.5H4.2V8.5L6.2 6.8L5.5 2.5Z" fill="currentColor" />
  </svg>
);

export const PolarisDotsIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <circle cx="3.5" cy="8" r="1.25" fill="currentColor" />
    <circle cx="8" cy="8" r="1.25" fill="currentColor" />
    <circle cx="12.5" cy="8" r="1.25" fill="currentColor" />
  </svg>
);

export const PolarisChevronRightIcon: React.FC<IconProps> = ({ size = 12, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 12 12" fill="none" className={className}>
    <path d="M4.5 2.5L8 6L4.5 9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
