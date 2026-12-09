/**
 * Checks whether an authentication error message indicates that no account
 * exists for the provided credentials/identifier.
 */
export function isAccountNotFoundError(message = '') {
    const msg = String(message).toLowerCase();
    if (!msg) return false;

    return (
        msg.includes('not found') ||
        msg.includes('no account') ||
        msg.includes('does not exist') ||
        msg.includes("doesn't exist") ||
        msg.includes('not registered') ||
        msg.includes('unregistered') ||
        msg.includes('please register') ||
        msg.includes('please sign up') ||
        msg.includes('no user') ||
        msg.includes('unknown user') ||
        msg.includes('unknown email')
    );
}
