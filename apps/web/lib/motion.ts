/**
 * Animations play for everyone, whatever the system asks: the owner's choice for this site.
 * The button of the home page turns them off, and that choice is remembered.
 */
export const MOTION_KEY = 'pcb-motion';

/** The attribute is set before the first paint from what the visitor chose earlier. */
export const reducedMotion = () => document.documentElement.dataset.motion === 'off';
