// Cross-subdomain storage helper for *.shopviotor.com
// Keeps login sessions, cart items, and post-login redirect URLs in sync
// across shopviotor.com, www.shopviotor.com, and <vendor>.shopviotor.com.

const ROOT_DOMAIN = 'shopviotor.com';
const TOKEN_KEY = 'viotor_token';
const USER_KEY = 'viotor_user';
const CART_KEY = 'viotor_cart';
const POST_AUTH_URL_KEY = 'viotor_post_auth_url';

const getCookieDomain = () => {
  if (typeof window === 'undefined') return null;
  const host = window.location.hostname.toLowerCase();
  if (host === ROOT_DOMAIN || host.endsWith('.' + ROOT_DOMAIN)) {
    return '.' + ROOT_DOMAIN;
  }
  return null;
};

export const setSharedCookie = (name, value, maxAgeSeconds = 2592000) => {
  if (typeof document === 'undefined') return;
  const domain = getCookieDomain();
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  let cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax`;
  if (domain) cookie += `; domain=${domain}`;
  if (isHttps) cookie += '; Secure';
  document.cookie = cookie;
};

export const getSharedCookie = (name) => {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(';');
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i].trim();
    if (part.startsWith(prefix)) {
      try {
        return decodeURIComponent(part.slice(prefix.length));
      } catch {
        return part.slice(prefix.length);
      }
    }
  }
  return null;
};

export const removeSharedCookie = (name) => {
  if (typeof document === 'undefined') return;
  const domain = getCookieDomain();
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  const secureFlag = isHttps ? '; Secure' : '';
  // Expire both host-only and wildcard-domain cookies
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax${secureFlag}`;
  if (domain) {
    document.cookie = `${name}=; path=/; domain=${domain}; max-age=0; SameSite=Lax${secureFlag}`;
  }
};

// ─── Auth Token ───────────────────────────────────────────────────────────────

export const getAuthToken = () => {
  const cookieToken = getSharedCookie(TOKEN_KEY);
  const localToken = localStorage.getItem(TOKEN_KEY);

  if (cookieToken) {
    if (localToken !== cookieToken) {
      localStorage.setItem(TOKEN_KEY, cookieToken);
    }
    return cookieToken;
  }

  // Seamlessly migrate existing localStorage-only sessions into the shared cookie
  if (localToken) {
    setSharedCookie(TOKEN_KEY, localToken, 2592000);
    return localToken;
  }

  return null;
};

export const setAuthToken = (token) => {
  if (!token) return;
  localStorage.setItem(TOKEN_KEY, token);
  setSharedCookie(TOKEN_KEY, token, 2592000); // 30 days
};

export const clearAuthStorage = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem('admin_2fa_verified');
  removeSharedCookie(TOKEN_KEY);
};

// ─── Cart Sync ────────────────────────────────────────────────────────────────

const compactCartItem = (item, includeImage = true) => {
  const compact = {
    product_id: item.product_id || item.id,
    id: item.id || item.product_id,
    uuid: item.uuid || item.product_id || item.id,
    name: item.name,
    price: item.price,
    sku: item.sku || null,
    quantity: item.quantity,
    stock_quantity: item.stock_quantity,
  };
  if (includeImage && item.primary_image) {
    compact.primary_image = item.primary_image;
  }
  if (item.store) {
    compact.store = {
      id: item.store.id,
      uuid: item.store.uuid,
      name: item.store.name,
      slug: item.store.slug,
      is_verified: item.store.is_verified,
      momo_number: item.store.momo_number,
      momo_account_name: item.store.momo_account_name,
      momo_network: item.store.momo_network,
      whatsapp: item.store.whatsapp,
      phone: item.store.phone,
      paystack_subaccount_code: item.store.paystack_subaccount_code,
    };
  }
  return compact;
};

export const loadSharedCart = () => {
  const rawCookie = getSharedCookie(CART_KEY);
  const rawLocal = localStorage.getItem(CART_KEY);

  // Prefer shared cookie when present so cross-subdomain updates (including clears) win
  if (rawCookie !== null) {
    try {
      const parsed = JSON.parse(rawCookie);
      if (Array.isArray(parsed)) {
        // Hydrate any missing primary_image from localStorage if available
        if (rawLocal) {
          try {
            const localParsed = JSON.parse(rawLocal);
            if (Array.isArray(localParsed) && localParsed.length > 0) {
              const imageMap = new Map(
                localParsed
                  .filter((i) => i.primary_image)
                  .map((i) => [i.product_id || i.id, i.primary_image])
              );
              return parsed.map((item) =>
                item.primary_image
                  ? item
                  : { ...item, primary_image: imageMap.get(item.product_id || item.id) || null }
              );
            }
          } catch {
            // ignore malformed localStorage
          }
        }
        return parsed;
      }
    } catch {
      // fall back to localStorage
    }
  }

  if (rawLocal) {
    try {
      const parsed = JSON.parse(rawLocal);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // ignore
    }
  }

  return [];
};

export const saveSharedCart = (cart) => {
  const safeCart = Array.isArray(cart) ? cart : [];
  localStorage.setItem(CART_KEY, JSON.stringify(safeCart));

  // Keep cookie safely under the 4KB browser limit
  let serialized = JSON.stringify(safeCart.map((item) => compactCartItem(item, true)));
  if (encodeURIComponent(serialized).length > 3600) {
    serialized = JSON.stringify(safeCart.map((item) => compactCartItem(item, false)));
  }
  if (encodeURIComponent(serialized).length <= 3800) {
    setSharedCookie(CART_KEY, serialized, 604800); // 7 days
  }
};

// ─── Post-Auth Redirect (Open-Redirect Safe) ──────────────────────────────────

export const isAllowedReturnUrl = (url) => {
  if (typeof url !== 'string' || !url.trim()) return false;
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host === ROOT_DOMAIN || host.endsWith('.' + ROOT_DOMAIN)) return true;
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) return true;
    return false;
  } catch {
    return false;
  }
};

export const savePostAuthUrl = (url) => {
  if (!isAllowedReturnUrl(url)) return;
  setSharedCookie(POST_AUTH_URL_KEY, url, 600); // 10 minutes
};

export const consumePostAuthUrl = () => {
  const url = getSharedCookie(POST_AUTH_URL_KEY);
  removeSharedCookie(POST_AUTH_URL_KEY);
  return isAllowedReturnUrl(url) ? url : null;
};
