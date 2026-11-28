import { icons } from '../utils/icons.js';
import { State } from '../state.js';
import { Router } from '../router.js';
import { firebaseConfig, app as configuredApp } from '../firebase-config.js';

const FIREBASE_APP_CDN = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
const FIREBASE_AUTH_CDN = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';

function isFirebaseConfigured(config = firebaseConfig) {
  if (!config || typeof config !== 'object') return false;
  const requiredFields = ['apiKey', 'authDomain', 'projectId', 'appId'];
  return requiredFields.every((key) => {
    const value = config[key];
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    return trimmed.length > 0 && !trimmed.startsWith('YOUR_');
  });
}

let firebaseClientPromise = null;

async function getFirebaseAuthClient() {
  if (!firebaseClientPromise) {
    firebaseClientPromise = Promise.all([
      import(FIREBASE_APP_CDN),
      import(FIREBASE_AUTH_CDN)
    ]).then(([appMod, authMod]) => {
      const { initializeApp, getApps, getApp } = appMod;
      const { getAuth, GoogleAuthProvider, signInWithPopup } = authMod;
      const app = configuredApp || (getApps().length ? getApp() : initializeApp(firebaseConfig));
      const auth = getAuth(app);
      return { app, auth, GoogleAuthProvider, signInWithPopup };
    }).catch((err) => {
      firebaseClientPromise = null;
      throw err;
    });
  }
  return firebaseClientPromise;
}

function getFirebaseErrorMessage(error) {
  const code = error?.code || '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in popup was closed before completing sign-in.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'Sign-in request was cancelled. Please try again.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized for Google Sign-In. Add it in Firebase Console under Authentication > Settings > Authorized domains.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Google Sign-In is not enabled in Firebase Authentication. Enable the Google provider in Firebase Console.';
  }
  if (code === 'auth/invalid-api-key' || code.startsWith('auth/api-key-not-valid')) {
    return 'Invalid Firebase API key. Please check your configuration in js/firebase-config.js.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error during Google Sign-In. Please check your internet connection and try again.';
  }
  return error?.message || 'Unable to sign in with Google right now. Please try again.';
}

export function showLoginModal() {
  if (document.getElementById('login-modal')) return;

  const modalHtml = `
    <div class="modal-overlay modal-overlay-enter" id="login-modal">
      <div class="modal-content modal-content-enter" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <button class="btn btn-ghost btn-icon modal-close" id="login-modal-close" aria-label="Close">
          ${icons.x}
        </button>
        <div class="modal-header">
          <h2 id="modal-title">Welcome back</h2>
          <p>Sign in to save your insurance journey and enquiries.</p>
        </div>
        <div class="modal-body">
          <div id="login-modal-error" role="alert" aria-live="assertive" style="display: none; margin-bottom: 14px; padding: 10px 12px; border-radius: 8px; background: var(--color-error-bg, #FEF2F2); border: 1px solid var(--color-error-light, #FEE2E2); color: var(--color-error, #EF4444); font-size: 0.875rem; line-height: 1.4;"></div>
          <button class="btn btn-outline w-full auth-btn" data-auth="google">
            ${icons.google} Continue with Google
          </button>
          <div class="modal-divider" style="text-align: center; margin: 16px 0; color: var(--color-text-secondary); font-size: 0.875rem;">
            <span>or</span>
          </div>
          <button class="btn btn-outline w-full auth-btn" data-auth="phone">
            ${icons.phone} Continue with Mobile
          </button>
          <button class="btn btn-outline w-full auth-btn" data-auth="email" style="margin-top: 12px;">
            ${icons.mail} Continue with Email
          </button>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', modalHtml);
  document.body.style.overflow = 'hidden';

  const modal = document.getElementById('login-modal');
  const closeBtn = document.getElementById('login-modal-close');
  const errorBox = document.getElementById('login-modal-error');

  const showError = (msg) => {
    if (errorBox) {
      errorBox.textContent = msg;
      errorBox.style.display = 'block';
    }
    State.showToast(msg, 'error');
  };

  const clearError = () => {
    if (errorBox) {
      errorBox.textContent = '';
      errorBox.style.display = 'none';
    }
  };

  const escHandler = (e) => {
    if (e.key === 'Escape') {
      closeModal();
    }
  };

  const closeModal = () => {
    document.removeEventListener('keydown', escHandler);
    hideLoginModal();
  };

  closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', escHandler);

  // Real Firebase Google Sign-In handler
  const googleBtn = modal.querySelector('[data-auth="google"]');
  if (googleBtn) {
    googleBtn.addEventListener('click', async () => {
      clearError();

      if (!isFirebaseConfigured(firebaseConfig)) {
        showError('Google Sign-In is not configured yet. Please add your Firebase config in js/firebase-config.js.');
        return;
      }

      const originalHtml = googleBtn.innerHTML;
      googleBtn.disabled = true;
      googleBtn.setAttribute('aria-busy', 'true');
      googleBtn.innerHTML = '<span class="spinner" style="width:16px;height:16px;border-width:2px;display:inline-block;"></span> Signing in with Google...';

      try {
        const { auth, GoogleAuthProvider, signInWithPopup } = await getFirebaseAuthClient();
        const provider = new GoogleAuthProvider();
        const { user } = await signInWithPopup(auth, provider);

        State.setUser({
          name: user.displayName,
          email: user.email,
          photoURL: user.photoURL,
          uid: user.uid
        });

        closeModal();
        State.showToast('Signed in with Google successfully!', 'success');

        if (Router.getPath() === '/dashboard') {
          Router.handleRoute();
        } else {
          Router.navigate('/dashboard');
        }
      } catch (error) {
        console.error('Google Sign-In error:', error);
        const msg = getFirebaseErrorMessage(error);
        showError(msg);
      } finally {
        if (document.body.contains(googleBtn)) {
          googleBtn.disabled = false;
          googleBtn.removeAttribute('aria-busy');
          googleBtn.innerHTML = originalHtml;
        }
      }
    });
  }

  // Keep Mobile & Email auth buttons intact as-is
  modal.querySelectorAll('[data-auth="phone"], [data-auth="email"]').forEach(btn => {
    btn.addEventListener('click', () => {
      State.setUser({ name: 'User', email: 'user@example.com' });
      closeModal();
      Router.navigate('/dashboard');
      window.location.reload();
    });
  });
}

export function hideLoginModal() {
  const modal = document.getElementById('login-modal');
  if (modal) {
    modal.classList.remove('modal-overlay-enter');
    modal.querySelector('.modal-content').classList.remove('modal-content-enter');
    setTimeout(() => {
      modal.remove();
      document.body.style.overflow = '';
    }, 300);
  }
}
