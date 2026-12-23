import type { Speaker } from '../-components/sceneRegistry'

/**
 * The hedgehogs you can talk to on the street. Positions are pixels in the character's picture.
 * The clerk and the barista are painted into their shops, so they need an outline of their own.
 */
export const cast = {
  hawg: { piece: 'experience', name: 'Hawg', headX: 108 },
  projects: { piece: 'pet', name: 'Personal Projects', headX: 172 },
  clerk: {
    piece: 'application',
    name: 'Clerk',
    headX: 596,
    outline:
      'M604 308L610 308L618 308L622 310L626 308L638 314L642 314L650 318L654 324L660 326L670 338L684 364L686 370L686 384L690 390L688 390L694 404L692 406L696 412L696 424L702 430L702 434L698 436L630 436L612 456L602 456L600 452L600 448L610 440L608 436L558 436L554 438L546 452L544 452L534 452L534 352L536 348L542 348L546 344L550 342L554 340L556 334L566 324L572 322L580 314L586 312L594 312L598 308Z',
  },
  barista: {
    piece: 'personal',
    name: 'Barista',
    headX: 497,
    outline:
      'M474 298L484 300L488 302L490 300L496 304L500 304L504 306L510 308L512 310L524 316L526 320L530 322L536 332L544 336L550 344L552 352L546 362L548 366L550 380L552 382L554 388L558 390L562 390L568 388L578 388L584 394L584 404L580 408L500 408L498 410L500 412L502 416L500 422L498 424L492 424L482 420L474 408L400 408L396 404L396 402L398 398L398 394L400 390L400 380L402 376L404 358L408 350L408 344L420 324L424 320L426 316L436 312L440 308L446 308L450 304L456 304L458 302L464 302L466 300Z',
  },
  stranger: { piece: 'temp1_with_table', name: '???', headX: 100 },
  dj: { piece: 'temp2', name: 'DJ Hog', headX: 146 },
} satisfies Record<string, Speaker>
