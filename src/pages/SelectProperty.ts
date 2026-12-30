import { Page, BrowserContext } from '@playwright/test';
import { BasePage } from '../core/BasePage';
import { ElementActions } from '../utils/ElementActions';
import logger from '../core/Logger';
import { PropertyIdentifier, resolvePropertyIdentifier } from '../utils/PropertyConfig';

export class SelectProperty extends BasePage {
  private elementActions: ElementActions;

  // XPath locator that matches ALL property selection icons/buttons
  // This will get all instances: [0] = first property, [1] = second property, etc.
  private readonly PROPERTY_ICON_LOCATOR = "//i[@class='mdi mdi-login text-info font-size-20']";

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);
  }

  /**
   * Wait for property selection page to load
   */
  async waitForPropertySelectionPageToLoad(timeout: number = 10000): Promise<void> {
    try {
      logger.info('⏳ Waiting for property selection page to load...');

      // Wait for the heading "Select a property to signin!"
      const heading = this.page.locator('text=Select a property');
      await heading.waitFor({ state: 'visible', timeout });

      logger.info('✅ Property selection page loaded');
    } catch (error) {
      logger.error(`Property selection page did not load: ${error}`);
      throw error;
    }
  }

  /**
   * Get all available properties from the page using the property icon locator
   */
  async getAllPropertiesFromPage(): Promise<Array<{ index: number; code: string; name: string }>> {
    try {
      logger.info('📋 Fetching all properties from the page...');

      // Get all property icon elements using XPath
      const propertyIcons = await this.page.locator(this.PROPERTY_ICON_LOCATOR).all();
      const properties: Array<{ index: number; code: string; name: string }> = [];

      logger.info(`Found ${propertyIcons.length} property icons`);

      for (let i = 0; i < propertyIcons.length; i++) {
        try {
          const icon = propertyIcons[i];

          // Current layout (verified 2026-11-20): a table, one <tr> per property with
          // <td>CODE</td><td>Name</td><td><a><i class="mdi mdi-login"/></a></td>. The <a> has no text.
          const row = icon.locator('xpath=ancestor::tr[1]');
          if ((await row.count()) > 0) {
            const cells = (await row.locator('td').allTextContents()).map(c => c.trim());
            if (cells[0]) {
              properties.push({ index: i, code: cells[0].toUpperCase(), name: cells[1] || cells[0] });
              logger.info(`[${i}] ${cells[0]} - ${cells[1] ?? ''}`);
              continue;
            }
          }

          // Older card layout: get the parent button element (usually the icon is inside a button)
          // [last()] = nearest ancestor (union is in document order), so textContent() stays strict-mode safe
          const button = icon.locator('xpath=(ancestor::button | ancestor::div[contains(@class, "btn")] | ancestor::a)[last()]');

          // Get text content from the button or its children
          let text = await button.textContent();
          if (!text) {
            // Fallback: try to get text from sibling elements
            const parent = icon.locator('xpath=..');
            text = await parent.textContent();
          }

          if (!text) continue;

          const cleanText = text.trim();
          if (cleanText.length === 0) continue;

          // Split by newline to get code and name
          const lines = cleanText.split('\n').map(l => l.trim()).filter(l => l.length > 0);

          if (lines.length >= 1) {
            const code = lines[0];
            const name = lines.length > 1 ? lines.slice(1).join(' ') : code;

            // Validate if it looks like a property code
            if (code.length >= 3 && code.length <= 10 && /^[A-Z0-9]+$/i.test(code)) {
              properties.push({
                index: i,
                code: code.toUpperCase(),
                name: name,
              });
              logger.info(`[${i}] ${code} - ${name}`);
            }
          }
        } catch (error) {
          logger.debug(`Error processing property at index ${i}: ${error}`);
        }
      }

      if (properties.length === 0) {
        logger.warn('⚠️ No properties found on the page');
      } else {
        logger.info(`✅ Found ${properties.length} properties`);
      }

      return properties;
    } catch (error) {
      logger.error(`Failed to get all properties: ${error}`);
      throw error;
    }
  }

  /**
   * Select property by index number using the XPath locator
   * Example: selectPropertyAtIndex(0) - selects 1st property icon
   *          selectPropertyAtIndex(1) - selects 2nd property icon
   *          selectPropertyAtIndex(2) - selects 3rd property icon
   */
  async selectPropertyAtIndex(index: number): Promise<void> {
    try {
      logger.info(`🔍 Selecting property at index: ${index}`);

      // Get all property icons
      const propertyIcons = await this.page.locator(this.PROPERTY_ICON_LOCATOR).all();

      if (index < 0 || index >= propertyIcons.length) {
        throw new Error(
          `❌ Invalid index ${index}. Available properties: ${propertyIcons.length} (0-${propertyIcons.length - 1})`
        );
      }

      logger.info(`📍 Found ${propertyIcons.length} properties. Selecting property at index [${index}]`);

      // Get the icon at the specific index
      const selectedIcon = propertyIcons[index];

      // Click on the icon
      logger.info(`🖱️ Clicking property icon at index ${index}...`);
      await selectedIcon.click();
      await this.page.waitForTimeout(2000);

      logger.info(`✅ Successfully clicked property at index: ${index}`);
    } catch (error) {
      logger.error(`Failed to select property by index: ${error}`);
      throw error;
    }
  }

  /**
   * Select property by code/initials
   * Example: selectPropertyByCode('WDUBI') or selectPropertyByCode('WEBIN')
   */
  async selectPropertyByCode(code: string): Promise<void> {
    try {
      logger.info(`🔍 Selecting property by code: ${code}`);

      // Get all properties from the page
      const properties = await this.getAllPropertiesFromPage();

      const property = properties.find(p => p.code.toUpperCase() === code.toUpperCase());

      if (!property) {
        const availableCodes = properties.map(p => p.code).join(', ');
        throw new Error(`❌ Property '${code}' not found. Available: ${availableCodes}`);
      }

      logger.info(`📍 Found property at index [${property.index}]: ${property.code} - ${property.name}`);

      // Click the property at the found index
      await this.selectPropertyAtIndex(property.index);
    } catch (error) {
      logger.error(`Failed to select property by code: ${error}`);
      throw error;
    }
  }

  /**
   * Selects a property after login, but only when the app asks for one.
   *
   * - User has access to a single property: the app skips the "Select a property" page and opens
   *   that property directly. Nothing is clicked; the property code is read from the footer.
   * - Selection page shows a single property: that one is selected, whatever was requested.
   * - Several properties: selects by index or code (defaults to index 0).
   *
   * The property comes from PROPERTY_CODE / PROPERTY_INDEX in config/.env.<ENV> when set
   * (see src/utils/PropertyConfig.ts); `propertyIdentifier` is only the fallback.
   *
   * @param propertyIdentifier - fallback index (0, 1, 2) or code ('WDUBI', 'WEBIN', 'WEBBE')
   * @param timeout - how long to wait for the selection page or the app home
   * @param ignoreEnv - true to use `propertyIdentifier` even when the env file sets a property
   * @returns the selected property code, when it can be determined
   */
  async selectPropertyIfRequired(
    requestedProperty?: PropertyIdentifier,
    timeout: number = 15000,
    ignoreEnv = false
  ): Promise<string | undefined> {
    const propertyIdentifier = resolvePropertyIdentifier(requestedProperty, ignoreEnv);
    // The "Select a property" heading can flash briefly even when the app then auto-selects the
    // only property, so wait for real property icons or the app home footer instead of the heading.
    const propertyIcons = this.page.locator(this.PROPERTY_ICON_LOCATOR);
    const appHome = this.page.getByText(/Property Id:/i).first();
    const autoSelected = async (): Promise<string | undefined> => {
      const code = await this.getCurrentPropertyCode();
      logger.info(`📍 Single property, auto-selected by the app${code ? `: ${code}` : ''} (no selection needed)`);
      return code;
    };

    try {
      await propertyIcons.first().or(appHome).first().waitFor({ state: 'visible', timeout });
    } catch {
      logger.warn('Neither property icons nor the app home appeared, may already be logged in');
      return this.getCurrentPropertyCode();
    }

    if (await appHome.isVisible()) {
      return autoSelected();
    }

    // A single icon may be on its way to an auto-redirect; give the app a moment before clicking.
    if ((await propertyIcons.count()) === 1) {
      const redirected = await appHome.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false);
      if (redirected) {
        return autoSelected();
      }
    }

    await this.listAllProperties();
    const properties = await this.getAllPropertiesFromPage();
    let selectedCode: string | undefined;

    if (properties.length === 1) {
      logger.info(`📍 Only one property available (${properties[0].code}), selecting it`);
      await this.selectPropertyAtIndex(0);
      selectedCode = properties[0].code;
    } else if (propertyIdentifier === undefined) {
      logger.info('📍 No property specified, selecting first property (index 0)');
      await this.selectPropertyAtIndex(0);
      selectedCode = properties[0]?.code;
    } else if (typeof propertyIdentifier === 'number') {
      await this.selectPropertyAtIndex(propertyIdentifier);
      selectedCode = properties[propertyIdentifier]?.code;
    } else {
      await this.selectPropertyByCode(propertyIdentifier);
      selectedCode =
        properties.find(p => p.code.toUpperCase() === propertyIdentifier.toUpperCase())?.code ??
        propertyIdentifier.toUpperCase();
    }

    return selectedCode ?? this.getCurrentPropertyCode();
  }

  /**
   * Reads the current property code from the footer ("Property Id: XXXX").
   */
  async getCurrentPropertyCode(): Promise<string | undefined> {
    const footerText = await this.page.getByRole('contentinfo').textContent().catch(() => null);
    return footerText?.match(/Property Id:\s*([A-Za-z0-9_-]+)/i)?.[1];
  }

  /**
   * List all available properties
   */
  async listAllProperties(): Promise<void> {
    try {
      const properties = await this.getAllPropertiesFromPage();

      if (properties.length === 0) {
        logger.info('📭 No properties available');
        return;
      }

      logger.info('📋 Available Properties:');
      logger.info('─'.repeat(60));
      properties.forEach((prop) => {
        logger.info(`[${prop.index}] ${prop.code.padEnd(10)} - ${prop.name}`);
      });
      logger.info('─'.repeat(60));
    } catch (error) {
      logger.error(`Failed to list properties: ${error}`);
      throw error;
    }
  }

  /**
   * Get all properties from page
   */
  async getAllPropertiesForTest(): Promise<Array<{ index: number; code: string; name: string }>> {
    return this.getAllPropertiesFromPage();
  }

  /**
   * Get current URL
   */
  getCurrentURL(): string {
    return this.page.url();
  }
}

