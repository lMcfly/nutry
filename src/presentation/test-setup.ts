import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { forgetMeal } from './transitions/weekSelection';

// jsdom n'implémente pas le défilement.
Element.prototype.scrollIntoView = () => undefined;
window.scrollTo = () => undefined;
// ...ni la capture de pointeur.
Element.prototype.setPointerCapture = () => undefined;

afterEach(() => {
  cleanup();
  forgetMeal();
});
