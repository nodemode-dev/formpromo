import { startApp } from './app/app';
import { hideBrowserMenu } from './ui/browser-menu';
import { startLanguage, startPageTranslator } from './ui/i18n';
import { bootScale, syncScale } from './ui/ui-scale';

hideBrowserMenu();
bootScale();
void Promise.allSettled([startLanguage(), syncScale()]).finally(() => {
  startApp();
  startPageTranslator();
});
