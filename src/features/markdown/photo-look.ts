/**
 * How large a photo between the words of a plan is, and where it stands. In the text this is the
 * title of the image, such as `![](photo:ID "50% left")`, so other apps show the photo as usual.
 */
export type PhotoSide = 'left' | 'center' | 'right';
export type PhotoLook = {
  /** Of the width of the text, in percent. */
  width: number;
  side: PhotoSide;
};

export const FULL_WIDTH = 100;
export const MIN_WIDTH = 20;
/** Words beside a wider photo would have no room. */
export const MAX_WIDTH_BESIDE = 65;

const LOOK = /^(\d{1,3})%(?: (left|center|right))?$/;

const limit = (width: number, most: number) => Math.min(most, Math.max(MIN_WIDTH, width));

export function readPhotoLook(title: string | null | undefined): PhotoLook | undefined {
  const [, width, side = 'center'] = LOOK.exec(title ?? '') ?? [];
  return width === undefined
    ? undefined
    : { width: limit(Number(width), FULL_WIDTH), side: side as PhotoSide };
}

export const writePhotoLook = ({ width, side }: PhotoLook): string =>
  side === 'center' ? `${width}%` : `${width}% ${side}`;

/** The nearest allowed width. It stops at the usual sizes, which are easier to hit than 49%. */
export function snapWidth(width: number, hasTextBeside: boolean): number {
  const limited = limit(Math.round(width), hasTextBeside ? MAX_WIDTH_BESIDE : FULL_WIDTH);
  const near = [25, 33, 50, 75, FULL_WIDTH].find((usual) => Math.abs(usual - limited) < 3);
  return near === undefined || (hasTextBeside && near > MAX_WIDTH_BESIDE) ? limited : near;
}
