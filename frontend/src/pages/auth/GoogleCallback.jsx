import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import authService from '../../services/authService';
import { consumePostAuthUrl } from '../../utils/sharedStorage';
import { RefreshCw } from 'lucide-react';
import { toast } from 'react-toastify';

const GoogleCallback = () => {
  const [searchParams] = useSearchParams();
  const code = searchParams.get('code');
  const legacyToken = searchParams.get('token');
  const error = searchParams.get('error');
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState('Authenticating...');
  const exchangedRef = React.useRef(false);

  useEffect(() => {
    const processGoogleAuth = async () => {
      if (error) {
        toast.error('Google authentication failed.');
        navigate('/login', { replace: true });
        return;
      }

      if (exchangedRef.current) return;

      if (code || legacyToken) {
        exchangedRef.current = true;
        setStatus('Logging you in...');
        try {
          let resolvedToken = legacyToken;
          if (code) {
            const exchangeRes = await authService.exchangeGoogleCode(code);
            resolvedToken = exchangeRes?.token || exchangeRes?.data?.token;
          }
          if (!resolvedToken) {
            throw new Error('Failed to exchange authentication code.');
          }
          const user = await loginWithToken(resolvedToken);
          toast.success('Successfully logged in with Google!');

          const returnUrl = consumePostAuthUrl();
          if (returnUrl) {
            try {
              const parsed = new URL(returnUrl, window.location.origin);
              if (parsed.origin !== window.location.origin) {
                window.location.replace(parsed.href);
                return;
              }
              const targetPath = `${parsed.pathname}${parsed.search}${parsed.hash}`;
              if (targetPath && targetPath !== '/dashboard') {
                navigate(targetPath, { replace: true });
                return;
              }
            } catch {
              // fall through to default redirect
            }
          }

          if (user && (user.role === 'admin' || user.role === 'super_admin')) {
            navigate('/admin', { replace: true });
          } else {
            navigate('/dashboard', { replace: true });
          }
        } catch (err) {
          toast.error('Authentication failed. Please try logging in again.');
          navigate('/login', { replace: true });
        }
      } else {
        toast.error('No authentication code received from Google.');
        navigate('/login', { replace: true });
      }
    };

    processGoogleAuth();
  }, [code, legacyToken, error, navigate, loginWithToken]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-secondary-50 dark:bg-secondary-900">
      <div className="flex flex-col items-center gap-4 p-8 bg-white dark:bg-secondary-800 rounded-sm shadow-sm border border-secondary-100 dark:border-secondary-700">
        <RefreshCw className="w-8 h-8 text-primary-500 animate-spin" />
        <h2 className="text-xl font-semibold text-secondary-900 dark:text-white">
          {status}
        </h2>
        <p className="text-sm text-secondary-500 dark:text-secondary-400">
          Please wait while we securely log you in.
        </p>
      </div>
    </div>
  );
};

export default GoogleCallback;
