import { expect, test } from '@playwright/test';
import { builtPage } from './pages';
import { askTheReference } from './reference-answers';
import { describeMoment, referenceViews, type ReferenceView } from './reference-views';
import { recordPicture } from './review-records';
import { pageOfViews, type PageOfViews } from './scene-page';

// Every view is drawn from the working files, by the same browser on the same machine and
// through the same frames as the reference build's picture of it, and the two go on the review
// page. A picture that has changed is reported there; only a page that cannot draw the view fails.

const MOST_MOMENTS_IN_A_VIEW = 100;
const VIEWS_TO_A_PAGE = 5;

function inPages(views: ReferenceView[]): ReferenceView[][] {
  const pages: ReferenceView[][] = [];
  for (let first = 0; first < views.length; first += VIEWS_TO_A_PAGE) {
    pages.push(views.slice(first, first + VIEWS_TO_A_PAGE));
  }
  return pages;
}

function drawInTurn(views: ReferenceView[]): void {
  let working: PageOfViews;
  let reference: PageOfViews | null = null;

  test.beforeAll(({ browser }) => {
    working = pageOfViews(browser, builtPage, views);
  });
  test.afterAll(async () => {
    await working.close();
    await reference?.close();
  });

  for (const [place, view] of views.entries()) {
    const tag = view.inQuickCheck ? '@quick' : [];
    test(`${view.name}: ${view.shows}`, { tag }, async ({ browser }) => {
      const question = { name: view.name, askedBy: JSON.stringify(views.slice(0, place + 1)) };
      const before = await askTheReference(browser, question, async (page) => {
        reference ??= pageOfViews(browser, page, views);
        const { pictures, problems } = await reference.draw(view);
        if (problems.length > 0) throw new Error(`problems in its page: ${problems.join('; ')}`);
        return pictures;
      });
      const after = await working.draw(view);

      for (const [index, moment] of view.moments.entries()) {
        recordPicture(
          {
            order: referenceViews.indexOf(view) * MOST_MOMENTS_IN_A_VIEW + index,
            name: view.name,
            shows: view.shows,
            when: describeMoment(moment),
          },
          before?.[index] ?? null,
          after.pictures[index],
        );
      }
      expect(after.problems, 'problems in the page').toEqual([]);
    });
  }
}

// (The views of the quick check share pages with one another alone: it would else draw others to get to them.)
const quick = referenceViews.filter(({ inQuickCheck }) => inQuickCheck);
const others = referenceViews.filter(({ inQuickCheck }) => !inQuickCheck);

for (const views of [...inPages(quick), ...inPages(others)]) {
  // (without a name, so that a view is still named as it was)
  test.describe(() => {
    test.describe.configure({ mode: 'default' });
    drawInTurn(views);
  });
}
