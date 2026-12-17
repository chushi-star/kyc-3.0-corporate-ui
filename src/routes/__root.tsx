import type { QueryClient } from '@tanstack/react-query';
import { QueryClientProvider } from '@tanstack/react-query';
import { createRootRouteWithContext, HeadContent, Outlet, Scripts } from '@tanstack/react-router';
import { I18nextProvider } from 'react-i18next';
import { Toaster, TooltipProvider } from '@/components/ui';
import i18n from '@/i18n';
import '@/styles/globals.css';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { title: 'Corporate onboarding · Demo' },
    ],
    // 字体全部自托管(public/fonts,同 portal_v2),不外连三方字体域
    links: [
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
    ],
  }),
  component: Root,
});

function Root() {
  const { queryClient } = Route.useRouteContext();

  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <I18nextProvider i18n={i18n}>
          <QueryClientProvider client={queryClient}>
            <TooltipProvider>
              <Outlet />
              <Toaster richColors closeButton position="bottom-right" />
            </TooltipProvider>
          </QueryClientProvider>
        </I18nextProvider>
        <Scripts />
      </body>
    </html>
  );
}
