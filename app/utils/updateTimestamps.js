/**
 * Helper function to get the current timestamp in ISO format
 * @returns {string} Current timestamp in ISO format
 */
export function getCurrentTimestamp() {
  return new Date().toISOString();
}

/**
 * Helper function to add updated_at timestamp to an update object
 * @param {Object} updateData - The object with fields to update
 * @returns {Object} The update object with updated_at timestamp added
 */
export function addUpdatedAtTimestamp(updateData) {
  return {
    ...updateData,
    updated_at: getCurrentTimestamp()
  };
} 