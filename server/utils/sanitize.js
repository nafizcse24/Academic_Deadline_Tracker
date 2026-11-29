/**
 * Utility functions for input sanitization and regex escaping.
 */

/**
 * Safely escapes all special regular expression characters in a user-supplied string
 * to prevent ReDoS, syntax errors, and regex injection crashes.
 * @param {string} str - Raw user input string
 * @returns {string} - Escaped string safe for new RegExp()
 */
const escapeRegex = (str) => {
  if (typeof str !== 'string') return '';
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

module.exports = {
  escapeRegex,
};
