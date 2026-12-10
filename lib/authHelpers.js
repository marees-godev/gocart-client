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

/**
 * Evaluates password requirements dynamically and returns rule states,
 * remaining missing items, and a strength summary.
 */
export function getPasswordRequirements(password = '') {
    const val = String(password || '');
    const rules = [
        { key: 'length', label: '8+ chars', hint: '8+ characters', met: val.length >= 8 },
        { key: 'upper', label: 'Uppercase (A-Z)', hint: 'uppercase letter', met: /[A-Z]/.test(val) },
        { key: 'number', label: 'Number (0-9)', hint: 'number', met: /\d/.test(val) },
        { key: 'special', label: 'Special (!@#$)', hint: 'special character', met: /[^A-Za-z0-9]/.test(val) },
    ];

    const metCount = rules.filter((r) => r.met).length;
    const missing = rules.filter((r) => !r.met).map((r) => r.hint);

    return {
        rules,
        metCount,
        totalCount: rules.length,
        allMet: metCount === rules.length,
        missing,
        placeholder: 'e.g. GoCart@1 (6+ chars, A-Z, 0-9, !@#)',
    };
}

/**
 * Fetches the authenticated user's profile (with a short timeout so slow networks
 * never block login) and updates Redux/localStorage before greeting the user.
 */
export async function resolveHydratedUser(baseUser, token, dispatch, setAuthAction, fetchMeFn, timeoutMs = 2000) {
    let resolved = { ...baseUser };
    try {
        const res = await Promise.race([
            fetchMeFn(),
            new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs)),
        ]);
        if (res?.me) {
            const me = res.me;
            const fullName = `${me.firstName || ''} ${me.lastName || ''}`.trim();
            resolved = {
                ...resolved,
                ...me,
                role: me.role || resolved.role,
                name: fullName || me.username || resolved.name || me.email?.split('@')[0] || '',
                firstName: me.firstName || resolved.firstName || '',
                lastName: me.lastName || resolved.lastName || '',
                avatar: me.avatarUrl || resolved.avatar || null,
                avatarUrl: me.avatarUrl || resolved.avatarUrl || null,
            };
            if (typeof window !== 'undefined') {
                localStorage.setItem('user', JSON.stringify(resolved));
            }
            dispatch(setAuthAction({ user: resolved, token }));
        }
    } catch {
        // Fall back to baseUser if profile hydration fails
    }
    return resolved;
}

/**
 * Picks the best human-friendly name for welcome toasts, avoiding generic "User".
 */
export function getWelcomeDisplayName(user, fallback = 'Shopper') {
    const first = user?.firstName?.trim();
    if (first) return first;
    const username = user?.username?.trim();
    if (username) return username;
    const name = user?.name?.trim();
    if (name && name.toLowerCase() !== 'user') return name;
    const emailPrefix = user?.email?.split('@')[0]?.trim();
    if (emailPrefix) return emailPrefix;
    return fallback;
}
