import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { checkErrors } from '../support';

/*
 * Runs in CI against the real console image for each OpenShift target, pointed at a kind cluster
 * seeded with integration-tests/kind/fixtures.yaml, with this PR's build loaded as a dynamic plugin.
 *
 * The point is the failure the build cannot see. A bundle built against the wrong shared-module
 * contract compiles, lints and unit-tests clean, then the console skips it at runtime and every
 * /autoshift route 404s. Only a browser loading the plugin into that release's console notices, so
 * every test here first proves the route resolved to the plugin, then that the page rendered
 * fixture data through the console's k8s watches.
 *
 * Navigation goes straight to each route rather than through the sidebar: the nav items live in
 * the Fleet management (acm) perspective, which the MCE plugin declares and kind does not have.
 * The sidebar is covered by integration-tests/tests on a real hub.
 */

// The console offers a guided tour on first load, as a modal over whatever page was requested.
const dismissTour = async (page: Page) => {
  await page.addLocatorHandler(
    page.getByTestId('tour-step-footer-secondary').filter({ hasText: 'Skip tour' }),
    async (skip) => {
      await skip.click();
    },
  );
};

const open = async (page: Page, path: string, title: string) => {
  await dismissTour(page);
  await page.goto(path);
  // Checked first and on its own: if the plugin did not load, this is the whole story.
  await expect(page.getByText('404: Page Not Found'), `${path} did not resolve`).toHaveCount(0);
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
};

test.afterEach(async ({ page }) => {
  await checkErrors(page);
});

test('fleet page summarises the deployment and flags the cluster that needs attention', async ({
  page,
}) => {
  await open(page, '/autoshift/fleet', 'AutoShift fleet');
  const attention = page.getByRole('grid', { name: 'Clusters needing attention' });
  await expect(attention.getByText('worker-2')).toBeVisible();
  await expect(attention.getByText('worker-1')).toHaveCount(0);
});

test('clusters page lists every cluster the deployment owns', async ({ page }) => {
  await open(page, '/autoshift/clusters', 'Clusters');
  const table = page.getByRole('grid', { name: 'Clusters' });
  for (const name of ['local-cluster', 'worker-1', 'worker-2']) {
    await expect(table.getByText(name, { exact: true })).toBeVisible();
  }
});

test('cluster sets page lists both sets', async ({ page }) => {
  await open(page, '/autoshift/cluster-sets', 'Cluster sets');
  for (const name of ['hub', 'workers']) {
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
  }
});

test('components page shows the Argo CD-delivered component', async ({ page }) => {
  await open(page, '/autoshift/components', 'Components');
  const table = page.getByRole('grid', { name: 'Components' });
  // The cell, not just the text: "logging" also appears as the component's gating-label chip.
  await expect(table.getByRole('gridcell', { name: 'logging', exact: true })).toBeVisible();
});
