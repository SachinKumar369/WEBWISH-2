import logger from '../core/Logger';

/**
 * Property to select after login, configured per environment in `config/.env.<ENV>`.
 *
 *   PROPERTY_CODE=WEBMI    # property code shown on the "Select a property" page (preferred)
 *   PROPERTY_INDEX=2       # 0-based position of the property icon on that page
 *
 * When both are set, PROPERTY_CODE wins. When neither is set, the value passed by the spec
 * (or index 0) is used, as before.
 */
export type PropertyIdentifier = number | string;

/**
 * Reads the property configured in the environment file.
 * @returns the property code, the property index, or undefined when nothing is configured
 */
export function getEnvPropertyIdentifier(): PropertyIdentifier | undefined {
  const code = process.env.PROPERTY_CODE?.trim();
  if (code) {
    return code.toUpperCase();
  }

  const rawIndex = process.env.PROPERTY_INDEX?.trim();
  if (rawIndex) {
    const index = Number(rawIndex);
    if (!Number.isInteger(index) || index < 0) {
      throw new Error(`PROPERTY_INDEX must be a whole number >= 0, got '${rawIndex}'`);
    }
    return index;
  }

  return undefined;
}

/**
 * Decides which property to select: the environment setting wins over the spec's value.
 * @param requested - property index or code passed by the spec (fallback only)
 * @param ignoreEnv - true for specs that test property selection itself and must use `requested`
 */
export function resolvePropertyIdentifier(
  requested?: PropertyIdentifier,
  ignoreEnv = false
): PropertyIdentifier | undefined {
  if (ignoreEnv) {
    return requested;
  }

  const fromEnv = getEnvPropertyIdentifier();
  if (fromEnv === undefined) {
    return requested;
  }

  if (requested !== undefined && requested !== fromEnv) {
    logger.info(`🏢 Property from env (${describeProperty(fromEnv)}) overrides spec value (${describeProperty(requested)})`);
  } else {
    logger.info(`🏢 Property from env: ${describeProperty(fromEnv)}`);
  }
  return fromEnv;
}

function describeProperty(id: PropertyIdentifier): string {
  return typeof id === 'number' ? `index ${id}` : `code ${id}`;
}
