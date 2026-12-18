import { expect, test, type Page } from '@playwright/test';

/** Plays the local seat simply: take a Garde sans if possible, never announce, first legal card. */
async function playMyTurn(page: Page): Promise<void> {
  const bid = page.getByRole('region', { name: 'Votre enchère' });
  if (await bid.isVisible()) {
    const gardeSans = bid.getByRole('button', { name: 'Garde sans' });
    await (
      (await gardeSans.isVisible()) ? gardeSans : bid.getByRole('button', { name: 'Passer' })
    ).click();
    return;
  }
  const chelem = page.getByRole('button', { name: 'Ne pas annoncer' });
  if (await chelem.isVisible()) return chelem.click();
  // Cards are lit before our turn too, to be preselected: only play when told to.
  if (!(await page.getByText('À vous de jouer').isVisible())) return;
  const playable = page
    .getByRole('list', { name: 'Votre main' })
    .getByRole('button', { disabled: false });
  if ((await playable.count()) > 0) await playable.last().click({ timeout: 2000 });
}

test('create a table, fill it with bots and play a deal to its score', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Votre pseudo').fill('Alice');
  await page.getByRole('button', { name: 'Créer une table' }).click();
  await expect(page).toHaveURL(/\/salle\/[A-Z0-9]{6}$/);

  for (let i = 0; i < 3; i++)
    await page.getByRole('button', { name: 'Ajouter un bot' }).first().click();
  await page.getByRole('combobox', { name: 'Vitesse des bots' }).selectOption('fast');
  await page.getByRole('button', { name: 'Lancer la partie' }).click();
  await expect(page.getByRole('list', { name: 'Votre main' })).toBeVisible();

  const result = page.getByRole('region', { name: 'Fin de la donne' });
  const cancelled = page.getByRole('heading', { name: 'Donne annulée' });
  const next = page.getByRole('button', { name: 'Continuer' });
  for (let step = 0; step < 400; step++) {
    // A cancelled deal (petit sec, all passed) has no score: on to the next one.
    if (await cancelled.isVisible()) {
      await next.click();
      await expect(result).toBeHidden();
    } else if (await result.isVisible()) break;
    await playMyTurn(page);
    await page.waitForTimeout(250);
  }
  await expect(result).toBeVisible();
  // Nothing may lie over the result's buttons, in a low window too.
  for (const size of [
    { width: 1280, height: 720 },
    { width: 1000, height: 480 },
    { width: 700, height: 900 },
    { width: 375, height: 812 },
  ]) {
    await page.setViewportSize(size);
    await next.click({ trial: true, timeout: 5000 });
  }
  await next.click();
  await expect(result).toBeHidden();
});
