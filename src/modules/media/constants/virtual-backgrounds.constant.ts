/**
 * Static catalog. Set imagePath to the EXACT object key uploaded to the R2 bucket.
 * The paths below are a proposed layout, NOT verified existing R2 objects.
 * Do not add the CDN host here; MediaService converts paths to full URLs.
 */
export const VIRTUAL_BACKGROUNDS: ReadonlyArray<{
  id: string;
  name: string;
  imagePath: string | null;
}> = [
  { id: '1', name: 'background 1', imagePath: '/system/image/virtual-background/1.png' },
  { id: '2', name: 'background 2', imagePath: '/system/image/virtual-background/2.png' },
  { id: '3', name: 'background 3', imagePath: '/system/image/virtual-background/3.png' },
  { id: '4', name: 'background 4', imagePath: '/system/image/virtual-background/4.png' },
  { id: '5', name: 'background 5', imagePath: '/system/image/virtual-background/5.png' },
  { id: '6', name: 'background 6', imagePath: '/system/image/virtual-background/6.png' },
  { id: '7', name: 'background 7', imagePath: '/system/image/virtual-background/7.png' },
];
