/**
 * Shared RoomFit interaction styles: a quick ease-out step on hover and a
 * small press on click. Transform and colour only; reduced motion rests.
 */
export const pressable =
    'transition-[transform,background-color,color] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100';

/** A springier press for the one primary action on a surface. */
export const springPress =
    'transition-[transform,background-color,color] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-[0.96] active:duration-75 motion-reduce:transition-none motion-reduce:active:scale-100';
